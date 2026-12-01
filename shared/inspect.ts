/**
 * Website inspection: structure summary and automated checks for
 * accessibility, SEO, broken links and common design problems.
 */
import type { Asset, ElementNode, Page, Project } from './types';
import { COMPONENTS } from './components';
import { normalizeLink } from './render';
import { walkNodes } from './styles';
import { contrastRatio, stripTags, truncate } from './util';
import { resolveThemeColor } from './theme';

export type IssueSeverity = 'error' | 'warning' | 'info';

export interface Issue {
  severity: IssueSeverity;
  code: string;
  message: string;
  pageId?: string;
  pageName?: string;
  elementId?: string;
  fixable?: boolean;
}

function nodeLabel(n: ElementNode): string {
  const text = stripTags(n.props?.text || n.props?.logoText || n.name || '');
  return `${COMPONENTS[n.type]?.label || n.type}${text ? ` “${truncate(text, 40)}”` : ''}`;
}

function linkTargets(n: ElementNode): unknown[] {
  const out: unknown[] = [];
  const visit = (v: any, key?: string) => {
    if (!v || typeof v !== 'object') return;
    if (Array.isArray(v)) return v.forEach((x) => visit(x));
    for (const [k, val] of Object.entries(v)) {
      if (k === 'link' || k === 'ctaLink') out.push(val);
      else if (typeof val === 'object') visit(val, k);
    }
    void key;
  };
  visit(n.props);
  return out;
}

export function inspectProject(project: Project, opts: { assets?: Asset[]; pageId?: string } = {}): Issue[] {
  const issues: Issue[] = [];
  const pageIds = new Set(project.pages.map((p) => p.id));
  const pages = opts.pageId ? project.pages.filter((p) => p.id === opts.pageId || p.slug === opts.pageId) : project.pages;
  const assets = new Map((opts.assets || []).map((a) => [a.id, a]));
  const linkedPageIds = new Set<string>();
  for (const p of project.pages) walkNodes(p.elements, (n) => linkTargets(n).forEach((l) => { const nl = normalizeLink(project, l); if (nl.type === 'page' && nl.pageId) linkedPageIds.add(nl.pageId); }));
  for (const it of project.navigation.items) if (it.link?.type === 'page' && it.link.pageId) linkedPageIds.add(it.link.pageId);

  for (const page of pages) {
    const add = (severity: IssueSeverity, code: string, message: string, elementId?: string, fixable = false) =>
      issues.push({ severity, code, message, pageId: page.id, pageName: page.name, elementId, fixable });

    if (!page.seo.title?.trim()) add('warning', 'seo-title', `Page "${page.name}" has no SEO title. Search engines will use a generic title.`, undefined, true);
    if (!page.seo.description?.trim()) add('warning', 'seo-description', `Page "${page.name}" has no meta description.`, undefined, true);
    else if (page.seo.description.length > 170) add('info', 'seo-description-long', `Meta description on "${page.name}" is ${page.seo.description.length} characters; keep it under 160.`);
    if (!page.elements.length) add('error', 'empty-page', `Page "${page.name}" is empty.`);
    if (!page.elements.some((e) => e.type === 'navbar') && project.pages.length > 1) add('info', 'no-navbar', `Page "${page.name}" has no navigation bar, so visitors can't reach other pages from it.`);
    if (!page.showInNav && !page.isHome && project.navigation.mode === 'auto' && !linkedPageIds.has(page.id)) add('warning', 'orphan-page', `Page "${page.name}" is hidden from the menu and nothing links to it.`);

    let h1 = 0;
    let lastLevel = 0;
    const anchors = new Set<string>();
    walkNodes(page.elements, (n, parent) => {
      const p = n.props || {};
      if (n.anchor) {
        if (anchors.has(n.anchor)) add('warning', 'duplicate-anchor', `Anchor "#${n.anchor}" is used more than once.`, n.id);
        anchors.add(n.anchor);
      }
      if (n.type === 'heading') {
        const level = Number(String(p.level || 'h2').slice(1));
        if (level === 1) h1++;
        if (lastLevel && level > lastLevel + 1) add('info', 'heading-skip', `${nodeLabel(n)} jumps from H${lastLevel} to H${level}; heading levels should not skip.`, n.id);
        lastLevel = level;
      }
      if (['heading', 'text', 'button'].includes(n.type) && !stripTags(p.text)) add('warning', 'empty-text', `${COMPONENTS[n.type].label} has no text.`, n.id);
      if (n.type === 'image') {
        if (!p.src) add('error', 'image-missing', 'Image element has no image selected.', n.id);
        if (!String(p.alt || '').trim()) add('warning', 'alt-missing', 'Image is missing alt text (needed for accessibility and SEO).', n.id, true);
        if (typeof p.src === 'string' && p.src.startsWith('asset:')) {
          const a = assets.get(p.src.slice(6));
          if (opts.assets && !a) add('error', 'asset-missing', 'Image points to an uploaded file that was deleted.', n.id);
          if (a && a.size > 1.5 * 1024 * 1024) add('warning', 'large-image', `Image "${a.name}" is ${(a.size / 1024 / 1024).toFixed(1)} MB; compress it for faster loading.`, n.id);
        }
      }
      if (n.type === 'gallery') (p.images || []).forEach((im: any, i: number) => { if (!String(im.alt || '').trim()) add('warning', 'alt-missing', `Gallery image ${i + 1} is missing alt text.`, n.id, true); });
      if (COMPONENTS[n.type]?.container && !n.children?.length && n.type !== 'spacer') add('warning', 'empty-container', `${COMPONENTS[n.type].label} is empty.`, n.id);
      if (n.type === 'button' && normalizeLink(project, p.link).type === 'none') add('info', 'button-no-link', `${nodeLabel(n)} doesn't link anywhere yet.`, n.id);
      for (const l of linkTargets(n)) {
        const nl = normalizeLink(project, l);
        if (nl.type === 'page' && !pageIds.has(nl.pageId || '')) add('error', 'broken-link', `${nodeLabel(n)} links to a page that no longer exists.`, n.id, true);
        if (nl.type === 'anchor' && nl.anchor && !findAnchor(page, nl.anchor)) add('warning', 'broken-anchor', `${nodeLabel(n)} links to "#${nl.anchor}" but no element on this page has that anchor.`, n.id);
        if (nl.type === 'url' && nl.url && !/^(https?:|mailto:|tel:|#|\/)/i.test(nl.url) && !/\.\w+/.test(nl.url)) add('warning', 'suspicious-url', `${nodeLabel(n)} has an unusual link "${nl.url}".`, n.id);
      }
      if (n.type === 'form' && !p.endpoint && !project.settings.formEndpoint && !project.settings.contactEmail) add('warning', 'form-no-destination', 'Form has no submission endpoint and the site has no contact email, so submissions go nowhere.', n.id);
      if (n.type === 'products' && !project.settings.checkoutUrl && !project.settings.contactEmail && (p.products || []).some((x: any) => !x.buyUrl)) add('info', 'no-checkout', 'Products use the cart, but no checkout URL or contact email is set in site settings.', n.id);
      if (n.type === 'html' && /<script/i.test(String(p.html))) add('info', 'custom-script', 'Custom HTML contains a script; it will run on the exported site.', n.id);
      // contrast: explicit text color vs nearest explicit background
      const color = resolveThemeColor(n.styles?.desktop?.color, project.theme);
      if (color && ['heading', 'text'].includes(n.type)) {
        const bg = resolveThemeColor(nearestBackground(page.elements, n.id) || project.theme.colors.background, project.theme);
        const ratio = bg ? contrastRatio(color, bg) : null;
        const large = n.type === 'heading';
        if (ratio != null && ratio < (large ? 3 : 4.5)) add('warning', 'low-contrast', `${nodeLabel(n)} has low color contrast (${ratio.toFixed(2)}:1).`, n.id);
      }
      void parent;
    });
    if (h1 === 0) add('warning', 'no-h1', `Page "${page.name}" has no H1 heading.`);
    if (h1 > 1) add('info', 'multiple-h1', `Page "${page.name}" has ${h1} H1 headings; usually one is best.`);
  }
  const tc = contrastRatio(project.theme.colors.text, project.theme.colors.background);
  if (tc != null && tc < 4.5) issues.push({ severity: 'warning', code: 'theme-contrast', message: `Theme body text vs background contrast is ${tc.toFixed(2)}:1 (aim for 4.5:1).` });
  const pc = contrastRatio(project.theme.colors.onPrimary, project.theme.colors.primary);
  if (pc != null && pc < 3) issues.push({ severity: 'warning', code: 'button-contrast', message: `Button text on the primary color has low contrast (${pc.toFixed(2)}:1).` });
  if (!project.settings.contactEmail) issues.push({ severity: 'info', code: 'no-contact-email', message: 'No contact email in site settings (used by forms and checkout fallback).' });
  return issues;
}

function findAnchor(page: Page, anchor: string): boolean {
  let found = false;
  walkNodes(page.elements, (n) => {
    if (n.anchor === anchor) found = true;
  });
  return found;
}

function nearestBackground(elements: ElementNode[], id: string): string | undefined {
  let result: string | undefined;
  const visit = (list: ElementNode[], bg: string | undefined): boolean => {
    for (const n of list) {
      const own = n.styles?.desktop?.backgroundColor || (n.styles?.desktop?.backgroundImage ? '#000000' : undefined);
      const next = own || bg;
      if (n.id === id) {
        result = bg;
        return true;
      }
      if (n.children && visit(n.children, next)) return true;
    }
    return false;
  };
  visit(elements, undefined);
  return result;
}

/** Apply automatic fixes for fixable issues. Returns descriptions of what changed. */
export function autoFix(project: Project, issues: Issue[]): string[] {
  const changes: string[] = [];
  const siteName = project.settings.siteName || project.name;
  for (const issue of issues) {
    const page = project.pages.find((p) => p.id === issue.pageId);
    if (issue.code === 'seo-title' && page && !page.seo.title) {
      page.seo.title = page.isHome ? `${siteName}${project.description ? ` — ${truncate(project.description, 50)}` : ''}` : `${page.name} — ${siteName}`;
      changes.push(`Set SEO title for "${page.name}"`);
    }
    if (issue.code === 'seo-description' && page && !page.seo.description) {
      const firstText = findFirstText(page.elements);
      page.seo.description = truncate(firstText || project.description || `${page.name} — ${siteName}`, 155);
      changes.push(`Wrote a meta description for "${page.name}"`);
    }
    if (issue.code === 'alt-missing' && page && issue.elementId) {
      walkNodes(page.elements, (n) => {
        if (n.id !== issue.elementId) return;
        if (n.type === 'image' && !n.props.alt) {
          n.props.alt = guessAlt(n.props.src, page.name, siteName);
          changes.push(`Added alt text "${n.props.alt}"`);
        }
        if (n.type === 'gallery') (n.props.images || []).forEach((im: any, i: number) => { if (!im.alt) { im.alt = `${page.name} image ${i + 1}`; changes.push(`Added alt text to gallery image ${i + 1}`); } });
      });
    }
    if (issue.code === 'broken-link' && page && issue.elementId) {
      walkNodes(page.elements, (n) => {
        if (n.id !== issue.elementId) return;
        for (const key of ['link', 'ctaLink']) {
          const nl = normalizeLink(project, n.props[key]);
          if (nl.type === 'page' && !project.pages.some((p) => p.id === nl.pageId)) {
            n.props[key] = { type: 'none' };
            changes.push(`Removed broken link from ${COMPONENTS[n.type]?.label}`);
          }
        }
      });
    }
  }
  return changes;
}

function findFirstText(elements: ElementNode[]): string {
  let out = '';
  walkNodes(elements, (n) => {
    if (!out && n.type === 'text') {
      const t = stripTags(n.props.text);
      if (t.length > 40) out = t;
    }
  });
  return out;
}

function guessAlt(src: string, pageName: string, siteName: string): string {
  const s = String(src || '');
  const fromName = s.startsWith('asset:') ? '' : s.split('?')[0].split('/').pop()?.replace(/[-_]/g, ' ').replace(/\.[a-z]+$/i, '').replace(/photo \d+ \w+/, '') || '';
  return fromName.trim().length > 3 ? fromName.trim() : `${siteName} — ${pageName}`;
}

/** A compact, readable outline of a page for AI clients and humans. */
export function pageOutline(page: Page, opts: { maxDepth?: number; withStyles?: boolean } = {}): string {
  const lines: string[] = [];
  walkNodes(page.elements, (n, _parent, depth) => {
    if (opts.maxDepth != null && depth > opts.maxDepth) return;
    const p = n.props || {};
    const bits: string[] = [];
    if (n.name) bits.push(`name="${n.name}"`);
    if (p.level) bits.push(p.level);
    const text = stripTags(p.text ?? p.logoText ?? p.title ?? '');
    if (text) bits.push(`"${truncate(text, 70)}"`);
    if (n.type === 'image') bits.push(`src=${truncate(String(p.src || ''), 60)}`);
    if (p.items) bits.push(`${p.items.length} items`);
    if (p.plans) bits.push(`${p.plans.length} plans`);
    if (p.products) bits.push(`${p.products.length} products`);
    if (p.images) bits.push(`${p.images.length} images`);
    if (n.anchor) bits.push(`#${n.anchor}`);
    if (n.hidden) bits.push(`hidden:${Object.keys(n.hidden).filter((k) => (n.hidden as any)[k]).join('/')}`);
    if (opts.withStyles && n.styles?.desktop) bits.push(`styles=${JSON.stringify(n.styles.desktop)}`);
    lines.push(`${'  '.repeat(depth)}- ${n.type} [${n.id}]${bits.length ? ' ' + bits.join(' ') : ''}`);
  });
  return lines.join('\n');
}
