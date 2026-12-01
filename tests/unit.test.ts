import { describe, expect, it } from 'vitest';
import { sanitizeRichText, safeUrl, slugify } from '../shared/util';
import { cleanStyleMap, nodeToCss, parseDeclarations } from '../shared/styles';
import { addElement, addPage, blankProject, deletePage, moveNode, OpError, updateStyles, validateProject } from '../shared/ops';
import { createNode } from '../shared/components';
import { normalizeLink, renderElements, pageFileName } from '../shared/render';
import { buildSite } from '../shared/site';
import { TEMPLATES, projectFromTemplate } from '../shared/templates';
import { generateSite, detectIndustry } from '../shared/generator';
import { runLocalAssistant } from '../shared/assistant';
import { inspectProject, autoFix } from '../shared/inspect';

describe('sanitizing', () => {
  it('keeps inline formatting and strips scripts and handlers', () => {
    const out = sanitizeRichText('Hello <b>world</b><script>alert(1)</script><img src=x onerror=alert(1)><a href="javascript:alert(1)">x</a>');
    expect(out).toBe('Hello <b>world</b><a href="#">x</a>');
  });
  it('turns contenteditable divs into line breaks', () => {
    expect(sanitizeRichText('One<div>Two</div>')).toBe('One<br>Two');
  });
  it('blocks dangerous urls', () => {
    expect(safeUrl('javascript:alert(1)')).toBe('#');
    expect(safeUrl(' JaVaScRiPt:alert(1)')).toBe('#');
    expect(safeUrl('https://example.com')).toBe('https://example.com');
  });
  it('slugifies names', () => expect(slugify('Our Story & Team!')).toBe('our-story-team'));
});

describe('styles', () => {
  it('rejects unknown and unsafe properties', () => {
    const { styles, rejected } = cleanStyleMap({ color: 'red', 'font-size': 18, behavior: 'url(x)', background: 'url(javascript:alert(1))' });
    expect(styles).toEqual({ color: 'red', fontSize: '18px' });
    expect(rejected.length).toBe(2);
  });
  it('compiles responsive css with media queries and visibility', () => {
    const n = createNode('heading');
    n.styles = { desktop: { fontSize: '64px' }, mobile: { fontSize: '36px' } };
    n.hidden = { tablet: true };
    const css = nodeToCss(n);
    expect(css.base).toContain(`.n-${n.id} {\n  font-size: 64px;`);
    expect(css.responsive).toContain('@media (max-width: 767px)');
    expect(css.responsive).toContain('(min-width: 768px) and (max-width: 991px)');
  });
  it('parses declarations', () => {
    expect(parseDeclarations('color: red; background-image: url("a b.png"); font-weight: 700 !important').styles).toEqual({ color: 'red', backgroundImage: 'url("a b.png")', fontWeight: '700' });
  });
});

describe('project operations', () => {
  it('wraps page-level elements in a section and validates', () => {
    const p = blankProject('Test');
    const r = addElement(p, { pageId: p.pages[0].id }, 'heading', { props: { text: 'Hi' } });
    expect(r.wrappedIn?.type).toBe('section');
    expect(validateProject(p)).toEqual([]);
  });
  it('refuses invalid nesting', () => {
    const p = blankProject('Test');
    const heading = p.pages[0].elements[1].children![0];
    expect(() => addElement(p, { pageId: p.pages[0].id, parentId: heading.id }, 'text')).toThrow(OpError);
    expect(() => moveNode(p, p.pages[0].elements[1].id, { pageId: p.pages[0].id, parentId: p.pages[0].elements[1].id })).toThrow(OpError);
  });
  it('rejects unsafe styles through updateStyles', () => {
    const p = blankProject('Test');
    const id = p.pages[0].elements[1].id;
    expect(() => updateStyles(p, id, 'desktop', { background: 'expression(alert(1))' })).toThrow(OpError);
  });
  it('manages pages and keeps one home page', () => {
    const p = blankProject('Test');
    const about = addPage(p, { name: 'About' });
    expect(about.slug).toBe('about');
    expect(about.elements.some((e) => e.type === 'navbar')).toBe(true);
    deletePage(p, p.pages[0].id);
    expect(p.pages.filter((x) => x.isHome)).toHaveLength(1);
    expect(() => deletePage(p, about.id)).toThrow('at least one page');
  });
});

describe('rendering & export', () => {
  it('normalizes loose links', () => {
    const p = projectFromTemplate('summit-consulting');
    const contact = p.pages.find((x) => x.slug === 'contact')!;
    expect(normalizeLink(p, 'contact')).toEqual({ type: 'page', pageId: contact.id });
    expect(normalizeLink(p, 'services.html#faq').type).toBe('page');
    expect(normalizeLink(p, '#pricing')).toEqual({ type: 'anchor', anchor: 'pricing' });
  });
  it('renders without editor attributes in export mode', () => {
    const p = projectFromTemplate('ember-oak');
    const page = p.pages[0];
    const html = renderElements(page.elements, { mode: 'export', project: p, page, resolveAsset: (s) => s, pageHref: pageFileName });
    expect(html).not.toMatch(/data-k(id|p|type)/);
    const editor = renderElements(page.elements, { mode: 'editor', project: p, page, resolveAsset: (s) => s, pageHref: pageFileName });
    expect(editor).toContain('data-kid=');
  });
  it('every template is valid and builds a complete site', () => {
    expect(TEMPLATES.length).toBeGreaterThanOrEqual(8);
    for (const t of TEMPLATES) {
      const p = projectFromTemplate(t.id);
      expect(validateProject(p)).toEqual([]);
      const files = buildSite(p, { mode: 'export', assets: [] }).files.map((f) => f.path);
      expect(files).toEqual(expect.arrayContaining(['index.html', 'css/style.css', 'css/responsive.css', 'js/main.js', 'js/navigation.js', 'README.txt']));
      expect(files.filter((f) => f.endsWith('.html')).length).toBe(p.pages.length);
    }
  });
});

describe('AI', () => {
  it('detects industries and generates multi-page sites', () => {
    expect(detectIndustry('a plumbing company').id).toBe('trades');
    expect(detectIndustry('premium modern restaurant').id).toBe('restaurant');
    const p = generateSite({ prompt: 'Create a professional homepage for a plumbing company called "AquaFix"' });
    expect(p.name).toBe('AquaFix');
    expect(p.pages.length).toBeGreaterThanOrEqual(4);
    expect(validateProject(p)).toEqual([]);
  });
  it('built-in assistant performs targeted edits', () => {
    const p = projectFromTemplate('summit-consulting');
    const home = p.pages[0];
    const before = home.elements.length;
    const r1 = runLocalAssistant(p, { message: 'Add a pricing section below the hero', pageId: home.id });
    expect(home.elements.length).toBe(before + 1);
    expect(home.elements[2].name).toBe('Pricing');
    expect(r1.changes.length).toBe(1);
    runLocalAssistant(p, { message: 'Make the navigation bar transparent', pageId: home.id });
    expect(home.elements[0].props.transparent).toBe(true);
    const r3 = runLocalAssistant(p, { message: 'Create an entire Careers page', pageId: home.id });
    expect(p.pages.some((x) => x.name === 'Careers')).toBe(true);
    expect(r3.pageId).toBeTruthy();
    runLocalAssistant(p, { message: 'Make this website look like a premium modern restaurant', pageId: home.id });
    expect(p.theme.fonts.heading).toBe('Cormorant Garamond');
    expect(validateProject(p)).toEqual([]);
  });
  it('inspects and auto-fixes issues', () => {
    const p = blankProject('Shop');
    p.pages[0].seo = { title: '', description: '' };
    const issues = inspectProject(p);
    expect(issues.some((i) => i.code === 'seo-title')).toBe(true);
    const fixed = autoFix(p, issues.filter((i) => i.fixable));
    expect(fixed.length).toBeGreaterThan(0);
    expect(p.pages[0].seo.title).not.toBe('');
  });
});
