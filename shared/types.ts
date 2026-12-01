/**
 * Kep project data model.
 *
 * A project is a plain JSON document. Everything that renders a site — the
 * editor canvas, the preview server, the ZIP exporter, the AI assistant and
 * the MCP server — reads and writes this same structure.
 */

export type Breakpoint = 'desktop' | 'tablet' | 'mobile';
export const BREAKPOINTS: Breakpoint[] = ['desktop', 'tablet', 'mobile'];

/** Canvas widths used by the editor for each device preview. */
export const DEVICE_WIDTH: Record<Breakpoint, number> = { desktop: 1280, tablet: 834, mobile: 390 };

/** Desktop-first cascade: tablet overrides desktop, mobile overrides tablet. */
export const MEDIA_QUERY: Record<Exclude<Breakpoint, 'desktop'>, string> = {
  tablet: '(max-width: 991px)',
  mobile: '(max-width: 767px)',
};

/** Exact ranges, used for per-device visibility. */
export const MEDIA_RANGE: Record<Breakpoint, string> = {
  desktop: '(min-width: 992px)',
  tablet: '(min-width: 768px) and (max-width: 991px)',
  mobile: '(max-width: 767px)',
};

/** camelCase CSS property -> value */
export type StyleMap = Record<string, string>;

export interface NodeStyles {
  desktop?: StyleMap;
  tablet?: StyleMap;
  mobile?: StyleMap;
  /** Applied on :hover (all devices). */
  hover?: StyleMap;
}

export type StyleState = Breakpoint | 'hover';

export type AnimationName = 'none' | 'fade-up' | 'fade-in' | 'zoom-in' | 'slide-left' | 'slide-right';

export interface ElementNode {
  id: string;
  type: string;
  /** Optional label shown in the layers panel. */
  name?: string;
  props: Record<string, any>;
  styles: NodeStyles;
  children?: ElementNode[];
  hidden?: Partial<Record<Breakpoint, boolean>>;
  /** HTML id attribute, used for anchor links (#contact). */
  anchor?: string;
  /** Extra CSS classes added by the user. */
  className?: string;
  animation?: AnimationName;
}

export type LinkType = 'none' | 'page' | 'url' | 'anchor' | 'email' | 'phone';

export interface LinkValue {
  type: LinkType;
  pageId?: string;
  url?: string;
  anchor?: string;
  email?: string;
  phone?: string;
  newTab?: boolean;
}

export interface PageSeo {
  title: string;
  description: string;
}

export interface Page {
  id: string;
  name: string;
  /** File name without extension. The home page is always exported as index.html. */
  slug: string;
  isHome: boolean;
  showInNav: boolean;
  seo: PageSeo;
  elements: ElementNode[];
}

export interface NavItem {
  id: string;
  label: string;
  link: LinkValue;
}

export interface Navigation {
  /** auto: menu mirrors the page list. custom: user-managed items. */
  mode: 'auto' | 'custom';
  items: NavItem[];
}

export interface ThemeColors {
  primary: string;
  secondary: string;
  accent: string;
  background: string;
  surface: string;
  text: string;
  heading: string;
  muted: string;
  border: string;
  /** Text color used on top of the primary color (buttons). */
  onPrimary: string;
}

export interface Theme {
  colors: ThemeColors;
  fonts: { heading: string; body: string };
  /** Base corner radius in px. */
  radius: number;
  /** Max content width in px. */
  maxWidth: number;
  /** Root font size in px. */
  baseFontSize: number;
  buttonShape: 'square' | 'rounded' | 'pill';
  headingWeight: number;
  headingTransform: 'none' | 'uppercase';
  headingLetterSpacing: string;
}

export interface ProjectSettings {
  siteName: string;
  language: string;
  favicon?: string;
  contactEmail?: string;
  /** Endpoint that receives form submissions (Formspree, Basin, your API…). */
  formEndpoint?: string;
  /** Checkout URL used by the cart (Stripe payment link, Shopify checkout…). */
  checkoutUrl?: string;
  currency: string;
}

export interface CustomCode {
  css: string;
  js: string;
  head: string;
}

export interface Project {
  id: string;
  name: string;
  description?: string;
  templateId?: string;
  category?: string;
  createdAt: string;
  updatedAt: string;
  /** Monotonic revision, incremented by the server on each save. */
  revision: number;
  theme: Theme;
  pages: Page[];
  navigation: Navigation;
  settings: ProjectSettings;
  customCode: CustomCode;
}

export type AssetKind = 'image' | 'video' | 'logo' | 'icon' | 'font' | 'document' | 'other';

export interface Asset {
  id: string;
  projectId: string;
  name: string;
  folder: string;
  kind: AssetKind;
  mime: string;
  size: number;
  /** Stored file name (unique per project). */
  filename: string;
  width?: number;
  height?: number;
  createdAt: string;
  updatedAt: string;
}

export interface ProjectSummary {
  id: string;
  name: string;
  description?: string;
  templateId?: string;
  category?: string;
  createdAt: string;
  updatedAt: string;
  revision: number;
  pageCount: number;
}

export type VersionSource = 'manual' | 'auto' | 'ai' | 'mcp' | 'restore' | 'import' | 'create';

export interface VersionInfo {
  id: string;
  projectId: string;
  revision: number;
  label: string;
  source: VersionSource;
  createdAt: string;
  size: number;
}

export type TokenScope = 'read' | 'write' | 'delete' | 'export';

export interface ApiTokenInfo {
  id: string;
  name: string;
  prefix: string;
  scopes: TokenScope[];
  /** '*' means every project. */
  projects: string[] | '*';
  createdAt: string;
  lastUsedAt?: string;
}

export interface AuditEntry {
  id: string;
  tokenName: string;
  projectId?: string;
  tool: string;
  summary: string;
  ok: boolean;
  createdAt: string;
}
