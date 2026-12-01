import type { Theme } from './types';

export interface FontDef {
  family: string;
  category: 'sans' | 'serif' | 'display' | 'mono' | 'system';
  weights: number[];
  google: boolean;
  fallback: string;
}

const SANS = 'system-ui, -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif';
const SERIF = 'Georgia, "Times New Roman", Times, serif';
const MONO = 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';

export const FONTS: FontDef[] = [
  { family: 'Inter', category: 'sans', weights: [400, 500, 600, 700, 800], google: true, fallback: SANS },
  { family: 'Manrope', category: 'sans', weights: [400, 500, 600, 700, 800], google: true, fallback: SANS },
  { family: 'DM Sans', category: 'sans', weights: [400, 500, 600, 700], google: true, fallback: SANS },
  { family: 'Plus Jakarta Sans', category: 'sans', weights: [400, 500, 600, 700, 800], google: true, fallback: SANS },
  { family: 'Poppins', category: 'sans', weights: [400, 500, 600, 700, 800], google: true, fallback: SANS },
  { family: 'Montserrat', category: 'sans', weights: [400, 500, 600, 700, 800], google: true, fallback: SANS },
  { family: 'Outfit', category: 'sans', weights: [400, 500, 600, 700, 800], google: true, fallback: SANS },
  { family: 'Figtree', category: 'sans', weights: [400, 500, 600, 700, 800], google: true, fallback: SANS },
  { family: 'Work Sans', category: 'sans', weights: [400, 500, 600, 700], google: true, fallback: SANS },
  { family: 'Space Grotesk', category: 'sans', weights: [400, 500, 600, 700], google: true, fallback: SANS },
  { family: 'Sora', category: 'sans', weights: [400, 500, 600, 700, 800], google: true, fallback: SANS },
  { family: 'Archivo', category: 'sans', weights: [400, 500, 600, 700, 800], google: true, fallback: SANS },
  { family: 'Bricolage Grotesque', category: 'sans', weights: [400, 500, 600, 700, 800], google: true, fallback: SANS },
  { family: 'Raleway', category: 'sans', weights: [400, 500, 600, 700, 800], google: true, fallback: SANS },
  { family: 'Nunito', category: 'sans', weights: [400, 600, 700, 800], google: true, fallback: SANS },
  { family: 'Rubik', category: 'sans', weights: [400, 500, 600, 700], google: true, fallback: SANS },
  { family: 'Lato', category: 'sans', weights: [400, 700, 900], google: true, fallback: SANS },
  { family: 'Open Sans', category: 'sans', weights: [400, 500, 600, 700, 800], google: true, fallback: SANS },
  { family: 'Roboto', category: 'sans', weights: [400, 500, 700, 900], google: true, fallback: SANS },
  { family: 'IBM Plex Sans', category: 'sans', weights: [400, 500, 600, 700], google: true, fallback: SANS },
  { family: 'Playfair Display', category: 'serif', weights: [400, 500, 600, 700, 800], google: true, fallback: SERIF },
  { family: 'Cormorant Garamond', category: 'serif', weights: [400, 500, 600, 700], google: true, fallback: SERIF },
  { family: 'Fraunces', category: 'serif', weights: [400, 500, 600, 700, 800], google: true, fallback: SERIF },
  { family: 'Lora', category: 'serif', weights: [400, 500, 600, 700], google: true, fallback: SERIF },
  { family: 'Merriweather', category: 'serif', weights: [400, 700, 900], google: true, fallback: SERIF },
  { family: 'Libre Baskerville', category: 'serif', weights: [400, 700], google: true, fallback: SERIF },
  { family: 'DM Serif Display', category: 'serif', weights: [400], google: true, fallback: SERIF },
  { family: 'Instrument Serif', category: 'serif', weights: [400], google: true, fallback: SERIF },
  { family: 'Bebas Neue', category: 'display', weights: [400], google: true, fallback: SANS },
  { family: 'Oswald', category: 'display', weights: [400, 500, 600, 700], google: true, fallback: SANS },
  { family: 'Syne', category: 'display', weights: [400, 500, 600, 700, 800], google: true, fallback: SANS },
  { family: 'Unbounded', category: 'display', weights: [400, 500, 600, 700, 800], google: true, fallback: SANS },
  { family: 'Rajdhani', category: 'display', weights: [400, 500, 600, 700], google: true, fallback: SANS },
  { family: 'Orbitron', category: 'display', weights: [400, 500, 600, 700, 800], google: true, fallback: SANS },
  { family: 'JetBrains Mono', category: 'mono', weights: [400, 500, 600, 700, 800], google: true, fallback: MONO },
  { family: 'System UI', category: 'system', weights: [400, 500, 600, 700, 800], google: false, fallback: SANS },
  { family: 'Georgia', category: 'system', weights: [400, 700], google: false, fallback: SERIF },
  { family: 'Helvetica', category: 'system', weights: [400, 700], google: false, fallback: 'Helvetica, Arial, sans-serif' },
];

export function findFont(family: string): FontDef | undefined {
  const clean = family.replace(/["']/g, '').split(',')[0].trim();
  return FONTS.find((f) => f.family.toLowerCase() === clean.toLowerCase());
}

/** CSS font-family stack for a font name. */
export function fontStack(family: string): string {
  const f = findFont(family);
  if (!f) return family.includes(',') ? family : `"${family}", ${SANS}`;
  if (f.family === 'System UI') return SANS;
  if (!f.google) return f.fallback;
  return `"${f.family}", ${f.fallback}`;
}

/** Build a Google Fonts css2 URL for the given families (deduplicated). */
export function googleFontsUrl(families: Iterable<string>): string | null {
  const seen = new Set<string>();
  const parts: string[] = [];
  for (const fam of families) {
    const f = findFont(fam);
    if (!f || !f.google || seen.has(f.family)) continue;
    seen.add(f.family);
    parts.push(`family=${encodeURIComponent(f.family).replace(/%20/g, '+')}:wght@${f.weights.join(';')}`);
  }
  if (!parts.length) return null;
  return `https://fonts.googleapis.com/css2?${parts.join('&')}&display=swap`;
}

export const DEFAULT_THEME: Theme = {
  colors: {
    primary: '#1f4fff',
    secondary: '#0f172a',
    accent: '#ff7a45',
    background: '#ffffff',
    surface: '#f5f7fb',
    text: '#3b4252',
    heading: '#0b1020',
    muted: '#6b7280',
    border: '#e5e7eb',
    onPrimary: '#ffffff',
  },
  fonts: { heading: 'Plus Jakarta Sans', body: 'Inter' },
  radius: 12,
  maxWidth: 1200,
  baseFontSize: 16,
  buttonShape: 'rounded',
  headingWeight: 700,
  headingTransform: 'none',
  headingLetterSpacing: '-0.02em',
};

export interface ThemePreset {
  id: string;
  name: string;
  keywords: string[];
  theme: Theme;
}

export type ThemeOverrides = Omit<Partial<Theme>, 'colors' | 'fonts'> & { colors?: Partial<Theme['colors']>; fonts?: Partial<Theme['fonts']> };

const preset = (id: string, name: string, keywords: string[], t: ThemeOverrides): ThemePreset => ({
  id,
  name,
  keywords,
  theme: {
    ...DEFAULT_THEME,
    ...t,
    colors: { ...DEFAULT_THEME.colors, ...t.colors },
    fonts: { ...DEFAULT_THEME.fonts, ...(t.fonts || {}) },
  },
});

export const THEME_PRESETS: ThemePreset[] = [
  preset('modern-blue', 'Modern Blue', ['modern', 'clean', 'business', 'corporate', 'saas', 'professional', 'tech'], {
    colors: {},
  }),
  preset('noir-gold', 'Noir & Gold', ['premium', 'luxury', 'elegant', 'restaurant', 'fine dining', 'dark', 'upscale', 'exclusive'], {
    colors: {
      primary: '#c8a96a', secondary: '#f5efe6', accent: '#c8a96a', background: '#0e0d0b', surface: '#17150f',
      text: '#cfc7b8', heading: '#f5efe6', muted: '#8f877a', border: '#2a261e', onPrimary: '#0e0d0b',
    },
    fonts: { heading: 'Cormorant Garamond', body: 'Manrope' },
    radius: 2, buttonShape: 'square', headingWeight: 600, headingLetterSpacing: '0',
  }),
  preset('warm-bistro', 'Warm Bistro', ['restaurant', 'cafe', 'bakery', 'food', 'warm', 'cozy', 'rustic'], {
    colors: {
      primary: '#b5482b', secondary: '#2b1d16', accent: '#e9a23b', background: '#fbf7f1', surface: '#f3ebdf',
      text: '#4a3b31', heading: '#2b1d16', muted: '#8a7666', border: '#e6dccd', onPrimary: '#ffffff',
    },
    fonts: { heading: 'Fraunces', body: 'DM Sans' },
    radius: 10, buttonShape: 'pill', headingWeight: 600, headingLetterSpacing: '-0.01em',
  }),
  preset('mono-editorial', 'Mono Editorial', ['minimal', 'portfolio', 'editorial', 'monochrome', 'simple', 'blog', 'photography'], {
    colors: {
      primary: '#111111', secondary: '#111111', accent: '#ff4d2e', background: '#ffffff', surface: '#f4f4f2',
      text: '#3a3a3a', heading: '#0a0a0a', muted: '#7a7a7a', border: '#e6e6e3', onPrimary: '#ffffff',
    },
    fonts: { heading: 'Instrument Serif', body: 'Inter' },
    radius: 0, buttonShape: 'square', headingWeight: 400, headingLetterSpacing: '-0.01em',
  }),
  preset('neon-arena', 'Neon Arena', ['gaming', 'esports', 'game', 'neon', 'futuristic', 'cyber', 'bold'], {
    colors: {
      primary: '#7cff4f', secondary: '#9b5cff', accent: '#ff3d81', background: '#07080d', surface: '#10131c',
      text: '#b7bdd0', heading: '#ffffff', muted: '#6c7391', border: '#1f2433', onPrimary: '#07080d',
    },
    fonts: { heading: 'Unbounded', body: 'Space Grotesk' },
    radius: 6, buttonShape: 'square', headingWeight: 700, headingTransform: 'uppercase', headingLetterSpacing: '0.01em',
  }),
  preset('fresh-mint', 'Fresh Mint', ['health', 'wellness', 'fitness', 'fresh', 'medical', 'dental', 'clinic', 'eco'], {
    colors: {
      primary: '#0f9d76', secondary: '#0b3b2e', accent: '#ffb547', background: '#ffffff', surface: '#eff8f4',
      text: '#3d4f49', heading: '#0b2a21', muted: '#6b7e77', border: '#dcebe5', onPrimary: '#ffffff',
    },
    fonts: { heading: 'Outfit', body: 'Inter' },
    radius: 14, buttonShape: 'pill',
  }),
  preset('studio-coral', 'Studio Coral', ['agency', 'creative', 'playful', 'studio', 'design', 'colorful', 'vibrant'], {
    colors: {
      primary: '#ff5a36', secondary: '#141414', accent: '#ffd23f', background: '#fffaf5', surface: '#fff0e6',
      text: '#3a3330', heading: '#141414', muted: '#7d716b', border: '#f1e2d6', onPrimary: '#ffffff',
    },
    fonts: { heading: 'Syne', body: 'DM Sans' },
    radius: 18, buttonShape: 'pill', headingWeight: 700, headingLetterSpacing: '-0.03em',
  }),
  preset('estate-navy', 'Estate Navy', ['real estate', 'property', 'law', 'finance', 'trust', 'navy', 'classic', 'consulting'], {
    colors: {
      primary: '#1d3557', secondary: '#0d1b2a', accent: '#c9a227', background: '#ffffff', surface: '#f4f6f9',
      text: '#3c4656', heading: '#0d1b2a', muted: '#6c7686', border: '#e1e6ee', onPrimary: '#ffffff',
    },
    fonts: { heading: 'DM Serif Display', body: 'Manrope' },
    radius: 6, buttonShape: 'rounded', headingWeight: 400, headingLetterSpacing: '-0.01em',
  }),
  preset('midnight-saas', 'Midnight SaaS', ['startup', 'app', 'landing', 'software', 'ai', 'dark', 'product'], {
    colors: {
      primary: '#6e8bff', secondary: '#b18cff', accent: '#44e2c4', background: '#0a0c14', surface: '#121626',
      text: '#a9b1c9', heading: '#f3f5ff', muted: '#6a7391', border: '#20263b', onPrimary: '#0a0c14',
    },
    fonts: { heading: 'Sora', body: 'Inter' },
    radius: 14, buttonShape: 'pill', headingWeight: 600, headingLetterSpacing: '-0.03em',
  }),
  preset('sunset-shop', 'Sunset Shop', ['ecommerce', 'shop', 'store', 'fashion', 'retail', 'boutique', 'products'], {
    colors: {
      primary: '#1a1a1a', secondary: '#1a1a1a', accent: '#e86a33', background: '#ffffff', surface: '#f6f3ef',
      text: '#454545', heading: '#141414', muted: '#808080', border: '#ebe7e1', onPrimary: '#ffffff',
    },
    fonts: { heading: 'Archivo', body: 'Inter' },
    radius: 4, buttonShape: 'square', headingWeight: 700, headingLetterSpacing: '-0.02em',
  }),
  preset('trade-orange', 'Trade Pro', ['plumbing', 'plumber', 'construction', 'electrician', 'contractor', 'repair', 'roofing', 'hvac', 'trades', 'cleaning', 'landscaping'], {
    colors: {
      primary: '#f26b1d', secondary: '#0f2235', accent: '#ffc233', background: '#ffffff', surface: '#f3f6f9',
      text: '#3b4652', heading: '#0f2235', muted: '#6b7785', border: '#e2e8ee', onPrimary: '#ffffff',
    },
    fonts: { heading: 'Montserrat', body: 'Inter' },
    radius: 8, buttonShape: 'rounded', headingWeight: 800, headingLetterSpacing: '-0.02em',
  }),
];

export function findThemePreset(id: string): ThemePreset | undefined {
  return THEME_PRESETS.find((p) => p.id === id);
}

/** Pick the best preset for a free-text description ("premium modern restaurant"). */
export function matchThemePreset(text: string): ThemePreset | null {
  const t = text.toLowerCase();
  let best: { p: ThemePreset; score: number } | null = null;
  for (const p of THEME_PRESETS) {
    let score = 0;
    for (const k of p.keywords) if (t.includes(k)) score += k.includes(' ') ? 3 : 2;
    if (score > 0 && (!best || score > best.score)) best = { p, score };
  }
  return best ? best.p : null;
}

export function buttonRadius(theme: Theme): string {
  if (theme.buttonShape === 'pill') return '999px';
  if (theme.buttonShape === 'square') return `${Math.min(theme.radius, 4)}px`;
  return `${Math.max(6, Math.round(theme.radius * 0.75))}px`;
}

/** CSS custom properties that every generated stylesheet starts with. */
export function themeCssVars(theme: Theme): string {
  const c = theme.colors;
  return [
    `--c-primary: ${c.primary}`,
    `--c-secondary: ${c.secondary}`,
    `--c-accent: ${c.accent}`,
    `--c-bg: ${c.background}`,
    `--c-surface: ${c.surface}`,
    `--c-text: ${c.text}`,
    `--c-heading: ${c.heading}`,
    `--c-muted: ${c.muted}`,
    `--c-border: ${c.border}`,
    `--c-on-primary: ${c.onPrimary}`,
    `--font-heading: ${fontStack(theme.fonts.heading)}`,
    `--font-body: ${fontStack(theme.fonts.body)}`,
    `--radius: ${theme.radius}px`,
    `--radius-sm: ${Math.round(theme.radius / 2)}px`,
    `--radius-lg: ${Math.round(theme.radius * 1.6)}px`,
    `--radius-btn: ${buttonRadius(theme)}`,
    `--maxw: ${theme.maxWidth}px`,
    `--heading-weight: ${theme.headingWeight}`,
    `--heading-transform: ${theme.headingTransform}`,
    `--heading-tracking: ${theme.headingLetterSpacing}`,
    `--base-size: ${theme.baseFontSize}px`,
  ].join(';\n  ');
}

/** Swatches offered by color pickers: theme variables first. */
export const THEME_COLOR_VARS: { key: keyof Theme['colors']; label: string; cssVar: string }[] = [
  { key: 'primary', label: 'Primary', cssVar: 'var(--c-primary)' },
  { key: 'secondary', label: 'Secondary', cssVar: 'var(--c-secondary)' },
  { key: 'accent', label: 'Accent', cssVar: 'var(--c-accent)' },
  { key: 'background', label: 'Background', cssVar: 'var(--c-bg)' },
  { key: 'surface', label: 'Surface', cssVar: 'var(--c-surface)' },
  { key: 'heading', label: 'Heading', cssVar: 'var(--c-heading)' },
  { key: 'text', label: 'Text', cssVar: 'var(--c-text)' },
  { key: 'muted', label: 'Muted', cssVar: 'var(--c-muted)' },
  { key: 'border', label: 'Border', cssVar: 'var(--c-border)' },
  { key: 'onPrimary', label: 'On primary', cssVar: 'var(--c-on-primary)' },
];

/** Resolve "var(--c-primary)" to the theme's actual color (for contrast checks and the UI). */
export function resolveThemeColor(value: string | undefined, theme: Theme): string | undefined {
  if (!value) return value;
  const m = /^var\((--c-[a-z-]+)\)$/.exec(value.trim());
  if (!m) return value;
  const map: Record<string, string> = {
    '--c-primary': theme.colors.primary,
    '--c-secondary': theme.colors.secondary,
    '--c-accent': theme.colors.accent,
    '--c-bg': theme.colors.background,
    '--c-surface': theme.colors.surface,
    '--c-text': theme.colors.text,
    '--c-heading': theme.colors.heading,
    '--c-muted': theme.colors.muted,
    '--c-border': theme.colors.border,
    '--c-on-primary': theme.colors.onPrimary,
  };
  return map[m[1]] ?? value;
}
