/**
 * Component registry: every element type that can appear on a page, with its
 * editor metadata (label, category, icon), the fields shown in the properties
 * panel, and a factory that produces a sensible, good-looking default.
 */
import type { ElementNode, NodeStyles } from './types';
import { uid, deepClone } from './util';

export type FieldType =
  | 'text' | 'textarea' | 'richtext' | 'number' | 'select' | 'toggle' | 'image' | 'video' | 'link' | 'url'
  | 'color' | 'icon' | 'list' | 'code' | 'network' | 'columns-layout' | 'grid-columns';

export interface FieldDef {
  key: string;
  label: string;
  type: FieldType;
  options?: { value: string; label: string }[];
  placeholder?: string;
  help?: string;
  min?: number;
  max?: number;
  /** For list fields. */
  itemFields?: FieldDef[];
  itemLabel?: string;
  /** Template for new list items. */
  newItem?: Record<string, any>;
}

export type ComponentCategory = 'Text' | 'Layout' | 'Media' | 'Navigation' | 'Content' | 'Commerce' | 'Forms' | 'Advanced';

export interface ComponentDef {
  type: string;
  label: string;
  category: ComponentCategory;
  /** lucide-react icon name used in the editor UI. */
  icon: string;
  description: string;
  container?: boolean;
  /** Restrict which child types a container accepts. */
  accepts?: string[];
  /** Restrict where this component may be placed (parent types; 'root' = page level). */
  parents?: string[];
  /** Component renders a full-width band and is best placed at page level. */
  sectionLike?: boolean;
  fields: FieldDef[];
  create: () => NodeSeed;
}

export interface NodeSeed {
  type: string;
  name?: string;
  props?: Record<string, any>;
  styles?: NodeStyles;
  children?: NodeSeed[];
  anchor?: string;
  animation?: ElementNode['animation'];
  hidden?: ElementNode['hidden'];
  className?: string;
}

/** Shorthand used by the registry, section presets and templates. */
export function n(type: string, props: Record<string, any> = {}, styles: NodeStyles = {}, children?: NodeSeed[], extra: Partial<NodeSeed> = {}): NodeSeed {
  return { type, props, styles, ...(children ? { children } : {}), ...extra };
}

/** Turn a seed into a real node with fresh ids (recursively), filling in registry defaults for missing props. */
export function instantiate(seed: NodeSeed): ElementNode {
  const def = COMPONENTS[seed.type];
  const defaults = def ? def.create().props ?? {} : {};
  const node: ElementNode = {
    id: uid(),
    type: seed.type,
    props: deepClone({ ...defaults, ...(seed.props ?? {}) }),
    styles: deepClone(seed.styles ?? {}),
  };
  if (seed.name) node.name = seed.name;
  if (seed.anchor) node.anchor = seed.anchor;
  if (seed.animation) node.animation = seed.animation;
  if (seed.hidden) node.hidden = { ...seed.hidden };
  if (seed.className) node.className = seed.className;
  if (def?.container) node.children = (seed.children ?? []).map(instantiate);
  else if (seed.children?.length) node.children = seed.children.map(instantiate);
  return node;
}

/** Create a node of a type using the registry default. */
export function createNode(type: string, overrides: { props?: Record<string, any>; styles?: NodeStyles } = {}): ElementNode {
  const def = COMPONENTS[type];
  if (!def) throw new Error(`Unknown component type "${type}"`);
  const seed = def.create();
  if (overrides.props) seed.props = { ...(seed.props || {}), ...overrides.props };
  if (overrides.styles) {
    seed.styles = { ...(seed.styles || {}) };
    for (const k of Object.keys(overrides.styles) as (keyof NodeStyles)[]) {
      seed.styles[k] = { ...(seed.styles[k] || {}), ...(overrides.styles[k] || {}) };
    }
  }
  return instantiate(seed);
}

/** Re-id a subtree (used for duplicate / paste). */
export function cloneWithNewIds(node: ElementNode): ElementNode {
  const copy = deepClone(node);
  const walk = (x: ElementNode) => {
    x.id = uid();
    x.children?.forEach(walk);
  };
  walk(copy);
  return copy;
}

const LINK_NONE = { type: 'none' };
const linkUrl = (url: string) => ({ type: 'url', url });
const linkAnchor = (anchor: string) => ({ type: 'anchor', anchor });

const IMG = (id: string, w = 1200) => `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=${w}&q=80`;
export const unsplash = IMG;

const variantOptions = [
  { value: 'primary', label: 'Primary' },
  { value: 'secondary', label: 'Secondary' },
  { value: 'outline', label: 'Outline' },
  { value: 'ghost', label: 'Ghost' },
  { value: 'light', label: 'Light' },
  { value: 'link', label: 'Text link' },
];

const aspectOptions = [
  { value: 'auto', label: 'Original' },
  { value: '1 / 1', label: 'Square 1:1' },
  { value: '4 / 3', label: 'Landscape 4:3' },
  { value: '3 / 2', label: 'Photo 3:2' },
  { value: '16 / 9', label: 'Wide 16:9' },
  { value: '3 / 4', label: 'Portrait 3:4' },
  { value: '4 / 5', label: 'Portrait 4:5' },
];

const linkItemFields: FieldDef[] = [
  { key: 'label', label: 'Label', type: 'text' },
  { key: 'link', label: 'Link', type: 'link' },
];

export const COMPONENT_LIST: ComponentDef[] = [
  // ------------------------------------------------------------------ Text
  {
    type: 'heading', label: 'Heading', category: 'Text', icon: 'Heading', description: 'Title text (H1–H6)',
    fields: [
      { key: 'text', label: 'Text', type: 'richtext' },
      { key: 'level', label: 'Tag', type: 'select', options: ['h1', 'h2', 'h3', 'h4', 'h5', 'h6'].map((v) => ({ value: v, label: v.toUpperCase() })) },
    ],
    create: () => n('heading', { text: 'A clear, confident headline', level: 'h2' }),
  },
  {
    type: 'text', label: 'Paragraph', category: 'Text', icon: 'Pilcrow', description: 'Body copy with formatting',
    fields: [{ key: 'text', label: 'Text', type: 'richtext' }],
    create: () => n('text', { text: 'Write a short paragraph that explains what you do, who it is for, and why it matters. Keep it friendly and specific.' }),
  },
  {
    type: 'button', label: 'Button', category: 'Text', icon: 'RectangleHorizontal', description: 'Call-to-action link',
    fields: [
      { key: 'text', label: 'Label', type: 'text' },
      { key: 'link', label: 'Link', type: 'link' },
      { key: 'variant', label: 'Style', type: 'select', options: variantOptions },
      { key: 'size', label: 'Size', type: 'select', options: [{ value: 'sm', label: 'Small' }, { value: 'md', label: 'Medium' }, { value: 'lg', label: 'Large' }] },
      { key: 'icon', label: 'Icon', type: 'icon' },
      { key: 'iconPosition', label: 'Icon position', type: 'select', options: [{ value: 'right', label: 'Right' }, { value: 'left', label: 'Left' }] },
    ],
    create: () => n('button', { text: 'Get started', link: LINK_NONE, variant: 'primary', size: 'md', icon: 'arrow-right', iconPosition: 'right' }),
  },
  {
    type: 'list', label: 'List', category: 'Text', icon: 'ListChecks', description: 'Bullet list with icons',
    fields: [
      { key: 'items', label: 'Items', type: 'list', itemLabel: 'text', itemFields: [{ key: 'text', label: 'Text', type: 'text' }], newItem: { text: 'New item' } },
      { key: 'icon', label: 'Bullet icon', type: 'icon' },
    ],
    create: () => n('list', { icon: 'check', items: [{ text: 'Free consultation' }, { text: 'Transparent pricing' }, { text: 'Fast turnaround' }] }),
  },
  {
    type: 'icon', label: 'Icon', category: 'Media', icon: 'Star', description: 'Line icon',
    fields: [
      { key: 'icon', label: 'Icon', type: 'icon' },
      { key: 'shape', label: 'Background', type: 'select', options: [{ value: 'none', label: 'None' }, { value: 'circle', label: 'Circle' }, { value: 'square', label: 'Rounded square' }] },
      { key: 'link', label: 'Link', type: 'link' },
    ],
    create: () => n('icon', { icon: 'sparkles', shape: 'square', link: LINK_NONE }, { desktop: { fontSize: '24px', color: 'var(--c-primary)' } }),
  },
  // ---------------------------------------------------------------- Layout
  {
    type: 'section', label: 'Section', category: 'Layout', icon: 'PanelTop', description: 'Full-width band that holds content', container: true, sectionLike: true,
    fields: [
      { key: 'tag', label: 'HTML tag', type: 'select', options: ['section', 'header', 'main', 'aside', 'footer', 'div'].map((v) => ({ value: v, label: `<${v}>` })) },
      { key: 'overlay', label: 'Background overlay', type: 'color', help: 'Tints a background image so text stays readable.' },
    ],
    create: () => n('section', { tag: 'section' }, { desktop: { paddingTop: '96px', paddingBottom: '96px' }, mobile: { paddingTop: '64px', paddingBottom: '64px' } }),
  },
  {
    type: 'container', label: 'Container', category: 'Layout', icon: 'Square', description: 'Flexible box for grouping elements', container: true,
    fields: [{ key: 'link', label: 'Link (makes the whole box clickable)', type: 'link' }],
    create: () => n('container', { link: LINK_NONE }, { desktop: { display: 'flex', flexDirection: 'column', gap: '16px' } }),
  },
  {
    type: 'columns', label: 'Columns', category: 'Layout', icon: 'Columns3', description: 'Side-by-side columns that stack on mobile', container: true, accepts: ['column'],
    fields: [{ key: '_layout', label: 'Layout', type: 'columns-layout' }],
    create: () =>
      n('columns', {}, { desktop: { gridTemplateColumns: '1fr 1fr', gap: '48px', alignItems: 'center' }, mobile: { gridTemplateColumns: '1fr', gap: '32px' } }, [
        n('column', {}, {}, [n('heading', { text: 'Column one', level: 'h3' }), n('text', { text: 'Add any elements to this column.' })]),
        n('column', {}, {}, [n('heading', { text: 'Column two', level: 'h3' }), n('text', { text: 'Columns stack automatically on phones.' })]),
      ]),
  },
  {
    type: 'column', label: 'Column', category: 'Layout', icon: 'RectangleVertical', description: 'One column inside Columns', container: true, parents: ['columns'],
    fields: [],
    create: () => n('column', {}, {}, []),
  },
  {
    type: 'grid', label: 'Grid', category: 'Layout', icon: 'LayoutGrid', description: 'Responsive grid of items', container: true,
    fields: [{ key: '_grid', label: 'Columns', type: 'grid-columns' }],
    create: () =>
      n('grid', {}, { desktop: { gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: '24px' }, tablet: { gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' }, mobile: { gridTemplateColumns: 'minmax(0, 1fr)' } }, [
        cardSeed('zap', 'Fast', 'Launch in days, not months.'),
        cardSeed('shield-check', 'Reliable', 'Built on proven foundations.'),
        cardSeed('heart', 'Loved', 'Rated 4.9 by our customers.'),
      ]),
  },
  {
    type: 'card', label: 'Card', category: 'Layout', icon: 'CreditCard', description: 'Surface with padding, border and radius', container: true,
    fields: [{ key: 'link', label: 'Link (makes the card clickable)', type: 'link' }],
    create: () => cardSeed('sparkles', 'Card title', 'Short supporting text for this card.'),
  },
  {
    type: 'divider', label: 'Divider', category: 'Layout', icon: 'Minus', description: 'Horizontal rule',
    fields: [],
    create: () => n('divider', {}, { desktop: { borderTop: '1px solid var(--c-border)', marginTop: '8px', marginBottom: '8px', width: '100%' } }),
  },
  {
    type: 'spacer', label: 'Spacer', category: 'Layout', icon: 'MoveVertical', description: 'Empty vertical space',
    fields: [],
    create: () => n('spacer', {}, { desktop: { height: '48px' }, mobile: { height: '32px' } }),
  },
  // ----------------------------------------------------------------- Media
  {
    type: 'image', label: 'Image', category: 'Media', icon: 'Image', description: 'Photo or illustration',
    fields: [
      { key: 'src', label: 'Image', type: 'image' },
      { key: 'alt', label: 'Alt text', type: 'text', help: 'Describes the image for screen readers and search engines.' },
      { key: 'caption', label: 'Caption', type: 'text' },
      { key: 'link', label: 'Link', type: 'link' },
      { key: 'lightbox', label: 'Open full size on click', type: 'toggle' },
    ],
    create: () => n('image', { src: IMG('1497366216548-37526070297c'), alt: 'Bright modern workspace', caption: '', link: LINK_NONE, lightbox: false }, { desktop: { width: '100%', aspectRatio: '16 / 10', borderRadius: 'var(--radius)', objectFit: 'cover' } }),
  },
  {
    type: 'video', label: 'Video', category: 'Media', icon: 'Clapperboard', description: 'YouTube, Vimeo or uploaded video',
    fields: [
      { key: 'url', label: 'Video URL or file', type: 'video', help: 'Paste a YouTube or Vimeo link, or pick an uploaded MP4.' },
      { key: 'poster', label: 'Poster image (uploaded videos)', type: 'image' },
      { key: 'autoplay', label: 'Autoplay (muted)', type: 'toggle' },
      { key: 'loop', label: 'Loop', type: 'toggle' },
      { key: 'controls', label: 'Show controls', type: 'toggle' },
    ],
    create: () => n('video', { url: 'https://www.youtube.com/watch?v=aqz-KE-bpKQ', poster: '', autoplay: false, loop: false, controls: true }, { desktop: { width: '100%', aspectRatio: '16 / 9', borderRadius: 'var(--radius)' } }),
  },
  {
    type: 'gallery', label: 'Gallery', category: 'Media', icon: 'GalleryHorizontalEnd', description: 'Image grid with lightbox',
    fields: [
      { key: 'images', label: 'Images', type: 'list', itemLabel: 'alt', itemFields: [{ key: 'src', label: 'Image', type: 'image' }, { key: 'alt', label: 'Alt text', type: 'text' }, { key: 'caption', label: 'Caption', type: 'text' }], newItem: { src: IMG('1501594907352-04cda38ebc29', 900), alt: 'Gallery image', caption: '' } },
      { key: 'aspect', label: 'Thumbnail shape', type: 'select', options: aspectOptions },
      { key: 'lightbox', label: 'Lightbox', type: 'toggle' },
      { key: '_grid', label: 'Columns', type: 'grid-columns' },
    ],
    create: () =>
      n('gallery', {
        aspect: '1 / 1', lightbox: true,
        images: [
          { src: IMG('1501594907352-04cda38ebc29', 900), alt: 'Coastline at golden hour', caption: '' },
          { src: IMG('1469474968028-56623f02e42e', 900), alt: 'Mountain valley', caption: '' },
          { src: IMG('1506905925346-21bda4d32df4', 900), alt: 'Peaks above the clouds', caption: '' },
          { src: IMG('1441974231531-c6227db76b6e', 900), alt: 'Sunlit forest', caption: '' },
          { src: IMG('1470071459604-3b5ec3a7fe05', 900), alt: 'Misty hills', caption: '' },
          { src: IMG('1447752875215-b2761acb3c5d', 900), alt: 'Forest path', caption: '' },
        ],
      }, { desktop: { gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: '16px' }, mobile: { gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '8px' } }),
  },
  {
    type: 'map', label: 'Map', category: 'Media', icon: 'Map', description: 'Embedded location map',
    fields: [
      { key: 'address', label: 'Address or place', type: 'text' },
      { key: 'zoom', label: 'Zoom', type: 'number', min: 3, max: 20 },
    ],
    create: () => n('map', { address: 'Ferry Building, San Francisco, CA', zoom: 14 }, { desktop: { width: '100%', height: '380px', borderRadius: 'var(--radius)' } }),
  },
  // ------------------------------------------------------------ Navigation
  {
    type: 'navbar', label: 'Navigation bar', category: 'Navigation', icon: 'Navigation', description: 'Logo, menu and call-to-action; collapses on mobile', sectionLike: true,
    fields: [
      { key: 'logoText', label: 'Logo text', type: 'text' },
      { key: 'logoImage', label: 'Logo image', type: 'image' },
      { key: 'ctaText', label: 'Button label', type: 'text', placeholder: 'Leave empty to hide' },
      { key: 'ctaLink', label: 'Button link', type: 'link' },
      { key: 'align', label: 'Menu position', type: 'select', options: [{ value: 'right', label: 'Right' }, { value: 'center', label: 'Center' }] },
      { key: 'sticky', label: 'Stick to top on scroll', type: 'toggle' },
      { key: 'transparent', label: 'Transparent (over hero)', type: 'toggle' },
      { key: 'showCart', label: 'Show cart button', type: 'toggle' },
    ],
    create: () => n('navbar', { logoText: 'Brand', logoImage: '', ctaText: 'Contact us', ctaLink: LINK_NONE, align: 'right', sticky: true, transparent: false, showCart: false }, { desktop: { backgroundColor: 'var(--c-bg)', borderBottom: '1px solid var(--c-border)' } }),
  },
  {
    type: 'footer', label: 'Footer', category: 'Navigation', icon: 'PanelBottom', description: 'Site footer with link columns', sectionLike: true,
    fields: [
      { key: 'logoText', label: 'Logo text', type: 'text' },
      { key: 'tagline', label: 'Tagline', type: 'textarea' },
      { key: 'columns', label: 'Link columns', type: 'list', itemLabel: 'title', itemFields: [{ key: 'title', label: 'Title', type: 'text' }, { key: 'links', label: 'Links', type: 'list', itemLabel: 'label', itemFields: linkItemFields, newItem: { label: 'Link', link: LINK_NONE } }], newItem: { title: 'Column', links: [{ label: 'Link', link: LINK_NONE }] } },
      { key: 'social', label: 'Social links', type: 'list', itemLabel: 'network', itemFields: [{ key: 'network', label: 'Network', type: 'network' }, { key: 'url', label: 'URL', type: 'url' }], newItem: { network: 'instagram', url: 'https://instagram.com' } },
      { key: 'copyright', label: 'Copyright', type: 'text' },
    ],
    create: () =>
      n('footer', {
        logoText: 'Brand', tagline: 'Thoughtfully built websites for ambitious teams.',
        columns: [
          { title: 'Company', links: [{ label: 'About', link: LINK_NONE }, { label: 'Careers', link: LINK_NONE }, { label: 'Contact', link: LINK_NONE }] },
          { title: 'Resources', links: [{ label: 'Blog', link: LINK_NONE }, { label: 'Help center', link: LINK_NONE }, { label: 'Privacy', link: LINK_NONE }] },
        ],
        social: [{ network: 'instagram', url: 'https://instagram.com' }, { network: 'x', url: 'https://x.com' }, { network: 'linkedin', url: 'https://linkedin.com' }],
        copyright: '© {year} Brand. All rights reserved.',
      }, { desktop: { backgroundColor: 'var(--c-secondary)', color: 'rgba(255,255,255,0.72)' } }),
  },
  {
    type: 'social', label: 'Social links', category: 'Navigation', icon: 'Share2', description: 'Icons linking to your profiles',
    fields: [
      { key: 'links', label: 'Profiles', type: 'list', itemLabel: 'network', itemFields: [{ key: 'network', label: 'Network', type: 'network' }, { key: 'url', label: 'URL', type: 'url' }], newItem: { network: 'instagram', url: 'https://instagram.com' } },
      { key: 'shape', label: 'Style', type: 'select', options: [{ value: 'plain', label: 'Plain' }, { value: 'circle', label: 'Circle' }, { value: 'square', label: 'Square' }] },
    ],
    create: () => n('social', { shape: 'circle', links: [{ network: 'instagram', url: 'https://instagram.com' }, { network: 'x', url: 'https://x.com' }, { network: 'linkedin', url: 'https://linkedin.com' }, { network: 'youtube', url: 'https://youtube.com' }] }),
  },
  // --------------------------------------------------------------- Content
  {
    type: 'testimonials', label: 'Testimonials', category: 'Content', icon: 'Quote', description: 'Customer quotes with ratings',
    fields: [
      { key: 'items', label: 'Testimonials', type: 'list', itemLabel: 'name', itemFields: [{ key: 'quote', label: 'Quote', type: 'textarea' }, { key: 'name', label: 'Name', type: 'text' }, { key: 'role', label: 'Role / company', type: 'text' }, { key: 'avatar', label: 'Photo', type: 'image' }, { key: 'rating', label: 'Rating (0–5)', type: 'number', min: 0, max: 5 }], newItem: { quote: 'A wonderful experience from start to finish.', name: 'New customer', role: '', avatar: '', rating: 5 } },
      { key: '_grid', label: 'Columns', type: 'grid-columns' },
    ],
    create: () =>
      n('testimonials', {
        items: [
          { quote: 'They took our vague idea and turned it into something our customers genuinely love. Communication was effortless.', name: 'Maya Chen', role: 'Founder, Northwind', avatar: IMG('1494790108377-be9c29b29330', 200), rating: 5 },
          { quote: 'The most organized team we have worked with. On time, on budget, and the results speak for themselves.', name: 'David Okafor', role: 'COO, Fieldstone', avatar: IMG('1507003211169-0a1dd7228f2d', 200), rating: 5 },
          { quote: 'Our conversion rate doubled within two months of launching. I recommend them to everyone.', name: 'Sofia Martins', role: 'Marketing Lead, Lumen', avatar: IMG('1438761681033-6461ffad8d80', 200), rating: 5 },
        ],
      }, { desktop: { gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: '24px' }, tablet: { gridTemplateColumns: 'minmax(0, 1fr)' } }),
  },
  {
    type: 'pricing', label: 'Pricing table', category: 'Content', icon: 'BadgeDollarSign', description: 'Plans with features and buttons',
    fields: [
      { key: 'plans', label: 'Plans', type: 'list', itemLabel: 'name', itemFields: [
        { key: 'name', label: 'Name', type: 'text' }, { key: 'price', label: 'Price', type: 'text' }, { key: 'period', label: 'Period', type: 'text' },
        { key: 'description', label: 'Description', type: 'textarea' }, { key: 'features', label: 'Features (one per line)', type: 'textarea' },
        { key: 'ctaText', label: 'Button label', type: 'text' }, { key: 'ctaLink', label: 'Button link', type: 'link' },
        { key: 'featured', label: 'Highlight this plan', type: 'toggle' }, { key: 'badge', label: 'Badge', type: 'text' },
      ], newItem: { name: 'New plan', price: '$49', period: '/month', description: '', features: 'Feature one\nFeature two', ctaText: 'Choose plan', ctaLink: LINK_NONE, featured: false, badge: '' } },
      { key: '_grid', label: 'Columns', type: 'grid-columns' },
    ],
    create: () =>
      n('pricing', {
        plans: [
          { name: 'Starter', price: '$19', period: '/month', description: 'Everything you need to get going.', features: 'Up to 3 projects\nEmail support\nBasic analytics', ctaText: 'Start free trial', ctaLink: LINK_NONE, featured: false, badge: '' },
          { name: 'Professional', price: '$49', period: '/month', description: 'For growing teams that need more.', features: 'Unlimited projects\nPriority support\nAdvanced analytics\nCustom domain', ctaText: 'Get Professional', ctaLink: LINK_NONE, featured: true, badge: 'Most popular' },
          { name: 'Enterprise', price: '$129', period: '/month', description: 'Security and scale for large orgs.', features: 'Everything in Pro\nSSO & audit logs\nDedicated manager\n99.99% uptime SLA', ctaText: 'Contact sales', ctaLink: LINK_NONE, featured: false, badge: '' },
        ],
      }, { desktop: { gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: '24px', alignItems: 'stretch' }, tablet: { gridTemplateColumns: 'minmax(0, 1fr)' } }),
  },
  {
    type: 'accordion', label: 'FAQ / Accordion', category: 'Content', icon: 'ListCollapse', description: 'Expandable questions and answers',
    fields: [
      { key: 'items', label: 'Items', type: 'list', itemLabel: 'question', itemFields: [{ key: 'question', label: 'Question', type: 'text' }, { key: 'answer', label: 'Answer', type: 'textarea' }], newItem: { question: 'New question?', answer: 'Answer goes here.' } },
      { key: 'firstOpen', label: 'Open first item', type: 'toggle' },
    ],
    create: () =>
      n('accordion', {
        firstOpen: true,
        items: [
          { question: 'How long does a typical project take?', answer: 'Most projects launch within four to six weeks, depending on scope and how quickly feedback comes back.' },
          { question: 'Do you offer ongoing support?', answer: 'Yes. Every plan includes 30 days of free support, and we offer flexible monthly care plans after that.' },
          { question: 'Can I update the content myself?', answer: 'Absolutely. Everything is editable, and we include a short training session at handover.' },
        ],
      }, { desktop: { width: '100%', maxWidth: '760px' } }),
  },
  {
    type: 'logos', label: 'Logo strip', category: 'Content', icon: 'Building2', description: 'Row of client or partner logos',
    fields: [
      { key: 'items', label: 'Logos', type: 'list', itemLabel: 'name', itemFields: [{ key: 'name', label: 'Name', type: 'text' }, { key: 'image', label: 'Logo image (optional)', type: 'image' }], newItem: { name: 'Company', image: '' } },
    ],
    create: () => n('logos', { items: ['Northwind', 'Fieldstone', 'Lumen', 'Arcadia', 'Halcyon'].map((name) => ({ name, image: '' })) }, { desktop: { color: 'var(--c-muted)' } }),
  },
  {
    type: 'menu', label: 'Menu list', category: 'Content', icon: 'UtensilsCrossed', description: 'Items with descriptions and prices',
    fields: [
      { key: 'items', label: 'Items', type: 'list', itemLabel: 'name', itemFields: [{ key: 'name', label: 'Name', type: 'text' }, { key: 'description', label: 'Description', type: 'textarea' }, { key: 'price', label: 'Price', type: 'text' }, { key: 'tag', label: 'Tag', type: 'text' }], newItem: { name: 'New dish', description: 'Short description', price: '$18', tag: '' } },
      { key: '_grid', label: 'Columns', type: 'grid-columns' },
    ],
    create: () =>
      n('menu', {
        items: [
          { name: 'Burrata & heirloom tomato', description: 'Basil oil, aged balsamic, grilled sourdough', price: '$16', tag: 'V' },
          { name: 'Wood-fired octopus', description: 'Smoked paprika, crushed potatoes, salsa verde', price: '$22', tag: '' },
          { name: 'Hand-cut tagliatelle', description: 'Slow-braised beef ragù, parmigiano reggiano', price: '$26', tag: '' },
          { name: 'Dry-aged ribeye', description: '12oz, bone marrow butter, charred shallots', price: '$48', tag: 'Chef’s pick' },
        ],
      }, { desktop: { gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', columnGap: '64px', rowGap: '28px' }, mobile: { gridTemplateColumns: 'minmax(0, 1fr)' } }),
  },
  // -------------------------------------------------------------- Commerce
  {
    type: 'products', label: 'Product grid', category: 'Commerce', icon: 'ShoppingBag', description: 'Products with prices and add-to-cart',
    fields: [
      { key: 'products', label: 'Products', type: 'list', itemLabel: 'name', itemFields: [
        { key: 'name', label: 'Name', type: 'text' }, { key: 'price', label: 'Price', type: 'text' }, { key: 'compareAt', label: 'Compare-at price', type: 'text' },
        { key: 'image', label: 'Image', type: 'image' }, { key: 'description', label: 'Description', type: 'textarea' }, { key: 'badge', label: 'Badge', type: 'text' },
        { key: 'buyUrl', label: 'Direct checkout URL (optional)', type: 'url' },
      ], newItem: { name: 'New product', price: '49', compareAt: '', image: IMG('1523275335684-37898b6baf30', 800), description: '', badge: '', buyUrl: '' } },
      { key: 'buttonText', label: 'Button label', type: 'text' },
      { key: 'showAddToCart', label: 'Show add-to-cart', type: 'toggle' },
      { key: '_grid', label: 'Columns', type: 'grid-columns' },
    ],
    create: () =>
      n('products', {
        buttonText: 'Add to cart', showAddToCart: true,
        products: [
          { name: 'Minimal Watch', price: '189', compareAt: '', image: IMG('1523275335684-37898b6baf30', 800), description: 'Sapphire glass, Italian leather strap.', badge: 'New', buyUrl: '' },
          { name: 'Studio Headphones', price: '249', compareAt: '299', image: IMG('1505740420928-5e560c06d30e', 800), description: 'Active noise cancelling, 40h battery.', badge: 'Sale', buyUrl: '' },
          { name: 'Everyday Sneaker', price: '129', compareAt: '', image: IMG('1542291026-7eec264c27ff', 800), description: 'Lightweight, breathable, built to last.', badge: '', buyUrl: '' },
        ],
      }, { desktop: { gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: '28px' }, tablet: { gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' }, mobile: { gridTemplateColumns: 'minmax(0, 1fr)' } }),
  },
  // ----------------------------------------------------------------- Forms
  {
    type: 'form', label: 'Contact form', category: 'Forms', icon: 'Mail', description: 'Form with validation and success message',
    fields: [
      { key: 'fields', label: 'Fields', type: 'list', itemLabel: 'label', itemFields: [
        { key: 'label', label: 'Label', type: 'text' }, { key: 'name', label: 'Field name', type: 'text' },
        { key: 'type', label: 'Type', type: 'select', options: ['text', 'email', 'tel', 'number', 'date', 'textarea', 'select', 'checkbox'].map((v) => ({ value: v, label: v })) },
        { key: 'placeholder', label: 'Placeholder', type: 'text' }, { key: 'required', label: 'Required', type: 'toggle' },
        { key: 'options', label: 'Options (select, one per line)', type: 'textarea' },
        { key: 'width', label: 'Width', type: 'select', options: [{ value: 'full', label: 'Full' }, { value: 'half', label: 'Half' }] },
      ], newItem: { label: 'New field', name: 'field', type: 'text', placeholder: '', required: false, options: '', width: 'full' } },
      { key: 'submitText', label: 'Submit label', type: 'text' },
      { key: 'successMessage', label: 'Success message', type: 'text' },
      { key: 'endpoint', label: 'Submission endpoint', type: 'url', help: 'Formspree/Basin/your API URL. Leave empty to use the site contact email (opens the visitor’s mail app).' },
    ],
    create: () =>
      n('form', {
        submitText: 'Send message', successMessage: 'Thanks! We’ll get back to you within one business day.', endpoint: '',
        fields: [
          { label: 'Name', name: 'name', type: 'text', placeholder: 'Jane Smith', required: true, options: '', width: 'half' },
          { label: 'Email', name: 'email', type: 'email', placeholder: 'jane@company.com', required: true, options: '', width: 'half' },
          { label: 'Message', name: 'message', type: 'textarea', placeholder: 'How can we help?', required: true, options: '', width: 'full' },
        ],
      }, { desktop: { width: '100%' } }),
  },
  // -------------------------------------------------------------- Advanced
  {
    type: 'html', label: 'Custom HTML', category: 'Advanced', icon: 'Code', description: 'Embed any HTML, widget or script',
    fields: [{ key: 'html', label: 'HTML', type: 'code' }],
    create: () => n('html', { html: '<div style="padding:24px;border:1px dashed #cbd5e1;border-radius:12px;text-align:center;color:#64748b">Custom HTML block — edit me in the properties panel</div>' }),
  },
];

function cardSeed(icon: string, title: string, text: string): NodeSeed {
  return n('card', { link: LINK_NONE }, { desktop: { padding: '28px', gap: '12px' } }, [
    n('icon', { icon, shape: 'square', link: LINK_NONE }, { desktop: { fontSize: '22px', color: 'var(--c-primary)' } }),
    n('heading', { text: title, level: 'h3' }, { desktop: { fontSize: '20px' } }),
    n('text', { text }, { desktop: { color: 'var(--c-muted)' } }),
  ]);
}

export const COMPONENTS: Record<string, ComponentDef> = Object.fromEntries(COMPONENT_LIST.map((c) => [c.type, c]));

export const COMPONENT_CATEGORIES: ComponentCategory[] = ['Text', 'Layout', 'Media', 'Navigation', 'Content', 'Commerce', 'Forms', 'Advanced'];

export function isContainerType(type: string): boolean {
  return !!COMPONENTS[type]?.container;
}

/** Can a node of `childType` be placed inside a parent of `parentType` (null = page root)? */
export function canContain(parentType: string | null, childType: string): boolean {
  const child = COMPONENTS[childType];
  if (!child) return false;
  if (parentType === null) return !child.parents || child.parents.includes('root');
  const parent = COMPONENTS[parentType];
  if (!parent?.container) return false;
  if (parent.accepts && !parent.accepts.includes(childType)) return false;
  if (child.parents && !child.parents.includes(parentType)) return false;
  if (child.sectionLike && parentType !== 'section' && childType !== 'section') return false;
  if (childType === 'section') return false; // sections live at page level
  return true;
}

export { linkUrl, linkAnchor, LINK_NONE };
