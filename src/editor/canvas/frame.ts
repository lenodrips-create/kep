/**
 * The canvas iframe. It renders the current page with the shared renderer
 * (editor mode adds data-kid / data-kp attributes) and patches the DOM with
 * morphdom so edits update instantly without reloading embeds.
 */
import morphdom from 'morphdom';
import type { Page, Project } from '@shared/types';
import { renderElements, pageFileName } from '@shared/render';
import { buildStyles, collectFontFamilies } from '@shared/site';
import { googleFontsUrl } from '@shared/theme';
import { resolveForBrowser } from '../../components/SitePreview';

const EDITOR_CSS = `
html { scroll-behavior: auto !important; }
body { min-height: 100vh; }
[data-animate] { opacity: 1 !important; transform: none !important; }
a, button, summary, label { cursor: default; }
[contenteditable="true"] { outline: none !important; cursor: text; caret-color: #5b8cff; }
[contenteditable="true"]::selection, [contenteditable="true"] *::selection { background: rgba(91,140,255,.3); }
[data-kchildren]:empty { min-height: 96px; outline: 1.5px dashed rgba(91,140,255,.5); outline-offset: -8px; position: relative; }
[data-kchildren]:empty::after { content: "Drop elements here"; position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; font: 500 13px Inter, system-ui, sans-serif; color: rgba(91,140,255,.85); letter-spacing: 0; text-transform: none; pointer-events: none; }
.c-video iframe, .c-map iframe, .c-html iframe, .c-video video { pointer-events: none; }
body.kep-empty::before { content: "This page is empty — drag a section or element here from the left panel"; display: flex; align-items: center; justify-content: center; height: 60vh; margin: 24px; border: 2px dashed rgba(91,140,255,.45); border-radius: 16px; font: 500 15px Inter, system-ui, sans-serif; color: #5b7bd6; }
img.is-fallback { object-fit: cover !important; }
`;

const PLACEHOLDER =
  'data:image/svg+xml;charset=utf-8,' +
  encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600" viewBox="0 0 800 600"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e8ebf2"/><stop offset="1" stop-color="#cfd5e2"/></linearGradient></defs><rect width="800" height="600" fill="url(#g)"/><g fill="none" stroke="#9aa3b5" stroke-width="10" stroke-linecap="round" stroke-linejoin="round" transform="translate(340 240)"><rect width="120" height="100" rx="14"/><circle cx="38" cy="34" r="12"/><path d="M120 70 85 35 10 100"/></g></svg>');

export const SKELETON = `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><link id="kep-fonts" rel="stylesheet"><style id="kep-site"></style><style id="kep-custom"></style><style id="kep-editor">${EDITOR_CSS}</style></head><body></body></html>`;

type LayoutListener = () => void;

class Frame {
  iframe: HTMLIFrameElement | null = null;
  ready = false;
  editingEl: HTMLElement | null = null;
  private lastCss = '';
  private lastFonts = '';
  private listeners = new Set<LayoutListener>();
  private ro: ResizeObserver | null = null;

  get doc(): Document | null {
    return this.iframe?.contentDocument ?? null;
  }
  get win(): Window | null {
    return this.iframe?.contentWindow ?? null;
  }

  attach(iframe: HTMLIFrameElement) {
    this.iframe = iframe;
    this.ready = false;
    this.lastCss = '';
    this.lastFonts = '';
  }

  onReady() {
    const doc = this.doc!;
    this.ready = true;
    doc.addEventListener('error', (e) => {
      const t = e.target as HTMLImageElement;
      if (t && t.tagName === 'IMG' && !t.dataset.fallback) {
        t.dataset.fallback = '1';
        t.src = PLACEHOLDER;
        t.classList.add('is-fallback');
      }
    }, true);
    this.win!.addEventListener('scroll', () => this.emitLayout(), { passive: true });
    this.ro?.disconnect();
    this.ro = new ResizeObserver(() => this.emitLayout());
    this.ro.observe(doc.body);
  }

  onLayout(fn: LayoutListener): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  emitLayout() {
    for (const l of this.listeners) l();
  }

  /** Render a page into the iframe. */
  render(project: Project, page: Page) {
    const doc = this.doc;
    if (!doc || !this.ready) return;
    const { style, responsive } = buildStyles({ ...project, customCode: { ...project.customCode, css: '' } }, resolveForBrowser);
    const css = `${style}\n${responsive}`;
    if (css !== this.lastCss) {
      doc.getElementById('kep-site')!.textContent = css;
      this.lastCss = css;
    }
    const custom = doc.getElementById('kep-custom')!;
    if (custom.textContent !== project.customCode.css) custom.textContent = project.customCode.css;
    const fonts = googleFontsUrl(collectFontFamilies(project)) || '';
    if (fonts !== this.lastFonts) {
      (doc.getElementById('kep-fonts') as HTMLLinkElement).href = fonts;
      this.lastFonts = fonts;
    }
    const html = renderElements(page.elements, { mode: 'editor', project, page, resolveAsset: resolveForBrowser, pageHref: (p) => pageFileName(p) });
    const editing = this.editingEl;
    morphdom(doc.body, `<body>${html}</body>`, {
      childrenOnly: true,
      onBeforeElUpdated: (fromEl, toEl) => {
        if (editing && (fromEl === editing || fromEl.contains(editing))) {
          if (fromEl === editing) return false;
        }
        if (fromEl.classList?.contains('c-navbar') && fromEl.classList.contains('is-open')) toEl.classList.add('is-open');
        if (fromEl.tagName === 'DETAILS' && (fromEl as HTMLDetailsElement).open !== (toEl as HTMLDetailsElement).open && !toEl.hasAttribute('open')) {
          // keep user-toggled accordions open while editing
          if ((fromEl as HTMLDetailsElement).open) toEl.setAttribute('open', '');
        }
        if (fromEl.tagName === 'IMG' && (fromEl as HTMLImageElement).dataset.fallback && fromEl.getAttribute('data-src-original') === toEl.getAttribute('src')) return false;
        return !fromEl.isEqualNode(toEl);
      },
      onElUpdated: (el) => {
        if (el.tagName === 'IMG' && (el as HTMLImageElement).dataset.fallback) {
          delete (el as HTMLImageElement).dataset.fallback;
          el.classList.remove('is-fallback');
        }
      },
    });
    doc.body.classList.toggle('kep-empty', !page.elements.length);
    for (const img of Array.from(doc.images)) {
      if (img.complete && img.naturalWidth === 0 && img.getAttribute('src') && !img.dataset.fallback) {
        img.dataset.fallback = '1';
        img.setAttribute('data-src-original', img.getAttribute('src') || '');
        img.src = PLACEHOLDER;
        img.classList.add('is-fallback');
      }
    }
    requestAnimationFrame(() => this.emitLayout());
  }

  el(id: string | null | undefined): HTMLElement | null {
    if (!id || !this.doc) return null;
    return this.doc.querySelector(`[data-kid="${CSS.escape(id)}"]`);
  }

  rect(id: string | null | undefined): DOMRect | null {
    const el = this.el(id);
    return el ? el.getBoundingClientRect() : null;
  }

  /** Convert parent-window client coordinates to iframe coordinates (accounts for zoom). */
  toFrame(clientX: number, clientY: number, zoom: number): { x: number; y: number; inside: boolean } | null {
    if (!this.iframe) return null;
    const r = this.iframe.getBoundingClientRect();
    const x = (clientX - r.left) / zoom;
    const y = (clientY - r.top) / zoom;
    return { x, y, inside: clientX >= r.left && clientX <= r.right && clientY >= r.top && clientY <= r.bottom };
  }

  scrollIntoView(id: string) {
    const el = this.el(id);
    if (!el || !this.win) return;
    const r = el.getBoundingClientRect();
    const vh = this.win.innerHeight;
    if (r.top < 0 || r.bottom > vh) this.win.scrollBy({ top: r.top - Math.max(40, (vh - Math.min(r.height, vh)) / 2), behavior: 'smooth' });
  }
}

export const frame = new Frame();
