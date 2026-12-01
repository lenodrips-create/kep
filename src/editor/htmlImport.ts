/**
 * HTML <-> element tree synchronisation for the code editor.
 *
 * pageHtmlForEditing() produces clean page markup that keeps a data-kid
 * attribute on every element. importPageHtml() parses edited markup back into
 * elements: known elements keep their identity, styles and settings; edited
 * text, links and images are read back; new tags are mapped to components;
 * anything unrecognised becomes a Custom HTML element so nothing is lost.
 */
import type { ElementNode, Page, Project } from '@shared/types';
import { COMPONENTS, canContain, createNode } from '@shared/components';
import { findNodeIn } from '@shared/ops';
import { renderElements, renderNode, normalizeLink, pageFileName } from '@shared/render';
import { parseDeclarations } from '@shared/styles';
import { deepClone, sanitizeRichText, uid } from '@shared/util';
import { resolveForBrowser } from '../components/SitePreview';
import { assetIdFromUrl } from '../lib/api';

const EDITOR_ATTRS = / data-(ktype|kp|kpage)="[^"]*"| data-kchildren(="")?/g;

export function stripEditorAttrs(html: string, keepKid = true): string {
  let out = html.replace(EDITOR_ATTRS, '');
  if (!keepKid) out = out.replace(/ data-kid="[^"]*"/g, '');
  return out;
}

export function pageHtmlForEditing(project: Project, page: Page): string {
  const html = renderElements(page.elements, { mode: 'editor', project, page, resolveAsset: resolveForBrowser, pageHref: (p) => pageFileName(p) });
  return stripEditorAttrs(html);
}

function unresolve(src: string | null): string {
  if (!src) return '';
  const id = assetIdFromUrl(src);
  return id ? `asset:${id}` : src;
}

const CONTAINERS = new Set(['section', 'container', 'column', 'grid', 'card', 'columns']);
const BLOCK_TAGS = new Set(['section', 'header', 'main', 'footer', 'aside', 'article', 'div', 'nav', 'figure', 'form', 'ul', 'ol', 'table']);

function styleFromAttr(el: Element): ElementNode['styles'] {
  const style = el.getAttribute('style');
  if (!style) return {};
  const { styles } = parseDeclarations(style);
  return Object.keys(styles).length ? { desktop: styles } : {};
}

function rawHtmlNode(el: Element): ElementNode {
  const node = createNode('html', { props: { html: stripEditorAttrs(el.outerHTML, false) } });
  return node;
}

export interface ImportResult {
  elements: ElementNode[];
  kept: number;
  created: number;
  converted: number;
}

export function importPageHtml(project: Project, page: Page, html: string): ImportResult {
  const doc = new DOMParser().parseFromString(`<!doctype html><html><body>${html}</body></html>`, 'text/html');
  const stats = { kept: 0, created: 0, converted: 0 };
  const ctx = { mode: 'editor' as const, project, page, resolveAsset: resolveForBrowser, pageHref: (p: Page) => pageFileName(p) };

  const convert = (el: Element, parentType: string | null): ElementNode | null => {
    const kid = el.getAttribute('data-kid');
    const existing = kid ? findNodeIn(page.elements, kid, page)?.node : null;
    const tag = el.tagName.toLowerCase();
    if (existing) {
      const node: ElementNode = { ...deepClone(existing), children: undefined };
      const type = node.type;
      if (CONTAINERS.has(type)) {
        node.children = convertChildren(el, type);
        if (type === 'container' || type === 'card') {
          const href = el.getAttribute('href');
          if (href !== null) node.props.link = normalizeLink(project, href);
        }
        stats.kept++;
        return node;
      }
      if (type === 'heading') {
        if (/^h[1-6]$/.test(tag)) node.props.level = tag;
        node.props.text = sanitizeRichText(el.innerHTML);
      } else if (type === 'text') {
        node.props.text = sanitizeRichText(el.innerHTML);
      } else if (type === 'button') {
        const span = el.querySelector('span');
        node.props.text = sanitizeRichText((span || el).innerHTML);
        const href = el.getAttribute('href');
        if (href !== null) {
          const rendered = /href="([^"]*)"/.exec(renderNode(existing, ctx))?.[1];
          if (href !== rendered) node.props.link = normalizeLink(project, href);
        }
      } else if (type === 'image') {
        const img = el.querySelector('img');
        if (img) {
          node.props.src = unresolve(img.getAttribute('src'));
          node.props.alt = img.getAttribute('alt') || '';
        }
        const cap = el.querySelector('figcaption');
        node.props.caption = cap ? cap.textContent || '' : '';
      } else {
        // Composite component: keep it if untouched, otherwise preserve the edit as custom HTML.
        const original = normalizeHtml(stripEditorAttrs(renderNode(existing, ctx, 0)));
        const edited = normalizeHtml(el.outerHTML);
        if (original !== edited) {
          stats.converted++;
          return rawHtmlNode(el);
        }
      }
      const inline = styleFromAttr(el);
      if (inline.desktop) node.styles.desktop = { ...(node.styles.desktop || {}), ...inline.desktop };
      stats.kept++;
      return node;
    }

    // New markup → components
    stats.created++;
    let node: ElementNode | null = null;
    if (/^h[1-6]$/.test(tag)) node = createNode('heading', { props: { text: sanitizeRichText(el.innerHTML), level: tag } });
    else if (tag === 'p' || tag === 'blockquote') node = createNode('text', { props: { text: sanitizeRichText(el.innerHTML) } });
    else if (tag === 'img') node = createNode('image', { props: { src: unresolve(el.getAttribute('src')), alt: el.getAttribute('alt') || '', caption: '' }, styles: { desktop: { width: '100%', aspectRatio: 'auto' } } });
    else if ((tag === 'a' && (/btn|button/.test(el.className) || el.getAttribute('role') === 'button')) || tag === 'button') node = createNode('button', { props: { text: sanitizeRichText(el.innerHTML), link: normalizeLink(project, el.getAttribute('href') || ''), icon: 'none' } });
    else if (tag === 'a') node = createNode('text', { props: { text: sanitizeRichText(el.outerHTML) } });
    else if (tag === 'hr') node = createNode('divider');
    else if ((tag === 'ul' || tag === 'ol') && Array.from(el.children).every((c) => c.tagName === 'LI')) node = createNode('list', { props: { items: Array.from(el.children).map((li) => ({ text: (li.textContent || '').trim() })) } });
    else if (tag === 'iframe' && /youtube|vimeo/.test(el.getAttribute('src') || '')) node = createNode('video', { props: { url: el.getAttribute('src') || '' } });
    else if (tag === 'video') node = createNode('video', { props: { url: unresolve(el.getAttribute('src')) } });
    else if (BLOCK_TAGS.has(tag) && tag !== 'form' && tag !== 'table' && tag !== 'ul' && tag !== 'ol' && el.children.length) {
      const type = parentType === null ? 'section' : 'container';
      node = createNode(type);
      if (type === 'section' && ['header', 'main', 'footer', 'aside'].includes(tag)) node.props.tag = tag;
      node.children = convertChildren(el, type);
    } else if (!el.children.length && (el.textContent || '').trim() && ['span', 'div', 'strong', 'em', 'small', 'label'].includes(tag)) {
      node = createNode('text', { props: { text: sanitizeRichText(el.innerHTML) } });
    }
    if (!node) {
      stats.created--;
      stats.converted++;
      return rawHtmlNode(el);
    }
    const inline = styleFromAttr(el);
    if (inline.desktop) node.styles.desktop = { ...(node.styles.desktop || {}), ...inline.desktop };
    const id = el.getAttribute('id');
    if (id) node.anchor = id;
    return node;
  };

  const convertChildren = (el: Element, parentType: string): ElementNode[] => {
    const out: ElementNode[] = [];
    for (const child of Array.from(el.childNodes)) {
      if (child.nodeType === 3) {
        const text = (child.textContent || '').trim();
        if (text) out.push(createNode('text', { props: { text: sanitizeRichText(text) } }));
        continue;
      }
      if (child.nodeType !== 1) continue;
      const n = convert(child as Element, parentType);
      if (n) out.push(fitInto(parentType, n));
    }
    return out;
  };

  const roots: ElementNode[] = [];
  for (const child of Array.from(doc.body.childNodes)) {
    if (child.nodeType === 3) {
      const text = (child.textContent || '').trim();
      if (text) roots.push(wrapSection(createNode('text', { props: { text: sanitizeRichText(text) } })));
      continue;
    }
    if (child.nodeType !== 1) continue;
    const n = convert(child as Element, null);
    if (!n) continue;
    roots.push(COMPONENTS[n.type]?.sectionLike ? n : wrapSection(n));
  }
  return { elements: roots, ...stats };
}

function normalizeHtml(html: string): string {
  const t = document.createElement('template');
  t.innerHTML = html.trim();
  return t.innerHTML.replace(/>\s+</g, '><').replace(/\s+/g, ' ').trim();
}

function wrapSection(node: ElementNode): ElementNode {
  const s = createNode('section');
  s.children = [node.type === 'column' ? { ...node, type: 'container' } : node];
  return s;
}

/** Coerce a child so it is valid inside the given parent. */
function fitInto(parentType: string, node: ElementNode): ElementNode {
  if (canContain(parentType, node.type)) return node;
  if (parentType === 'columns') return { id: uid(), type: 'column', props: {}, styles: {}, children: [fitInto('column', node)] };
  if (node.type === 'column' || node.type === 'section') return { ...node, type: 'container', props: { link: { type: 'none' } } };
  if (COMPONENTS[node.type]?.sectionLike) return { ...node, type: 'container', props: { link: { type: 'none' } }, children: node.children || [] };
  return node;
}
