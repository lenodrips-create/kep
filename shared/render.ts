/**
 * The website renderer. Converts project JSON into HTML strings.
 *
 * The SAME renderer drives the editor canvas (mode "editor", which adds
 * data-k* attributes used for selection/drag/inline editing), the live
 * preview server and the ZIP exporter, so what you see is what you export.
 */
import type { ElementNode, LinkValue, Page, Project } from './types';
import { esc, safeUrl, sanitizeRichText, formatPrice, stripTags } from './util';
import { iconSvg, socialSvg, SOCIAL_NETWORKS } from './icons';
import { registerPartRule } from './styles';

export type RenderMode = 'editor' | 'export' | 'preview';

export interface RenderContext {
  mode: RenderMode;
  project: Project;
  page: Page;
  /** Turn an image/video source (asset:<id>, http URL, data URL) into a usable URL. */
  resolveAsset: (src: string) => string;
  /** Link target for a page. */
  pageHref: (page: Page) => string;
  /** Internal: index of the top-level element being rendered. */
  topIndex?: number;
}

export function pageFileName(page: Page): string {
  return page.isHome ? 'index.html' : `${page.slug}.html`;
}

export const defaultPageHref = (page: Page): string => pageFileName(page);

// ---------------------------------------------------------------------------
// Links
// ---------------------------------------------------------------------------

/** Accept LinkValue objects and loose strings ("about", "#contact", "https://…", "mailto:…"). */
export function normalizeLink(project: Project, link: unknown): LinkValue {
  if (!link) return { type: 'none' };
  if (typeof link === 'object') {
    const l = link as LinkValue;
    return l.type ? l : { type: 'none' };
  }
  const s = String(link).trim();
  if (!s || s === '#') return { type: 'none' };
  if (s.startsWith('#')) return { type: 'anchor', anchor: s.slice(1) };
  if (s.startsWith('mailto:')) return { type: 'email', email: s.slice(7) };
  if (s.startsWith('tel:')) return { type: 'phone', phone: s.slice(4) };
  if (/^[a-z]+:\/\//i.test(s)) return { type: 'url', url: s };
  const [pathPart, anchor] = s.split('#');
  const bare = pathPart.replace(/^\.?\//, '').replace(/\.html?$/, '').toLowerCase();
  const page = project.pages.find((p) => p.slug === bare || p.id === bare || p.name.toLowerCase() === bare || (bare === 'index' && p.isHome) || (bare === '' && p.isHome));
  if (page) return anchor ? { type: 'page', pageId: page.id, anchor } : { type: 'page', pageId: page.id };
  return { type: 'url', url: s };
}

export function linkHref(ctx: RenderContext, link: unknown): string | null {
  const l = normalizeLink(ctx.project, link);
  switch (l.type) {
    case 'page': {
      const p = ctx.project.pages.find((x) => x.id === l.pageId);
      if (!p) return '#';
      return ctx.pageHref(p) + (l.anchor ? `#${l.anchor}` : '');
    }
    case 'url':
      return safeUrl(l.url) || '#';
    case 'anchor':
      return `#${(l.anchor || '').replace(/^#/, '')}`;
    case 'email':
      return `mailto:${l.email || ''}`;
    case 'phone':
      return `tel:${String(l.phone || '').replace(/[^+\d]/g, '')}`;
    default:
      return null;
  }
}

function linkAttrs(ctx: RenderContext, link: unknown, fallback = '#'): string {
  const href = linkHref(ctx, link);
  const l = normalizeLink(ctx.project, link);
  let a = ` href="${esc(href ?? fallback)}"`;
  if (l.newTab) a += ' target="_blank" rel="noopener"';
  if (l.type === 'page' && ctx.mode === 'editor') a += ` data-kpage="${esc(l.pageId)}"`;
  return a;
}

// ---------------------------------------------------------------------------
// Element helpers
// ---------------------------------------------------------------------------

function classes(node: ElementNode, extra = ''): string {
  return [`c-${node.type}`, extra, `n-${node.id}`, node.className].filter(Boolean).join(' ');
}

function rootAttrs(node: ElementNode, ctx: RenderContext, extraClass = '', extraAttrs = ''): string {
  let a = ` class="${esc(classes(node, extraClass))}"`;
  if (node.anchor) a += ` id="${esc(node.anchor)}"`;
  if (node.animation && node.animation !== 'none') a += ` data-animate="${node.animation}"`;
  if (ctx.mode === 'editor') a += ` data-kid="${node.id}" data-ktype="${node.type}"`;
  return a + extraAttrs;
}

/** Marks an inline-editable text region in editor mode. */
function kp(ctx: RenderContext, path: string): string {
  return ctx.mode === 'editor' ? ` data-kp="${esc(path)}"` : '';
}

function img(ctx: RenderContext, src: string, alt: string, extra = ''): string {
  const url = ctx.resolveAsset(src);
  if (!url) return '';
  const eager = (ctx.topIndex ?? 99) < 2;
  return `<img src="${esc(url)}" alt="${esc(alt)}"${eager ? ' fetchpriority="high"' : ' loading="lazy"'} decoding="async"${extra}>`;
}

function rich(value: unknown): string {
  return sanitizeRichText(value);
}

function plain(value: unknown): string {
  return esc(value ?? '');
}

function withYear(s: string): string {
  return s.replace(/\{year\}/g, String(new Date().getFullYear()));
}

function ind(depth: number): string {
  return '  '.repeat(depth);
}

function childrenHtml(node: ElementNode, ctx: RenderContext, depth: number): string {
  const kids = node.children || [];
  if (!kids.length) return '';
  return '\n' + kids.map((c) => renderNode(c, ctx, depth + 1)).join('\n') + '\n' + ind(depth);
}

function kchildren(ctx: RenderContext): string {
  return ctx.mode === 'editor' ? ' data-kchildren' : '';
}

// ---------------------------------------------------------------------------
// Video URL helpers
// ---------------------------------------------------------------------------

export function parseVideoUrl(url: string): { kind: 'youtube' | 'vimeo' | 'file'; id?: string; src: string } {
  const u = String(url || '').trim();
  let m = /(?:youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/)|youtu\.be\/)([\w-]{6,})/i.exec(u);
  if (m) return { kind: 'youtube', id: m[1], src: u };
  m = /vimeo\.com\/(?:video\/)?(\d+)/i.exec(u);
  if (m) return { kind: 'vimeo', id: m[1], src: u };
  return { kind: 'file', src: u };
}

// ---------------------------------------------------------------------------
// Navigation
// ---------------------------------------------------------------------------

export interface ResolvedNavItem {
  label: string;
  href: string;
  active: boolean;
  pageId?: string;
  newTab?: boolean;
}

export function navItems(ctx: RenderContext): ResolvedNavItem[] {
  const { project, page } = ctx;
  if (project.navigation.mode === 'custom') {
    return project.navigation.items.map((it) => {
      const l = normalizeLink(project, it.link);
      return {
        label: it.label,
        href: linkHref(ctx, l) || '#',
        active: l.type === 'page' && l.pageId === page.id && !l.anchor,
        pageId: l.type === 'page' ? l.pageId : undefined,
        newTab: l.newTab,
      };
    });
  }
  return project.pages
    .filter((p) => p.showInNav)
    .map((p) => ({ label: p.name, href: ctx.pageHref(p), active: p.id === page.id, pageId: p.id }));
}

// ---------------------------------------------------------------------------
// Component renderers
// ---------------------------------------------------------------------------

type Renderer = (node: ElementNode, ctx: RenderContext, depth: number) => string;

const BUTTON_VARIANTS = new Set(['primary', 'secondary', 'outline', 'ghost', 'light', 'link']);

function buttonHtml(ctx: RenderContext, opts: { text: string; link: unknown; variant?: string; size?: string; icon?: string; iconPosition?: string; extraClass?: string; attrs?: string; kpPath?: string }): string {
  const variant = BUTTON_VARIANTS.has(opts.variant || '') ? opts.variant : 'primary';
  const size = opts.size === 'sm' || opts.size === 'lg' ? opts.size : 'md';
  const icon = opts.icon && opts.icon !== 'none' ? iconSvg(opts.icon, { size: '1em' }) : '';
  const label = `<span${opts.kpPath ? kp(ctx, opts.kpPath) : ''}>${rich(opts.text)}</span>`;
  const inner = icon ? (opts.iconPosition === 'left' ? icon + label : label + icon) : label;
  return `<a class="c-btn c-btn--${variant} c-btn--${size}${opts.extraClass ? ' ' + opts.extraClass : ''}"${linkAttrs(ctx, opts.link)}${opts.attrs || ''}>${inner}</a>`;
}

const RENDERERS: Record<string, Renderer> = {
  section(node, ctx, depth) {
    const tag = ['section', 'header', 'main', 'aside', 'footer', 'div'].includes(node.props.tag) ? node.props.tag : 'section';
    return `${ind(depth)}<${tag}${rootAttrs(node, ctx, '', kchildren(ctx))}>${childrenHtml(node, ctx, depth)}</${tag}>`;
  },
  container(node, ctx, depth) {
    const href = linkHref(ctx, node.props.link);
    if (href) return `${ind(depth)}<a${rootAttrs(node, ctx, '', kchildren(ctx))}${linkAttrs(ctx, node.props.link)}>${childrenHtml(node, ctx, depth)}</a>`;
    return `${ind(depth)}<div${rootAttrs(node, ctx, '', kchildren(ctx))}>${childrenHtml(node, ctx, depth)}</div>`;
  },
  card(node, ctx, depth) {
    const href = linkHref(ctx, node.props.link);
    if (href) return `${ind(depth)}<a${rootAttrs(node, ctx, '', kchildren(ctx))}${linkAttrs(ctx, node.props.link)}>${childrenHtml(node, ctx, depth)}</a>`;
    return `${ind(depth)}<div${rootAttrs(node, ctx, '', kchildren(ctx))}>${childrenHtml(node, ctx, depth)}</div>`;
  },
  columns(node, ctx, depth) {
    return `${ind(depth)}<div${rootAttrs(node, ctx, '', kchildren(ctx))}>${childrenHtml(node, ctx, depth)}</div>`;
  },
  column(node, ctx, depth) {
    return `${ind(depth)}<div${rootAttrs(node, ctx, '', kchildren(ctx))}>${childrenHtml(node, ctx, depth)}</div>`;
  },
  grid(node, ctx, depth) {
    return `${ind(depth)}<div${rootAttrs(node, ctx, '', kchildren(ctx))}>${childrenHtml(node, ctx, depth)}</div>`;
  },
  heading(node, ctx, depth) {
    const level = /^h[1-6]$/.test(node.props.level) ? node.props.level : 'h2';
    return `${ind(depth)}<${level}${rootAttrs(node, ctx, `c-heading--${level}`, kp(ctx, 'text'))}>${rich(node.props.text)}</${level}>`;
  },
  text(node, ctx, depth) {
    return `${ind(depth)}<p${rootAttrs(node, ctx, '', kp(ctx, 'text'))}>${rich(node.props.text)}</p>`;
  },
  button(node, ctx, depth) {
    const p = node.props;
    const variant = BUTTON_VARIANTS.has(p.variant) ? p.variant : 'primary';
    const size = p.size === 'sm' || p.size === 'lg' ? p.size : 'md';
    const icon = p.icon && p.icon !== 'none' ? iconSvg(p.icon, { size: '1em' }) : '';
    const label = `<span${kp(ctx, 'text')}>${rich(p.text)}</span>`;
    const inner = icon ? (p.iconPosition === 'left' ? icon + label : label + icon) : label;
    return `${ind(depth)}<a${rootAttrs(node, ctx, `c-btn c-btn--${variant} c-btn--${size}`)}${linkAttrs(ctx, p.link)}>${inner}</a>`;
  },
  list(node, ctx, depth) {
    const icon = iconSvg(node.props.icon || 'check', { size: '1em', strokeWidth: 2.4 });
    const items = (node.props.items || []) as { text: string }[];
    const lis = items.map((it, i) => `${ind(depth + 1)}<li><span class="c-list__icon">${icon}</span><span${kp(ctx, `items.${i}.text`)}>${rich(it.text)}</span></li>`).join('\n');
    return `${ind(depth)}<ul${rootAttrs(node, ctx)}>\n${lis}\n${ind(depth)}</ul>`;
  },
  icon(node, ctx, depth) {
    const shape = ['circle', 'square'].includes(node.props.shape) ? node.props.shape : 'none';
    const svg = iconSvg(node.props.icon || 'star', { size: '1em' });
    const href = linkHref(ctx, node.props.link);
    if (href) return `${ind(depth)}<a${rootAttrs(node, ctx, `c-icon--${shape}`)}${linkAttrs(ctx, node.props.link)} aria-label="${esc(node.props.icon)}">${svg}</a>`;
    return `${ind(depth)}<span${rootAttrs(node, ctx, `c-icon--${shape}`)}>${svg}</span>`;
  },
  divider(node, ctx, depth) {
    return `${ind(depth)}<hr${rootAttrs(node, ctx)}>`;
  },
  spacer(node, ctx, depth) {
    return `${ind(depth)}<div${rootAttrs(node, ctx)} aria-hidden="true"></div>`;
  },
  image(node, ctx, depth) {
    const p = node.props;
    let image = img(ctx, p.src || '', p.alt || '');
    if (!image) image = `<div class="c-image__empty">${iconSvg('image', { size: 32, strokeWidth: 1.5 })}<span>Add an image</span></div>`;
    const href = linkHref(ctx, p.link);
    if (href) image = `<a${linkAttrs(ctx, p.link)}>${image}</a>`;
    else if (p.lightbox && p.src) image = `<a href="${esc(ctx.resolveAsset(p.src))}" data-lightbox>${image}</a>`;
    const caption = p.caption ? `<figcaption${kp(ctx, 'caption')}>${plain(p.caption)}</figcaption>` : '';
    return `${ind(depth)}<figure${rootAttrs(node, ctx)}>${image}${caption}</figure>`;
  },
  video(node, ctx, depth) {
    const p = node.props;
    const v = parseVideoUrl(ctx.resolveAsset(p.url || ''));
    let inner = '';
    if (v.kind === 'youtube') {
      const q = new URLSearchParams({ rel: '0', modestbranding: '1' });
      if (p.autoplay && ctx.mode !== 'editor') { q.set('autoplay', '1'); q.set('mute', '1'); }
      if (p.loop) { q.set('loop', '1'); q.set('playlist', v.id!); }
      if (p.controls === false) q.set('controls', '0');
      inner = `<iframe src="https://www.youtube-nocookie.com/embed/${esc(v.id)}?${q.toString()}" title="Video" loading="lazy" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe>`;
    } else if (v.kind === 'vimeo') {
      const q = new URLSearchParams({ dnt: '1' });
      if (p.autoplay && ctx.mode !== 'editor') { q.set('autoplay', '1'); q.set('muted', '1'); }
      if (p.loop) q.set('loop', '1');
      inner = `<iframe src="https://player.vimeo.com/video/${esc(v.id)}?${q.toString()}" title="Video" loading="lazy" allow="autoplay; fullscreen; picture-in-picture" allowfullscreen></iframe>`;
    } else if (v.src) {
      const attrs = [p.controls !== false ? 'controls' : '', p.autoplay && ctx.mode !== 'editor' ? 'autoplay muted' : '', p.loop ? 'loop' : '', 'playsinline', 'preload="metadata"'].filter(Boolean).join(' ');
      const poster = p.poster ? ` poster="${esc(ctx.resolveAsset(p.poster))}"` : '';
      inner = `<video src="${esc(v.src)}"${poster} ${attrs}></video>`;
    } else {
      inner = `<div class="c-video__empty">${iconSvg('play', { size: 36 })}<span>Add a video URL</span></div>`;
    }
    return `${ind(depth)}<div${rootAttrs(node, ctx)}>${inner}</div>`;
  },
  gallery(node, ctx, depth) {
    const images = (node.props.images || []) as { src: string; alt: string; caption?: string }[];
    const items = images
      .map((im, i) => {
        const tag = node.props.lightbox ? `a href="${esc(ctx.resolveAsset(im.src))}" data-lightbox="g-${node.id}"${im.caption ? ` data-caption="${esc(im.caption)}"` : ''}` : 'div';
        const close = node.props.lightbox ? 'a' : 'div';
        return `${ind(depth + 1)}<${tag} class="c-gallery__item" data-index="${i}">${img(ctx, im.src, im.alt || '')}</${close}>`;
      })
      .join('\n');
    return `${ind(depth)}<div${rootAttrs(node, ctx)}>\n${items}\n${ind(depth)}</div>`;
  },
  map(node, ctx, depth) {
    const q = encodeURIComponent(node.props.address || 'New York');
    const z = Number(node.props.zoom) || 14;
    return `${ind(depth)}<div${rootAttrs(node, ctx)}><iframe src="https://maps.google.com/maps?q=${q}&amp;z=${z}&amp;output=embed" title="Map of ${esc(node.props.address)}" loading="lazy" referrerpolicy="no-referrer-when-downgrade"></iframe></div>`;
  },
  navbar(node, ctx, depth) {
    const p = node.props;
    const cls = [p.sticky ? 'is-sticky' : '', p.transparent ? 'is-transparent' : '', p.align === 'center' ? 'c-navbar--center' : ''].filter(Boolean).join(' ');
    const home = ctx.project.pages.find((x) => x.isHome) || ctx.project.pages[0];
    const brandImg = p.logoImage ? img({ ...ctx, topIndex: 0 }, p.logoImage, p.logoText || ctx.project.settings.siteName) : '';
    const brand = `<a class="c-navbar__brand" href="${esc(home ? ctx.pageHref(home) : '#')}"${home && ctx.mode === 'editor' ? ` data-kpage="${home.id}"` : ''}>${brandImg}${p.logoText ? `<span${kp(ctx, 'logoText')}>${plain(p.logoText)}</span>` : ''}</a>`;
    const links = navItems(ctx)
      .map((it) => `<a class="c-navbar__link${it.active ? ' is-active' : ''}" href="${esc(it.href)}"${it.active ? ' aria-current="page"' : ''}${it.newTab ? ' target="_blank" rel="noopener"' : ''}${it.pageId && ctx.mode === 'editor' ? ` data-kpage="${it.pageId}"` : ''}>${plain(it.label)}</a>`)
      .join('');
    const cta = p.ctaText ? buttonHtml(ctx, { text: p.ctaText, link: p.ctaLink, variant: 'primary', size: 'sm', kpPath: 'ctaText' }) : '';
    const menuCta = p.ctaText ? buttonHtml(ctx, { text: p.ctaText, link: p.ctaLink, variant: 'primary', size: 'md', extraClass: 'c-navbar__menu-cta' }) : '';
    const cart = p.showCart
      ? `<button type="button" class="c-cart-btn" data-cart-open aria-label="Open cart">${iconSvg('shopping-bag', { size: 22 })}<span class="c-cart-count" data-cart-count>0</span></button>`
      : '';
    const i1 = ind(depth + 1);
    const i2 = ind(depth + 2);
    return `${ind(depth)}<header${rootAttrs(node, ctx, cls)}>\n${i1}<div class="c-navbar__inner">\n${i2}${brand}\n${i2}<nav class="c-navbar__menu" aria-label="Main">${links}${menuCta}</nav>\n${i2}<div class="c-navbar__actions">${cart}${cta}<button type="button" class="c-navbar__toggle" aria-label="Toggle menu" aria-expanded="false"><span></span><span></span><span></span></button></div>\n${i1}</div>\n${ind(depth)}</header>`;
  },
  footer(node, ctx, depth) {
    const p = node.props;
    const cols = ((p.columns || []) as { title: string; links: { label: string; link: unknown }[] }[])
      .map((c, ci) => {
        const links = (c.links || []).map((l, li) => `<li><a${linkAttrs(ctx, l.link)}${kp(ctx, `columns.${ci}.links.${li}.label`)}>${plain(l.label)}</a></li>`).join('');
        return `${ind(depth + 2)}<div class="c-footer__col"><h4${kp(ctx, `columns.${ci}.title`)}>${plain(c.title)}</h4><ul>${links}</ul></div>`;
      })
      .join('\n');
    const social = socialLinks(p.social || [], 'circle');
    const brand = `${ind(depth + 2)}<div class="c-footer__brand"><div class="c-footer__logo"${kp(ctx, 'logoText')}>${plain(p.logoText)}</div>${p.tagline ? `<p${kp(ctx, 'tagline')}>${plain(p.tagline)}</p>` : ''}${social}</div>`;
    const copy = `<span${kp(ctx, 'copyright')}>${plain(withYear(p.copyright || ''))}</span>`;
    return `${ind(depth)}<footer${rootAttrs(node, ctx)}>\n${ind(depth + 1)}<div class="c-footer__top">\n${brand}\n${cols}\n${ind(depth + 1)}</div>\n${ind(depth + 1)}<div class="c-footer__bottom">${copy}<span>${p.bottomText ? plain(p.bottomText) : ''}</span></div>\n${ind(depth)}</footer>`;
  },
  social(node, ctx, depth) {
    const shape = ['plain', 'circle', 'square'].includes(node.props.shape) ? node.props.shape : 'circle';
    const links = ((node.props.links || []) as { network: string; url: string }[])
      .map((l) => `<a href="${esc(safeUrl(l.url) || '#')}" target="_blank" rel="noopener" aria-label="${esc(SOCIAL_NETWORKS[l.network]?.label || l.network)}">${socialSvg(l.network, '1em')}</a>`)
      .join('');
    return `${ind(depth)}<div${rootAttrs(node, ctx, `c-social--${shape}`)}>${links}</div>`;
  },
  testimonials(node, ctx, depth) {
    const items = (node.props.items || []) as { quote: string; name: string; role: string; avatar: string; rating: number }[];
    const html = items
      .map((t, i) => {
        const rating = Math.max(0, Math.min(5, Math.round(Number(t.rating) || 0)));
        const stars = rating ? `<div class="c-testimonial__stars" aria-label="${rating} out of 5 stars">${'★'.repeat(rating)}<span>${'★'.repeat(5 - rating)}</span></div>` : '';
        const avatar = t.avatar ? img(ctx, t.avatar, t.name || '') : `<span class="c-testimonial__initial">${esc((t.name || '?').slice(0, 1))}</span>`;
        return `${ind(depth + 1)}<figure class="c-testimonial">${stars}<blockquote${kp(ctx, `items.${i}.quote`)}>${plain(t.quote)}</blockquote><figcaption>${avatar}<div><strong${kp(ctx, `items.${i}.name`)}>${plain(t.name)}</strong>${t.role ? `<span${kp(ctx, `items.${i}.role`)}>${plain(t.role)}</span>` : ''}</div></figcaption></figure>`;
      })
      .join('\n');
    return `${ind(depth)}<div${rootAttrs(node, ctx)}>\n${html}\n${ind(depth)}</div>`;
  },
  pricing(node, ctx, depth) {
    const plans = (node.props.plans || []) as any[];
    const check = iconSvg('check', { size: '1em', strokeWidth: 2.6 });
    const html = plans
      .map((pl, i) => {
        const features = String(pl.features || '')
          .split('\n')
          .map((f) => f.trim())
          .filter(Boolean)
          .map((f) => `<li>${check}<span>${plain(f)}</span></li>`)
          .join('');
        const badge = pl.badge ? `<span class="c-plan__badge"${kp(ctx, `plans.${i}.badge`)}>${plain(pl.badge)}</span>` : '';
        const btn = buttonHtml(ctx, { text: pl.ctaText || 'Choose plan', link: pl.ctaLink, variant: pl.featured ? 'primary' : 'outline', size: 'md', extraClass: 'c-plan__cta', kpPath: `plans.${i}.ctaText` });
        return `${ind(depth + 1)}<div class="c-plan${pl.featured ? ' is-featured' : ''}">${badge}<div class="c-plan__name"${kp(ctx, `plans.${i}.name`)}>${plain(pl.name)}</div><div class="c-plan__price"><span${kp(ctx, `plans.${i}.price`)}>${plain(pl.price)}</span><small${kp(ctx, `plans.${i}.period`)}>${plain(pl.period)}</small></div>${pl.description ? `<p class="c-plan__desc"${kp(ctx, `plans.${i}.description`)}>${plain(pl.description)}</p>` : ''}<ul class="c-plan__features">${features}</ul>${btn}</div>`;
      })
      .join('\n');
    return `${ind(depth)}<div${rootAttrs(node, ctx)}>\n${html}\n${ind(depth)}</div>`;
  },
  accordion(node, ctx, depth) {
    const items = (node.props.items || []) as { question: string; answer: string }[];
    const plus = iconSvg('plus', { size: 20 });
    const html = items
      .map((it, i) => `${ind(depth + 1)}<details class="c-acc"${i === 0 && node.props.firstOpen ? ' open' : ''}><summary><span${kp(ctx, `items.${i}.question`)}>${plain(it.question)}</span><i>${plus}</i></summary><div class="c-acc__body"${kp(ctx, `items.${i}.answer`)}>${plain(it.answer).replace(/\n/g, '<br>')}</div></details>`)
      .join('\n');
    return `${ind(depth)}<div${rootAttrs(node, ctx)}>\n${html}\n${ind(depth)}</div>`;
  },
  logos(node, ctx, depth) {
    const items = (node.props.items || []) as { name: string; image: string }[];
    const html = items.map((it, i) => (it.image ? `<span class="c-logos__item">${img(ctx, it.image, it.name)}</span>` : `<span class="c-logos__item"${kp(ctx, `items.${i}.name`)}>${plain(it.name)}</span>`)).join('');
    return `${ind(depth)}<div${rootAttrs(node, ctx)}>${html}</div>`;
  },
  menu(node, ctx, depth) {
    const items = (node.props.items || []) as { name: string; description: string; price: string; tag: string }[];
    const html = items
      .map((it, i) => `${ind(depth + 1)}<div class="c-menu-item"><div class="c-menu-item__head"><h4${kp(ctx, `items.${i}.name`)}>${plain(it.name)}</h4>${it.tag ? `<span class="c-menu-item__tag">${plain(it.tag)}</span>` : ''}<i></i><span class="c-menu-item__price"${kp(ctx, `items.${i}.price`)}>${plain(it.price)}</span></div>${it.description ? `<p${kp(ctx, `items.${i}.description`)}>${plain(it.description)}</p>` : ''}</div>`)
      .join('\n');
    return `${ind(depth)}<div${rootAttrs(node, ctx)}>\n${html}\n${ind(depth)}</div>`;
  },
  products(node, ctx, depth) {
    const currency = ctx.project.settings.currency || 'USD';
    const products = (node.props.products || []) as any[];
    const html = products
      .map((pr, i) => {
        const price = formatPrice(pr.price, currency);
        const compare = pr.compareAt ? `<s>${esc(formatPrice(pr.compareAt, currency))}</s>` : '';
        const id = `${node.id}-${i}`;
        const imageUrl = pr.image ? ctx.resolveAsset(pr.image) : '';
        let btn = '';
        if (pr.buyUrl) btn = `<a class="c-btn c-btn--primary c-btn--md c-product__btn" href="${esc(safeUrl(pr.buyUrl))}" target="_blank" rel="noopener">Buy now</a>`;
        else if (node.props.showAddToCart !== false)
          btn = `<button type="button" class="c-btn c-btn--primary c-btn--md c-product__btn" data-add-to-cart data-id="${esc(id)}" data-name="${esc(stripTags(pr.name))}" data-price="${esc(parseFloat(String(pr.price).replace(/[^0-9.]/g, '')) || 0)}" data-image="${esc(imageUrl)}">${plain(node.props.buttonText || 'Add to cart')}</button>`;
        return `${ind(depth + 1)}<article class="c-product"><div class="c-product__media">${pr.image ? img(ctx, pr.image, pr.name || '') : ''}${pr.badge ? `<span class="c-product__badge">${plain(pr.badge)}</span>` : ''}</div><div class="c-product__info"><h3${kp(ctx, `products.${i}.name`)}>${plain(pr.name)}</h3><div class="c-product__price"><span>${esc(price)}</span>${compare}</div>${pr.description ? `<p${kp(ctx, `products.${i}.description`)}>${plain(pr.description)}</p>` : ''}</div>${btn}</article>`;
      })
      .join('\n');
    return `${ind(depth)}<div${rootAttrs(node, ctx)}>\n${html}\n${ind(depth)}</div>`;
  },
  form(node, ctx, depth) {
    const p = node.props;
    const fields = (p.fields || []) as any[];
    const email = ctx.project.settings.contactEmail || '';
    const html = fields
      .map((f, i) => {
        const name = esc(f.name || `field_${i}`);
        const id = `f-${node.id}-${i}`;
        const req = f.required ? ' required' : '';
        const ph = f.placeholder ? ` placeholder="${esc(f.placeholder)}"` : '';
        let control = '';
        if (f.type === 'textarea') control = `<textarea id="${id}" name="${name}" rows="5"${ph}${req}></textarea>`;
        else if (f.type === 'select') {
          const opts = String(f.options || '').split('\n').map((o) => o.trim()).filter(Boolean).map((o) => `<option>${esc(o)}</option>`).join('');
          control = `<select id="${id}" name="${name}"${req}><option value="">${esc(f.placeholder || 'Select…')}</option>${opts}</select>`;
        } else if (f.type === 'checkbox') {
          return `${ind(depth + 1)}<label class="c-field c-field--check c-field--${f.width === 'half' ? 'half' : 'full'}"><input type="checkbox" name="${name}"${req}><span${kp(ctx, `fields.${i}.label`)}>${plain(f.label)}</span></label>`;
        } else {
          const type = ['text', 'email', 'tel', 'number', 'date', 'url'].includes(f.type) ? f.type : 'text';
          control = `<input id="${id}" type="${type}" name="${name}"${ph}${req}>`;
        }
        return `${ind(depth + 1)}<div class="c-field c-field--${f.width === 'half' ? 'half' : 'full'}"><label for="${id}"${kp(ctx, `fields.${i}.label`)}>${plain(f.label)}${f.required ? ' <em>*</em>' : ''}</label>${control}</div>`;
      })
      .join('\n');
    const endpoint = safeUrl(p.endpoint || ctx.project.settings.formEndpoint || '');
    const attrs = ` action="${esc(endpoint || '#')}" method="post" novalidate data-success="${esc(p.successMessage || 'Thanks!')}"${endpoint ? ` data-endpoint="${esc(endpoint)}"` : ''}${!endpoint && email ? ` data-mailto="${esc(email)}"` : ''}`;
    const btn = `<button type="submit" class="c-btn c-btn--primary c-btn--md"><span${kp(ctx, 'submitText')}>${plain(p.submitText || 'Send')}</span></button>`;
    return `${ind(depth)}<form${rootAttrs(node, ctx, '', attrs)}>\n${html}\n${ind(depth + 1)}<div class="c-form__actions">${btn}<p class="c-form__status" role="status" aria-live="polite"></p></div>\n${ind(depth)}</form>`;
  },
  html(node, ctx, depth) {
    return `${ind(depth)}<div${rootAttrs(node, ctx)}>${String(node.props.html ?? '')}</div>`;
  },
};

function socialLinks(links: { network: string; url: string }[], shape: string): string {
  if (!links.length) return '';
  return `<div class="c-social c-social--${shape}">${links
    .map((l) => `<a href="${esc(safeUrl(l.url) || '#')}" target="_blank" rel="noopener" aria-label="${esc(SOCIAL_NETWORKS[l.network]?.label || l.network)}">${socialSvg(l.network, '1em')}</a>`)
    .join('')}</div>`;
}

// Component part rules (CSS that depends on props).
registerPartRule('gallery', (sel, node) => (node.props.aspect && node.props.aspect !== 'auto' ? `${sel} .c-gallery__item { aspect-ratio: ${String(node.props.aspect).replace(/[^0-9/ .]/g, '')}; }\n` : ''));

export function renderNode(node: ElementNode, ctx: RenderContext, depth = 0): string {
  const r = RENDERERS[node.type];
  if (!r) return `${ind(depth)}<div${rootAttrs(node, ctx)}><!-- unknown component: ${esc(node.type)} --></div>`;
  try {
    return r(node, ctx, depth);
  } catch (err) {
    return `${ind(depth)}<div${rootAttrs(node, ctx)}><!-- render error: ${esc((err as Error).message)} --></div>`;
  }
}

export function renderElements(nodes: ElementNode[], ctx: RenderContext, depth = 0): string {
  return nodes.map((n, i) => renderNode(n, { ...ctx, topIndex: i }, depth)).join('\n');
}

export function hasRenderer(type: string): boolean {
  return type in RENDERERS;
}
