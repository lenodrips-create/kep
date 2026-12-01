/**
 * Style maps <-> CSS. Node styles are stored as camelCase maps per breakpoint
 * and compiled to class-based CSS (`.n-<id>`), with tablet/mobile overrides in
 * media queries — the same CSS the exported site ships with.
 */
import type { ElementNode, NodeStyles, StyleMap, Breakpoint } from './types';
import { MEDIA_QUERY, MEDIA_RANGE } from './types';
import { camelToKebab, kebabToCamel } from './util';

/** Properties the visual editor, AI and MCP tools may set. Anything else is rejected. */
export const ALLOWED_STYLE_PROPS = new Set([
  // layout
  'display', 'position', 'top', 'right', 'bottom', 'left', 'zIndex', 'float', 'clear', 'overflow', 'overflowX', 'overflowY',
  'flexDirection', 'flexWrap', 'justifyContent', 'alignItems', 'alignContent', 'alignSelf', 'justifySelf', 'justifyItems',
  'flex', 'flexGrow', 'flexShrink', 'flexBasis', 'order', 'gap', 'rowGap', 'columnGap',
  'gridTemplateColumns', 'gridTemplateRows', 'gridColumn', 'gridRow', 'gridAutoFlow', 'gridAutoRows', 'placeItems', 'placeContent',
  // size
  'width', 'height', 'minWidth', 'minHeight', 'maxWidth', 'maxHeight', 'aspectRatio', 'boxSizing',
  // spacing
  'margin', 'marginTop', 'marginRight', 'marginBottom', 'marginLeft', 'marginInline', 'marginBlock',
  'padding', 'paddingTop', 'paddingRight', 'paddingBottom', 'paddingLeft', 'paddingInline', 'paddingBlock',
  // typography
  'fontFamily', 'fontSize', 'fontWeight', 'fontStyle', 'lineHeight', 'letterSpacing', 'textAlign', 'textDecoration',
  'textDecorationLine', 'textTransform', 'textShadow', 'color', 'whiteSpace', 'wordBreak', 'textWrap', 'textIndent', 'textUnderlineOffset',
  'verticalAlign', 'listStyle', 'columnCount',
  // background
  'background', 'backgroundColor', 'backgroundImage', 'backgroundSize', 'backgroundPosition', 'backgroundRepeat',
  'backgroundAttachment', 'backgroundClip', 'backgroundBlendMode', 'WebkitBackgroundClip', 'WebkitTextFillColor',
  // border
  'border', 'borderWidth', 'borderStyle', 'borderColor', 'borderTop', 'borderRight', 'borderBottom', 'borderLeft',
  'borderRadius', 'borderTopLeftRadius', 'borderTopRightRadius', 'borderBottomLeftRadius', 'borderBottomRightRadius',
  'outline', 'outlineOffset',
  // effects
  'boxShadow', 'opacity', 'transform', 'transformOrigin', 'transition', 'filter', 'backdropFilter', 'mixBlendMode',
  'cursor', 'objectFit', 'objectPosition', 'pointerEvents', 'visibility', 'isolation', 'clipPath', 'scrollMarginTop',
  // custom property passthrough (per-node variables)
]);

export function isAllowedStyleProp(prop: string): boolean {
  return ALLOWED_STYLE_PROPS.has(prop) || /^--[a-z0-9-]+$/.test(prop);
}

/** Reject values that could escape a declaration or run script. */
export function isSafeStyleValue(value: string): boolean {
  const v = String(value);
  if (v.length > 2000) return false;
  if (/[{};<>]/.test(v)) return false;
  if (/expression\s*\(|javascript:|vbscript:|@import|behavior\s*:/i.test(v)) return false;
  return true;
}

export interface StyleCleanResult {
  styles: StyleMap;
  rejected: string[];
}

/** Normalize a style map: camelCase keys, drop empty values, reject unknown/unsafe entries. */
export function cleanStyleMap(input: Record<string, unknown> | undefined | null): StyleCleanResult {
  const styles: StyleMap = {};
  const rejected: string[] = [];
  if (!input) return { styles, rejected };
  for (const [rawKey, rawVal] of Object.entries(input)) {
    const key = rawKey.includes('-') && !rawKey.startsWith('--') ? kebabToCamel(rawKey) : rawKey;
    if (rawVal === null || rawVal === undefined || rawVal === '') continue;
    const val = typeof rawVal === 'number' ? (NUMERIC_UNITLESS.has(key) ? String(rawVal) : `${rawVal}px`) : String(rawVal).trim();
    if (!isAllowedStyleProp(key)) {
      rejected.push(`${rawKey}: unsupported property`);
      continue;
    }
    if (!isSafeStyleValue(val)) {
      rejected.push(`${rawKey}: unsafe value`);
      continue;
    }
    styles[key] = val;
  }
  return { styles, rejected };
}

const NUMERIC_UNITLESS = new Set(['opacity', 'zIndex', 'fontWeight', 'lineHeight', 'flexGrow', 'flexShrink', 'order', 'flex', 'columnCount']);

export type AssetResolver = (src: string) => string;

/** Replace asset:<id> references inside url(...) values. */
export function resolveCssUrls(value: string, resolve?: AssetResolver): string {
  if (!resolve || !value.includes('url(')) return value;
  return value.replace(/url\((['"]?)([^'")]+)\1\)/g, (_m, _q, url) => `url("${resolve(url.trim())}")`);
}

export function styleMapToDecls(map: StyleMap | undefined, resolve?: AssetResolver, indent = '  '): string {
  if (!map) return '';
  const lines: string[] = [];
  for (const [k, v] of Object.entries(map)) {
    if (v === '' || v == null) continue;
    lines.push(`${indent}${camelToKebab(k)}: ${resolveCssUrls(String(v), resolve)};`);
  }
  return lines.join('\n');
}

/** Inline style attribute string (used rarely: only for editor ghost previews). */
export function styleMapToInline(map: StyleMap | undefined): string {
  if (!map) return '';
  return Object.entries(map)
    .map(([k, v]) => `${camelToKebab(k)}:${v}`)
    .join(';');
}

/** Parse "color: red; font-size: 12px" into a camel-cased style map. */
export function parseDeclarations(css: string): { styles: StyleMap; rejected: string[] } {
  const raw: Record<string, string> = {};
  // strip comments
  const clean = css.replace(/\/\*[\s\S]*?\*\//g, '');
  let depth = 0;
  let buf = '';
  const decls: string[] = [];
  for (const ch of clean) {
    if (ch === '(') depth++;
    if (ch === ')') depth = Math.max(0, depth - 1);
    if (ch === ';' && depth === 0) {
      decls.push(buf);
      buf = '';
    } else buf += ch;
  }
  if (buf.trim()) decls.push(buf);
  for (const d of decls) {
    const i = d.indexOf(':');
    if (i < 0) continue;
    const prop = d.slice(0, i).trim();
    const val = d.slice(i + 1).trim().replace(/\s*!important$/, '');
    if (prop && val) raw[prop] = val;
  }
  return cleanStyleMap(raw);
}

export function nodeClass(node: { id: string }): string {
  return `n-${node.id}`;
}

export interface NodeCss {
  base: string;
  responsive: string;
}

/** Extra selectors some components need for parts of their markup. */
const PART_RULES: Record<string, (sel: string, node: ElementNode) => string> = {};

export function registerPartRule(type: string, fn: (sel: string, node: ElementNode) => string): void {
  PART_RULES[type] = fn;
}

/** Compile one node's styles (not its children). */
export function nodeToCss(node: ElementNode, resolve?: AssetResolver): NodeCss {
  const sel = `.${nodeClass(node)}`;
  const s: NodeStyles = node.styles || {};
  let base = '';
  let responsive = '';
  const desktop = styleMapToDecls(s.desktop, resolve);
  if (desktop) base += `${sel} {\n${desktop}\n}\n`;
  const hover = styleMapToDecls(s.hover, resolve);
  if (hover) base += `${sel}:hover {\n${hover}\n}\n`;
  if (node.props?.overlay) {
    base += `${sel} { position: relative; isolation: isolate; }\n${sel}::before { content: ""; position: absolute; inset: 0; background: ${resolveCssUrls(String(node.props.overlay), resolve)}; z-index: -1; pointer-events: none; border-radius: inherit; }\n`;
  }
  const part = PART_RULES[node.type];
  if (part) base += part(sel, node);
  for (const bp of ['tablet', 'mobile'] as const) {
    const decls = styleMapToDecls(s[bp], resolve, '    ');
    if (decls) responsive += `@media ${MEDIA_QUERY[bp]} {\n  ${sel} {\n${decls}\n  }\n}\n`;
  }
  if (node.hidden) {
    for (const bp of ['desktop', 'tablet', 'mobile'] as Breakpoint[]) {
      if (node.hidden[bp]) responsive += `@media ${MEDIA_RANGE[bp]} {\n  ${sel} { display: none !important; }\n}\n`;
    }
  }
  return { base, responsive };
}

export function walkNodes(nodes: ElementNode[] | undefined, fn: (n: ElementNode, parent: ElementNode | null, depth: number) => void, parent: ElementNode | null = null, depth = 0): void {
  if (!nodes) return;
  for (const n of nodes) {
    fn(n, parent, depth);
    if (n.children) walkNodes(n.children, fn, n, depth + 1);
  }
}

/** Compile every node of a set of pages. */
export function nodesToCss(nodes: ElementNode[], resolve?: AssetResolver): NodeCss {
  let base = '';
  let responsive = '';
  walkNodes(nodes, (n) => {
    const css = nodeToCss(n, resolve);
    base += css.base;
    responsive += css.responsive;
  });
  return { base, responsive };
}

/** Merge styles from desktop down to the given breakpoint (what the user actually sees there). */
export function effectiveStyles(node: ElementNode, bp: Breakpoint): StyleMap {
  const s = node.styles || {};
  if (bp === 'desktop') return { ...(s.desktop || {}) };
  if (bp === 'tablet') return { ...(s.desktop || {}), ...(s.tablet || {}) };
  return { ...(s.desktop || {}), ...(s.tablet || {}), ...(s.mobile || {}) };
}

/** The value a property inherits at a breakpoint from larger breakpoints (ignoring the breakpoint itself). */
export function inheritedValue(node: ElementNode, bp: Breakpoint | 'hover', prop: string): string | undefined {
  const s = node.styles || {};
  if (bp === 'desktop') return undefined;
  if (bp === 'hover') return s.desktop?.[prop];
  if (bp === 'tablet') return s.desktop?.[prop];
  return s.tablet?.[prop] ?? s.desktop?.[prop];
}
