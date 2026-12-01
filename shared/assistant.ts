/**
 * Built-in website assistant (works offline, no API key). It understands
 * common website-building requests and edits the project directly using the
 * same operations as the editor. When an Anthropic API key is configured the
 * server uses Claude instead (see server/ai.ts), with these same operations
 * exposed as tools.
 */
import type { ElementNode, Page, Project } from './types';
import { instantiate } from './components';
import { SECTION_PRESETS, findSectionPreset, SECTION_PAD } from './sections';
import { FONTS, THEME_PRESETS, fontStack, matchThemePreset, findThemePreset } from './theme';
import { addPage, getPage, OpError, setHomePage } from './ops';
import { applyGeneratedPages, detectIndustry, generatePageSections, guessNameFromPrompt, extractBusinessName } from './generator';
import { autoFix, inspectProject } from './inspect';
import { walkNodes } from './styles';
import { deepClone, stripTags } from './util';
import { bindLinks } from './templates';

export interface AssistantRequest {
  message: string;
  pageId?: string;
  selectedId?: string | null;
}

export interface AssistantResult {
  reply: string;
  changes: string[];
  /** Page the editor should switch to. */
  pageId?: string;
  /** Element the editor should select. */
  selectId?: string;
}

const COLOR_NAMES: Record<string, string> = {
  red: '#e11d48', crimson: '#b91c1c', orange: '#f97316', amber: '#f59e0b', yellow: '#eab308', gold: '#c8a96a', lime: '#65a30d', green: '#16a34a',
  emerald: '#059669', teal: '#0d9488', cyan: '#0891b2', sky: '#0284c7', blue: '#2563eb', navy: '#1e3a8a', indigo: '#4f46e5', violet: '#7c3aed',
  purple: '#9333ea', magenta: '#c026d3', pink: '#db2777', rose: '#e11d48', brown: '#92400e', black: '#111111', white: '#ffffff', gray: '#6b7280', grey: '#6b7280', coral: '#ff5a36', mint: '#10b981',
};

const HELP = `Here's what I can do directly on your site:
• **Generate** — "Create a professional homepage for a plumbing company" or "Build a website for a yoga studio called Still Point"
• **Pages** — "Create an entire About page", "Add a pricing page"
• **Sections** — "Add a pricing section below the hero", "Add testimonials before the footer", "Remove the FAQ section"
• **Design** — "Make this website look like a premium modern restaurant", "Use a dark theme", "Change the primary color to teal", "Use Playfair Display for headings", "Add more whitespace"
• **Navigation** — "Make the navigation bar transparent", "Make the menu sticky", "Center the menu"
• **Text** — select an element and say "Change the text to 'Welcome home'"
• **Quality** — "Check my site for errors" or "Fix all issues"
• **Ideas** — "Suggest layout improvements"`;

export function runLocalAssistant(project: Project, req: AssistantRequest): AssistantResult {
  const msg = req.message.trim();
  const m = msg.toLowerCase();
  const page = safePage(project, req.pageId);
  const changes: string[] = [];

  if (!m || /^(help|\?|what can you do|how do i use)/.test(m)) return { reply: HELP, changes };

  // --- Error detection & auto fix -------------------------------------------------------
  if (/\b(check|audit|scan|inspect|find|detect|review)\b.*\b(error|issue|problem|mistake|seo|accessib|broken)/.test(m) || /\bfix (all |the )?(issues|problems|errors|seo)\b/.test(m)) {
    const issues = inspectProject(project);
    if (/\bfix\b/.test(m)) {
      const fixed = autoFix(project, issues.filter((i) => i.fixable));
      const remaining = inspectProject(project).filter((i) => i.severity !== 'info');
      return { reply: fixed.length ? `Fixed ${fixed.length} issue${fixed.length === 1 ? '' : 's'}:\n${fixed.map((f) => `• ${f}`).join('\n')}${remaining.length ? `\n\n${remaining.length} issue(s) need a human decision:\n${remaining.slice(0, 8).map((i) => `• ${i.message}`).join('\n')}` : '\n\nNo remaining warnings. 🎉'}` : `Nothing could be fixed automatically.${remaining.length ? `\n${remaining.slice(0, 8).map((i) => `• ${i.message}`).join('\n')}` : ''}`, changes: fixed };
    }
    if (!issues.length) return { reply: 'I checked every page and found no problems. Nice work!', changes };
    const order = { error: 0, warning: 1, info: 2 };
    const sorted = [...issues].sort((a, b) => order[a.severity] - order[b.severity]);
    const counts = (['error', 'warning', 'info'] as const).map((s) => `${issues.filter((i) => i.severity === s).length} ${s}${s === 'info' ? '' : 's'}`).join(', ');
    const fixable = issues.filter((i) => i.fixable).length;
    return { reply: `I found ${counts}:\n${sorted.slice(0, 12).map((i) => `• ${i.severity === 'error' ? '⛔' : i.severity === 'warning' ? '⚠️' : 'ℹ️'} ${i.pageName ? `[${i.pageName}] ` : ''}${i.message}`).join('\n')}${sorted.length > 12 ? `\n…and ${sorted.length - 12} more.` : ''}${fixable ? `\n\nSay **"fix all issues"** and I'll fix the ${fixable} that can be fixed automatically.` : ''}`, changes };
  }

  // --- Layout suggestions ------------------------------------------------------------------
  if (/\b(suggest|ideas|recommend|what should i|how can i improve|improve (the )?(layout|design|page|site))\b/.test(m) && !/\bmake\b/.test(m)) {
    return { reply: suggestions(project, page), changes };
  }

  // --- Generate a whole website / homepage -------------------------------------------------
  const genSite = /\b(create|build|generate|make|design|set up)\b.*\b(website|web site|site)\b.*\bfor\b/.test(m) || /\b(website|site) for (a|an|my)\b/.test(m);
  const genHome = /\b(create|build|generate|make|design|write)\b.*\b(homepage|home page|landing page)\b.*\bfor\b/.test(m);
  if (genSite || genHome) {
    const profile = detectIndustry(msg);
    const name = extractBusinessName(msg) || (project.pages.length && project.settings.siteName && !/^untitled|my site|new site/i.test(project.settings.siteName) && !genSite ? project.settings.siteName : guessNameFromPrompt(msg, profile));
    const styleHint = matchThemePreset(msg);
    const preset = (styleHint && /premium|luxury|elegant|dark|minimal|modern|playful|bold|warm|fresh|neon/.test(m) ? styleHint : null) || findThemePreset(profile.theme);
    if (preset) project.theme = deepClone(preset.theme);
    project.settings.siteName = name;
    project.category = profile.label;
    project.description = profile.tagline(name);
    if (!project.settings.contactEmail) project.settings.contactEmail = `hello@${name.toLowerCase().replace(/[^a-z0-9]+/g, '')}.com`;
    if (genSite) {
      const oldPages = project.pages.splice(0, project.pages.length);
      project.navigation = { mode: 'auto', items: [] };
      const created = applyGeneratedPages(project, profile, name, profile.pages);
      changes.push(`Replaced ${oldPages.length} page(s) with a new ${created.length}-page ${profile.label.toLowerCase()} website for "${name}"`, `Applied the "${preset?.name}" theme`);
      return { reply: `Done! I built a ${created.length}-page website for **${name}** (${profile.label.toLowerCase()}): ${created.map((p) => p.name).join(', ')}. The previous version is saved in version history if you want it back.\n\nTry next: "Make it look more premium", "Add a gallery below the hero", or edit any text by double-clicking it.`, changes, pageId: created[0].id };
    }
    // Homepage only: regenerate the home page, keep the other pages.
    const home = project.pages.find((p) => p.isHome) || project.pages[0];
    const tmp: Project = { ...deepClone(project), pages: [] };
    const [generated] = applyGeneratedPages(tmp, profile, name, ['Home']);
    // ensure a contact page exists for CTA links
    if (!project.pages.some((p) => p.slug === 'contact')) {
      const contact = tmp.pages.find((p) => p.slug === 'contact');
      if (contact) project.pages.push({ ...contact, isHome: false });
      changes.push('Added a Contact page for call-to-action buttons');
    }
    if (home) {
      home.elements = generated.elements;
      home.seo = generated.seo;
    } else project.pages.unshift({ ...generated, isHome: true });
    bindLinks(project);
    changes.push(`Generated a new ${profile.label.toLowerCase()} homepage for "${name}"`, `Applied the "${preset?.name}" theme`);
    return { reply: `Your new homepage for **${name}** is ready: hero, services, stats, about, reviews and a call to action. Other pages were left untouched.`, changes, pageId: (home || project.pages[0]).id };
  }

  // --- Create a page -----------------------------------------------------------------------
  const pageMatch = /\b(?:create|add|make|build|generate|write|need)\b(?:\s+(?:me|us))?\s+(?:an?|the|new|another)?\s*(?:entire|full|complete|new)?\s*["“']?([a-z0-9 &'’-]{2,32}?)["”']?\s+page\b/i.exec(msg);
  if (pageMatch && !/\bsection\b/.test(m)) {
    let name = pageMatch[1].trim().replace(/^(an?|the|new|entire)\s+/i, '');
    name = name.replace(/\b\w/g, (c) => c.toUpperCase());
    if (/^(home|landing)$/i.test(name)) {
      return runLocalAssistant(project, { ...req, message: `${msg} for ${project.settings.siteName || project.name}`.replace(/page/, 'homepage') });
    }
    const sections = generatePageSections(project, name, msg).map(instantiate);
    const created = addPage(project, { name, elements: sections });
    changes.push(`Created page "${created.name}" (${created.slug}.html) with ${sections.length} sections`);
    return { reply: `Created the **${created.name}** page with ${sections.length} sections and added it to the navigation. It shares the site header and footer. Open it from the Pages panel or keep chatting to customize it.`, changes, pageId: created.id };
  }

  // --- Remove a section --------------------------------------------------------------------
  if (/\b(remove|delete|get rid of|drop)\b/.test(m) && page) {
    const target = findSectionByWords(page, m);
    if (target) {
      const idx = page.elements.indexOf(target);
      page.elements.splice(idx, 1);
      changes.push(`Removed ${describe(target)} from "${page.name}"`);
      return { reply: `Removed ${describe(target)}. You can undo with ⌘Z / Ctrl+Z.`, changes };
    }
    if (req.selectedId && /\b(this|selected|it)\b/.test(m)) {
      const removed = removeById(page.elements, req.selectedId);
      if (removed) {
        changes.push(`Removed ${describe(removed)}`);
        return { reply: `Removed the selected ${describe(removed)}.`, changes };
      }
    }
  }

  // --- Navigation bar ----------------------------------------------------------------------
  if (/\b(nav|navigation|navbar|menu bar|menu|header bar|top bar)\b/.test(m) && /\b(transparent|sticky|fixed|solid|center|centre|left|right|dark|light|white|cart|hide|show|remove.*button|cta)\b/.test(m)) {
    const navs: ElementNode[] = [];
    for (const p of project.pages) for (const e of p.elements) if (e.type === 'navbar') navs.push(e);
    if (!navs.length) return { reply: 'There is no navigation bar on this site yet. Try "Add a navigation bar".', changes };
    for (const nav of navs) {
      if (/\btransparent\b/.test(m) && !/\bnot transparent|no longer transparent\b/.test(m)) {
        nav.props.transparent = true;
        nav.styles.desktop = { ...(nav.styles.desktop || {}), color: /\bdark text\b/.test(m) ? 'var(--c-heading)' : '#ffffff' };
        delete nav.styles.desktop.borderBottom;
      }
      if (/\b(solid|not transparent|opaque)\b/.test(m)) {
        nav.props.transparent = false;
        nav.styles.desktop = { ...(nav.styles.desktop || {}), backgroundColor: 'var(--c-bg)', color: 'var(--c-heading)', borderBottom: '1px solid var(--c-border)' };
      }
      if (/\b(sticky|fixed)\b/.test(m)) nav.props.sticky = !/\bnot (sticky|fixed)\b/.test(m);
      if (/\b(center|centre)\b/.test(m)) nav.props.align = 'center';
      if (/\bright\b/.test(m) && !/\bcenter/.test(m)) nav.props.align = 'right';
      if (/\bdark\b/.test(m) && !/transparent/.test(m)) nav.styles.desktop = { ...(nav.styles.desktop || {}), backgroundColor: '#0b0b0f', color: '#ffffff', borderBottom: '1px solid rgba(255,255,255,0.08)' };
      if (/\b(light|white)\b/.test(m) && !/transparent/.test(m)) nav.styles.desktop = { ...(nav.styles.desktop || {}), backgroundColor: '#ffffff', color: 'var(--c-heading)' };
      if (/\bcart\b/.test(m)) nav.props.showCart = !/\b(hide|remove)\b/.test(m);
      if (/\b(remove|hide)\b.*\b(button|cta)\b/.test(m)) nav.props.ctaText = '';
    }
    // Transparent navs need a dark hero underneath on each page.
    const notes: string[] = [];
    if (navs.some((n) => n.props.transparent)) {
      for (const p of project.pages) {
        const first = p.elements.find((e) => e.type !== 'navbar');
        if (first && !first.styles?.desktop?.backgroundImage && !p.elements.some((e) => e.type === 'navbar' && !e.props.transparent)) notes.push(p.name);
      }
    }
    changes.push(`Updated the navigation bar on ${navs.length} page(s)`);
    return { reply: `Updated the navigation bar on every page.${notes.length ? ` Note: on ${notes.slice(0, 4).join(', ')} the first section has no background image, so a transparent bar with white text may be hard to read there — consider a page header with an image.` : ''}`, changes };
  }

  // --- Add a section -----------------------------------------------------------------------
  const wantsAdd = /\b(add|insert|put|include|create|place|append)\b/.test(m);
  const preset = wantsAdd ? findSectionPreset(m.replace(/\b(below|after|under|above|before)\b.*$/, '')) || findSectionPreset(m) : undefined;
  if (wantsAdd && preset && page) {
    const node = instantiate(preset.create());
    adaptSectionToSite(project, node);
    let index = page.elements.findIndex((e) => e.type === 'footer');
    if (index < 0) index = page.elements.length;
    const rel = /\b(below|after|under|beneath|above|before|at the top|at the bottom|at the end|at the start)\b(?:\s+(?:the|my|our))?\s*([a-z ]{0,30})/.exec(m);
    let where = 'before the footer';
    if (rel) {
      const dir = rel[1];
      if (/top|start/.test(dir)) {
        index = page.elements[0]?.type === 'navbar' ? 1 : 0;
        where = 'at the top of the page';
      } else if (/bottom|end/.test(dir)) {
        where = 'at the end of the page';
      } else {
        const target = findSectionByWords(page, rel[2] || '');
        if (target) {
          const ti = page.elements.indexOf(target);
          index = /below|after|under|beneath/.test(dir) ? ti + 1 : ti;
          where = `${/below|after|under|beneath/.test(dir) ? 'below' : 'above'} ${describe(target)}`;
        }
      }
    }
    if (preset.id === 'navbar') index = 0;
    page.elements.splice(index, 0, node);
    changes.push(`Added "${preset.label}" ${where} on "${page.name}"`);
    return { reply: `Added a **${preset.label}** section ${where}. Click any text in it to edit, or ask me to tweak it.`, changes, selectId: node.id };
  }

  // --- Theme / look & feel -----------------------------------------------------------------
  const colorMatch = /\b(primary|main|brand|accent|secondary|background|text|heading)\s+colou?r\b.*?\b(?:to|=|as|be)?\s*(#[0-9a-f]{3,8}|[a-z]+)\s*$/i.exec(msg) || /\bcolou?r\b.*\b(primary|accent|secondary|background)?\b.*?(#[0-9a-f]{3,8})/i.exec(msg);
  if (colorMatch) {
    const which = (colorMatch[1] || 'primary').toLowerCase();
    const raw = colorMatch[2].toLowerCase();
    const value = raw.startsWith('#') ? raw : COLOR_NAMES[raw];
    if (value) {
      const key = which === 'main' || which === 'brand' ? 'primary' : which;
      (project.theme.colors as any)[key] = value;
      if (key === 'primary') project.theme.colors.onPrimary = isLight(value) ? '#111111' : '#ffffff';
      changes.push(`Set theme ${key} color to ${value}`);
      return { reply: `Changed the ${key} color to ${value}. Every button, link and accent using the theme color updated automatically.`, changes };
    }
  }

  const fontMatch = FONTS.find((f) => m.includes(f.family.toLowerCase()));
  if (fontMatch && /\b(font|typeface|typography|use|switch|change|heading|body)\b/.test(m)) {
    const target = /\bbody|paragraph|text font\b/.test(m) && !/\bheading/.test(m) ? 'body' : /\b(all|everything|whole|both)\b/.test(m) ? 'both' : 'heading';
    if (target === 'heading' || target === 'both') project.theme.fonts.heading = fontMatch.family;
    if (target === 'body' || target === 'both') project.theme.fonts.body = fontMatch.family;
    changes.push(`Set ${target === 'both' ? 'all' : target} font to ${fontMatch.family}`);
    return { reply: `Switched the ${target === 'both' ? 'heading and body' : target} font to **${fontMatch.family}**.`, changes };
  }

  if (/\b(more|extra|bigger|increase)\b.*\b(space|spacing|whitespace|white space|padding|breathing room)\b/.test(m) || /\b(less|tighter|reduce|smaller|decrease)\b.*\b(space|spacing|whitespace|padding)\b/.test(m)) {
    const factor = /\b(less|tighter|reduce|smaller|decrease)\b/.test(m) ? 0.8 : 1.25;
    let count = 0;
    for (const p of project.pages) for (const e of p.elements) if (e.type === 'section') { scalePadding(e, factor); count++; }
    changes.push(`${factor > 1 ? 'Increased' : 'Reduced'} vertical spacing on ${count} sections`);
    return { reply: `${factor > 1 ? 'Added more' : 'Reduced'} breathing room on ${count} sections across the site.`, changes };
  }

  const looksLike = /\b(look|feel|style|styled|vibe|theme|design|make (it|this|the site|the website)|redesign)\b/.test(m);
  const darkMode = /\b(dark mode|dark theme|make it dark|darker)\b/.test(m);
  if (looksLike || darkMode) {
    let preset = darkMode ? THEME_PRESETS.find((p) => p.id === (/restaurant|food|luxury|premium|elegant/.test(m) || project.category === 'Restaurant' ? 'noir-gold' : 'midnight-saas')) : matchThemePreset(m);
    if (!preset && /\b(light|bright|clean)\b/.test(m)) preset = findThemePreset('modern-blue');
    if (preset) {
      const keepFontsIfUnmentioned = false;
      project.theme = deepClone(preset.theme);
      void keepFontsIfUnmentioned;
      // Dark presets: make sure light surfaces don't stay hard-coded white.
      changes.push(`Applied the "${preset.name}" design theme (colors, fonts, corner radius, buttons)`);
      const industry = detectIndustry(m);
      const extra = industry.id !== 'generic' && /\blike a\b/.test(m) ? ` I styled it for a ${industry.label.toLowerCase()} feel.` : '';
      return { reply: `Restyled the whole site with the **${preset.name}** theme — new palette, ${preset.theme.fonts.heading} + ${preset.theme.fonts.body} typography, ${preset.theme.buttonShape} buttons.${extra} Your content and layout are unchanged.\n\nWant more? Try "Make the navigation bar transparent" or "Add a gallery below the hero".`, changes };
    }
  }

  // --- Edit selected text ------------------------------------------------------------------
  const quoted = /["“']([^"”']{1,300})["”']/.exec(msg);
  if (req.selectedId && quoted && /\b(change|set|replace|rename|make|update|rewrite)\b/.test(m)) {
    const loc = findInPages(project, req.selectedId);
    if (loc && 'text' in loc.props) {
      loc.props.text = quoted[1];
      changes.push(`Changed text of selected ${loc.type}`);
      return { reply: `Updated the selected ${loc.type} to “${quoted[1]}”.`, changes, selectId: loc.id };
    }
  }
  if (/\b(rewrite|improve|punchier|shorter|more (exciting|professional|friendly|concise))\b/.test(m)) {
    const loc = req.selectedId ? findInPages(project, req.selectedId) : null;
    if (loc && typeof loc.props.text === 'string') {
      const before = stripTags(loc.props.text);
      const after = rewrite(before, m);
      if (after !== before) {
        loc.props.text = after;
        changes.push(`Rewrote selected ${loc.type}`);
        return { reply: `Rewrote it:\n“${after}”\n\nFor nuanced copywriting, connect Claude (set ANTHROPIC_API_KEY) and I'll use it automatically.`, changes, selectId: loc.id };
      }
    }
    return { reply: 'Select a heading or paragraph on the canvas first, then ask me to rewrite it — or tell me the exact words in quotes, e.g. Change the text to "Welcome to our studio".', changes };
  }

  // --- Custom code -------------------------------------------------------------------------
  const css = /```(?:css)?\s*([\s\S]+?)```/.exec(msg);
  if (css && /\bcss\b/.test(m)) {
    project.customCode.css = `${project.customCode.css || ''}\n${css[1].trim()}\n`.trim() + '\n';
    changes.push('Appended custom CSS');
    return { reply: 'Added your CSS to the site’s custom stylesheet (Code → CSS).', changes };
  }

  if (/\b(set|make)\b.*\bhome ?page\b/.test(m)) {
    const target = project.pages.find((p) => m.includes(p.name.toLowerCase()) && !p.isHome);
    if (target) {
      setHomePage(project, target.id);
      changes.push(`Set "${target.name}" as the home page`);
      return { reply: `"${target.name}" is now the home page (exported as index.html).`, changes };
    }
  }

  return {
    reply: `I'm not sure how to do that yet with the built-in assistant. ${HELP.split('\n').slice(1, 6).join('\n')}\n\nFor open-ended requests, add an ANTHROPIC_API_KEY to the server and I'll use Claude, or connect Claude Code through the MCP integration.`,
    changes,
  };
}

// ---------------------------------------------------------------------------

function safePage(project: Project, pageId?: string): Page | undefined {
  try {
    return getPage(project, pageId || null);
  } catch (e) {
    if (e instanceof OpError) return project.pages[0];
    throw e;
  }
}

const SECTION_WORDS: [RegExp, (e: ElementNode) => boolean][] = [
  [/\bhero|banner|intro|top section\b/, (e) => e.type === 'section' && /hero/i.test(e.name || '')],
  [/\bnav|navigation|menu bar|header bar\b/, (e) => e.type === 'navbar'],
  [/\bfooter\b/, (e) => e.type === 'footer'],
  [/\bheader\b/, (e) => e.type === 'section' && /hero|page header/i.test(e.name || '')],
];

function sectionHas(e: ElementNode, types: string[]): boolean {
  let found = false;
  walkNodes([e], (n) => { if (types.includes(n.type)) found = true; });
  return found;
}

function findSectionByWords(page: Page, text: string): ElementNode | undefined {
  const t = text.toLowerCase();
  for (const [re, test] of SECTION_WORDS) if (re.test(t)) {
    const hit = page.elements.find(test);
    if (hit) return hit;
    if (/hero|banner|intro|header/.test(t)) return page.elements.find((e) => e.type === 'section');
  }
  const byType: [RegExp, string[]][] = [
    [/pricing|plans|prices/, ['pricing']], [/testimonial|review/, ['testimonials']], [/faq|question|accordion/, ['accordion']], [/gallery|photos/, ['gallery']],
    [/contact|form/, ['form']], [/product|shop/, ['products']], [/menu/, ['menu']], [/logo|clients|partners/, ['logos']], [/map/, ['map']], [/video/, ['video']],
  ];
  for (const [re, types] of byType) if (re.test(t)) {
    const hit = page.elements.find((e) => sectionHas(e, types));
    if (hit) return hit;
  }
  const named = page.elements.find((e) => e.name && t.includes(e.name.toLowerCase()));
  if (named) return named;
  for (const word of ['features', 'services', 'about', 'stats', 'team', 'process', 'steps', 'call to action', 'cta', 'newsletter', 'blog']) {
    if (t.includes(word)) {
      const hit = page.elements.find((e) => (e.name || '').toLowerCase().includes(word === 'cta' ? 'call to action' : word === 'services' ? 'features' : word));
      if (hit) return hit;
    }
  }
  return undefined;
}

function describe(e: ElementNode): string {
  if (e.type === 'navbar') return 'the navigation bar';
  if (e.type === 'footer') return 'the footer';
  if (e.name) return `the ${e.name.toLowerCase().replace(/ section$/, '')} section`;
  const heading = (() => {
    let t = '';
    walkNodes([e], (n) => { if (!t && n.type === 'heading') t = stripTags(n.props.text); });
    return t;
  })();
  return heading ? `the “${heading.length > 40 ? heading.slice(0, 39) + '…' : heading}” section` : 'that section';
}

function removeById(list: ElementNode[], id: string): ElementNode | null {
  for (let i = 0; i < list.length; i++) {
    if (list[i].id === id) return list.splice(i, 1)[0];
    const r = list[i].children ? removeById(list[i].children!, id) : null;
    if (r) return r;
  }
  return null;
}

function findInPages(project: Project, id: string): ElementNode | null {
  let found: ElementNode | null = null;
  for (const p of project.pages) walkNodes(p.elements, (n) => { if (n.id === id) found = n; });
  return found;
}

function isLight(hex: string): boolean {
  const h = hex.replace('#', '');
  const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h.slice(0, 6);
  const r = parseInt(full.slice(0, 2), 16), g = parseInt(full.slice(2, 4), 16), b = parseInt(full.slice(4, 6), 16);
  return (r * 299 + g * 587 + b * 114) / 1000 > 160;
}

function scalePadding(e: ElementNode, factor: number): void {
  for (const bp of ['desktop', 'tablet', 'mobile'] as const) {
    const s = e.styles[bp];
    if (!s) continue;
    for (const k of ['paddingTop', 'paddingBottom']) {
      const v = parseFloat(s[k]);
      if (isFinite(v) && /px$/.test(s[k])) s[k] = `${Math.round(v * factor)}px`;
    }
  }
  if (!e.styles.desktop?.paddingTop) {
    const pad = SECTION_PAD(Math.round(112 * factor));
    e.styles.desktop = { ...(e.styles.desktop || {}), ...pad.desktop };
  }
}

/** Give a freshly inserted preset the site's own name and contact details. */
function adaptSectionToSite(project: Project, node: ElementNode): void {
  const name = project.settings.siteName || project.name;
  walkNodes([node], (n) => {
    if ((n.type === 'navbar' || n.type === 'footer') && n.props.logoText === 'Brand') n.props.logoText = name;
    if (n.type === 'footer' && typeof n.props.copyright === 'string') n.props.copyright = n.props.copyright.replace('Brand', name);
    if (n.type === 'text' && project.settings.contactEmail && n.props.text === 'hello@example.com') n.props.text = project.settings.contactEmail;
  });
  const contact = project.pages.find((p) => /contact|reserv/.test(p.slug));
  if (contact) walkNodes([node], (n) => { if (n.type === 'button' && n.props.link?.type === 'none') n.props.link = { type: 'page', pageId: contact.id }; });
}

function suggestions(project: Project, page?: Page): string {
  if (!page) return 'Add a page first.';
  const has = (types: string[]) => page.elements.some((e) => sectionHas(e, types));
  const named = (re: RegExp) => page.elements.some((e) => re.test(e.name || ''));
  const tips: string[] = [];
  if (!page.elements.some((e) => e.type === 'navbar')) tips.push('Add a navigation bar so visitors can move between pages → "Add a navigation bar"');
  if (page.isHome && !named(/hero/i)) tips.push('Open with a strong hero: one clear promise and one main button → "Add a hero section at the top"');
  if (!has(['testimonials']) && !has(['logos'])) tips.push('Add social proof — testimonials or client logos build trust → "Add testimonials below the hero"');
  if (!named(/call to action|cta|newsletter/i) && !has(['form'])) tips.push('End with a clear call to action → "Add a call to action before the footer"');
  if (page.isHome && !has(['accordion'])) tips.push('Answer objections with a short FAQ → "Add an FAQ section"');
  if (!project.pages.some((p) => /contact/.test(p.slug))) tips.push('Create a contact page → "Create a contact page"');
  const sections = page.elements.filter((e) => e.type === 'section').length;
  if (sections > 9) tips.push(`This page has ${sections} sections; consider moving some to their own page to keep it focused.`);
  const issues = inspectProject(project, { pageId: page.id }).filter((i) => i.severity !== 'info');
  if (issues.length) tips.push(`Fix ${issues.length} quality issue(s) (SEO, alt text, links) → "Fix all issues"`);
  if (!tips.length) return `“${page.name}” already follows a solid structure. Ideas: try a different look ("Make it look more premium"), add a video section, or tighten copy by selecting a heading and asking me to make it punchier.`;
  return `Suggestions for “${page.name}”:\n${tips.map((t) => `• ${t}`).join('\n')}`;
}

function rewrite(text: string, instruction: string): string {
  let t = text.trim();
  if (/shorter|concise|punchier/.test(instruction)) {
    t = t.split(/(?<=[.!?])\s+/)[0];
    t = t.replace(/\b(really|very|just|actually|basically|simply|truly|in order to)\b\s*/gi, '').replace(/\s+/g, ' ').trim();
  }
  if (/exciting|punchier|bold/.test(instruction) && !/[!]$/.test(t) && t.split(' ').length <= 10) t = t.replace(/[.]?$/, '.');
  if (/professional/.test(instruction)) t = t.replace(/\bgonna\b/gi, 'going to').replace(/\bawesome\b/gi, 'exceptional').replace(/!+/g, '.');
  if (/friendly/.test(instruction)) t = t.replace(/^We /, 'Hey there — we ').replace(/\.$/, ' 🙂');
  return t;
}
