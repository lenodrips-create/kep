/**
 * Section presets: professionally designed, fully editable blocks built from
 * regular components. Used by the "Sections" library, templates, the AI
 * assistant and the MCP add_section tool.
 */
import { n, unsplash, type NodeSeed } from './components';
import type { LinkValue, StyleMap } from './types';

type Btn = { text: string; link?: LinkValue | string; variant?: string; icon?: string };

const L = (link?: LinkValue | string): LinkValue | string => link ?? { type: 'none' };

/** Re-scopes theme variables so text inside reads well on a dark background. */
export function darkVars(bg = 'var(--c-secondary)'): StyleMap {
  return {
    backgroundColor: bg,
    color: 'var(--c-text)',
    '--c-heading': '#ffffff',
    '--c-text': 'rgba(255,255,255,0.78)',
    '--c-muted': 'rgba(255,255,255,0.62)',
    '--c-border': 'rgba(255,255,255,0.14)',
    '--c-bg': 'rgba(255,255,255,0.04)',
    '--c-surface': 'rgba(255,255,255,0.06)',
  };
}

export const SECTION_PAD = (top = 112, bottom = top): { desktop: StyleMap; tablet: StyleMap; mobile: StyleMap } => ({
  desktop: { paddingTop: `${top}px`, paddingBottom: `${bottom}px` },
  tablet: { paddingTop: `${Math.round(top * 0.8)}px`, paddingBottom: `${Math.round(bottom * 0.8)}px` },
  mobile: { paddingTop: `${Math.round(top * 0.6)}px`, paddingBottom: `${Math.round(bottom * 0.6)}px` },
});

function section(styles: { desktop?: StyleMap; tablet?: StyleMap; mobile?: StyleMap }, children: NodeSeed[], extra: Partial<NodeSeed> & { overlay?: string; tag?: string } = {}): NodeSeed {
  const pad = SECTION_PAD();
  const { overlay, tag, ...rest } = extra;
  return n('section', { tag: tag || 'section', ...(overlay ? { overlay } : {}) }, {
    desktop: { ...pad.desktop, ...(styles.desktop || {}) },
    tablet: { ...pad.tablet, ...(styles.tablet || {}) },
    mobile: { ...pad.mobile, ...(styles.mobile || {}) },
  }, children, rest);
}

export function eyebrow(text: string, styles: StyleMap = {}): NodeSeed {
  return n('text', { text }, { desktop: { fontSize: '13px', fontWeight: '700', letterSpacing: '0.16em', textTransform: 'uppercase', color: 'var(--c-primary)', ...styles } }, undefined, { name: 'Eyebrow' });
}

export function button(b: Btn, size = 'lg'): NodeSeed {
  return n('button', { text: b.text, link: L(b.link), variant: b.variant || 'primary', size, icon: b.icon ?? (b.variant && b.variant !== 'primary' ? 'none' : 'arrow-right'), iconPosition: 'right' });
}

export function buttonRow(buttons: Btn[], align: 'center' | 'start' = 'start', size = 'lg'): NodeSeed {
  return n('container', { link: { type: 'none' } }, { desktop: { display: 'flex', flexDirection: 'row', flexWrap: 'wrap', gap: '12px', alignItems: 'center', justifyContent: align === 'center' ? 'center' : 'flex-start', marginTop: '12px' } }, buttons.map((b) => button(b, size)), { name: 'Buttons' });
}

export function sectionHeader(o: { eyebrow?: string; title: string; subtitle?: string; align?: 'center' | 'start'; maxWidth?: string; level?: string }): NodeSeed {
  const center = o.align !== 'start';
  const kids: NodeSeed[] = [];
  if (o.eyebrow) kids.push(eyebrow(o.eyebrow));
  kids.push(n('heading', { text: o.title, level: o.level || 'h2' }));
  if (o.subtitle) kids.push(n('text', { text: o.subtitle }, { desktop: { fontSize: '19px', color: 'var(--c-muted)', lineHeight: '1.6' }, mobile: { fontSize: '17px' } }));
  return n('container', { link: { type: 'none' } }, { desktop: { display: 'flex', flexDirection: 'column', gap: '16px', maxWidth: o.maxWidth || '760px', alignItems: center ? 'center' : 'flex-start', textAlign: center ? 'center' : 'left', marginLeft: center ? 'auto' : '0', marginRight: center ? 'auto' : '0', marginBottom: '32px', width: '100%' } }, kids, { name: 'Section header' });
}

// ---------------------------------------------------------------------------
// Navigation & footer
// ---------------------------------------------------------------------------

export function navbarSeed(o: { logo: string; cta?: string; ctaLink?: LinkValue | string; transparent?: boolean; light?: boolean; showCart?: boolean; align?: 'right' | 'center'; styles?: StyleMap }): NodeSeed {
  const styles: StyleMap = o.transparent
    ? { color: o.light === false ? 'var(--c-heading)' : '#ffffff' }
    : { backgroundColor: 'var(--c-bg)', borderBottom: '1px solid var(--c-border)' };
  return n('navbar', { logoText: o.logo, logoImage: '', ctaText: o.cta ?? '', ctaLink: L(o.ctaLink), align: o.align || 'right', sticky: true, transparent: !!o.transparent, showCart: !!o.showCart }, { desktop: { ...styles, ...(o.styles || {}) } });
}

export function footerSeed(o: { logo: string; tagline: string; columns?: { title: string; links: { label: string; link?: LinkValue | string }[] }[]; social?: { network: string; url: string }[]; dark?: boolean; styles?: StyleMap }): NodeSeed {
  return n('footer', {
    logoText: o.logo,
    tagline: o.tagline,
    columns: (o.columns || []).map((c) => ({ title: c.title, links: c.links.map((l) => ({ label: l.label, link: L(l.link) })) })),
    social: o.social || [{ network: 'instagram', url: 'https://instagram.com' }, { network: 'x', url: 'https://x.com' }, { network: 'linkedin', url: 'https://linkedin.com' }],
    copyright: `© {year} ${o.logo}. All rights reserved.`,
  }, { desktop: o.dark === false ? { backgroundColor: 'var(--c-surface)', color: 'var(--c-heading)', ...(o.styles || {}) } : { backgroundColor: 'var(--c-secondary)', color: '#ffffff', ...(o.styles || {}) } });
}

// ---------------------------------------------------------------------------
// Heroes
// ---------------------------------------------------------------------------

export function heroImage(o: { eyebrow?: string; title: string; subtitle: string; buttons?: Btn[]; image: string; overlay?: string; align?: 'center' | 'start'; minHeight?: string; titleSize?: string }): NodeSeed {
  const center = o.align !== 'start';
  const kids: NodeSeed[] = [];
  if (o.eyebrow) kids.push(eyebrow(o.eyebrow, { color: '#ffffff', opacity: '0.85' }));
  kids.push(n('heading', { text: o.title, level: 'h1' }, { desktop: { maxWidth: '900px', color: '#ffffff', ...(o.titleSize ? { fontSize: o.titleSize } : {}) }, mobile: o.titleSize ? { fontSize: '44px' } : {} }));
  kids.push(n('text', { text: o.subtitle }, { desktop: { maxWidth: '640px', fontSize: '20px', color: 'rgba(255,255,255,0.86)', lineHeight: '1.6' }, mobile: { fontSize: '17px' } }));
  if (o.buttons?.length) kids.push(buttonRow(o.buttons, center ? 'center' : 'start'));
  return section(
    {
      desktop: { minHeight: o.minHeight || '88vh', justifyContent: 'center', alignItems: center ? 'center' : 'flex-start', textAlign: center ? 'center' : 'left', backgroundImage: `url("${o.image}")`, backgroundColor: '#111111', paddingTop: '160px', paddingBottom: '120px' },
      mobile: { minHeight: '80vh', paddingTop: '120px', paddingBottom: '72px' },
    },
    kids,
    { overlay: o.overlay || 'linear-gradient(180deg, rgba(0,0,0,0.55) 0%, rgba(0,0,0,0.35) 45%, rgba(0,0,0,0.65) 100%)', name: 'Hero', animation: undefined },
  );
}

export function heroSplit(o: { eyebrow?: string; title: string; subtitle: string; buttons?: Btn[]; image: string; imageSide?: 'left' | 'right'; bullets?: string[]; bg?: string; note?: string }): NodeSeed {
  const textCol: NodeSeed[] = [];
  if (o.eyebrow) textCol.push(eyebrow(o.eyebrow));
  textCol.push(n('heading', { text: o.title, level: 'h1' }));
  textCol.push(n('text', { text: o.subtitle }, { desktop: { fontSize: '20px', color: 'var(--c-muted)', maxWidth: '560px', lineHeight: '1.6' }, mobile: { fontSize: '17px' } }));
  if (o.bullets?.length) textCol.push(n('list', { icon: 'check-circle', items: o.bullets.map((t) => ({ text: t })) }, { desktop: { marginTop: '4px' } }));
  if (o.buttons?.length) textCol.push(buttonRow(o.buttons, 'start'));
  if (o.note) textCol.push(n('text', { text: o.note }, { desktop: { fontSize: '14px', color: 'var(--c-muted)' } }));
  const image = n('image', { src: o.image, alt: o.title.replace(/<[^>]+>/g, ''), caption: '', link: { type: 'none' }, lightbox: false }, { desktop: { width: '100%', aspectRatio: '4 / 5', objectFit: 'cover', borderRadius: 'var(--radius-lg)', boxShadow: '0 40px 80px -40px rgba(15,23,42,0.45)' }, mobile: { aspectRatio: '4 / 3' } }, undefined, { animation: 'fade-in' });
  const cols = [n('column', {}, { desktop: { gap: '20px', justifyContent: 'center' } }, textCol), n('column', {}, {}, [image])];
  if (o.imageSide === 'left') cols.reverse();
  return section(
    { desktop: { paddingTop: '96px', paddingBottom: '112px', ...(o.bg ? { backgroundColor: o.bg } : {}) }, mobile: { paddingTop: '48px', paddingBottom: '64px' } },
    [n('columns', {}, { desktop: { gridTemplateColumns: '1.05fr 0.95fr', gap: '72px', alignItems: 'center' }, tablet: { gap: '40px' }, mobile: { gridTemplateColumns: '1fr', gap: '40px' } }, cols)],
    { name: 'Hero' },
  );
}

export function heroMinimal(o: { eyebrow?: string; title: string; subtitle?: string; buttons?: Btn[]; align?: 'center' | 'start'; bg?: string; titleSize?: string }): NodeSeed {
  const center = o.align === 'center';
  const kids: NodeSeed[] = [];
  if (o.eyebrow) kids.push(eyebrow(o.eyebrow));
  kids.push(n('heading', { text: o.title, level: 'h1' }, { desktop: { fontSize: o.titleSize || 'clamp(3rem, 2rem + 5vw, 6.5rem)', lineHeight: '0.98', maxWidth: '1100px' } }));
  if (o.subtitle) kids.push(n('text', { text: o.subtitle }, { desktop: { fontSize: '21px', maxWidth: '620px', color: 'var(--c-muted)' }, mobile: { fontSize: '18px' } }));
  if (o.buttons?.length) kids.push(buttonRow(o.buttons, center ? 'center' : 'start'));
  return section({ desktop: { paddingTop: '160px', paddingBottom: '120px', gap: '28px', alignItems: center ? 'center' : 'flex-start', textAlign: center ? 'center' : 'left', ...(o.bg ? { backgroundColor: o.bg } : {}) }, mobile: { paddingTop: '96px', paddingBottom: '72px' } }, kids, { name: 'Hero' });
}

export function pageHeader(o: { eyebrow?: string; title: string; subtitle?: string; image?: string; dark?: boolean }): NodeSeed {
  const kids: NodeSeed[] = [];
  if (o.eyebrow) kids.push(eyebrow(o.eyebrow, o.image ? { color: '#ffffff', opacity: '0.85' } : {}));
  kids.push(n('heading', { text: o.title, level: 'h1' }, { desktop: { maxWidth: '860px', ...(o.image ? { color: '#ffffff' } : {}) } }));
  if (o.subtitle) kids.push(n('text', { text: o.subtitle }, { desktop: { fontSize: '19px', maxWidth: '640px', color: o.image ? 'rgba(255,255,255,0.85)' : 'var(--c-muted)' }, mobile: { fontSize: '17px' } }));
  if (o.image)
    return section({ desktop: { paddingTop: '180px', paddingBottom: '110px', alignItems: 'center', textAlign: 'center', backgroundImage: `url("${o.image}")`, backgroundColor: '#111111' }, mobile: { paddingTop: '130px', paddingBottom: '64px' } }, kids, { overlay: 'rgba(0,0,0,0.55)', name: 'Page header' });
  return section({ desktop: { paddingTop: '120px', paddingBottom: '64px', alignItems: 'center', textAlign: 'center', ...(o.dark ? darkVars() : { backgroundColor: 'var(--c-surface)' }) }, mobile: { paddingTop: '72px', paddingBottom: '48px' } }, kids, { name: 'Page header' });
}

// ---------------------------------------------------------------------------
// Content sections
// ---------------------------------------------------------------------------

export function logosStrip(o: { title?: string; names: string[]; bg?: string }): NodeSeed {
  const kids: NodeSeed[] = [];
  if (o.title) kids.push(n('text', { text: o.title }, { desktop: { textAlign: 'center', fontSize: '14px', color: 'var(--c-muted)', fontWeight: '500' } }));
  kids.push(n('logos', { items: o.names.map((name) => ({ name, image: '' })) }, { desktop: { color: 'var(--c-heading)' } }));
  return section({ desktop: { paddingTop: '48px', paddingBottom: '48px', gap: '24px', ...(o.bg ? { backgroundColor: o.bg } : { borderBottom: '1px solid var(--c-border)' }) } }, kids, { name: 'Logos' });
}

export function features(o: { eyebrow?: string; title: string; subtitle?: string; items: { icon: string; title: string; text: string }[]; columns?: number; style?: 'cards' | 'plain'; bg?: string; dark?: boolean; anchor?: string }): NodeSeed {
  const cols = o.columns || 3;
  const items = o.items.map((it) =>
    o.style === 'plain'
      ? n('container', { link: { type: 'none' } }, { desktop: { gap: '14px' } }, [
          n('icon', { icon: it.icon, shape: 'square', link: { type: 'none' } }, { desktop: { fontSize: '22px', color: 'var(--c-primary)' } }),
          n('heading', { text: it.title, level: 'h3' }, { desktop: { fontSize: '21px' } }),
          n('text', { text: it.text }, { desktop: { color: 'var(--c-muted)', fontSize: '16px' } }),
        ])
      : n('card', { link: { type: 'none' } }, { desktop: { padding: '32px', gap: '14px', backgroundColor: o.bg || o.dark ? 'var(--c-bg)' : 'var(--c-surface)', borderColor: 'transparent' }, hover: {} }, [
          n('icon', { icon: it.icon, shape: 'square', link: { type: 'none' } }, { desktop: { fontSize: '22px', color: 'var(--c-primary)' } }),
          n('heading', { text: it.title, level: 'h3' }, { desktop: { fontSize: '21px', marginTop: '6px' } }),
          n('text', { text: it.text }, { desktop: { color: 'var(--c-muted)', fontSize: '16px' } }),
        ]),
  );
  return section({ desktop: { ...(o.dark ? darkVars() : o.bg ? { backgroundColor: o.bg } : {}) } }, [
    sectionHeader({ eyebrow: o.eyebrow, title: o.title, subtitle: o.subtitle }),
    n('grid', {}, { desktop: { gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`, gap: o.style === 'plain' ? '48px 40px' : '24px' }, tablet: { gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' }, mobile: { gridTemplateColumns: 'minmax(0, 1fr)', gap: '20px' } }, items, { animation: 'fade-up' }),
  ], { name: 'Features', anchor: o.anchor });
}

export function aboutSplit(o: { eyebrow?: string; title: string; text: string | string[]; bullets?: string[]; image: string; imageSide?: 'left' | 'right'; buttons?: Btn[]; bg?: string; stats?: { value: string; label: string }[]; anchor?: string; aspect?: string }): NodeSeed {
  const textCol: NodeSeed[] = [];
  if (o.eyebrow) textCol.push(eyebrow(o.eyebrow));
  textCol.push(n('heading', { text: o.title, level: 'h2' }));
  for (const t of Array.isArray(o.text) ? o.text : [o.text]) textCol.push(n('text', { text: t }, { desktop: { color: 'var(--c-muted)', fontSize: '17.5px' } }));
  if (o.bullets?.length) textCol.push(n('list', { icon: 'check', items: o.bullets.map((t) => ({ text: t })) }, { desktop: { marginTop: '6px', color: 'var(--c-heading)', fontWeight: '500' } }));
  if (o.stats?.length)
    textCol.push(
      n('grid', {}, { desktop: { gridTemplateColumns: `repeat(${o.stats.length}, minmax(0, 1fr))`, gap: '24px', marginTop: '16px', paddingTop: '28px', borderTop: '1px solid var(--c-border)' }, mobile: { gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' } },
        o.stats.map((s) => n('container', { link: { type: 'none' } }, { desktop: { gap: '4px' } }, [n('heading', { text: s.value, level: 'h3' }, { desktop: { fontSize: '36px', color: 'var(--c-primary)' } }), n('text', { text: s.label }, { desktop: { fontSize: '14px', color: 'var(--c-muted)' } })]))),
    );
  if (o.buttons?.length) textCol.push(buttonRow(o.buttons, 'start', 'md'));
  const image = n('image', { src: o.image, alt: String(o.title).replace(/<[^>]+>/g, ''), caption: '', link: { type: 'none' }, lightbox: false }, { desktop: { width: '100%', aspectRatio: o.aspect || '4 / 5', objectFit: 'cover', borderRadius: 'var(--radius-lg)' }, mobile: { aspectRatio: '4 / 3' } }, undefined, { animation: 'fade-up' });
  const cols = [n('column', {}, {}, [image]), n('column', {}, { desktop: { gap: '20px', justifyContent: 'center' } }, textCol)];
  if (o.imageSide === 'right') cols.reverse();
  return section({ desktop: { ...(o.bg ? { backgroundColor: o.bg } : {}) } }, [
    n('columns', {}, { desktop: { gridTemplateColumns: '1fr 1fr', gap: '80px', alignItems: 'center' }, tablet: { gap: '48px' }, mobile: { gridTemplateColumns: '1fr', gap: '36px' } }, cols),
  ], { name: 'About', anchor: o.anchor });
}

export function statsBand(o: { items: { value: string; label: string }[]; dark?: boolean; bg?: string; title?: string }): NodeSeed {
  const kids: NodeSeed[] = [];
  if (o.title) kids.push(sectionHeader({ title: o.title }));
  kids.push(
    n('grid', {}, { desktop: { gridTemplateColumns: `repeat(${o.items.length}, minmax(0, 1fr))`, gap: '32px' }, tablet: { gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' }, mobile: { gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '28px 16px' } },
      o.items.map((s) => n('container', { link: { type: 'none' } }, { desktop: { gap: '6px', alignItems: 'center', textAlign: 'center' } }, [
        n('heading', { text: s.value, level: 'h2' }, { desktop: { fontSize: '56px', color: o.dark ? '#ffffff' : 'var(--c-primary)' }, mobile: { fontSize: '40px' } }),
        n('text', { text: s.label }, { desktop: { fontSize: '15px', color: 'var(--c-muted)' } }),
      ])), { animation: 'fade-up' }),
  );
  return section({ desktop: { paddingTop: '80px', paddingBottom: '80px', ...(o.dark ? darkVars(o.bg) : o.bg ? { backgroundColor: o.bg } : {}) } }, kids, { name: 'Stats' });
}

export function testimonialsSection(o: { eyebrow?: string; title: string; subtitle?: string; items?: { quote: string; name: string; role: string; avatar?: string; rating?: number }[]; bg?: string; dark?: boolean }): NodeSeed {
  const props: Record<string, any> = {};
  if (o.items) props.items = o.items.map((t) => ({ rating: 5, avatar: '', ...t }));
  const t = n('testimonials', props, { desktop: { gridTemplateColumns: `repeat(${Math.min(3, o.items?.length || 3)}, minmax(0, 1fr))`, gap: '24px' }, tablet: { gridTemplateColumns: 'minmax(0, 1fr)' } }, undefined, { animation: 'fade-up' });
  return section({ desktop: { ...(o.dark ? darkVars() : o.bg ? { backgroundColor: o.bg } : {}) } }, [sectionHeader({ eyebrow: o.eyebrow, title: o.title, subtitle: o.subtitle }), t], { name: 'Testimonials' });
}

export function pricingSection(o: { eyebrow?: string; title: string; subtitle?: string; plans?: any[]; bg?: string; anchor?: string }): NodeSeed {
  const props: Record<string, any> = {};
  if (o.plans) props.plans = o.plans.map((p) => ({ period: '/month', description: '', features: '', ctaText: 'Get started', ctaLink: { type: 'none' }, featured: false, badge: '', ...p }));
  const count = o.plans?.length || 3;
  return section({ desktop: { ...(o.bg ? { backgroundColor: o.bg } : {}) } }, [
    sectionHeader({ eyebrow: o.eyebrow, title: o.title, subtitle: o.subtitle }),
    n('pricing', props, { desktop: { gridTemplateColumns: `repeat(${count}, minmax(0, 1fr))`, gap: '24px', alignItems: 'stretch', maxWidth: count < 3 ? '820px' : '100%', marginLeft: 'auto', marginRight: 'auto', width: '100%' }, tablet: { gridTemplateColumns: 'minmax(0, 1fr)', maxWidth: '520px' } }, undefined, { animation: 'fade-up' }),
  ], { name: 'Pricing', anchor: o.anchor });
}

export function ctaBanner(o: { title: string; text?: string; buttons: Btn[]; style?: 'primary' | 'dark' | 'image' | 'surface'; image?: string; boxed?: boolean }): NodeSeed {
  const style = o.style || 'primary';
  const vars: StyleMap =
    style === 'primary'
      ? { backgroundColor: 'var(--c-primary)', color: 'var(--c-on-primary)', '--c-heading': 'var(--c-on-primary)', '--c-muted': 'color-mix(in srgb, var(--c-on-primary) 80%, transparent)' }
      : style === 'dark'
        ? darkVars()
        : style === 'surface'
          ? { backgroundColor: 'var(--c-surface)' }
          : { backgroundImage: `url("${o.image}")`, backgroundColor: '#111', '--c-heading': '#ffffff', '--c-muted': 'rgba(255,255,255,0.82)' };
  const btns = o.buttons.map((b, i) => ({ ...b, variant: b.variant || (style === 'primary' ? (i === 0 ? 'light' : 'ghost') : i === 0 ? 'primary' : 'outline') }));
  const inner: NodeSeed[] = [n('heading', { text: o.title, level: 'h2' }, { desktop: { maxWidth: '760px' } })];
  if (o.text) inner.push(n('text', { text: o.text }, { desktop: { fontSize: '19px', maxWidth: '600px', color: 'var(--c-muted)' } }));
  inner.push(buttonRow(btns, 'center'));
  if (o.boxed) {
    return section({}, [n('container', { link: { type: 'none' } }, { desktop: { ...vars, alignItems: 'center', textAlign: 'center', gap: '18px', padding: '80px 48px', borderRadius: 'var(--radius-lg)', overflow: 'hidden' }, mobile: { padding: '56px 24px' } }, inner, { name: 'CTA box' })], { name: 'Call to action' });
  }
  return section({ desktop: { ...vars, alignItems: 'center', textAlign: 'center', gap: '18px', paddingTop: '104px', paddingBottom: '104px' } }, inner, { name: 'Call to action', ...(style === 'image' ? { overlay: 'rgba(0,0,0,0.6)' } : {}) });
}

export function contactSection(o: { eyebrow?: string; title: string; text?: string; email?: string; phone?: string; address?: string; hours?: string; map?: boolean; bg?: string; anchor?: string }): NodeSeed {
  const info: NodeSeed[] = [];
  if (o.eyebrow) info.push(eyebrow(o.eyebrow));
  info.push(n('heading', { text: o.title, level: 'h2' }));
  if (o.text) info.push(n('text', { text: o.text }, { desktop: { color: 'var(--c-muted)', fontSize: '17.5px' } }));
  const row = (icon: string, label: string, value: string, link?: LinkValue): NodeSeed =>
    n('container', { link: link || { type: 'none' } }, { desktop: { display: 'flex', flexDirection: 'row', gap: '16px', alignItems: 'center' } }, [
      n('icon', { icon, shape: 'circle', link: { type: 'none' } }, { desktop: { fontSize: '18px', color: 'var(--c-primary)' } }),
      n('container', { link: { type: 'none' } }, { desktop: { gap: '0px' } }, [
        n('text', { text: label }, { desktop: { fontSize: '13px', color: 'var(--c-muted)', textTransform: 'uppercase', letterSpacing: '0.08em', fontWeight: '600' } }),
        n('text', { text: value }, { desktop: { color: 'var(--c-heading)', fontWeight: '600', fontSize: '16.5px' } }),
      ]),
    ]);
  const rows: NodeSeed[] = [];
  if (o.email) rows.push(row('mail', 'Email', o.email, { type: 'email', email: o.email }));
  if (o.phone) rows.push(row('phone', 'Phone', o.phone, { type: 'phone', phone: o.phone }));
  if (o.address) rows.push(row('map-pin', 'Visit', o.address));
  if (o.hours) rows.push(row('clock', 'Hours', o.hours));
  info.push(n('container', { link: { type: 'none' } }, { desktop: { gap: '20px', marginTop: '12px' } }, rows, { name: 'Contact details' }));
  const formCard = n('card', { link: { type: 'none' } }, { desktop: { padding: '40px', gap: '20px', boxShadow: '0 30px 60px -32px rgba(15,23,42,0.28)', backgroundColor: 'var(--c-bg)' }, mobile: { padding: '24px' } }, [
    n('heading', { text: 'Send us a message', level: 'h3' }, { desktop: { fontSize: '22px' } }),
    n('form', {}, {}),
  ]);
  const kids: NodeSeed[] = [n('columns', {}, { desktop: { gridTemplateColumns: '0.9fr 1.1fr', gap: '72px', alignItems: 'start' }, tablet: { gap: '40px' }, mobile: { gridTemplateColumns: '1fr', gap: '40px' } }, [n('column', {}, { desktop: { gap: '18px' } }, info), n('column', {}, {}, [formCard])])];
  if (o.map && o.address) kids.push(n('map', { address: o.address, zoom: 14 }, { desktop: { width: '100%', height: '380px', borderRadius: 'var(--radius-lg)', marginTop: '48px' } }));
  return section({ desktop: { ...(o.bg ? { backgroundColor: o.bg } : { backgroundColor: 'var(--c-surface)' }) } }, kids, { name: 'Contact', anchor: o.anchor || 'contact' });
}

export function gallerySection(o: { eyebrow?: string; title?: string; subtitle?: string; images: { src: string; alt: string; caption?: string }[]; columns?: number; aspect?: string; bg?: string }): NodeSeed {
  const kids: NodeSeed[] = [];
  if (o.title) kids.push(sectionHeader({ eyebrow: o.eyebrow, title: o.title, subtitle: o.subtitle }));
  kids.push(n('gallery', { images: o.images.map((i) => ({ caption: '', ...i })), aspect: o.aspect || '1 / 1', lightbox: true }, { desktop: { gridTemplateColumns: `repeat(${o.columns || 3}, minmax(0, 1fr))`, gap: '16px' }, mobile: { gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '8px' } }, undefined, { animation: 'fade-up' }));
  return section({ desktop: { ...(o.bg ? { backgroundColor: o.bg } : {}) } }, kids, { name: 'Gallery' });
}

export function teamSection(o: { eyebrow?: string; title: string; subtitle?: string; members: { name: string; role: string; image: string; bio?: string }[]; bg?: string }): NodeSeed {
  const cards = o.members.map((m) =>
    n('container', { link: { type: 'none' } }, { desktop: { gap: '6px' } }, [
      n('image', { src: m.image, alt: m.name, caption: '', link: { type: 'none' }, lightbox: false }, { desktop: { width: '100%', aspectRatio: '4 / 5', objectFit: 'cover', borderRadius: 'var(--radius-lg)', marginBottom: '12px' } }),
      n('heading', { text: m.name, level: 'h3' }, { desktop: { fontSize: '20px' } }),
      n('text', { text: m.role }, { desktop: { color: 'var(--c-primary)', fontSize: '15px', fontWeight: '500' } }),
      ...(m.bio ? [n('text', { text: m.bio }, { desktop: { color: 'var(--c-muted)', fontSize: '15px' } })] : []),
    ]),
  );
  return section({ desktop: { ...(o.bg ? { backgroundColor: o.bg } : {}) } }, [
    sectionHeader({ eyebrow: o.eyebrow, title: o.title, subtitle: o.subtitle }),
    n('grid', {}, { desktop: { gridTemplateColumns: `repeat(${Math.min(4, o.members.length)}, minmax(0, 1fr))`, gap: '32px' }, tablet: { gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' }, mobile: { gridTemplateColumns: 'minmax(0, 1fr)' } }, cards, { animation: 'fade-up' }),
  ], { name: 'Team' });
}

export function faqSection(o: { eyebrow?: string; title: string; subtitle?: string; items?: { question: string; answer: string }[]; bg?: string; layout?: 'center' | 'split' }): NodeSeed {
  const acc = n('accordion', { firstOpen: true, ...(o.items ? { items: o.items } : {}) }, { desktop: { width: '100%', maxWidth: o.layout === 'split' ? '100%' : '820px', marginLeft: 'auto', marginRight: 'auto' } });
  if (o.layout === 'split') {
    return section({ desktop: { ...(o.bg ? { backgroundColor: o.bg } : {}) } }, [
      n('columns', {}, { desktop: { gridTemplateColumns: '0.8fr 1.2fr', gap: '72px', alignItems: 'start' }, mobile: { gridTemplateColumns: '1fr', gap: '24px' } }, [
        n('column', {}, {}, [sectionHeader({ eyebrow: o.eyebrow, title: o.title, subtitle: o.subtitle, align: 'start' })]),
        n('column', {}, {}, [acc]),
      ]),
    ], { name: 'FAQ' });
  }
  return section({ desktop: { ...(o.bg ? { backgroundColor: o.bg } : {}) } }, [sectionHeader({ eyebrow: o.eyebrow, title: o.title, subtitle: o.subtitle }), acc], { name: 'FAQ' });
}

export function productsSection(o: { eyebrow?: string; title: string; subtitle?: string; products?: any[]; columns?: number; bg?: string; anchor?: string; align?: 'center' | 'start' }): NodeSeed {
  const props: Record<string, any> = { buttonText: 'Add to cart', showAddToCart: true };
  if (o.products) props.products = o.products.map((p) => ({ compareAt: '', description: '', badge: '', buyUrl: '', ...p }));
  const cols = o.columns || 3;
  return section({ desktop: { ...(o.bg ? { backgroundColor: o.bg } : {}) } }, [
    sectionHeader({ eyebrow: o.eyebrow, title: o.title, subtitle: o.subtitle, align: o.align }),
    n('products', props, { desktop: { gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`, gap: '32px 24px' }, tablet: { gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' }, mobile: { gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '24px 12px' } }, undefined, { animation: 'fade-up' }),
  ], { name: 'Products', anchor: o.anchor });
}

export function blogGrid(o: { eyebrow?: string; title: string; subtitle?: string; posts: { image: string; category: string; date: string; title: string; excerpt: string; link?: LinkValue | string }[]; bg?: string; columns?: number }): NodeSeed {
  const cards = o.posts.map((p) =>
    n('card', { link: L(p.link) }, { desktop: { padding: '0px', gap: '0px', overflow: 'hidden', backgroundColor: 'var(--c-bg)' } }, [
      n('image', { src: p.image, alt: p.title, caption: '', link: { type: 'none' }, lightbox: false }, { desktop: { width: '100%', aspectRatio: '16 / 10', objectFit: 'cover' } }),
      n('container', { link: { type: 'none' } }, { desktop: { padding: '26px', gap: '10px' } }, [
        n('text', { text: `${p.category} · ${p.date}` }, { desktop: { fontSize: '13px', color: 'var(--c-primary)', fontWeight: '600', letterSpacing: '0.04em' } }),
        n('heading', { text: p.title, level: 'h3' }, { desktop: { fontSize: '21px', lineHeight: '1.3' } }),
        n('text', { text: p.excerpt }, { desktop: { fontSize: '15.5px', color: 'var(--c-muted)' } }),
      ]),
    ]),
  );
  return section({ desktop: { ...(o.bg ? { backgroundColor: o.bg } : {}) } }, [
    sectionHeader({ eyebrow: o.eyebrow, title: o.title, subtitle: o.subtitle }),
    n('grid', {}, { desktop: { gridTemplateColumns: `repeat(${o.columns || 3}, minmax(0, 1fr))`, gap: '28px' }, tablet: { gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' }, mobile: { gridTemplateColumns: 'minmax(0, 1fr)' } }, cards, { animation: 'fade-up' }),
  ], { name: 'Blog posts' });
}

export function menuSection(o: { eyebrow?: string; title: string; subtitle?: string; groups: { title: string; items: { name: string; description: string; price: string; tag?: string }[] }[]; bg?: string; anchor?: string }): NodeSeed {
  const kids: NodeSeed[] = [sectionHeader({ eyebrow: o.eyebrow, title: o.title, subtitle: o.subtitle })];
  for (const g of o.groups) {
    kids.push(n('heading', { text: g.title, level: 'h3' }, { desktop: { fontSize: '28px', textAlign: 'center', marginTop: '24px', marginBottom: '8px' } }));
    kids.push(n('menu', { items: g.items.map((i) => ({ tag: '', ...i })) }, { desktop: { gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', columnGap: '72px', rowGap: '30px' }, mobile: { gridTemplateColumns: 'minmax(0, 1fr)' } }, undefined, { animation: 'fade-up' }));
  }
  return section({ desktop: { ...(o.bg ? { backgroundColor: o.bg } : {}), gap: '24px' } }, kids, { name: 'Menu', anchor: o.anchor || 'menu' });
}

export function newsletter(o: { title: string; text: string; bg?: string; dark?: boolean }): NodeSeed {
  return section({ desktop: { alignItems: 'center', textAlign: 'center', ...(o.dark ? darkVars() : { backgroundColor: o.bg || 'var(--c-surface)' }) } }, [
    n('heading', { text: o.title, level: 'h2' }, { desktop: { maxWidth: '680px' } }),
    n('text', { text: o.text }, { desktop: { color: 'var(--c-muted)', maxWidth: '560px', fontSize: '18px' } }),
    n('form', {
      submitText: 'Subscribe', successMessage: 'You’re subscribed — welcome aboard!', endpoint: '',
      fields: [{ label: 'Email address', name: 'email', type: 'email', placeholder: 'you@example.com', required: true, options: '', width: 'full' }],
    }, { desktop: { maxWidth: '460px', marginTop: '8px', textAlign: 'left' } }),
  ], { name: 'Newsletter' });
}

export function videoSection(o: { eyebrow?: string; title: string; subtitle?: string; url: string; bg?: string; dark?: boolean }): NodeSeed {
  return section({ desktop: { ...(o.dark ? darkVars() : o.bg ? { backgroundColor: o.bg } : {}) } }, [
    sectionHeader({ eyebrow: o.eyebrow, title: o.title, subtitle: o.subtitle }),
    n('video', { url: o.url, poster: '', autoplay: false, loop: false, controls: true }, { desktop: { width: '100%', maxWidth: '1000px', marginLeft: 'auto', marginRight: 'auto', aspectRatio: '16 / 9', borderRadius: 'var(--radius-lg)', boxShadow: '0 40px 80px -40px rgba(0,0,0,0.5)' } }),
  ], { name: 'Video' });
}

export function steps(o: { eyebrow?: string; title: string; subtitle?: string; items: { title: string; text: string }[]; bg?: string }): NodeSeed {
  const items = o.items.map((s, i) =>
    n('container', { link: { type: 'none' } }, { desktop: { gap: '12px', paddingTop: '24px', borderTop: '2px solid var(--c-primary)' } }, [
      n('text', { text: String(i + 1).padStart(2, '0') }, { desktop: { fontFamily: 'var(--font-heading)', fontSize: '15px', fontWeight: '700', color: 'var(--c-primary)' } }),
      n('heading', { text: s.title, level: 'h3' }, { desktop: { fontSize: '21px' } }),
      n('text', { text: s.text }, { desktop: { color: 'var(--c-muted)', fontSize: '16px' } }),
    ]),
  );
  return section({ desktop: { ...(o.bg ? { backgroundColor: o.bg } : {}) } }, [
    sectionHeader({ eyebrow: o.eyebrow, title: o.title, subtitle: o.subtitle }),
    n('grid', {}, { desktop: { gridTemplateColumns: `repeat(${o.items.length}, minmax(0, 1fr))`, gap: '32px' }, tablet: { gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' }, mobile: { gridTemplateColumns: 'minmax(0, 1fr)' } }, items, { animation: 'fade-up' }),
  ], { name: 'Process' });
}

// ---------------------------------------------------------------------------
// Library of insertable presets (editor "Sections" tab, AI, MCP add_section)
// ---------------------------------------------------------------------------

export interface SectionPreset {
  id: string;
  label: string;
  category: 'Hero' | 'Content' | 'Social proof' | 'Commerce' | 'Contact' | 'Navigation' | 'Call to action';
  keywords: string[];
  create: () => NodeSeed;
}

const IMG = unsplash;

export const SECTION_PRESETS: SectionPreset[] = [
  { id: 'navbar', label: 'Navigation bar', category: 'Navigation', keywords: ['nav', 'navbar', 'menu', 'header bar'], create: () => navbarSeed({ logo: 'Brand', cta: 'Get started' }) },
  { id: 'hero-image', label: 'Hero — full image', category: 'Hero', keywords: ['hero', 'banner', 'header', 'intro'], create: () => heroImage({ eyebrow: 'Welcome', title: 'Make something people remember', subtitle: 'A bold introduction with a full-bleed photo, a clear promise and a single next step.', buttons: [{ text: 'Get started' }, { text: 'Learn more', variant: 'light', icon: 'none' }], image: IMG('1497366216548-37526070297c', 2000) }) },
  { id: 'hero-split', label: 'Hero — split image', category: 'Hero', keywords: ['hero', 'split', 'intro', 'header'], create: () => heroSplit({ eyebrow: 'New', title: 'Everything you need to grow, in one place', subtitle: 'Explain your offer in one or two sentences. Focus on the outcome your customers care about most.', buttons: [{ text: 'Start free trial' }, { text: 'Book a demo', variant: 'outline', icon: 'none' }], image: IMG('1522202176988-66273c2fd55f', 1200), bullets: ['No credit card required', 'Set up in five minutes'] }) },
  { id: 'hero-minimal', label: 'Hero — big type', category: 'Hero', keywords: ['hero', 'minimal', 'typography', 'portfolio'], create: () => heroMinimal({ eyebrow: 'Independent studio', title: 'We design brands and websites with intent.', subtitle: 'Strategy, identity and digital products for companies that care about craft.', buttons: [{ text: 'See our work' }], align: 'start' }) },
  { id: 'page-header', label: 'Page header', category: 'Hero', keywords: ['page header', 'title', 'heading'], create: () => pageHeader({ eyebrow: 'About us', title: 'A short, confident page title', subtitle: 'One line that sets the scene for what visitors will find on this page.' }) },
  { id: 'logos', label: 'Logo strip', category: 'Social proof', keywords: ['logos', 'clients', 'partners', 'trusted by'], create: () => logosStrip({ title: 'Trusted by teams at', names: ['Northwind', 'Fieldstone', 'Lumen', 'Arcadia', 'Halcyon', 'Verity'] }) },
  { id: 'features', label: 'Features — cards', category: 'Content', keywords: ['features', 'services', 'benefits', 'why us', 'cards'], create: () => features({ eyebrow: 'Why choose us', title: 'Built for the way you work', subtitle: 'Three reasons customers stay with us year after year.', items: [{ icon: 'zap', title: 'Fast results', text: 'Get up and running in days with a proven, repeatable process.' }, { icon: 'shield-check', title: 'Fully guaranteed', text: 'If something isn’t right, we make it right — no questions asked.' }, { icon: 'users', title: 'Real people', text: 'Talk to a dedicated specialist who knows your account inside out.' }] }) },
  { id: 'features-plain', label: 'Features — icon grid', category: 'Content', keywords: ['features', 'services', 'icons', 'grid'], create: () => features({ eyebrow: 'Services', title: 'What we do best', style: 'plain', columns: 3, items: [{ icon: 'palette', title: 'Brand identity', text: 'Logos, typography and visual systems that scale.' }, { icon: 'monitor', title: 'Web design', text: 'Fast, accessible websites that convert visitors.' }, { icon: 'megaphone', title: 'Campaigns', text: 'Launch stories that get people talking.' }, { icon: 'camera', title: 'Photography', text: 'Art-directed shoots for products and people.' }, { icon: 'code', title: 'Development', text: 'Robust builds on modern, maintainable stacks.' }, { icon: 'chart-line', title: 'Growth', text: 'Experiments and analytics that compound.' }] }) },
  { id: 'about', label: 'About — image + text', category: 'Content', keywords: ['about', 'story', 'mission', 'who we are', 'image text'], create: () => aboutSplit({ eyebrow: 'Our story', title: 'Small team, big standards', text: ['We started with a simple idea: do excellent work for people we like, and treat every project like it’s our own.', 'Fifteen years later, that’s still how we operate.'], image: IMG('1522071820081-009f0129c71c', 1200), stats: [{ value: '15+', label: 'Years in business' }, { value: '900+', label: 'Happy clients' }, { value: '4.9', label: 'Average rating' }] }) },
  { id: 'stats', label: 'Stats band', category: 'Social proof', keywords: ['stats', 'numbers', 'metrics', 'counter'], create: () => statsBand({ items: [{ value: '12k+', label: 'Customers served' }, { value: '98%', label: 'Satisfaction rate' }, { value: '24/7', label: 'Support available' }, { value: '40+', label: 'Countries' }], dark: true }) },
  { id: 'steps', label: 'Process steps', category: 'Content', keywords: ['process', 'steps', 'how it works'], create: () => steps({ eyebrow: 'How it works', title: 'Three simple steps', items: [{ title: 'Tell us what you need', text: 'Share your goals in a quick call or online form.' }, { title: 'We get to work', text: 'You get a clear plan, timeline and fixed price up front.' }, { title: 'Enjoy the results', text: 'We deliver, follow up and stay on hand for support.' }] }) },
  { id: 'testimonials', label: 'Testimonials', category: 'Social proof', keywords: ['testimonials', 'reviews', 'quotes', 'customers say'], create: () => testimonialsSection({ eyebrow: 'Testimonials', title: 'Loved by customers', bg: 'var(--c-surface)' }) },
  { id: 'pricing', label: 'Pricing table', category: 'Commerce', keywords: ['pricing', 'plans', 'prices', 'packages', 'cost'], create: () => pricingSection({ eyebrow: 'Pricing', title: 'Simple, transparent pricing', subtitle: 'No hidden fees. Cancel any time.' }) },
  { id: 'products', label: 'Product grid', category: 'Commerce', keywords: ['products', 'shop', 'store', 'catalog', 'ecommerce'], create: () => productsSection({ eyebrow: 'Shop', title: 'Best sellers', subtitle: 'Our most-loved pieces, ready to ship.' }) },
  { id: 'gallery', label: 'Image gallery', category: 'Content', keywords: ['gallery', 'photos', 'images', 'portfolio', 'work'], create: () => gallerySection({ eyebrow: 'Gallery', title: 'A closer look', images: [
    { src: IMG('1501594907352-04cda38ebc29', 900), alt: 'Coastline at golden hour' }, { src: IMG('1469474968028-56623f02e42e', 900), alt: 'Mountain valley' }, { src: IMG('1506905925346-21bda4d32df4', 900), alt: 'Peaks above clouds' },
    { src: IMG('1441974231531-c6227db76b6e', 900), alt: 'Sunlit forest' }, { src: IMG('1470071459604-3b5ec3a7fe05', 900), alt: 'Misty hills' }, { src: IMG('1447752875215-b2761acb3c5d', 900), alt: 'Forest path' },
  ] }) },
  { id: 'team', label: 'Team', category: 'Content', keywords: ['team', 'people', 'staff', 'our team'], create: () => teamSection({ eyebrow: 'Our team', title: 'The people behind the work', members: [
    { name: 'Alex Morgan', role: 'Founder & Director', image: IMG('1500648767791-00dcc994a43e', 700) }, { name: 'Priya Patel', role: 'Head of Design', image: IMG('1494790108377-be9c29b29330', 700) },
    { name: 'Daniel Kim', role: 'Lead Engineer', image: IMG('1507003211169-0a1dd7228f2d', 700) }, { name: 'Sara Lindqvist', role: 'Client Success', image: IMG('1438761681033-6461ffad8d80', 700) },
  ] }) },
  { id: 'faq', label: 'FAQ', category: 'Content', keywords: ['faq', 'questions', 'accordion', 'help'], create: () => faqSection({ eyebrow: 'FAQ', title: 'Questions, answered', layout: 'split', subtitle: 'Can’t find what you’re looking for? Get in touch and we’ll help.' }) },
  { id: 'video', label: 'Video', category: 'Content', keywords: ['video', 'youtube', 'film', 'demo'], create: () => videoSection({ eyebrow: 'Watch', title: 'See it in action', url: 'https://www.youtube.com/watch?v=aqz-KE-bpKQ' }) },
  { id: 'blog', label: 'Blog posts', category: 'Content', keywords: ['blog', 'articles', 'news', 'posts', 'journal'], create: () => blogGrid({ eyebrow: 'Journal', title: 'Latest articles', posts: [
    { image: IMG('1499951360447-b19be8fe80f5', 900), category: 'Guides', date: 'Mar 4', title: 'How to plan a website that actually converts', excerpt: 'A practical checklist for structure, messaging and calls to action.' },
    { image: IMG('1460925895917-afdab827c52f', 900), category: 'Growth', date: 'Feb 18', title: 'The five metrics worth watching every week', excerpt: 'Skip the vanity numbers and focus on what moves the business.' },
    { image: IMG('1486312338219-ce68d2c6f44d', 900), category: 'Design', date: 'Feb 2', title: 'Typography choices that build trust', excerpt: 'Pairing, scale and spacing decisions that make content easy to read.' },
  ] }) },
  { id: 'menu', label: 'Restaurant menu', category: 'Commerce', keywords: ['menu', 'food', 'dishes', 'restaurant', 'drinks'], create: () => menuSection({ eyebrow: 'Menu', title: 'Seasonal plates', groups: [{ title: 'Starters', items: [{ name: 'Burrata & heirloom tomato', description: 'Basil oil, aged balsamic, grilled sourdough', price: '$16', tag: 'V' }, { name: 'Wood-fired octopus', description: 'Smoked paprika, crushed potatoes, salsa verde', price: '$22' }] }, { title: 'Mains', items: [{ name: 'Hand-cut tagliatelle', description: 'Slow-braised beef ragù, parmigiano', price: '$26' }, { name: 'Dry-aged ribeye', description: 'Bone marrow butter, charred shallots', price: '$48' }] }] }) },
  { id: 'cta', label: 'Call to action', category: 'Call to action', keywords: ['cta', 'call to action', 'banner', 'sign up', 'get started'], create: () => ctaBanner({ title: 'Ready to get started?', text: 'Join thousands of happy customers today. It only takes a minute.', buttons: [{ text: 'Get started' }, { text: 'Talk to sales', icon: 'none' }], style: 'primary' }) },
  { id: 'cta-box', label: 'Call to action — boxed', category: 'Call to action', keywords: ['cta', 'boxed', 'banner'], create: () => ctaBanner({ title: 'Let’s build something great together', text: 'Tell us about your project and we’ll get back to you within a day.', buttons: [{ text: 'Start a project' }], style: 'dark', boxed: true }) },
  { id: 'newsletter', label: 'Newsletter signup', category: 'Call to action', keywords: ['newsletter', 'subscribe', 'email signup', 'mailing list'], create: () => newsletter({ title: 'Stay in the loop', text: 'One thoughtful email a month. No spam, unsubscribe any time.' }) },
  { id: 'contact', label: 'Contact — form + details', category: 'Contact', keywords: ['contact', 'form', 'get in touch', 'enquiry', 'map', 'location'], create: () => contactSection({ eyebrow: 'Contact', title: 'Let’s talk', text: 'Questions, quotes or just saying hello — we usually reply within a few hours.', email: 'hello@example.com', phone: '+1 (555) 014-2290', address: '120 Market Street, San Francisco, CA', map: false }) },
  { id: 'contact-map', label: 'Contact — with map', category: 'Contact', keywords: ['contact', 'map', 'location', 'directions', 'find us'], create: () => contactSection({ eyebrow: 'Visit us', title: 'Come say hello', text: 'We’re open six days a week.', email: 'hello@example.com', phone: '+1 (555) 014-2290', address: 'Ferry Building, San Francisco, CA', hours: 'Mon–Sat, 9am–6pm', map: true }) },
  { id: 'footer', label: 'Footer', category: 'Navigation', keywords: ['footer', 'bottom'], create: () => footerSeed({ logo: 'Brand', tagline: 'Thoughtfully built for people who care about the details.', columns: [{ title: 'Company', links: [{ label: 'About' }, { label: 'Careers' }, { label: 'Contact' }] }, { title: 'Resources', links: [{ label: 'Blog' }, { label: 'Help center' }, { label: 'Privacy' }] }] }) },
];

export function findSectionPreset(query: string): SectionPreset | undefined {
  const q = query.toLowerCase().trim();
  return SECTION_PRESETS.find((p) => p.id === q) || SECTION_PRESETS.find((p) => p.keywords.some((k) => q.includes(k)) || q.includes(p.id));
}
