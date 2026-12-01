/**
 * Tool registry shared by the MCP server (Claude Code / any MCP client) and
 * the in-editor Claude assistant. Every tool validates its input with Zod,
 * enforces token scopes and project access, snapshots a version before
 * writing, validates the resulting project, and is recorded in the audit log.
 * Destructive tools require the `delete` scope AND an explicit confirm: true.
 */
import { z } from 'zod';
import type { ApiTokenInfo, Project, StyleState, TokenScope, VersionSource } from '../shared/types';
import { COMPONENT_LIST, COMPONENTS, instantiate } from '../shared/components';
import { SECTION_PRESETS } from '../shared/sections';
import * as ops from '../shared/ops';
import { inspectProject, pageOutline, autoFix } from '../shared/inspect';
import { buildSite } from '../shared/site';
import { renderElements, pageFileName, normalizeLink } from '../shared/render';
import { generateSite, generatePageSections, detectIndustry, applyGeneratedPages } from '../shared/generator';
import { findThemePreset, THEME_PRESETS, FONTS } from '../shared/theme';
import { deepClone, stripTags } from '../shared/util';
import { walkNodes } from '../shared/styles';
import { Store, StoreError } from './store';
import { exportProjectZip } from './exporter';

export type ToolKind = 'read' | 'write' | 'destructive' | 'export';

export interface ToolContext {
  store: Store;
  auth: Pick<ApiTokenInfo, 'name' | 'scopes' | 'projects'>;
  source: Extract<VersionSource, 'mcp' | 'ai'>;
  baseUrl: string;
  /** When set (in-editor AI), writes go to this working copy and are committed once at the end. */
  working?: { project: Project; changes: string[] };
}

export interface ToolResult {
  text: string;
  data?: unknown;
  isError?: boolean;
}

export interface ToolDef<S extends z.ZodObject<any> = z.ZodObject<any>> {
  name: string;
  title: string;
  description: string;
  kind: ToolKind;
  input: S;
  run: (ctx: ToolContext, input: z.infer<S>) => Promise<ToolResult> | ToolResult;
}

/** Keeps per-tool input inference while storing tools in one array. */
function defineTool<S extends z.ZodObject<any>>(t: ToolDef<S>): ToolDef {
  return t as unknown as ToolDef;
}

const projectId = z.string().describe('Project id (from list_projects).');
const pageRef = z.string().describe('Page id, slug or name (from get_pages).');
const elementId = z.string().describe('Element id (from get_page_content).');
const confirm = z.boolean().optional().describe('Must be true to perform this destructive action. Without it the tool only describes what would happen. Only set it after the user explicitly approved.');
const styleMap = z.record(z.string(), z.union([z.string(), z.number(), z.null()])).describe('CSS properties in camelCase (e.g. {"fontSize":"48px","color":"var(--c-primary)"}). null removes a property.');
const breakpoint = z.enum(['desktop', 'tablet', 'mobile', 'hover']);
const seedSchema: z.ZodType<any> = z.lazy(() =>
  z.object({
    type: z.string(),
    name: z.string().optional(),
    props: z.record(z.string(), z.any()).optional(),
    styles: z.object({ desktop: styleMap.optional(), tablet: styleMap.optional(), mobile: styleMap.optional(), hover: styleMap.optional() }).partial().optional(),
    children: z.array(seedSchema).optional(),
    anchor: z.string().optional(),
  }),
);

function json(data: unknown, summary?: string): ToolResult {
  return { text: (summary ? summary + '\n\n' : '') + JSON.stringify(data, null, 2), data };
}

// ---------------------------------------------------------------------------
// Access helpers
// ---------------------------------------------------------------------------

function requireScope(ctx: ToolContext, scope: TokenScope): void {
  if (!ctx.auth.scopes.includes(scope)) throw new StoreError(`This API token does not have the "${scope}" permission. Ask the user to create a token with it in Kep → Claude & API.`, 403);
}

function requireProjectAccess(ctx: ToolContext, id: string): void {
  if (ctx.auth.projects !== '*' && !ctx.auth.projects.includes(id)) throw new StoreError(`This API token is not allowed to access project "${id}".`, 403);
}

function load(ctx: ToolContext, id: string): Project {
  requireProjectAccess(ctx, id);
  if (ctx.working && ctx.working.project.id === id) return ctx.working.project;
  return ctx.store.getProject(id);
}

/** Apply a change to a project with snapshot, validation, save and live update. */
async function mutate<T>(ctx: ToolContext, id: string, label: string, fn: (p: Project) => T): Promise<{ result: T; project: Project }> {
  requireProjectAccess(ctx, id);
  if (ctx.working && ctx.working.project.id === id) {
    const draft = deepClone(ctx.working.project);
    const result = fn(draft);
    const problems = ops.validateProject(draft);
    if (problems.length) throw new ops.OpError(`Change rejected — it would make the project invalid: ${problems.slice(0, 3).join('; ')}`);
    ctx.working.project = draft;
    ctx.working.changes.push(label);
    return { result, project: draft };
  }
  ctx.store.snapshotIfNeeded(id, `Before ${ctx.source === 'mcp' ? 'Claude (MCP)' : 'AI'} changes`, 'auto');
  const project = ctx.store.getProject(id);
  const result = fn(project);
  const problems = ops.validateProject(project);
  if (problems.length) throw new ops.OpError(`Change rejected — it would make the project invalid: ${problems.slice(0, 3).join('; ')}`);
  const saved = ctx.store.saveProject(project, { source: ctx.source, label: `${ctx.source === 'mcp' ? `Claude via ${ctx.auth.name}` : 'AI'}: ${label}` });
  return { result, project: saved };
}

function elementSummary(node: any) {
  return { id: node.id, type: node.type, name: node.name, props: node.props, styles: node.styles, children: node.children?.map((c: any) => ({ id: c.id, type: c.type })) };
}

function projectOverview(p: Project, baseUrl: string) {
  return {
    id: p.id,
    name: p.name,
    revision: p.revision,
    updatedAt: p.updatedAt,
    previewUrl: `${baseUrl}/preview/${p.id}/`,
    settings: p.settings,
    theme: p.theme,
    navigation: p.navigation,
    customCode: { cssLength: p.customCode.css.length, jsLength: p.customCode.js.length, headLength: p.customCode.head.length },
    pages: p.pages.map((pg) => ({ id: pg.id, name: pg.name, slug: pg.slug, file: pageFileName(pg), isHome: pg.isHome, showInNav: pg.showInNav, seo: pg.seo, sections: pg.elements.map((e) => ({ id: e.id, type: e.type, name: e.name || undefined })) })),
  };
}

function resolveIndex(page: ReturnType<typeof ops.getPage>, position: string | undefined, relativeTo: string | undefined, index: number | undefined): number {
  if (index != null) return index;
  const footer = page.elements.findIndex((e) => e.type === 'footer');
  if (relativeTo) {
    const i = page.elements.findIndex((e) => e.id === relativeTo);
    if (i < 0) throw new ops.OpError(`relativeTo "${relativeTo}" is not a top-level section on page "${page.name}". Use the section id from get_page_content.`);
    return position === 'before' ? i : i + 1;
  }
  if (position === 'start') return page.elements[0]?.type === 'navbar' ? 1 : 0;
  if (position === 'end') return page.elements.length;
  return footer >= 0 ? footer : page.elements.length;
}

// ---------------------------------------------------------------------------
// Tools
// ---------------------------------------------------------------------------

export const TOOLS: ToolDef[] = [
  defineTool({
    name: 'list_projects', title: 'List projects', kind: 'read',
    description: 'List the website projects this token can access, most recently edited first.',
    input: z.object({}),
    run: (ctx) => {
      const all = ctx.store.listProjects().filter((p) => ctx.auth.projects === '*' || ctx.auth.projects.includes(p.id));
      return json(all.map((p) => ({ ...p, previewUrl: `${ctx.baseUrl}/preview/${p.id}/` })), `${all.length} project(s).`);
    },
  }),
  defineTool({
    name: 'get_project', title: 'Get project', kind: 'read',
    description: 'Get a project overview: settings, theme (colors/fonts as CSS variables), navigation and every page with its top-level sections. Set includeElements to get the full element tree JSON for all pages (large).',
    input: z.object({ projectId, includeElements: z.boolean().optional() }),
    run: (ctx, i) => {
      const p = load(ctx, i.projectId);
      return json(i.includeElements ? p : projectOverview(p, ctx.baseUrl));
    },
  }),
  defineTool({
    name: 'get_pages', title: 'List pages', kind: 'read',
    description: 'List the pages of a project (id, name, slug, exported file name, home flag, navigation visibility, SEO).',
    input: z.object({ projectId }),
    run: (ctx, i) => {
      const p = load(ctx, i.projectId);
      return json(p.pages.map((pg) => ({ id: pg.id, name: pg.name, slug: pg.slug, file: pageFileName(pg), isHome: pg.isHome, showInNav: pg.showInNav, seo: pg.seo, elementCount: countNodes(pg.elements) })));
    },
  }),
  defineTool({
    name: 'get_page_content', title: 'Get page content', kind: 'read',
    description: 'Read a page. format "outline" (default) returns an indented tree of every element with its id, type and key text — use the ids with other tools. "json" returns the full element tree with props and styles. "html" returns the rendered HTML.',
    input: z.object({ projectId, pageId: pageRef, format: z.enum(['outline', 'json', 'html']).optional(), withStyles: z.boolean().optional().describe('Include desktop styles in the outline.') }),
    run: (ctx, i) => {
      const p = load(ctx, i.projectId);
      const page = ops.getPage(p, i.pageId);
      if (i.format === 'json') return json({ page: { id: page.id, name: page.name, slug: page.slug }, elements: page.elements });
      if (i.format === 'html') return { text: renderElements(page.elements, { mode: 'export', project: p, page, resolveAsset: (s) => s, pageHref: (pg) => pageFileName(pg) }) };
      return { text: `Page "${page.name}" (${page.id}, ${pageFileName(page)})\n${pageOutline(page, { withStyles: i.withStyles })}` };
    },
  }),
  defineTool({
    name: 'get_element', title: 'Get element', kind: 'read',
    description: 'Get the full JSON (props, styles for each breakpoint, children) of one element.',
    input: z.object({ projectId, elementId }),
    run: (ctx, i) => {
      const loc = ops.requireNode(load(ctx, i.projectId), i.elementId);
      return json({ pageId: loc.page.id, parentId: loc.parent?.id ?? null, index: loc.index, element: loc.node });
    },
  }),
  defineTool({
    name: 'list_components', title: 'List components and section presets', kind: 'read',
    description: 'Catalog of element types (with their editable props and whether they accept children) and of ready-made section presets usable with add_section. Also lists theme presets and fonts.',
    input: z.object({}),
    run: () =>
      json({
        components: COMPONENT_LIST.map((c) => ({ type: c.type, label: c.label, category: c.category, container: !!c.container, accepts: c.accepts, pageLevel: !!c.sectionLike, description: c.description, props: c.fields.filter((f) => !f.key.startsWith('_')).map((f) => ({ key: f.key, type: f.type, options: f.options?.map((o) => o.value), itemFields: f.itemFields?.map((x) => x.key) })) })),
        sectionPresets: SECTION_PRESETS.map((s) => ({ id: s.id, label: s.label, category: s.category })),
        themePresets: THEME_PRESETS.map((t) => ({ id: t.id, name: t.name, keywords: t.keywords })),
        fonts: FONTS.map((f) => f.family),
        notes: [
          'Page level only accepts section, navbar and footer. Other elements are wrapped in a new section automatically.',
          'columns only accepts column children. Styles are camelCase CSS per breakpoint (desktop, tablet ≤991px, mobile ≤767px) plus hover.',
          'Use theme variables for colors: var(--c-primary), var(--c-secondary), var(--c-accent), var(--c-bg), var(--c-surface), var(--c-heading), var(--c-text), var(--c-muted), var(--c-border). Radii: var(--radius), var(--radius-lg).',
          'Links are objects: {"type":"page","pageId":"..."} | {"type":"url","url":"https://..."} | {"type":"anchor","anchor":"contact"} | {"type":"email","email":"..."} | {"type":"phone","phone":"..."} — strings like "about", "#faq" or "https://…" are also accepted.',
          'Rich text props (heading/text/button "text") accept <strong>, <em>, <u>, <mark>, <a href>, <br>.',
        ],
      }),
  }),
  defineTool({
    name: 'create_page', title: 'Create page', kind: 'write',
    description: 'Create a new page. It automatically copies the site navbar and footer. Optionally pre-fill it: kind generates complete industry-appropriate content (e.g. "about", "services", "contact", "pricing", "menu", "faq", "shop", "work"); sections adds presets by id (see list_components).',
    input: z.object({ projectId, name: z.string().min(1).max(80), slug: z.string().optional(), kind: z.string().optional(), sections: z.array(z.string()).optional(), showInNav: z.boolean().optional(), seoTitle: z.string().optional(), seoDescription: z.string().optional() }),
    run: async (ctx, i) => {
      const { result } = await mutate(ctx, i.projectId, `Created page "${i.name}"`, (p) => {
        const seeds = i.kind ? generatePageSections(p, i.kind.length > 2 ? i.kind : i.name) : [];
        for (const id of i.sections || []) {
          const preset = SECTION_PRESETS.find((s) => s.id === id);
          if (!preset) throw new ops.OpError(`Unknown section preset "${id}". Valid: ${SECTION_PRESETS.map((s) => s.id).join(', ')}`);
          seeds.push(preset.create());
        }
        return ops.addPage(p, { name: i.name, slug: i.slug, elements: seeds.map(instantiate), showInNav: i.showInNav, seo: { title: i.seoTitle || '', description: i.seoDescription || '' } });
      });
      return json({ id: result.id, name: result.name, slug: result.slug, file: pageFileName(result), outline: pageOutline(result, { maxDepth: 1 }) }, `Created page "${result.name}".`);
    },
  }),
  defineTool({
    name: 'update_page', title: 'Update page', kind: 'write',
    description: 'Rename a page, change its slug (file name), SEO title/description, navigation visibility, make it the home page, or move it to a new position in the page list.',
    input: z.object({ projectId, pageId: pageRef, name: z.string().optional(), slug: z.string().optional(), seoTitle: z.string().optional(), seoDescription: z.string().optional(), showInNav: z.boolean().optional(), isHome: z.boolean().optional(), position: z.number().int().min(0).optional() }),
    run: async (ctx, i) => {
      const { result } = await mutate(ctx, i.projectId, `Updated page "${i.pageId}"`, (p) => {
        const page = ops.updatePage(p, i.pageId, { name: i.name, slug: i.slug, showInNav: i.showInNav, isHome: i.isHome, seo: { ...(i.seoTitle !== undefined ? { title: i.seoTitle } : {}), ...(i.seoDescription !== undefined ? { description: i.seoDescription } : {}) } });
        if (i.position != null) ops.movePage(p, page.id, i.position);
        return page;
      });
      return json({ id: result.id, name: result.name, slug: result.slug, isHome: result.isHome, showInNav: result.showInNav, seo: result.seo }, 'Page updated.');
    },
  }),
  defineTool({
    name: 'delete_page', title: 'Delete page', kind: 'destructive',
    description: 'Delete a page and its content. DESTRUCTIVE: requires the delete permission and confirm: true after the user approves. A version is saved first so it can be restored.',
    input: z.object({ projectId, pageId: pageRef, confirm }),
    run: async (ctx, i) => {
      const p = load(ctx, i.projectId);
      const page = ops.getPage(p, i.pageId);
      if (!i.confirm) return { text: `Confirmation required: this would permanently delete page "${page.name}" (${page.slug}) with ${countNodes(page.elements)} elements. Ask the user, then call delete_page again with confirm: true.` };
      await mutate(ctx, i.projectId, `Deleted page "${page.name}"`, (draft) => ops.deletePage(draft, page.id));
      return { text: `Deleted page "${page.name}". It can be restored from version history (list_versions / restore_version).` };
    },
  }),
  defineTool({
    name: 'add_element', title: 'Add element', kind: 'write',
    description: 'Add an element (any type from list_components) to a page. parentId = id of a container (section, container, column, grid, card); omit for page level (non-section elements get wrapped in a new section). props/styles override the defaults. children lets you add a whole subtree in one call: [{type, props, styles, children}].',
    input: z.object({ projectId, pageId: pageRef, type: z.string(), parentId: z.string().nullable().optional(), index: z.number().int().min(0).optional().describe('Position within the parent; default end.'), props: z.record(z.string(), z.any()).optional(), styles: z.object({ desktop: styleMap.optional(), tablet: styleMap.optional(), mobile: styleMap.optional(), hover: styleMap.optional() }).partial().optional(), children: z.array(seedSchema).optional(), name: z.string().optional() }),
    run: async (ctx, i) => {
      const { result } = await mutate(ctx, i.projectId, `Added ${i.type}`, (p) => {
        const page = ops.getPage(p, i.pageId);
        return ops.addElement(p, { pageId: page.id, parentId: i.parentId, index: i.index }, i.type, { props: i.props, styles: i.styles as any, children: i.children, name: i.name });
      });
      return json({ id: result.node.id, type: result.node.type, wrappedInSection: result.wrappedIn?.id }, `Added ${i.type} ${result.node.id}${result.wrappedIn ? ` inside new section ${result.wrappedIn.id}` : ''}.`);
    },
  }),
  defineTool({
    name: 'add_section', title: 'Add section preset', kind: 'write',
    description: 'Insert a professionally designed section preset (hero, features, pricing, testimonials, faq, contact, gallery, team, cta, products, menu, blog, logos, stats, steps, newsletter, video…) into a page. Position: "before"/"after" relativeTo a top-level section id, or "start"/"end"; default is just above the footer. After inserting, edit its texts with update_element.',
    input: z.object({ projectId, pageId: pageRef, preset: z.string().describe('Preset id from list_components.sectionPresets'), position: z.enum(['before', 'after', 'start', 'end']).optional(), relativeTo: z.string().optional(), index: z.number().int().min(0).optional() }),
    run: async (ctx, i) => {
      const preset = SECTION_PRESETS.find((s) => s.id === i.preset) || SECTION_PRESETS.find((s) => s.keywords.includes(i.preset.toLowerCase()));
      if (!preset) throw new ops.OpError(`Unknown preset "${i.preset}". Valid ids: ${SECTION_PRESETS.map((s) => s.id).join(', ')}`);
      const { result } = await mutate(ctx, i.projectId, `Added section "${preset.label}"`, (p) => {
        const page = ops.getPage(p, i.pageId);
        const node = instantiate(preset.create());
        const idx = resolveIndex(page, i.position, i.relativeTo, i.index);
        ops.insertNode(p, { pageId: page.id, index: idx }, node);
        return { node, page };
      });
      return json({ id: result.node.id }, `Inserted "${preset.label}" (${result.node.id}) on "${result.page.name}".\n${pageOutline({ ...result.page, elements: [result.node] } as any)}`);
    },
  }),
  defineTool({
    name: 'update_element', title: 'Update element', kind: 'write',
    description: 'Change an element’s props (content/settings) and/or metadata. props are merged (use dotted paths like "plans.1.price" for list items; set replaceProps to replace all). Also: name (layers label), anchor (HTML id for #links), className, animation (none|fade-up|fade-in|zoom-in|slide-left|slide-right), hidden per device ({mobile:true}).',
    input: z.object({ projectId, elementId, props: z.record(z.string(), z.any()).optional(), replaceProps: z.boolean().optional(), name: z.string().optional(), anchor: z.string().optional(), className: z.string().optional(), animation: z.enum(['none', 'fade-up', 'fade-in', 'zoom-in', 'slide-left', 'slide-right']).optional(), hidden: z.object({ desktop: z.boolean().optional(), tablet: z.boolean().optional(), mobile: z.boolean().optional() }).optional() }),
    run: async (ctx, i) => {
      const { result } = await mutate(ctx, i.projectId, `Updated element ${i.elementId}`, (p) => {
        if (i.props) ops.updateProps(p, i.elementId, i.props, { replace: i.replaceProps });
        ops.setNodeMeta(p, i.elementId, { name: i.name, anchor: i.anchor, className: i.className, animation: i.animation, hidden: i.hidden });
        return ops.requireNode(p, i.elementId).node;
      });
      return json(elementSummary(result), 'Element updated.');
    },
  }),
  defineTool({
    name: 'update_styles', title: 'Update styles', kind: 'write',
    description: 'Set CSS styles on an element for one breakpoint: desktop (base), tablet (≤991px), mobile (≤767px) or hover. mode "merge" (default) keeps other properties; null removes a property. Unknown or unsafe properties are rejected.',
    input: z.object({ projectId, elementId, breakpoint: breakpoint.optional(), styles: styleMap, mode: z.enum(['merge', 'replace']).optional() }),
    run: async (ctx, i) => {
      const state = (i.breakpoint || 'desktop') as StyleState;
      const { result } = await mutate(ctx, i.projectId, `Styled ${i.elementId} (${state})`, (p) => ops.updateStyles(p, i.elementId, state, i.styles, i.mode));
      return json({ id: result.id, styles: result.styles }, 'Styles updated.');
    },
  }),
  defineTool({
    name: 'move_element', title: 'Move element', kind: 'write',
    description: 'Move an element to another parent and/or position, optionally on another page. parentId null = page level (only sections, navbar, footer). Use index to reorder within the same parent.',
    input: z.object({ projectId, elementId, parentId: z.string().nullable().optional(), index: z.number().int().min(0).optional(), targetPageId: z.string().optional() }),
    run: async (ctx, i) => {
      await mutate(ctx, i.projectId, `Moved ${i.elementId}`, (p) => {
        const loc = ops.requireNode(p, i.elementId);
        const pageId = i.targetPageId ? ops.getPage(p, i.targetPageId).id : loc.page.id;
        const parentId = i.parentId === undefined ? loc.parent?.id ?? null : i.parentId;
        return ops.moveNode(p, i.elementId, { pageId, parentId, index: i.index });
      });
      return { text: `Moved ${i.elementId}.` };
    },
  }),
  defineTool({
    name: 'duplicate_element', title: 'Duplicate element', kind: 'write',
    description: 'Duplicate an element (and its children) right after itself.',
    input: z.object({ projectId, elementId }),
    run: async (ctx, i) => {
      const { result } = await mutate(ctx, i.projectId, `Duplicated ${i.elementId}`, (p) => ops.duplicateNode(p, i.elementId));
      return json({ id: result.id }, `Duplicated as ${result.id}.`);
    },
  }),
  defineTool({
    name: 'delete_element', title: 'Delete element', kind: 'destructive',
    description: 'Delete an element and everything inside it. DESTRUCTIVE: requires the delete permission and confirm: true after the user approves. Recoverable from version history.',
    input: z.object({ projectId, elementId, confirm }),
    run: async (ctx, i) => {
      const loc = ops.requireNode(load(ctx, i.projectId), i.elementId);
      if (!i.confirm) return { text: `Confirmation required: this would delete ${loc.node.type} ${loc.node.id}${loc.node.name ? ` ("${loc.node.name}")` : ''} on page "${loc.page.name}" including ${countNodes(loc.node.children || [])} nested elements. Ask the user, then call again with confirm: true.` };
      await mutate(ctx, i.projectId, `Deleted ${loc.node.type} ${loc.node.id}`, (p) => ops.removeNode(p, i.elementId));
      return { text: `Deleted ${loc.node.type} ${loc.node.id}.` };
    },
  }),
  defineTool({
    name: 'update_theme', title: 'Update theme', kind: 'write',
    description: 'Change the global design: apply a preset (see list_components.themePresets) and/or set colors (primary, secondary, accent, background, surface, text, heading, muted, border, onPrimary), fonts {heading, body}, radius (px), maxWidth (px), baseFontSize, buttonShape (square|rounded|pill), headingWeight, headingTransform (none|uppercase), headingLetterSpacing.',
    input: z.object({ projectId, preset: z.string().optional(), colors: z.record(z.string(), z.string()).optional(), fonts: z.object({ heading: z.string().optional(), body: z.string().optional() }).optional(), radius: z.number().optional(), maxWidth: z.number().optional(), baseFontSize: z.number().optional(), buttonShape: z.enum(['square', 'rounded', 'pill']).optional(), headingWeight: z.number().optional(), headingTransform: z.enum(['none', 'uppercase']).optional(), headingLetterSpacing: z.string().optional() }),
    run: async (ctx, i) => {
      const { result } = await mutate(ctx, i.projectId, 'Updated theme', (p) => {
        if (i.preset) {
          const preset = findThemePreset(i.preset);
          if (!preset) throw new ops.OpError(`Unknown theme preset "${i.preset}". Valid: ${THEME_PRESETS.map((t) => t.id).join(', ')}`);
          p.theme = deepClone(preset.theme);
        }
        const { projectId: _a, preset: _b, ...changes } = i;
        return ops.updateTheme(p, changes as any);
      });
      return json(result, 'Theme updated.');
    },
  }),
  defineTool({
    name: 'update_navigation', title: 'Update navigation', kind: 'write',
    description: 'Set the main menu. mode "auto" mirrors the page list (pages with showInNav). mode "custom" uses items [{label, link}] where link is a page slug/id, "#anchor", URL, or link object.',
    input: z.object({ projectId, mode: z.enum(['auto', 'custom']), items: z.array(z.object({ label: z.string(), link: z.any() })).optional() }),
    run: async (ctx, i) => {
      const { project } = await mutate(ctx, i.projectId, `Navigation set to ${i.mode}`, (p) => {
        ops.setNavigation(p, { mode: i.mode, items: i.mode === 'custom' ? (i.items ? (i.items as any) : ops.navItemsFromPages(p)) : undefined });
        // bind string links to page ids
        p.navigation.items = p.navigation.items.map((it) => ({ ...it, link: typeof it.link === 'string' ? normalizeLink(p, it.link) : it.link }));
      });
      return json(project.navigation, 'Navigation updated.');
    },
  }),
  defineTool({
    name: 'update_settings', title: 'Update site settings', kind: 'write',
    description: 'Update project name/description and site settings: siteName, language, contactEmail, formEndpoint (form submissions), checkoutUrl (cart checkout), currency (ISO code), favicon (asset:<id> or URL).',
    input: z.object({ projectId, name: z.string().optional(), description: z.string().optional(), siteName: z.string().optional(), language: z.string().optional(), contactEmail: z.string().optional(), formEndpoint: z.string().optional(), checkoutUrl: z.string().optional(), currency: z.string().length(3).optional(), favicon: z.string().optional() }),
    run: async (ctx, i) => {
      const { project } = await mutate(ctx, i.projectId, 'Updated settings', (p) => {
        if (i.name) p.name = i.name;
        if (i.description !== undefined) p.description = i.description;
        const { projectId: _x, name: _n, description: _d, ...s } = i;
        Object.assign(p.settings, Object.fromEntries(Object.entries(s).filter(([, v]) => v !== undefined)));
      });
      return json({ name: project.name, description: project.description, settings: project.settings }, 'Settings updated.');
    },
  }),
  defineTool({
    name: 'set_custom_code', title: 'Set custom code', kind: 'write',
    description: 'Set the site-wide custom CSS (appended to css/style.css), custom JavaScript (appended to js/main.js) and extra <head> HTML. Pass only the parts to change; mode "append" adds to the existing code.',
    input: z.object({ projectId, css: z.string().max(200000).optional(), js: z.string().max(200000).optional(), head: z.string().max(50000).optional(), mode: z.enum(['replace', 'append']).optional() }),
    run: async (ctx, i) => {
      const { project } = await mutate(ctx, i.projectId, 'Updated custom code', (p) => {
        for (const k of ['css', 'js', 'head'] as const) {
          if (i[k] === undefined) continue;
          p.customCode[k] = i.mode === 'append' ? `${p.customCode[k] ? p.customCode[k] + '\n' : ''}${i[k]}` : i[k]!;
        }
      });
      return json({ cssLength: project.customCode.css.length, jsLength: project.customCode.js.length, headLength: project.customCode.head.length }, 'Custom code saved.');
    },
  }),
  defineTool({
    name: 'generate_website', title: 'Generate website', kind: 'write',
    description: 'Generate a complete multi-page website from a description (industry is detected: trades, restaurant, health, fitness, professional services, real estate, salon, portfolio, agency, software, shop, gaming). Without projectId a NEW project is created. With projectId and replace: true the project’s pages are replaced (DESTRUCTIVE: needs delete permission and confirm: true). Afterwards refine copy with update_element.',
    input: z.object({ prompt: z.string().min(3), name: z.string().optional(), style: z.string().optional().describe('e.g. "premium dark", "playful", "minimal"'), pages: z.array(z.string()).optional(), projectId: z.string().optional(), replace: z.boolean().optional(), confirm }),
    run: async (ctx, i) => {
      const generated = generateSite({ prompt: i.prompt, name: i.name, style: i.style, pages: i.pages });
      if (!i.projectId) {
        requireScope(ctx, 'write');
        if (ctx.auth.projects !== '*') throw new StoreError('This token is limited to specific projects and cannot create new ones.', 403);
        const created = ctx.store.createProject(generated, 'create', `Generated by ${ctx.source === 'mcp' ? 'Claude (MCP)' : 'AI'}: ${i.prompt.slice(0, 80)}`);
        ctx.store.audit({ tokenName: ctx.auth.name, projectId: created.id, tool: 'generate_website', summary: `Created "${created.name}"`, ok: true });
        return json(projectOverview(created, ctx.baseUrl), `Created new project "${created.name}" with ${created.pages.length} pages. Editor: ${ctx.baseUrl}/editor/${created.id}`);
      }
      if (!i.replace) throw new ops.OpError('To regenerate an existing project set replace: true (destructive), or omit projectId to create a new project.');
      requireScope(ctx, 'delete');
      const current = load(ctx, i.projectId);
      if (!i.confirm) return { text: `Confirmation required: this would replace all ${current.pages.length} pages of "${current.name}" with a generated ${generated.pages.length}-page site (theme included). A version is saved first. Ask the user, then call again with confirm: true.` };
      const { project } = await mutate(ctx, i.projectId, `Regenerated website: ${i.prompt.slice(0, 60)}`, (p) => {
        p.pages.splice(0, p.pages.length);
        p.theme = generated.theme;
        p.settings.siteName = generated.settings.siteName;
        p.navigation = { mode: 'auto', items: [] };
        applyGeneratedPages(p, detectIndustry(`${i.prompt} ${i.style || ''}`), generated.settings.siteName, i.pages?.length ? i.pages : generated.pages.map((x) => x.name));
      });
      return json(projectOverview(project, ctx.baseUrl), 'Website regenerated.');
    },
  }),
  defineTool({
    name: 'inspect_website', title: 'Inspect website', kind: 'read',
    description: 'Run quality checks (SEO titles/descriptions, alt text, heading structure, broken page/anchor links, empty elements, low contrast, forms without destination, orphan pages) and return issues with element ids. Set autoFix: true (requires write) to fix the automatically fixable ones.',
    input: z.object({ projectId, pageId: z.string().optional(), autoFix: z.boolean().optional() }),
    run: async (ctx, i) => {
      const p = load(ctx, i.projectId);
      const assets = ctx.store.listAssets(i.projectId);
      const page = i.pageId ? ops.getPage(p, i.pageId) : undefined;
      const issues = inspectProject(p, { assets, pageId: page?.id });
      if (i.autoFix) {
        requireScope(ctx, 'write');
        const { result } = await mutate(ctx, i.projectId, 'Auto-fixed issues', (draft) => autoFix(draft, inspectProject(draft, { assets, pageId: page?.id }).filter((x) => x.fixable)));
        const after = inspectProject(load(ctx, i.projectId), { assets, pageId: page?.id });
        return json({ fixed: result, remaining: after }, `Fixed ${result.length} issue(s); ${after.length} remain.`);
      }
      const summary = { errors: issues.filter((x) => x.severity === 'error').length, warnings: issues.filter((x) => x.severity === 'warning').length, info: issues.filter((x) => x.severity === 'info').length };
      return json({ summary, issues, structure: p.pages.filter((pg) => !page || pg.id === page.id).map((pg) => ({ page: pg.name, id: pg.id, outline: pageOutline(pg, { maxDepth: 2 }) })) });
    },
  }),
  defineTool({
    name: 'get_project_files', title: 'Get generated files', kind: 'read',
    description: 'See the static files the export produces. Without path: list every file (HTML pages, css/style.css, css/responsive.css, js/main.js, js/navigation.js, assets, README.txt) with sizes. With path: return that text file’s content (e.g. "index.html" or "css/style.css").',
    input: z.object({ projectId, path: z.string().optional() }),
    run: (ctx, i) => {
      const p = load(ctx, i.projectId);
      const site = buildSite(p, { mode: 'export', assets: ctx.store.listAssets(i.projectId) });
      const wanted = i.path;
      if (wanted) {
        const f = site.files.find((x) => x.path === wanted.replace(/^\.?\//, ''));
        if (!f) throw new ops.OpError(`No file "${wanted}". Files: ${site.files.map((x) => x.path).join(', ')}`);
        if (f.content == null) return { text: `${f.path} is a binary asset (${f.assetId ? 'uploaded file' : f.url}).` };
        return { text: f.content };
      }
      return json(site.files.map((f) => ({ path: f.path, size: f.content?.length, kind: f.content != null ? 'generated' : f.assetId ? 'uploaded asset' : 'remote image' })));
    },
  }),
  defineTool({
    name: 'export_website', title: 'Export website ZIP', kind: 'export',
    description: 'Build the deployable ZIP (HTML/CSS/JS + assets + README) on the server. Returns a download URL and the saved file path. Remote images and Google Fonts are bundled when reachable.',
    input: z.object({ projectId, bundleRemoteImages: z.boolean().optional(), bundleFonts: z.boolean().optional() }),
    run: async (ctx, i) => {
      const p = load(ctx, i.projectId);
      const result = await exportProjectZip(ctx.store, p, { bundleRemoteImages: i.bundleRemoteImages, bundleFonts: i.bundleFonts });
      return json({ fileName: result.fileName, path: result.path, downloadUrl: `${ctx.baseUrl}/api/exports/${encodeURIComponent(result.fileName)}`, sizeBytes: result.size, files: result.files.length, warnings: result.warnings }, `Exported ${result.files.length} files (${Math.round(result.size / 1024)} KB).`);
    },
  }),
  defineTool({
    name: 'list_assets', title: 'List assets', kind: 'read',
    description: 'List uploaded images, logos, videos and files. Use "asset:<id>" as an image src or video url in element props.',
    input: z.object({ projectId }),
    run: (ctx, i) => {
      load(ctx, i.projectId);
      return json(ctx.store.listAssets(i.projectId).map((a) => ({ id: a.id, ref: `asset:${a.id}`, name: a.name, folder: a.folder, kind: a.kind, mime: a.mime, size: a.size, width: a.width, height: a.height })));
    },
  }),
  defineTool({
    name: 'list_versions', title: 'List versions', kind: 'read',
    description: 'List saved versions (newest first) with labels showing who/what made each change.',
    input: z.object({ projectId, limit: z.number().int().min(1).max(200).optional() }),
    run: (ctx, i) => {
      load(ctx, i.projectId);
      return json(ctx.store.listVersions(i.projectId, i.limit || 30));
    },
  }),
  defineTool({
    name: 'restore_version', title: 'Restore version', kind: 'destructive',
    description: 'Roll the project back to a saved version (the current state is saved first, so this is itself undoable). Requires delete permission and confirm: true after the user approves.',
    input: z.object({ projectId, versionId: z.string(), confirm }),
    run: (ctx, i) => {
      load(ctx, i.projectId);
      const v = ctx.store.listVersions(i.projectId, 1000).find((x) => x.id === i.versionId);
      if (!v) throw new ops.OpError('Version not found. Use list_versions.');
      if (!i.confirm) return { text: `Confirmation required: this would restore "${v.label}" from ${v.createdAt}, replacing the current content (which is saved as a version first). Call again with confirm: true once the user agrees.` };
      const p = ctx.store.restoreVersion(i.projectId, i.versionId);
      return { text: `Restored "${v.label}". Project is now at revision ${p.revision}.` };
    },
  }),
  defineTool({
    name: 'undo_last_change', title: 'Undo last change', kind: 'destructive',
    description: 'Revert the most recent saved change by restoring the version before it. Requires delete permission and confirm: true.',
    input: z.object({ projectId, confirm }),
    run: (ctx, i) => {
      load(ctx, i.projectId);
      const versions = ctx.store.listVersions(i.projectId, 50);
      const current = ctx.store.getProject(i.projectId);
      const target = versions.find((v) => v.revision < current.revision);
      if (!target) throw new ops.OpError('Nothing to undo.');
      if (!i.confirm) return { text: `Confirmation required: this would revert to "${target.label}" (revision ${target.revision}). Call again with confirm: true.` };
      ctx.store.restoreVersion(i.projectId, target.id);
      return { text: `Reverted to "${target.label}".` };
    },
  }),
];

function countNodes(nodes: any[]): number {
  let c = 0;
  walkNodes(nodes, () => c++);
  return c;
}

export const TOOL_MAP = new Map(TOOLS.map((t) => [t.name, t]));

const KIND_SCOPE: Record<ToolKind, TokenScope> = { read: 'read', write: 'write', destructive: 'delete', export: 'export' };

/** Validate input, check permissions, run, audit. Never throws: errors become isError results. */
export async function runTool(ctx: ToolContext, name: string, rawArgs: unknown): Promise<ToolResult> {
  const tool = TOOL_MAP.get(name);
  if (!tool) return { text: `Unknown tool "${name}".`, isError: true };
  const parsed = tool.input.safeParse(rawArgs ?? {});
  const projectRef = (rawArgs as any)?.projectId as string | undefined;
  if (!parsed.success) {
    const msg = parsed.error.issues.map((i) => `${i.path.join('.') || 'input'}: ${i.message}`).join('; ');
    return { text: `Invalid arguments for ${name}: ${msg}`, isError: true };
  }
  try {
    requireScope(ctx, KIND_SCOPE[tool.kind]);
    if (tool.kind === 'destructive' && !ctx.auth.scopes.includes('write')) requireScope(ctx, 'write');
    const result = await tool.run(ctx, parsed.data);
    if (tool.kind !== 'read' && !ctx.working) ctx.store.audit({ tokenName: ctx.auth.name, projectId: projectRef, tool: name, summary: result.text.split('\n')[0], ok: !result.isError });
    return result;
  } catch (err) {
    const e = err as Error;
    const message = e instanceof ops.OpError || e instanceof StoreError ? e.message : `Internal error: ${e.message}`;
    if (!ctx.working) ctx.store.audit({ tokenName: ctx.auth.name, projectId: projectRef, tool: name, summary: `Failed: ${message}`, ok: false });
    return { text: message, isError: true };
  }
}

/** JSON Schema for each tool (MCP tools/list and Claude API tool definitions). */
export function toolJsonSchemas(filter?: (t: ToolDef) => boolean) {
  return TOOLS.filter((t) => !filter || filter(t)).map((t) => {
    const schema = z.toJSONSchema(t.input, { target: 'draft-7', unrepresentable: 'any' }) as Record<string, any>;
    delete schema.$schema;
    return {
      name: t.name,
      title: t.title,
      description: t.description,
      kind: t.kind,
      inputSchema: schema,
      annotations: { title: t.title, readOnlyHint: t.kind === 'read', destructiveHint: t.kind === 'destructive', idempotentHint: t.kind === 'read', openWorldHint: false },
    };
  });
}

export function summarizeForPrompt(project: Project): string {
  return project.pages.map((p) => `Page "${p.name}" [${p.id}]${p.isHome ? ' (home)' : ''}:\n${pageOutline(p, { maxDepth: 2 })}`).join('\n\n');
}

export function plainText(html: string): string {
  return stripTags(html);
}

void COMPONENTS;
