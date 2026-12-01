/**
 * Project operations. These functions MUTATE the project passed in, so they
 * work both on Immer drafts (editor) and on plain cloned objects (server,
 * AI assistant, MCP tools). Every operation validates its input and throws
 * OpError with a human-readable message on failure.
 */
import type { Breakpoint, ElementNode, NavItem, NodeStyles, Page, Project, StyleMap, StyleState, Theme } from './types';
import { COMPONENTS, canContain, cloneWithNewIds, createNode, instantiate, type NodeSeed } from './components';
import { cleanStyleMap } from './styles';
import { DEFAULT_THEME } from './theme';
import { deepClone, nowIso, sanitizeRichText, setPath, slugify, uid } from './util';

export class OpError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'OpError';
  }
}

// ---------------------------------------------------------------------------
// Lookup
// ---------------------------------------------------------------------------

export interface NodeLocation {
  page: Page;
  node: ElementNode;
  parent: ElementNode | null;
  /** The array that contains the node (page.elements or parent.children). */
  siblings: ElementNode[];
  index: number;
  path: ElementNode[];
}

export function getPage(project: Project, pageRef: string | undefined | null): Page {
  if (!pageRef) {
    const home = project.pages.find((p) => p.isHome) || project.pages[0];
    if (!home) throw new OpError('Project has no pages');
    return home;
  }
  const ref = String(pageRef).toLowerCase();
  const page = project.pages.find((p) => p.id === pageRef) || project.pages.find((p) => p.slug === ref || p.name.toLowerCase() === ref || (ref === 'home' && p.isHome) || (ref === 'index' && p.isHome));
  if (!page) throw new OpError(`Page "${pageRef}" not found. Available pages: ${project.pages.map((p) => `${p.name} (${p.id})`).join(', ')}`);
  return page;
}

export function findNodeIn(elements: ElementNode[], id: string, page?: Page): NodeLocation | null {
  const search = (list: ElementNode[], parent: ElementNode | null, path: ElementNode[]): NodeLocation | null => {
    for (let i = 0; i < list.length; i++) {
      const node = list[i];
      if (node.id === id) return { page: page!, node, parent, siblings: list, index: i, path: [...path, node] };
      if (node.children?.length) {
        const r = search(node.children, node, [...path, node]);
        if (r) return r;
      }
    }
    return null;
  };
  return search(elements, null, []);
}

export function findNode(project: Project, id: string, pageRef?: string | null): NodeLocation | null {
  const pages = pageRef ? [getPage(project, pageRef)] : project.pages;
  for (const page of pages) {
    const r = findNodeIn(page.elements, id, page);
    if (r) return { ...r, page };
  }
  return null;
}

export function requireNode(project: Project, id: string, pageRef?: string | null): NodeLocation {
  const loc = findNode(project, id, pageRef);
  if (!loc) throw new OpError(`Element "${id}" not found${pageRef ? ` on page "${pageRef}"` : ''}. Use get_page_content to list element ids.`);
  return loc;
}

// ---------------------------------------------------------------------------
// Pages
// ---------------------------------------------------------------------------

export function uniqueSlug(project: Project, base: string, exceptId?: string): string {
  let slug = slugify(base);
  if (slug === 'index') slug = 'home-page';
  const taken = new Set(project.pages.filter((p) => p.id !== exceptId).map((p) => p.slug));
  if (!taken.has(slug)) return slug;
  let i = 2;
  while (taken.has(`${slug}-${i}`)) i++;
  return `${slug}-${i}`;
}

export function createPageObject(project: Project, name: string, opts: { slug?: string; elements?: ElementNode[]; showInNav?: boolean; seo?: Partial<Page['seo']> } = {}): Page {
  return {
    id: uid(),
    name: name.trim() || 'Untitled',
    slug: uniqueSlug(project, opts.slug || name),
    isHome: false,
    showInNav: opts.showInNav ?? true,
    seo: { title: opts.seo?.title || '', description: opts.seo?.description || '' },
    elements: opts.elements || [],
  };
}

/** Copy the home page's navbar and footer so new pages share the site chrome. */
export function sharedChrome(project: Project): { header: ElementNode[]; footer: ElementNode[] } {
  const home = project.pages.find((p) => p.isHome) || project.pages[0];
  if (!home) return { header: [], footer: [] };
  const header = home.elements.filter((e) => e.type === 'navbar').slice(0, 1).map(cloneWithNewIds);
  const footer = home.elements.filter((e) => e.type === 'footer').slice(-1).map(cloneWithNewIds);
  return { header, footer };
}

export function addPage(project: Project, input: { name: string; slug?: string; elements?: ElementNode[]; includeChrome?: boolean; index?: number; showInNav?: boolean; seo?: Partial<Page['seo']> }): Page {
  if (!input.name?.trim()) throw new OpError('Page name is required');
  if (project.pages.length >= 100) throw new OpError('A project can have at most 100 pages');
  let elements = input.elements || [];
  if (input.includeChrome !== false) {
    const { header, footer } = sharedChrome(project);
    const hasNav = elements.some((e) => e.type === 'navbar');
    const hasFooter = elements.some((e) => e.type === 'footer');
    elements = [...(hasNav ? [] : header), ...elements, ...(hasFooter ? [] : footer)];
  }
  const page = createPageObject(project, input.name, { slug: input.slug, elements, showInNav: input.showInNav, seo: input.seo });
  if (!project.pages.length) page.isHome = true;
  const idx = input.index == null ? project.pages.length : Math.max(0, Math.min(project.pages.length, input.index));
  project.pages.splice(idx, 0, page);
  return page;
}

export function deletePage(project: Project, pageRef: string): Page {
  const page = getPage(project, pageRef);
  if (project.pages.length <= 1) throw new OpError('A site needs at least one page');
  project.pages.splice(project.pages.indexOf(page), 1);
  if (page.isHome) project.pages[0].isHome = true;
  // remove custom nav items pointing at it
  project.navigation.items = project.navigation.items.filter((it) => !(it.link?.type === 'page' && it.link.pageId === page.id));
  return page;
}

export function duplicatePage(project: Project, pageRef: string): Page {
  const src = getPage(project, pageRef);
  const copy: Page = {
    ...deepClone(src),
    id: uid(),
    name: `${src.name} copy`,
    slug: uniqueSlug(project, `${src.slug}-copy`),
    isHome: false,
    elements: src.elements.map(cloneWithNewIds),
  };
  project.pages.splice(project.pages.indexOf(src) + 1, 0, copy);
  return copy;
}

export function updatePage(project: Project, pageRef: string, changes: { name?: string; slug?: string; showInNav?: boolean; isHome?: boolean; seo?: Partial<Page['seo']> }): Page {
  const page = getPage(project, pageRef);
  if (changes.name !== undefined) {
    if (!changes.name.trim()) throw new OpError('Page name cannot be empty');
    page.name = changes.name.trim().slice(0, 80);
  }
  if (changes.slug !== undefined) page.slug = uniqueSlug(project, changes.slug, page.id);
  if (changes.showInNav !== undefined) page.showInNav = !!changes.showInNav;
  if (changes.seo) page.seo = { ...page.seo, ...changes.seo };
  if (changes.isHome) setHomePage(project, page.id);
  return page;
}

export function setHomePage(project: Project, pageRef: string): void {
  const page = getPage(project, pageRef);
  project.pages.forEach((p) => (p.isHome = p.id === page.id));
}

export function reorderPages(project: Project, orderedIds: string[]): void {
  const byId = new Map(project.pages.map((p) => [p.id, p]));
  const next: Page[] = [];
  for (const id of orderedIds) {
    const p = byId.get(id);
    if (p) {
      next.push(p);
      byId.delete(id);
    }
  }
  next.push(...byId.values());
  project.pages.splice(0, project.pages.length, ...next);
}

export function movePage(project: Project, pageRef: string, toIndex: number): void {
  const page = getPage(project, pageRef);
  const from = project.pages.indexOf(page);
  project.pages.splice(from, 1);
  project.pages.splice(Math.max(0, Math.min(project.pages.length, toIndex)), 0, page);
}

// ---------------------------------------------------------------------------
// Elements
// ---------------------------------------------------------------------------

export interface InsertTarget {
  pageId: string;
  /** Parent element id; null/undefined = page root. */
  parentId?: string | null;
  /** Insert position within parent; omitted = end. */
  index?: number;
}

function childList(project: Project, target: InsertTarget): { list: ElementNode[]; parentType: string | null; page: Page } {
  const page = getPage(project, target.pageId);
  if (!target.parentId) return { list: page.elements, parentType: null, page };
  const loc = findNodeIn(page.elements, target.parentId, page);
  if (!loc) throw new OpError(`Parent element "${target.parentId}" not found on page "${page.name}"`);
  const def = COMPONENTS[loc.node.type];
  if (!def?.container) throw new OpError(`"${loc.node.type}" (${loc.node.id}) cannot contain other elements. Containers: section, container, columns→column, grid, card.`);
  loc.node.children ||= [];
  return { list: loc.node.children, parentType: loc.node.type, page };
}

/** Insert an existing node object. Non-section elements dropped at page level are wrapped in a new section. */
export function insertNode(project: Project, target: InsertTarget, node: ElementNode): { node: ElementNode; wrappedIn?: ElementNode } {
  validateNodeTree(node);
  const { list, parentType } = childList(project, target);
  let toInsert = node;
  let wrappedIn: ElementNode | undefined;
  if (parentType === null && !COMPONENTS[node.type]?.sectionLike) {
    if (node.type === 'column') throw new OpError('A column can only be placed inside a Columns element');
    wrappedIn = createNode('section');
    wrappedIn.children = [node];
    toInsert = wrappedIn;
  } else if (!canContain(parentType, node.type)) {
    throw new OpError(`"${node.type}" cannot be placed inside "${parentType}".`);
  }
  const idx = target.index == null || target.index < 0 ? list.length : Math.min(target.index, list.length);
  list.splice(idx, 0, toInsert);
  return { node, wrappedIn };
}

/** Create and insert a component by type. */
export function addElement(project: Project, target: InsertTarget, type: string, overrides: { props?: Record<string, any>; styles?: NodeStyles; children?: NodeSeed[]; name?: string } = {}): { node: ElementNode; wrappedIn?: ElementNode } {
  if (!COMPONENTS[type]) throw new OpError(`Unknown component type "${type}". Valid types: ${Object.keys(COMPONENTS).join(', ')}`);
  const node = createNode(type, { props: sanitizeProps(type, overrides.props || {}), styles: cleanNodeStyles(overrides.styles) });
  if (overrides.children) {
    if (!COMPONENTS[type].container) throw new OpError(`"${type}" does not accept children`);
    node.children = overrides.children.map((s) => instantiate(validateSeed(s)));
  }
  if (overrides.name) node.name = overrides.name;
  return insertNode(project, target, node);
}

export function removeNode(project: Project, id: string): ElementNode {
  const loc = requireNode(project, id);
  loc.siblings.splice(loc.index, 1);
  return loc.node;
}

export function duplicateNode(project: Project, id: string): ElementNode {
  const loc = requireNode(project, id);
  const copy = cloneWithNewIds(loc.node);
  loc.siblings.splice(loc.index + 1, 0, copy);
  return copy;
}

function isDescendant(node: ElementNode, id: string): boolean {
  return !!node.children?.some((c) => c.id === id || isDescendant(c, id));
}

/** Move a node to a new parent/index (can cross pages). */
export function moveNode(project: Project, id: string, target: InsertTarget): ElementNode {
  const loc = requireNode(project, id);
  if (target.parentId === id || (target.parentId && isDescendant(loc.node, target.parentId))) throw new OpError('Cannot move an element inside itself');
  const { list, parentType } = childList(project, target);
  if (parentType === null) {
    if (!COMPONENTS[loc.node.type]?.sectionLike) throw new OpError(`Only sections, navigation bars and footers can sit at page level; "${loc.node.type}" must go inside a section`);
  } else if (!canContain(parentType, loc.node.type)) throw new OpError(`"${loc.node.type}" cannot be placed inside "${parentType}"`);
  let idx = target.index == null || target.index < 0 ? list.length : target.index;
  // Adjust index when moving within the same list past the original position.
  if (list === loc.siblings && idx > loc.index) idx -= 1;
  loc.siblings.splice(loc.index, 1);
  list.splice(Math.min(idx, list.length), 0, loc.node);
  return loc.node;
}

/** Move up/down within the same parent. */
export function shiftNode(project: Project, id: string, delta: number): boolean {
  const loc = requireNode(project, id);
  const to = loc.index + delta;
  if (to < 0 || to >= loc.siblings.length) return false;
  loc.siblings.splice(loc.index, 1);
  loc.siblings.splice(to, 0, loc.node);
  return true;
}

const RICH_KEYS = new Set(['text']);

/** Sanitize a props object for a component type. */
export function sanitizeProps(type: string, props: Record<string, any>): Record<string, any> {
  const out: Record<string, any> = {};
  for (const [k, v] of Object.entries(props || {})) {
    if (k.startsWith('_')) continue;
    if (RICH_KEYS.has(k) && typeof v === 'string' && ['heading', 'text', 'button'].includes(type)) out[k] = sanitizeRichText(v);
    else out[k] = v;
  }
  if (type === 'heading' && out.level && !/^h[1-6]$/.test(out.level)) throw new OpError('Heading level must be h1–h6');
  if (type === 'html' && typeof out.html === 'string' && out.html.length > 200_000) throw new OpError('Custom HTML is too large (max 200 KB)');
  return out;
}

/** Merge props into a node (shallow), or set a nested path like "plans.1.price". */
export function updateProps(project: Project, id: string, props: Record<string, any>, opts: { replace?: boolean } = {}): ElementNode {
  const loc = requireNode(project, id);
  const clean = sanitizeProps(loc.node.type, props);
  if (opts.replace) loc.node.props = clean;
  else {
    for (const [k, v] of Object.entries(clean)) {
      if (k.includes('.')) setPath(loc.node.props, k, typeof v === 'string' && k.endsWith('.text') ? sanitizeRichText(v) : v);
      else loc.node.props[k] = v;
    }
  }
  return loc.node;
}

export function cleanNodeStyles(styles: NodeStyles | undefined): NodeStyles {
  const out: NodeStyles = {};
  if (!styles) return out;
  for (const key of ['desktop', 'tablet', 'mobile', 'hover'] as const) {
    if (!styles[key]) continue;
    const { styles: clean, rejected } = cleanStyleMap(styles[key] as Record<string, unknown>);
    if (rejected.length) throw new OpError(`Invalid styles (${key}): ${rejected.join(', ')}`);
    if (Object.keys(clean).length) out[key] = clean;
  }
  return out;
}

/**
 * Update styles for one state (breakpoint or hover). Values of null/'' remove a property.
 * mode "merge" (default) keeps other properties; "replace" replaces the whole map.
 */
export function updateStyles(project: Project, id: string, state: StyleState, styles: Record<string, string | number | null>, mode: 'merge' | 'replace' = 'merge'): ElementNode {
  const loc = requireNode(project, id);
  const removals = Object.entries(styles).filter(([, v]) => v === null || v === '').map(([k]) => k);
  const { styles: clean, rejected } = cleanStyleMap(styles as Record<string, unknown>);
  if (rejected.length) throw new OpError(`Invalid styles: ${rejected.join(', ')}`);
  const current: StyleMap = mode === 'replace' ? {} : { ...(loc.node.styles[state] || {}) };
  for (const r of removals) delete current[r.includes('-') && !r.startsWith('--') ? r.replace(/-([a-z])/g, (_, c) => c.toUpperCase()) : r];
  Object.assign(current, clean);
  if (Object.keys(current).length) loc.node.styles[state] = current;
  else delete loc.node.styles[state];
  return loc.node;
}

export function setNodeMeta(project: Project, id: string, meta: { name?: string; anchor?: string; className?: string; animation?: ElementNode['animation']; hidden?: Partial<Record<Breakpoint, boolean>> }): ElementNode {
  const loc = requireNode(project, id);
  const n = loc.node;
  if (meta.name !== undefined) n.name = meta.name || undefined;
  if (meta.anchor !== undefined) {
    const a = slugify(meta.anchor || '');
    n.anchor = meta.anchor ? a : undefined;
  }
  if (meta.className !== undefined) {
    if (meta.className && !/^[\w\s-]*$/.test(meta.className)) throw new OpError('Class names may only contain letters, numbers, dashes and underscores');
    n.className = meta.className || undefined;
  }
  if (meta.animation !== undefined) n.animation = meta.animation === 'none' ? undefined : meta.animation;
  if (meta.hidden !== undefined) {
    n.hidden = { ...(n.hidden || {}), ...meta.hidden };
    if (!Object.values(n.hidden).some(Boolean)) delete n.hidden;
  }
  return n;
}

// ---------------------------------------------------------------------------
// Theme, navigation, settings
// ---------------------------------------------------------------------------

export function updateTheme(project: Project, changes: Partial<Omit<Theme, 'colors' | 'fonts'>> & { colors?: Partial<Theme['colors']>; fonts?: Partial<Theme['fonts']> }): Theme {
  const t = project.theme;
  if (changes.colors) {
    for (const [k, v] of Object.entries(changes.colors)) {
      if (!(k in t.colors)) throw new OpError(`Unknown theme color "${k}". Valid: ${Object.keys(t.colors).join(', ')}`);
      if (typeof v !== 'string' || !/^(#[0-9a-f]{3,8}|rgba?\([^)]*\)|hsla?\([^)]*\)|[a-z]+)$/i.test(v.trim())) throw new OpError(`Invalid color for ${k}: ${v}`);
      (t.colors as any)[k] = v.trim();
    }
  }
  if (changes.fonts) Object.assign(t.fonts, changes.fonts);
  for (const key of ['radius', 'maxWidth', 'baseFontSize', 'headingWeight'] as const) {
    if (changes[key] !== undefined) {
      const v = Number(changes[key]);
      if (!isFinite(v)) throw new OpError(`${key} must be a number`);
      (t as any)[key] = v;
    }
  }
  if (changes.buttonShape) t.buttonShape = changes.buttonShape;
  if (changes.headingTransform) t.headingTransform = changes.headingTransform;
  if (changes.headingLetterSpacing !== undefined) t.headingLetterSpacing = changes.headingLetterSpacing;
  return t;
}

export function setNavigation(project: Project, nav: { mode?: 'auto' | 'custom'; items?: Omit<NavItem, 'id'>[] & { id?: string }[] }): void {
  if (nav.mode) project.navigation.mode = nav.mode;
  if (nav.items) {
    project.navigation.items = nav.items.map((it: any) => ({ id: it.id || uid(), label: String(it.label || 'Link').slice(0, 60), link: it.link || { type: 'none' } }));
  }
}

/** Snapshot of the auto menu, used when switching navigation to custom mode. */
export function navItemsFromPages(project: Project): NavItem[] {
  return project.pages.filter((p) => p.showInNav).map((p) => ({ id: uid(), label: p.name, link: { type: 'page', pageId: p.id } }));
}

// ---------------------------------------------------------------------------
// Validation
// ---------------------------------------------------------------------------

const MAX_DEPTH = 24;

function validateSeed(seed: NodeSeed): NodeSeed {
  if (!seed || typeof seed !== 'object' || !COMPONENTS[seed.type]) throw new OpError(`Unknown component type "${seed?.type}"`);
  seed.props = sanitizeProps(seed.type, seed.props || {});
  seed.styles = cleanNodeStyles(seed.styles);
  seed.children?.forEach(validateSeed);
  return seed;
}

export function validateNodeTree(node: ElementNode, depth = 0, seen = new Set<string>()): void {
  if (depth > MAX_DEPTH) throw new OpError('Element tree is nested too deeply');
  if (!node || typeof node !== 'object') throw new OpError('Invalid element');
  if (!node.id || typeof node.id !== 'string') throw new OpError('Element is missing an id');
  if (seen.has(node.id)) throw new OpError(`Duplicate element id "${node.id}"`);
  seen.add(node.id);
  if (!COMPONENTS[node.type]) throw new OpError(`Unknown component type "${node.type}"`);
  if (typeof node.props !== 'object' || node.props === null) node.props = {};
  if (typeof node.styles !== 'object' || node.styles === null) node.styles = {};
  for (const child of node.children || []) {
    if (!canContain(node.type, child.type)) throw new OpError(`"${child.type}" cannot be inside "${node.type}"`);
    validateNodeTree(child, depth + 1, seen);
  }
}

/** Validate an entire project. Returns a list of problems (empty = valid). */
export function validateProject(project: Project): string[] {
  const problems: string[] = [];
  if (!project || typeof project !== 'object') return ['Project is not an object'];
  if (!Array.isArray(project.pages) || !project.pages.length) problems.push('Project must have at least one page');
  const homes = (project.pages || []).filter((p) => p.isHome);
  if (homes.length !== 1) problems.push(`Project must have exactly one home page (found ${homes.length})`);
  const slugs = new Set<string>();
  const ids = new Set<string>();
  for (const page of project.pages || []) {
    if (!page.id || !page.name) problems.push('Every page needs an id and a name');
    if (slugs.has(page.slug)) problems.push(`Duplicate page slug "${page.slug}"`);
    slugs.add(page.slug);
    if (!/^[a-z0-9-]+$/.test(page.slug)) problems.push(`Invalid page slug "${page.slug}"`);
    for (const el of page.elements || []) {
      try {
        validateNodeTree(el, 0, ids);
        if (!COMPONENTS[el.type]?.sectionLike) problems.push(`Page "${page.name}": "${el.type}" (${el.id}) must be inside a section`);
      } catch (e) {
        problems.push(`Page "${page.name}": ${(e as Error).message}`);
      }
    }
  }
  if (!project.theme?.colors) problems.push('Theme is missing');
  return problems;
}

/** Fill in missing fields on an older or partial project document. */
export function normalizeProject(input: Partial<Project> & { id: string; name: string }): Project {
  const p = input as Project;
  p.theme = { ...deepClone(DEFAULT_THEME), ...(p.theme || {}), colors: { ...DEFAULT_THEME.colors, ...(p.theme?.colors || {}) }, fonts: { ...DEFAULT_THEME.fonts, ...(p.theme?.fonts || {}) } };
  p.pages = (p.pages || []).map((pg) => ({ showInNav: true, isHome: false, seo: { title: '', description: '' }, elements: [], ...(pg as Partial<Page>), slug: pg.slug || slugify(pg.name) }) as Page);
  if (p.pages.length && !p.pages.some((pg) => pg.isHome)) p.pages[0].isHome = true;
  p.navigation = p.navigation || { mode: 'auto', items: [] };
  p.settings = { siteName: p.name, language: 'en', currency: 'USD', ...((p.settings || {}) as Partial<Project['settings']>) };
  p.customCode = { css: '', js: '', head: '', ...((p.customCode || {}) as Partial<Project['customCode']>) };
  p.createdAt ||= nowIso();
  p.updatedAt ||= nowIso();
  p.revision ||= 0;
  return p;
}

/** Create a blank project with a single home page. */
export function blankProject(name: string): Project {
  const now = nowIso();
  const project: Project = {
    id: uid() + uid(),
    name,
    description: '',
    createdAt: now,
    updatedAt: now,
    revision: 0,
    theme: deepClone(DEFAULT_THEME),
    pages: [],
    navigation: { mode: 'auto', items: [] },
    settings: { siteName: name, language: 'en', currency: 'USD', contactEmail: '' },
    customCode: { css: '', js: '', head: '' },
  };
  const nav = createNode('navbar', { props: { logoText: name, ctaText: '' } });
  const hero = instantiate({
    type: 'section',
    name: 'Hero',
    props: { tag: 'section' },
    styles: { desktop: { paddingTop: '140px', paddingBottom: '140px', alignItems: 'center', textAlign: 'center' }, mobile: { paddingTop: '88px', paddingBottom: '88px' } },
    children: [
      { type: 'heading', props: { text: `Welcome to ${name}`, level: 'h1' }, styles: { desktop: { maxWidth: '820px' } } },
      { type: 'text', props: { text: 'This is your blank canvas. Drag elements from the left panel, or ask the AI assistant to build a page for you.' }, styles: { desktop: { maxWidth: '620px', fontSize: '19px', color: 'var(--c-muted)' } } },
    ],
  });
  const footer = createNode('footer', { props: { logoText: name, copyright: `© {year} ${name}. All rights reserved.` } });
  addPage(project, { name: 'Home', slug: 'home', elements: [nav, hero, footer], includeChrome: false });
  return project;
}
