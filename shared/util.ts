import { customAlphabet } from 'nanoid';

const alphabet = '0123456789abcdefghijklmnopqrstuvwxyz';
const nano8 = customAlphabet(alphabet, 8);
const nano12 = customAlphabet(alphabet, 12);

export const uid = (): string => nano8();
export const longId = (): string => nano12();

export function nowIso(): string {
  return new Date().toISOString();
}

export function deepClone<T>(value: T): T {
  return value === undefined ? value : JSON.parse(JSON.stringify(value));
}

const ESC: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export function esc(value: unknown): string {
  return String(value ?? '').replace(/[&<>"']/g, (c) => ESC[c]);
}
export const escAttr = esc;

export function slugify(input: string): string {
  const s = String(input || '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
  return s || 'page';
}

export function camelToKebab(prop: string): string {
  if (prop.startsWith('--')) return prop;
  return prop.replace(/[A-Z]/g, (m) => '-' + m.toLowerCase()).replace(/^(webkit|moz|ms)-/, '-$1-');
}

export function kebabToCamel(prop: string): string {
  if (prop.startsWith('--')) return prop;
  return prop.trim().replace(/^-(webkit|moz|ms)-/, '$1-').replace(/-([a-z])/g, (_, c: string) => c.toUpperCase());
}

/** Read a value using a dotted path ("plans.0.name"). */
export function getPath(obj: any, path: string): any {
  return path.split('.').reduce((acc, key) => (acc == null ? undefined : acc[key]), obj);
}

/** Write a value using a dotted path, creating objects/arrays as needed. */
export function setPath(obj: any, path: string, value: any): void {
  const keys = path.split('.');
  let cur = obj;
  for (let i = 0; i < keys.length - 1; i++) {
    const k = keys[i];
    if (cur[k] == null || typeof cur[k] !== 'object') cur[k] = /^\d+$/.test(keys[i + 1]) ? [] : {};
    cur = cur[k];
  }
  cur[keys[keys.length - 1]] = value;
}

export function clamp(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, n));
}

export function formatPrice(value: unknown, currency = 'USD'): string {
  const n = typeof value === 'number' ? value : parseFloat(String(value ?? '').replace(/[^0-9.\-]/g, ''));
  if (!isFinite(n)) return String(value ?? '');
  try {
    return new Intl.NumberFormat('en-US', { style: 'currency', currency, minimumFractionDigits: n % 1 === 0 ? 0 : 2 }).format(n);
  } catch {
    return `$${n}`;
  }
}

// ---------------------------------------------------------------------------
// URL + rich-text sanitizing (DOM-free so it runs in Node and the browser).
// ---------------------------------------------------------------------------

/** Returns a safe URL or '#'. Blocks javascript:, data: (except images), vbscript:. */
export function safeUrl(url: unknown, allowDataImages = false): string {
  const u = String(url ?? '').trim();
  if (!u) return '';
  const lower = u.replace(/[\s\u0000-\u001f]/g, '').toLowerCase();
  if (lower.startsWith('javascript:') || lower.startsWith('vbscript:')) return '#';
  if (lower.startsWith('data:')) {
    return allowDataImages && /^data:image\/(png|jpe?g|gif|webp|svg\+xml|avif);/.test(lower) ? u : '#';
  }
  return u;
}

const INLINE_TAGS = new Set(['b', 'strong', 'i', 'em', 'u', 's', 'strike', 'br', 'a', 'span', 'mark', 'code', 'sup', 'sub', 'small']);
const DROP_WITH_CONTENT = new Set(['script', 'style', 'iframe', 'object', 'embed', 'template', 'noscript', 'svg', 'math']);
const BLOCK_BREAK_TAGS = new Set(['div', 'p', 'li', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'blockquote', 'tr']);
const SAFE_SPAN_STYLE = /^(color|background-color|font-weight|font-style|text-decoration|text-decoration-line)$/;

function sanitizeStyleAttr(style: string): string {
  return style
    .split(';')
    .map((decl) => {
      const i = decl.indexOf(':');
      if (i < 0) return '';
      const prop = decl.slice(0, i).trim().toLowerCase();
      const val = decl.slice(i + 1).trim();
      if (!SAFE_SPAN_STYLE.test(prop)) return '';
      if (/url\(|expression|javascript:|[<>]/i.test(val)) return '';
      return `${prop}: ${val}`;
    })
    .filter(Boolean)
    .join('; ');
}

function parseAttrs(src: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  const re = /([^\s=/"'>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(src))) {
    attrs[m[1].toLowerCase()] = m[2] ?? m[3] ?? m[4] ?? '';
  }
  return attrs;
}

/**
 * Sanitize inline rich text (the content of headings, paragraphs, buttons).
 * Keeps basic formatting and links, strips everything else.
 */
export function sanitizeRichText(html: unknown): string {
  const input = String(html ?? '');
  if (!input.includes('<') && !input.includes('&')) return esc(input);
  let out = '';
  const re = /<!--[\s\S]*?-->|<\/?([a-zA-Z][a-zA-Z0-9-]*)((?:\s+[^>]*?)?)\s*(\/?)>/g;
  let last = 0;
  let dropDepth = 0;
  let dropTag = '';
  let m: RegExpExecArray | null;
  let lastWasBreak = true;
  while ((m = re.exec(input))) {
    const text = input.slice(last, m.index);
    if (!dropDepth && text) {
      out += text.replace(/</g, '&lt;').replace(/>/g, '&gt;');
      lastWasBreak = false;
    }
    last = re.lastIndex;
    const full = m[0];
    if (full.startsWith('<!--')) continue;
    const tag = (m[1] || '').toLowerCase();
    const closing = full.startsWith('</');
    if (dropDepth) {
      if (tag === dropTag) dropDepth += closing ? -1 : 1;
      continue;
    }
    if (DROP_WITH_CONTENT.has(tag)) {
      if (!closing && !m[3]) {
        dropDepth = 1;
        dropTag = tag;
      }
      continue;
    }
    if (BLOCK_BREAK_TAGS.has(tag)) {
      // contenteditable wraps new lines in <div>/<p>; turn them into <br>.
      if (!closing && !lastWasBreak && out.length) {
        out += '<br>';
        lastWasBreak = true;
      }
      continue;
    }
    if (!INLINE_TAGS.has(tag)) continue;
    if (tag === 'br') {
      out += '<br>';
      lastWasBreak = true;
      continue;
    }
    if (tag === 'strike') {
      out += closing ? '</s>' : '<s>';
      continue;
    }
    if (closing) {
      out += `</${tag}>`;
      continue;
    }
    const attrs = parseAttrs(m[2] || '');
    let attrStr = '';
    if (tag === 'a') {
      const href = safeUrl(attrs.href);
      if (href) attrStr += ` href="${esc(href)}"`;
      if (attrs.target === '_blank') attrStr += ' target="_blank" rel="noopener"';
    }
    if (tag === 'span' && attrs.style) {
      const st = sanitizeStyleAttr(attrs.style);
      if (st) attrStr += ` style="${esc(st)}"`;
    }
    if (attrs.class && /^[\w\s-]+$/.test(attrs.class) && tag === 'span') attrStr += ` class="${esc(attrs.class)}"`;
    out += `<${tag}${attrStr}>`;
    lastWasBreak = false;
  }
  if (!dropDepth) out += input.slice(last).replace(/</g, '&lt;').replace(/>/g, '&gt;');
  // Remove trailing breaks and balance obvious unclosed tags by stripping orphans.
  out = out.replace(/(<br>)+$/g, '');
  return balanceTags(out);
}

function balanceTags(html: string): string {
  const stack: string[] = [];
  const parts = html.split(/(<\/?[a-z]+[^>]*>)/g);
  const result: string[] = [];
  for (const part of parts) {
    const m = /^<(\/?)([a-z]+)/.exec(part);
    if (!m || m[2] === 'br') {
      result.push(part);
      continue;
    }
    if (m[1]) {
      const idx = stack.lastIndexOf(m[2]);
      if (idx === -1) continue; // orphan closing tag
      while (stack.length > idx) result.push(`</${stack.pop()}>`);
    } else {
      stack.push(m[2]);
      result.push(part);
    }
  }
  while (stack.length) result.push(`</${stack.pop()}>`);
  return result.join('');
}

/** Strip all tags, returning plain text. */
export function stripTags(html: unknown): string {
  return String(html ?? '')
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<[^>]*>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

export function truncate(s: string, n: number): string {
  return s.length > n ? s.slice(0, n - 1) + '…' : s;
}

/** Parse "#rrggbb" / "#rgb" / "rgb()" into [r,g,b] (0-255) or null. */
export function parseColor(input: string): [number, number, number, number] | null {
  const c = String(input || '').trim().toLowerCase();
  let m = /^#([0-9a-f]{3,8})$/.exec(c);
  if (m) {
    let h = m[1];
    if (h.length === 3 || h.length === 4) h = h.split('').map((x) => x + x).join('');
    const r = parseInt(h.slice(0, 2), 16);
    const g = parseInt(h.slice(2, 4), 16);
    const b = parseInt(h.slice(4, 6), 16);
    const a = h.length === 8 ? parseInt(h.slice(6, 8), 16) / 255 : 1;
    return [r, g, b, a];
  }
  m = /^rgba?\(([^)]+)\)$/.exec(c);
  if (m) {
    const p = m[1].split(/[\s,/]+/).filter(Boolean).map((x) => parseFloat(x));
    return [p[0], p[1], p[2], p[3] ?? 1];
  }
  if (c === 'white') return [255, 255, 255, 1];
  if (c === 'black') return [0, 0, 0, 1];
  if (c === 'transparent') return [0, 0, 0, 0];
  return null;
}

export function luminance(color: string): number | null {
  const rgb = parseColor(color);
  if (!rgb) return null;
  const [r, g, b] = rgb.slice(0, 3).map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrastRatio(a: string, b: string): number | null {
  const la = luminance(a);
  const lb = luminance(b);
  if (la == null || lb == null) return null;
  const [hi, lo] = la > lb ? [la, lb] : [lb, la];
  return (hi + 0.05) / (lo + 0.05);
}

export function hexToRgba(hex: string, alpha: number): string {
  const rgb = parseColor(hex);
  if (!rgb) return hex;
  return `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${alpha})`;
}
