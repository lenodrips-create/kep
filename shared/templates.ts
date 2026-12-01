/**
 * Website templates. Each template is a full multi-page site made from
 * regular, editable components — nothing is a static image.
 */
import type { ElementNode, Project, Theme } from './types';
import { instantiate, n, unsplash as IMG, type NodeSeed } from './components';
import * as S from './sections';
import { findThemePreset, type ThemeOverrides } from './theme';
import { addPage } from './ops';
import { normalizeLink } from './render';
import { deepClone, nowIso, uid } from './util';
import { walkNodes } from './styles';

export const TEMPLATE_CATEGORIES = ['Business', 'Restaurant', 'Portfolio', 'Ecommerce', 'Gaming', 'Personal', 'Agency', 'Blog', 'Real Estate', 'Landing Page'] as const;
export type TemplateCategory = (typeof TEMPLATE_CATEGORIES)[number];

interface TemplatePage {
  name: string;
  slug: string;
  showInNav?: boolean;
  seo?: { title?: string; description?: string };
  sections: NodeSeed[];
}

export interface TemplateDef {
  id: string;
  name: string;
  category: TemplateCategory;
  description: string;
  themePreset: string;
  themeOverrides?: ThemeOverrides;
  siteName: string;
  contactEmail?: string;
  navbar: () => NodeSeed;
  footer: () => NodeSeed;
  pages: () => TemplatePage[];
  navigation?: { label: string; link: string }[];
  /** Pages that should not repeat the navbar/footer. */
  noChrome?: string[];
}

const social = (...nets: string[]) => nets.map((network) => ({ network, url: `https://${network === 'x' ? 'x' : network}.com` }));

// ---------------------------------------------------------------------------
// 1. Business — Summit Consulting
// ---------------------------------------------------------------------------
const summit: TemplateDef = {
  id: 'summit-consulting',
  name: 'Summit Consulting',
  category: 'Business',
  description: 'A confident site for consultancies and professional services, with services, pricing and team pages.',
  themePreset: 'modern-blue',
  siteName: 'Summit',
  contactEmail: 'hello@summitconsulting.co',
  navbar: () => S.navbarSeed({ logo: 'Summit', cta: 'Book a call', ctaLink: 'contact' }),
  footer: () => S.footerSeed({ logo: 'Summit', tagline: 'Strategy and operations consulting for founder-led companies between $5M and $200M.', columns: [
    { title: 'Company', links: [{ label: 'About', link: 'about' }, { label: 'Services', link: 'services' }, { label: 'Contact', link: 'contact' }] },
    { title: 'Services', links: [{ label: 'Growth strategy', link: 'services' }, { label: 'Operations', link: 'services' }, { label: 'Fundraising', link: 'services' }] },
    { title: 'Office', links: [{ label: '88 Harbor St, Boston' }, { label: '+1 (617) 555-0142', link: 'tel:+16175550142' }] },
  ], social: social('linkedin', 'x', 'youtube') }),
  pages: () => [
    { name: 'Home', slug: 'home', seo: { title: 'Summit — Strategy consulting for growing companies', description: 'Summit helps founder-led companies grow faster with clear strategy and hands-on operational support.' }, sections: [
      S.heroSplit({ eyebrow: 'Strategy & operations consulting', title: 'Turn ambition into <mark>measurable growth</mark>', subtitle: 'We partner with founder-led companies to sharpen strategy, fix operations and build the team that scales — with a plan you can start on Monday.', buttons: [{ text: 'Book a free strategy call', link: 'contact' }, { text: 'Our services', link: 'services', variant: 'outline' }], image: IMG('1552664730-d307ca884978', 1200), bullets: ['120+ companies advised since 2012', 'Average 2.4x revenue growth in 3 years'] }),
      S.logosStrip({ title: 'Trusted by leadership teams at', names: ['Northwind', 'Fieldstone', 'Lumen Health', 'Arcadia', 'Halcyon', 'Verity Labs'] }),
      S.features({ eyebrow: 'What we do', title: 'Focused help where it matters most', subtitle: 'Three practices, one senior team. No junior analysts, no 200-page decks.', items: [
        { icon: 'target', title: 'Growth strategy', text: 'Find the markets, offers and channels worth betting on — backed by data, not hunches.' },
        { icon: 'settings', title: 'Operations', text: 'Redesign processes, metrics and org structure so the business runs without heroics.' },
        { icon: 'piggy-bank', title: 'Fundraising', text: 'Build the story, model and data room investors expect, then run a tight process.' },
      ] }),
      S.aboutSplit({ eyebrow: 'Why Summit', title: 'Senior advisors who roll up their sleeves', text: ['Every engagement is led by a partner with 15+ years of operating experience. We embed with your team, make decisions with you, and stay until the changes stick.'], bullets: ['Fixed-fee engagements, no surprise invoices', 'Weekly progress you can measure', 'Hands-on implementation, not just advice'], image: IMG('1556761175-b413da4baf72', 1200), stats: [{ value: '120+', label: 'Clients advised' }, { value: '2.4x', label: 'Avg. revenue growth' }, { value: '94%', label: 'Clients who return' }], bg: 'var(--c-surface)' }),
      S.steps({ eyebrow: 'How we work', title: 'A clear path from first call to results', items: [
        { title: 'Diagnose', text: 'Two weeks of interviews, data and site visits to find what is really holding you back.' },
        { title: 'Plan', text: 'A focused 90-day plan with owners, milestones and the metrics that prove progress.' },
        { title: 'Execute', text: 'We work alongside your team every week until the plan is delivered.' },
      ] }),
      S.testimonialsSection({ eyebrow: 'Client stories', title: 'Results our clients talk about', bg: 'var(--c-surface)' }),
      S.ctaBanner({ title: 'Ready to plan your next stage of growth?', text: 'Book a free 30-minute strategy call. You’ll leave with at least three ideas you can use right away.', buttons: [{ text: 'Book a call', link: 'contact' }, { text: 'See pricing', link: 'services' }] }),
    ] },
    { name: 'Services', slug: 'services', seo: { title: 'Services — Summit Consulting' }, sections: [
      S.pageHeader({ eyebrow: 'Services', title: 'Engagements built around your goals', subtitle: 'Pick a focused sprint or ongoing partnership. Every option is fixed-fee and senior-led.' }),
      S.features({ title: 'Our practice areas', style: 'plain', items: [
        { icon: 'target', title: 'Market & growth strategy', text: 'Segmentation, positioning, pricing and go-to-market plans.' },
        { icon: 'bar-chart', title: 'Performance metrics', text: 'Dashboards and operating rhythms that keep teams aligned.' },
        { icon: 'users', title: 'Org design & hiring', text: 'Structure, roles and leadership hires for the next stage.' },
        { icon: 'settings', title: 'Process improvement', text: 'Remove bottlenecks in sales, delivery and finance.' },
        { icon: 'piggy-bank', title: 'Fundraising support', text: 'Narrative, financial model, data room and investor process.' },
        { icon: 'handshake', title: 'M&A readiness', text: 'Due diligence prep and post-merger integration planning.' },
      ] }),
      S.pricingSection({ eyebrow: 'Engagements', title: 'Simple, fixed-fee options', bg: 'var(--c-surface)', plans: [
        { name: 'Strategy Sprint', price: '$18k', period: 'one-time', description: 'A 4-week diagnostic and 90-day plan.', features: 'Leadership interviews\nMarket & data analysis\nPrioritized 90-day plan\nBoard-ready summary', ctaText: 'Start a sprint', ctaLink: 'contact' },
        { name: 'Growth Partner', price: '$12k', period: '/month', description: 'Ongoing senior support, 3-month minimum.', features: 'Everything in Sprint\nWeekly working sessions\nKPI dashboard & reviews\nHiring support', ctaText: 'Become a partner', ctaLink: 'contact', featured: true, badge: 'Most popular' },
        { name: 'Fundraise', price: '$24k', period: 'one-time', description: 'End-to-end raise preparation.', features: 'Investor narrative\nFinancial model\nData room setup\nInvestor intros & prep', ctaText: 'Talk to us', ctaLink: 'contact' },
      ] }),
      S.faqSection({ eyebrow: 'FAQ', title: 'Common questions', layout: 'split', items: [
        { question: 'What size companies do you work with?', answer: 'Most clients have between 20 and 500 employees and are led by their founders or a founding team.' },
        { question: 'Do you work remotely?', answer: 'Yes. Most work happens remotely, with on-site visits at key moments of the engagement.' },
        { question: 'How quickly can we start?', answer: 'We typically begin new engagements within two to three weeks of our first call.' },
        { question: 'What if the plan doesn’t work?', answer: 'Every engagement has agreed success metrics. If we miss them, we keep working at no extra cost.' },
      ] }),
      S.ctaBanner({ title: 'Not sure which option fits?', text: 'Tell us where you are and we’ll recommend the right engagement.', buttons: [{ text: 'Book a call', link: 'contact' }], style: 'dark', boxed: true }),
    ] },
    { name: 'About', slug: 'about', seo: { title: 'About — Summit Consulting' }, sections: [
      S.pageHeader({ eyebrow: 'About us', title: 'Operators first, consultants second', subtitle: 'We have built, scaled and sold companies ourselves. Now we help founders do the same.' }),
      S.aboutSplit({ eyebrow: 'Our story', title: 'Founded by operators in 2012', text: ['Summit started when three former COOs realised most consulting advice ended in a slide deck that never got used.', 'We built a different model: small senior teams, fixed fees, and accountability for results.'], image: IMG('1522071820081-009f0129c71c', 1200), imageSide: 'right' }),
      S.statsBand({ items: [{ value: '12', label: 'Years in business' }, { value: '120+', label: 'Companies advised' }, { value: '$1.2B', label: 'Capital raised by clients' }, { value: '4.9/5', label: 'Client satisfaction' }], dark: true }),
      S.teamSection({ eyebrow: 'Leadership', title: 'Meet the partners', members: [
        { name: 'Eleanor Grant', role: 'Managing Partner', image: IMG('1573496359142-b8d87734a5a2', 700) },
        { name: 'Marcus Reid', role: 'Partner, Operations', image: IMG('1560250097-0b93528c311a', 700) },
        { name: 'Aisha Bello', role: 'Partner, Growth', image: IMG('1580489944761-15a19d654956', 700) },
        { name: 'Tom Hartley', role: 'Partner, Finance', image: IMG('1519085360753-af0119f7cbe7', 700) },
      ] }),
      S.ctaBanner({ title: 'Let’s talk about what’s next', buttons: [{ text: 'Get in touch', link: 'contact' }] }),
    ] },
    { name: 'Contact', slug: 'contact', seo: { title: 'Contact — Summit Consulting' }, sections: [
      S.contactSection({ eyebrow: 'Contact', title: 'Book a free strategy call', text: 'Tell us a little about your company and what you’d like to achieve. A partner will reply within one business day.', email: 'hello@summitconsulting.co', phone: '+1 (617) 555-0142', address: '88 Harbor Street, Boston, MA', hours: 'Mon–Fri, 8am–6pm ET', map: true }),
    ] },
  ],
};

// ---------------------------------------------------------------------------
// 2. Restaurant — Ember & Oak
// ---------------------------------------------------------------------------
const ember: TemplateDef = {
  id: 'ember-oak',
  name: 'Ember & Oak',
  category: 'Restaurant',
  description: 'A warm, appetizing site for restaurants and cafés with a full menu, story page and reservations.',
  themePreset: 'warm-bistro',
  siteName: 'Ember & Oak',
  contactEmail: 'reservations@emberandoak.com',
  navbar: () => S.navbarSeed({ logo: 'Ember & Oak', cta: 'Reserve a table', ctaLink: 'reservations', transparent: true }),
  footer: () => S.footerSeed({ logo: 'Ember & Oak', tagline: 'Wood-fired seasonal cooking in the heart of Portland. Open Tuesday to Sunday from 5pm.', columns: [
    { title: 'Visit', links: [{ label: '214 NW Alder Street, Portland' }, { label: 'Tue–Sun · 5pm–11pm' }] },
    { title: 'Explore', links: [{ label: 'Menu', link: 'menu' }, { label: 'Our story', link: 'our-story' }, { label: 'Reservations', link: 'reservations' }] },
  ], social: social('instagram', 'facebook'), styles: { backgroundColor: '#2b1d16' } }),
  pages: () => [
    { name: 'Home', slug: 'home', seo: { title: 'Ember & Oak — Wood-fired kitchen, Portland', description: 'Seasonal plates cooked over oak embers. Book a table at Ember & Oak.' }, sections: [
      S.heroImage({ eyebrow: 'Wood-fired · Seasonal · Portland', title: 'Cooked slowly over <em>open flame</em>', subtitle: 'Seasonal plates, natural wines and a room that feels like home. Open Tuesday to Sunday from 5pm.', buttons: [{ text: 'Reserve a table', link: 'reservations' }, { text: 'View menu', link: 'menu', variant: 'light', icon: 'none' }], image: IMG('1517248135467-4c7edcad34c4', 2000), titleSize: 'clamp(3rem, 2rem + 4vw, 5.5rem)' }),
      S.aboutSplit({ eyebrow: 'Our kitchen', title: 'Simple ingredients, treated with patience', text: ['Every dish starts in the oak-fired hearth at the center of our kitchen. We work with twelve local farms and change the menu as the seasons do.'], image: IMG('1414235077428-338989a2e8c0', 1200), buttons: [{ text: 'Read our story', link: 'our-story', variant: 'outline' }], imageSide: 'left' }),
      S.menuSection({ eyebrow: 'From the hearth', title: 'Tonight’s favourites', bg: 'var(--c-surface)', groups: [{ title: '', items: [
        { name: 'Ember-roasted carrots', description: 'Whipped feta, hot honey, toasted pistachio', price: '$14', tag: 'V' },
        { name: 'Charred octopus', description: 'Smoked paprika, crushed potatoes, salsa verde', price: '$22' },
        { name: 'Oak-fired half chicken', description: 'Lemon, garlic confit, charred greens', price: '$31' },
        { name: 'Dry-aged ribeye', description: '14oz, bone marrow butter, charred shallots', price: '$54', tag: 'Signature' },
      ] }] }),
      S.gallerySection({ eyebrow: 'The room', title: 'Come hungry, stay late', columns: 4, aspect: '3 / 4', images: [
        { src: IMG('1555396273-367ea4eb4db5', 900), alt: 'Dining room at night' }, { src: IMG('1504674900247-0877df9cc836', 900), alt: 'Shared plates' },
        { src: IMG('1514362545857-3bc16c4c7d1b', 900), alt: 'House cocktail' }, { src: IMG('1600891964092-4316c288032e', 900), alt: 'Grilled steak' },
      ] }),
      S.testimonialsSection({ eyebrow: 'Kind words', title: 'What our guests say', items: [
        { quote: 'The best meal I’ve had in Portland this year. That ribeye is worth the trip alone.', name: 'Portland Monthly', role: 'Restaurant review' },
        { quote: 'Warm, unpretentious and seriously delicious. We’re already planning our next visit.', name: 'Hannah W.', role: 'Google review' },
        { quote: 'Perfect for date night — great wine list, attentive staff, and that fire-lit glow.', name: 'Marcus T.', role: 'OpenTable review' },
      ] }),
      S.ctaBanner({ title: 'Your table is waiting', text: 'Reservations open 30 days in advance. Walk-ins welcome at the bar.', buttons: [{ text: 'Reserve a table', link: 'reservations' }], style: 'image', image: IMG('1559339352-11d035aa65de', 2000) }),
    ] },
    { name: 'Menu', slug: 'menu', seo: { title: 'Menu — Ember & Oak' }, sections: [
      S.pageHeader({ eyebrow: 'Seasonal menu', title: 'Our menu', subtitle: 'Everything is cooked to order over oak. Please tell us about any allergies.', image: IMG('1504674900247-0877df9cc836', 2000) }),
      S.menuSection({ title: 'Dinner', subtitle: 'Served Tuesday to Sunday, 5pm–10pm', groups: [
        { title: 'To start', items: [
          { name: 'Grilled sourdough', description: 'Cultured butter, flaky salt', price: '$7', tag: 'V' },
          { name: 'Ember-roasted carrots', description: 'Whipped feta, hot honey, pistachio', price: '$14', tag: 'V' },
          { name: 'Burrata', description: 'Heirloom tomato, basil oil, aged balsamic', price: '$16', tag: 'V' },
          { name: 'Charred octopus', description: 'Smoked paprika, crushed potatoes, salsa verde', price: '$22' },
        ] },
        { title: 'From the hearth', items: [
          { name: 'Hand-cut tagliatelle', description: 'Slow-braised beef ragù, parmigiano', price: '$26' },
          { name: 'Oak-fired half chicken', description: 'Lemon, garlic confit, charred greens', price: '$31' },
          { name: 'Whole grilled sea bream', description: 'Fennel, capers, brown butter', price: '$38' },
          { name: 'Dry-aged ribeye', description: '14oz, bone marrow butter, charred shallots', price: '$54', tag: 'Signature' },
        ] },
        { title: 'Something sweet', items: [
          { name: 'Basque cheesecake', description: 'Burnt top, seasonal berries', price: '$12' },
          { name: 'Dark chocolate pot', description: 'Olive oil, sea salt, crème fraîche', price: '$11' },
        ] },
      ] }),
      S.ctaBanner({ title: 'Hosting a celebration?', text: 'Our private dining room seats up to 18 guests with a custom tasting menu.', buttons: [{ text: 'Enquire now', link: 'reservations' }], style: 'surface' }),
    ] },
    { name: 'Our Story', slug: 'our-story', seo: { title: 'Our story — Ember & Oak' }, sections: [
      S.pageHeader({ eyebrow: 'Since 2016', title: 'A kitchen built around fire', subtitle: 'How two friends turned a former timber yard into Portland’s favourite neighbourhood restaurant.', image: IMG('1424847651672-bf20a4b0982b', 2000) }),
      S.aboutSplit({ eyebrow: 'The beginning', title: 'From supper club to dining room', text: ['Chef Lena Ortiz and sommelier James Park started Ember & Oak as a monthly supper club in their backyard. Word spread fast.', 'Today the oak hearth still sits at the heart of everything we cook.'], image: IMG('1577219491135-ce391730fb2c', 1200), imageSide: 'right' }),
      S.teamSection({ eyebrow: 'The people', title: 'Meet the team', members: [
        { name: 'Lena Ortiz', role: 'Chef & Co-founder', image: IMG('1544005313-94ddf0286df2', 700) },
        { name: 'James Park', role: 'Wine & Co-founder', image: IMG('1506794778202-cad84cf45f1d', 700) },
        { name: 'Rosa Delgado', role: 'Head Pastry Chef', image: IMG('1534528741775-53994a69daeb', 700) },
      ] }),
    ] },
    { name: 'Reservations', slug: 'reservations', seo: { title: 'Reservations — Ember & Oak' }, sections: [
      S.pageHeader({ eyebrow: 'Reservations', title: 'Book your table', subtitle: 'We hold a few tables each night for walk-ins.', image: IMG('1555396273-367ea4eb4db5', 2000) }),
      S.contactSection({ eyebrow: 'Find us', title: 'Request a reservation', text: 'For parties of 7 or more, please call us directly.', email: 'reservations@emberandoak.com', phone: '+1 (503) 555-0187', address: '214 NW Alder Street, Portland, OR', hours: 'Tue–Sun, 5pm–11pm', map: true }),
    ] },
  ],
};

// ---------------------------------------------------------------------------
// 3. Portfolio — Iris Calder Photography
// ---------------------------------------------------------------------------
const iris: TemplateDef = {
  id: 'iris-calder',
  name: 'Iris Calder Studio',
  category: 'Portfolio',
  description: 'An editorial portfolio for photographers and designers with a big-type hero and gallery pages.',
  themePreset: 'mono-editorial',
  siteName: 'Iris Calder',
  contactEmail: 'studio@iriscalder.com',
  navbar: () => S.navbarSeed({ logo: 'Iris Calder', cta: 'Hire me', ctaLink: 'contact', styles: { borderBottom: '0' } }),
  footer: () => S.footerSeed({ logo: 'Iris Calder', tagline: 'Landscape and editorial photographer based in Edinburgh. Available worldwide.', columns: [{ title: 'Studio', links: [{ label: 'Work', link: 'work' }, { label: 'About', link: 'about' }, { label: 'Contact', link: 'contact' }] }], social: social('instagram', 'behance', 'pinterest'), dark: false, styles: { borderTop: '1px solid var(--c-border)', backgroundColor: 'var(--c-bg)' } }),
  pages: () => [
    { name: 'Home', slug: 'home', seo: { title: 'Iris Calder — Landscape & editorial photography' }, sections: [
      S.heroMinimal({ eyebrow: 'Photographer — Edinburgh', title: 'Quiet places, <em>photographed</em> with patience.', subtitle: 'Landscape and editorial work for publications, brands and people who like to wander.', buttons: [{ text: 'View the work', link: 'work' }], align: 'start' }),
      S.gallerySection({ columns: 3, aspect: '4 / 5', images: [
        { src: IMG('1506905925346-21bda4d32df4', 1000), alt: 'Peaks above the clouds' }, { src: IMG('1441974231531-c6227db76b6e', 1000), alt: 'Sunlit forest' }, { src: IMG('1470071459604-3b5ec3a7fe05', 1000), alt: 'Misty hills' },
        { src: IMG('1501594907352-04cda38ebc29', 1000), alt: 'Coastline at dusk' }, { src: IMG('1519681393784-d120267933ba', 1000), alt: 'Stars above mountains' }, { src: IMG('1447752875215-b2761acb3c5d', 1000), alt: 'Forest path' },
      ] }),
      S.features({ eyebrow: 'Services', title: 'Ways to work together', style: 'plain', items: [
        { icon: 'camera', title: 'Editorial', text: 'Travel and feature stories for print and digital publications.' },
        { icon: 'compass', title: 'Brand campaigns', text: 'Outdoor and lifestyle imagery for brands with a sense of place.' },
        { icon: 'image', title: 'Fine-art prints', text: 'Limited-edition archival prints, signed and numbered.' },
      ] }),
      S.testimonialsSection({ title: 'Kind words from collaborators', items: [
        { quote: 'Iris has a rare ability to make a landscape feel intimate. Our readers loved the feature.', name: 'Clara Weiss', role: 'Photo Editor, Wander Quarterly' },
        { quote: 'Calm, prepared and endlessly patient with the weather. The campaign imagery was stunning.', name: 'Ollie Brandt', role: 'Creative Director, Fjell' },
      ] }),
      S.ctaBanner({ title: 'Have a project in mind?', buttons: [{ text: 'Start a conversation', link: 'contact' }], style: 'surface' }),
    ] },
    { name: 'Work', slug: 'work', seo: { title: 'Work — Iris Calder' }, sections: [
      S.pageHeader({ eyebrow: 'Selected work', title: 'Portfolio', subtitle: 'A selection of landscape, travel and editorial projects from 2019–2026.' }),
      S.gallerySection({ columns: 3, aspect: '1 / 1', images: [
        { src: IMG('1469474968028-56623f02e42e', 1000), alt: 'Mountain valley' }, { src: IMG('1500530855697-b586d89ba3ee', 1000), alt: 'Road through hills' }, { src: IMG('1493246507139-91e8fad9978e', 1000), alt: 'Alpine lake' },
        { src: IMG('1506744038136-46273834b3fb', 1000), alt: 'Valley at sunrise' }, { src: IMG('1464822759023-fed622ff2c3b', 1000), alt: 'Snowy summit' }, { src: IMG('1433086966358-54859d0ed716', 1000), alt: 'Waterfall' },
        { src: IMG('1472214103451-9374bd1c798e', 1000), alt: 'Rolling fields' }, { src: IMG('1476514525535-07fb3b4ae5f1', 1000), alt: 'Lake and mountains' }, { src: IMG('1501785888041-af3ef285b470', 1000), alt: 'Lake at dawn' },
      ] }),
    ] },
    { name: 'About', slug: 'about', seo: { title: 'About — Iris Calder' }, sections: [
      S.aboutSplit({ eyebrow: 'About', title: 'Hello, I’m Iris.', text: ['I photograph remote places on foot, usually with too much gear and not enough coffee. My work has appeared in Wander Quarterly, Kinfolk and The Guardian.', 'When I’m not on assignment, I teach small landscape workshops in the Scottish Highlands.'], image: IMG('1534528741775-53994a69daeb', 1000), aspect: '3 / 4' }),
      S.logosStrip({ title: 'Published in', names: ['Wander Quarterly', 'Kinfolk', 'The Guardian', 'Fjell', 'Monocle'] }),
    ] },
    { name: 'Contact', slug: 'contact', seo: { title: 'Contact — Iris Calder' }, sections: [
      S.contactSection({ eyebrow: 'Contact', title: 'Let’s make something', text: 'Commissions, prints or workshops — tell me what you have in mind.', email: 'studio@iriscalder.com', address: 'Leith, Edinburgh, Scotland', bg: 'var(--c-bg)' }),
    ] },
  ],
};

// ---------------------------------------------------------------------------
// 4. Ecommerce — Nordhaus Goods
// ---------------------------------------------------------------------------
const products = [
  { name: 'Field Watch 38', price: '189', image: IMG('1523275335684-37898b6baf30', 800), description: 'Sapphire crystal, Italian leather strap.', badge: 'New' },
  { name: 'Studio Headphones', price: '249', compareAt: '299', image: IMG('1505740420928-5e560c06d30e', 800), description: 'Noise cancelling, 40-hour battery.', badge: 'Sale' },
  { name: 'Everyday Runner', price: '129', image: IMG('1542291026-7eec264c27ff', 800), description: 'Lightweight knit upper, recycled sole.' },
  { name: 'Instant Camera', price: '119', image: IMG('1526170375885-4d8ecf77b99f', 800), description: 'Retro design, modern optics.' },
  { name: 'Classic Sunglasses', price: '95', image: IMG('1572635196237-14b3f281503f', 800), description: 'Polarised lenses, acetate frame.' },
  { name: 'Canvas Backpack', price: '139', image: IMG('1553062407-98eeb64c6a62', 800), description: 'Waxed canvas, padded laptop sleeve.', badge: 'Bestseller' },
  { name: 'Smart Watch Pro', price: '329', image: IMG('1546868871-7041f2a55e12', 800), description: 'Health tracking, 7-day battery.' },
  { name: 'Court Sneaker', price: '110', image: IMG('1491553895911-0055eca6402d', 800), description: 'Full-grain leather, cushioned insole.' },
];
const nordhaus: TemplateDef = {
  id: 'nordhaus-goods',
  name: 'Nordhaus Goods',
  category: 'Ecommerce',
  description: 'A clean online store with product grids, a working cart and checkout link, and brand story pages.',
  themePreset: 'sunset-shop',
  siteName: 'Nordhaus',
  contactEmail: 'orders@nordhaus.shop',
  navbar: () => S.navbarSeed({ logo: 'NORDHAUS', cta: '', showCart: true, align: 'center' }),
  footer: () => S.footerSeed({ logo: 'NORDHAUS', tagline: 'Considered everyday goods, designed in Copenhagen and built to last.', columns: [
    { title: 'Shop', links: [{ label: 'All products', link: 'shop' }, { label: 'New arrivals', link: 'shop' }, { label: 'Gift cards', link: 'shop' }] },
    { title: 'Help', links: [{ label: 'Shipping & returns', link: 'shop#faq' }, { label: 'Contact', link: 'contact' }, { label: 'Warranty', link: 'contact' }] },
    { title: 'Company', links: [{ label: 'About', link: 'about' }, { label: 'Journal', link: 'about' }] },
  ], social: social('instagram', 'pinterest', 'tiktok') }),
  pages: () => [
    { name: 'Home', slug: 'home', seo: { title: 'Nordhaus — Considered everyday goods' }, sections: [
      S.heroSplit({ eyebrow: 'Spring collection', title: 'Everyday goods, made to outlast trends', subtitle: 'Thoughtfully designed essentials in honest materials. Free shipping over $100 and 60-day returns.', buttons: [{ text: 'Shop the collection', link: 'shop' }, { text: 'Our story', link: 'about', variant: 'outline' }], image: IMG('1490481651871-ab68de25d43d', 1200), bg: 'var(--c-surface)' }),
      S.productsSection({ eyebrow: 'Best sellers', title: 'Most loved this month', products: products.slice(0, 4), columns: 4, align: 'start' }),
      S.features({ title: 'The Nordhaus promise', style: 'plain', columns: 4, bg: 'var(--c-surface)', items: [
        { icon: 'truck', title: 'Free shipping', text: 'On every order over $100, worldwide.' },
        { icon: 'package', title: '60-day returns', text: 'Changed your mind? Send it back for free.' },
        { icon: 'shield-check', title: '2-year warranty', text: 'We repair or replace anything that fails.' },
        { icon: 'leaf', title: 'Responsibly made', text: 'Recycled packaging and audited factories.' },
      ] }),
      S.aboutSplit({ eyebrow: 'Designed in Copenhagen', title: 'Fewer, better things', text: 'We design a small range of essentials and refine them every season. No fast fashion, no endless drops — just products we’d use every day.', image: IMG('1441986300917-64674bd600d8', 1200), buttons: [{ text: 'Read our story', link: 'about', variant: 'outline' }] }),
      S.testimonialsSection({ eyebrow: 'Reviews', title: 'Rated 4.9 by 12,000+ customers', bg: 'var(--c-surface)', items: [
        { quote: 'The watch is even better in person. Packaging was beautiful and it arrived in two days.', name: 'Emma R.', role: 'Verified buyer' },
        { quote: 'Third backpack from Nordhaus. They just don’t wear out. Worth every penny.', name: 'Lukas M.', role: 'Verified buyer' },
        { quote: 'Returned a size with zero hassle. Customer service was genuinely lovely.', name: 'Priya S.', role: 'Verified buyer' },
      ] }),
      S.newsletter({ title: 'Get 10% off your first order', text: 'Join our newsletter for early access to new releases and members-only offers.', bg: 'var(--c-bg)' }),
    ] },
    { name: 'Shop', slug: 'shop', seo: { title: 'Shop all — Nordhaus' }, sections: [
      S.pageHeader({ eyebrow: 'Shop', title: 'All products', subtitle: 'Free shipping on orders over $100.' }),
      S.productsSection({ title: 'Everyday essentials', products, columns: 4, align: 'start' }),
      { ...S.faqSection({ eyebrow: 'Help', title: 'Shipping & returns', layout: 'split', bg: 'var(--c-surface)', items: [
        { question: 'How long does shipping take?', answer: 'Orders ship within 24 hours. Delivery takes 2–4 business days in the US and EU.' },
        { question: 'What is your return policy?', answer: 'Return any unused item within 60 days for a full refund. Return shipping is free.' },
        { question: 'Do you ship internationally?', answer: 'Yes, we ship to over 40 countries. Duties are calculated at checkout.' },
      ] }), anchor: 'faq' },
    ] },
    { name: 'About', slug: 'about', seo: { title: 'About — Nordhaus' }, sections: [
      S.pageHeader({ eyebrow: 'Our story', title: 'Designed to be used, not replaced', image: IMG('1441986300917-64674bd600d8', 2000) }),
      S.aboutSplit({ eyebrow: 'Since 2018', title: 'A small studio with big standards', text: ['Nordhaus began in a Copenhagen workshop with one product: a leather watch strap. Today we make a tight collection of everyday goods with the same care.'], image: IMG('1556905055-8f358a7a47b2', 1200), imageSide: 'right', stats: [{ value: '40+', label: 'Countries shipped' }, { value: '12k', label: 'Reviews' }, { value: '2 yr', label: 'Warranty' }] }),
    ] },
    { name: 'Contact', slug: 'contact', seo: { title: 'Contact — Nordhaus' }, sections: [
      S.contactSection({ eyebrow: 'Customer care', title: 'We’re here to help', text: 'Questions about an order, sizing or warranty? Our team replies within a few hours.', email: 'orders@nordhaus.shop', phone: '+45 32 55 01 90', address: 'Jægersborggade 12, Copenhagen', hours: 'Mon–Fri, 9am–5pm CET' }),
    ] },
  ],
};

// ---------------------------------------------------------------------------
// 5. Gaming — Nova Rift Esports
// ---------------------------------------------------------------------------
const nova: TemplateDef = {
  id: 'nova-rift',
  name: 'Nova Rift Esports',
  category: 'Gaming',
  description: 'A high-energy site for esports teams, streamers and game studios with roster, matches and merch.',
  themePreset: 'neon-arena',
  siteName: 'Nova Rift',
  contactEmail: 'partners@novarift.gg',
  navbar: () => S.navbarSeed({ logo: 'NOVA RIFT', cta: 'Join Discord', ctaLink: 'https://discord.com', transparent: true, styles: { color: '#ffffff' } }),
  footer: () => S.footerSeed({ logo: 'NOVA RIFT', tagline: 'Professional esports organisation competing in tactical shooters and MOBAs since 2019.', columns: [
    { title: 'Team', links: [{ label: 'Roster', link: 'roster' }, { label: 'Matches', link: 'matches' }, { label: 'Merch', link: 'merch' }] },
    { title: 'Partners', links: [{ label: 'Sponsorships', link: 'mailto:partners@novarift.gg' }, { label: 'Press kit' }] },
  ], social: social('twitch', 'youtube', 'discord', 'x'), styles: { backgroundColor: '#05060a', borderTop: '1px solid var(--c-border)' } }),
  pages: () => [
    { name: 'Home', slug: 'home', seo: { title: 'Nova Rift — Esports organisation' }, sections: [
      S.heroImage({ eyebrow: '2026 World Finals — Qualified', title: 'Built to <mark>win</mark>. Fueled by the community.', subtitle: 'Five-time champions across tactical shooters and MOBAs. Watch live, meet the squad and gear up for the season.', buttons: [{ text: 'Watch live', link: 'https://twitch.tv', icon: 'play' }, { text: 'Meet the roster', link: 'roster', variant: 'light', icon: 'none' }], image: IMG('1542751371-adc38448a05e', 2000), overlay: 'linear-gradient(120deg, rgba(7,8,13,0.92) 10%, rgba(7,8,13,0.45) 60%, rgba(124,255,79,0.18) 100%)', align: 'start', titleSize: 'clamp(2.8rem, 2rem + 4vw, 5.2rem)' }),
      S.statsBand({ items: [{ value: '5x', label: 'Major champions' }, { value: '2.1M', label: 'Community members' }, { value: '38', label: 'Pro players' }, { value: '#1', label: 'EU ranking' }], bg: 'var(--c-surface)' }),
      S.videoSection({ eyebrow: 'Highlights', title: 'Season 6 grand final', subtitle: 'The comeback that sealed our fifth title.', url: 'https://www.youtube.com/watch?v=aqz-KE-bpKQ' }),
      S.teamSection({ eyebrow: 'Main roster', title: 'The squad', bg: 'var(--c-surface)', members: [
        { name: 'Vex', role: 'Captain · IGL', image: IMG('1511512578047-dfb367046420', 700) },
        { name: 'Kairo', role: 'Entry fragger', image: IMG('1550745165-9bc0b252726f', 700) },
        { name: 'Lumen', role: 'Support', image: IMG('1538481199705-c710c4e965fc', 700) },
        { name: 'Drift', role: 'Sniper', image: IMG('1593305841991-05c297ba4575', 700) },
      ] }),
      S.productsSection({ eyebrow: 'Official merch', title: 'Rep the Rift', columns: 3, products: [
        { name: 'Pro Jersey 2026', price: '75', image: IMG('1556821840-3a63f95609a7', 800), badge: 'Limited' },
        { name: 'Rift Hoodie', price: '68', image: IMG('1521572163474-6864f9cf17ab', 800) },
        { name: 'Pro Headset', price: '149', image: IMG('1583394838336-acd977736f90', 800) },
      ] }),
      S.ctaBanner({ title: 'Join 2 million players in our Discord', text: 'Scrims, giveaways, watch parties and coaching from the pros.', buttons: [{ text: 'Join the community', link: 'https://discord.com' }] }),
    ] },
    { name: 'Roster', slug: 'roster', seo: { title: 'Roster — Nova Rift' }, sections: [
      S.pageHeader({ eyebrow: 'Roster', title: 'Meet the players', subtitle: 'Thirty-eight professionals across five titles.', image: IMG('1511512578047-dfb367046420', 2000) }),
      S.teamSection({ title: 'Tactical shooter', members: [
        { name: 'Vex', role: 'Captain · IGL', image: IMG('1500648767791-00dcc994a43e', 700), bio: '6 years pro. Known for mid-round calls.' },
        { name: 'Kairo', role: 'Entry fragger', image: IMG('1507003211169-0a1dd7228f2d', 700), bio: 'Highest first-kill rate in the league.' },
        { name: 'Lumen', role: 'Support', image: IMG('1438761681033-6461ffad8d80', 700), bio: 'Utility specialist, 2x MVP.' },
        { name: 'Drift', role: 'Sniper', image: IMG('1472099645785-5658abf4ff4e', 700), bio: 'Joined from academy in 2024.' },
      ] }),
      S.aboutSplit({ eyebrow: 'Academy', title: 'Developing the next generation', text: 'Our academy program scouts rising talent from community tournaments and gives them coaching, a salary and a path to the main roster.', image: IMG('1560253023-3ec5d502959f', 1200), buttons: [{ text: 'Apply to the academy', link: 'mailto:academy@novarift.gg' }] }),
    ] },
    { name: 'Matches', slug: 'matches', seo: { title: 'Matches — Nova Rift' }, sections: [
      S.pageHeader({ eyebrow: 'Schedule', title: 'Upcoming matches', subtitle: 'All times shown in CET. Watch live on Twitch and YouTube.' }),
      S.faqSection({ title: 'This month', items: [
        { question: 'Sat 14 · 18:00 — Nova Rift vs. Crimson Tide (Semi-final)', answer: 'Best of 3 · Masters Berlin · Streaming on twitch.tv/novarift' },
        { question: 'Sun 15 · 20:00 — Grand Final (if qualified)', answer: 'Best of 5 · Masters Berlin · Main stage' },
        { question: 'Fri 20 · 19:00 — Nova Rift vs. Phantom Unit', answer: 'Best of 3 · League week 7 · Online' },
        { question: 'Sat 28 · 17:00 — Community showmatch', answer: 'Pros vs. Discord all-stars · Charity stream' },
      ] }),
    ] },
    { name: 'Merch', slug: 'merch', seo: { title: 'Merch — Nova Rift' }, sections: [
      S.pageHeader({ eyebrow: 'Official store', title: 'Merch', subtitle: 'Every purchase supports the team.' }),
      S.productsSection({ title: 'Season 2026 collection', columns: 3, products: [
        { name: 'Pro Jersey 2026', price: '75', image: IMG('1556821840-3a63f95609a7', 800), badge: 'Limited' },
        { name: 'Rift Hoodie', price: '68', image: IMG('1521572163474-6864f9cf17ab', 800) },
        { name: 'Pro Headset', price: '149', image: IMG('1583394838336-acd977736f90', 800) },
        { name: 'Team Cap', price: '32', image: IMG('1588850561407-ed78c282e89b', 800) },
        { name: 'Desk Mat XL', price: '39', image: IMG('1593305841991-05c297ba4575', 800) },
        { name: 'Controller Skin', price: '24', image: IMG('1586182987320-4f376d39d787', 800) },
      ] }),
    ] },
  ],
};

// ---------------------------------------------------------------------------
// 6. Personal — Jordan Lee
// ---------------------------------------------------------------------------
const jordan: TemplateDef = {
  id: 'jordan-lee',
  name: 'Jordan Lee',
  category: 'Personal',
  description: 'A personal site and résumé for freelancers and job seekers: intro, skills, experience and writing.',
  themePreset: 'fresh-mint',
  themeOverrides: { colors: { primary: '#2563eb', secondary: '#0b1a33', accent: '#f59e0b', surface: '#f4f7fb', heading: '#0b1a33', border: '#e3e8f0' }, fonts: { heading: 'Figtree', body: 'Figtree' }, buttonShape: 'pill' },
  siteName: 'Jordan Lee',
  contactEmail: 'hi@jordanlee.dev',
  navbar: () => S.navbarSeed({ logo: 'Jordan Lee', cta: 'Get in touch', ctaLink: 'contact' }),
  footer: () => S.footerSeed({ logo: 'Jordan Lee', tagline: 'Product designer and front-end developer in Toronto.', columns: [{ title: 'Elsewhere', links: [{ label: 'Résumé (PDF)' }, { label: 'Read.cv' }] }], social: social('github', 'linkedin', 'dribbble'), dark: false }),
  pages: () => [
    { name: 'Home', slug: 'home', seo: { title: 'Jordan Lee — Product designer & developer' }, sections: [
      S.heroSplit({ eyebrow: 'Hi, I’m Jordan 👋', title: 'I design and build calm, useful software', subtitle: 'Product designer and front-end developer with eight years of experience shipping web apps for startups and non-profits.', buttons: [{ text: 'See my projects', link: 'projects' }, { text: 'Contact me', link: 'contact', variant: 'outline' }], image: IMG('1517841905240-472988babdf9', 1000), note: 'Currently open to freelance projects from June.' }),
      S.logosStrip({ title: 'I’ve worked with', names: ['Shopify', 'Wealthsimple', 'Red Cross', 'Figma', 'Hopper'], bg: 'var(--c-surface)' }),
      S.features({ eyebrow: 'What I do', title: 'Skills & services', style: 'plain', items: [
        { icon: 'pen-tool', title: 'Product design', text: 'Research, flows, prototypes and polished UI in Figma.' },
        { icon: 'code', title: 'Front-end development', text: 'Accessible React and TypeScript with tidy design systems.' },
        { icon: 'layers', title: 'Design systems', text: 'Tokens, components and docs that teams actually use.' },
      ] }),
      S.steps({ eyebrow: 'Experience', title: 'Where I’ve been', bg: 'var(--c-surface)', items: [
        { title: 'Senior Designer · Wealthsimple', text: '2022 – present. Led the redesign of investing onboarding; +18% activation.' },
        { title: 'Product Designer · Hopper', text: '2019 – 2022. Shipped price prediction features used by 30M travellers.' },
        { title: 'Front-end Dev · Studio Nine', text: '2016 – 2019. Built websites and apps for 40+ clients.' },
      ] }),
      S.blogGrid({ eyebrow: 'Writing', title: 'Recent notes', posts: [
        { image: IMG('1499951360447-b19be8fe80f5', 900), category: 'Design', date: 'Apr 2026', title: 'Designing empty states that teach', excerpt: 'Small moments of guidance that make new users successful.' },
        { image: IMG('1517694712202-14dd9538aa97', 900), category: 'Code', date: 'Mar 2026', title: 'A tiny, typed design token pipeline', excerpt: 'From Figma variables to CSS custom properties in 80 lines.' },
        { image: IMG('1486312338219-ce68d2c6f44d', 900), category: 'Career', date: 'Jan 2026', title: 'What I learned from 100 portfolio reviews', excerpt: 'Patterns that make hiring managers keep scrolling.' },
      ] }),
      S.ctaBanner({ title: 'Let’s work together', text: 'I take on a small number of projects each quarter.', buttons: [{ text: 'Get in touch', link: 'contact' }], style: 'dark', boxed: true }),
    ] },
    { name: 'Projects', slug: 'projects', seo: { title: 'Projects — Jordan Lee' }, sections: [
      S.pageHeader({ eyebrow: 'Projects', title: 'Selected case studies', subtitle: 'A few projects I’m proud of, with the problems, process and results.' }),
      S.aboutSplit({ eyebrow: 'Wealthsimple · 2024', title: 'Investing onboarding redesign', text: 'Reduced a 14-step flow to 6 steps with progressive disclosure. Activation rose 18% and support tickets fell by a third.', image: IMG('1460925895917-afdab827c52f', 1200), imageSide: 'right', aspect: '4 / 3' }),
      S.aboutSplit({ eyebrow: 'Red Cross · 2023', title: 'Volunteer scheduling app', text: 'A mobile-first scheduling tool for 9,000 volunteers. Built with a small team in 10 weeks.', image: IMG('1488590528505-98d2b5aba04b', 1200), aspect: '4 / 3', bg: 'var(--c-surface)' }),
    ] },
    { name: 'Contact', slug: 'contact', seo: { title: 'Contact — Jordan Lee' }, sections: [
      S.contactSection({ eyebrow: 'Contact', title: 'Say hello', text: 'Tell me about your project, timeline and budget. I reply within two days.', email: 'hi@jordanlee.dev', address: 'Toronto, Canada (remote friendly)' }),
    ] },
  ],
};

// ---------------------------------------------------------------------------
// 7. Agency — Brightside Studio
// ---------------------------------------------------------------------------
const brightside: TemplateDef = {
  id: 'brightside-studio',
  name: 'Brightside Studio',
  category: 'Agency',
  description: 'A bold, colorful site for creative agencies with case studies, services and a big-type hero.',
  themePreset: 'studio-coral',
  siteName: 'Brightside',
  contactEmail: 'hello@brightside.studio',
  navbar: () => S.navbarSeed({ logo: 'brightside®', cta: 'Start a project', ctaLink: 'contact', styles: { backgroundColor: 'var(--c-bg)', borderBottom: '0' } }),
  footer: () => S.footerSeed({ logo: 'brightside®', tagline: 'An independent brand and digital studio in Lisbon & London.', columns: [
    { title: 'Studio', links: [{ label: 'Work', link: 'work' }, { label: 'Services', link: 'services' }, { label: 'Contact', link: 'contact' }] },
    { title: 'Say hi', links: [{ label: 'hello@brightside.studio', link: 'mailto:hello@brightside.studio' }, { label: '+351 21 555 0123' }] },
  ], social: social('instagram', 'dribbble', 'linkedin'), styles: { backgroundColor: '#141414' } }),
  pages: () => [
    { name: 'Home', slug: 'home', seo: { title: 'Brightside — Brand & digital studio' }, sections: [
      S.heroMinimal({ eyebrow: 'Brand · Digital · Motion', title: 'We make brands people <mark>can’t ignore</mark>.', subtitle: 'An independent studio helping ambitious companies find their voice, look the part and grow online.', buttons: [{ text: 'See our work', link: 'work' }, { text: 'Our services', link: 'services', variant: 'outline' }] }),
      S.gallerySection({ columns: 2, aspect: '4 / 3', images: [
        { src: IMG('1618005182384-a83a8bd57fbe', 1200), alt: 'Halcyon — brand identity', caption: 'Halcyon — Identity' }, { src: IMG('1557672172-298e090bd0f1', 1200), alt: 'Lumen — website', caption: 'Lumen — Website' },
        { src: IMG('1550684376-efcbd6e3f031', 1200), alt: 'Arcadia — campaign', caption: 'Arcadia — Campaign' }, { src: IMG('1579546929518-9e396f3cc809', 1200), alt: 'Verity — product design', caption: 'Verity — Product' },
      ] }),
      S.features({ eyebrow: 'Services', title: 'Everything a brand needs to launch', style: 'plain', items: [
        { icon: 'sparkles', title: 'Brand strategy', text: 'Positioning, naming and messaging that sets you apart.' },
        { icon: 'palette', title: 'Visual identity', text: 'Logos, type, color and guidelines built to flex.' },
        { icon: 'monitor', title: 'Websites', text: 'Fast, beautiful sites designed to convert.' },
        { icon: 'play', title: 'Motion', text: 'Animated identities, launch films and social content.' },
        { icon: 'megaphone', title: 'Campaigns', text: 'Integrated launches across digital and print.' },
        { icon: 'smartphone', title: 'Product design', text: 'Apps and dashboards people enjoy using.' },
      ] }),
      S.statsBand({ items: [{ value: '140+', label: 'Brands launched' }, { value: '23', label: 'Design awards' }, { value: '9', label: 'Years independent' }], dark: true, bg: '#141414' }),
      S.testimonialsSection({ eyebrow: 'Clients', title: 'Kind words', bg: 'var(--c-surface)' }),
      S.ctaBanner({ title: 'Got a big idea? Let’s make it real.', text: 'We take on six new projects a quarter. Grab a slot.', buttons: [{ text: 'Start a project', link: 'contact' }], style: 'primary', boxed: true }),
    ] },
    { name: 'Work', slug: 'work', seo: { title: 'Work — Brightside' }, sections: [
      S.pageHeader({ eyebrow: 'Selected work', title: 'Case studies' }),
      S.aboutSplit({ eyebrow: 'Halcyon · Identity', title: 'A calmer bank for a new generation', text: 'Strategy, naming and identity for a challenger bank. 1M sign-ups in the first year.', image: IMG('1618005182384-a83a8bd57fbe', 1200), aspect: '4 / 3', buttons: [{ text: 'View case study', variant: 'link' }] }),
      S.aboutSplit({ eyebrow: 'Lumen · Website', title: 'Selling sleep with softness', text: 'An e-commerce rebuild that lifted conversion by 41% in six weeks.', image: IMG('1557672172-298e090bd0f1', 1200), imageSide: 'right', aspect: '4 / 3', bg: 'var(--c-surface)', buttons: [{ text: 'View case study', variant: 'link' }] }),
    ] },
    { name: 'Services', slug: 'services', seo: { title: 'Services — Brightside' }, sections: [
      S.pageHeader({ eyebrow: 'Services', title: 'How we can help', subtitle: 'From first sketch to launch day and beyond.' }),
      S.pricingSection({ title: 'Ways to work with us', plans: [
        { name: 'Brand Kickstart', price: '€9k', period: 'from', description: 'For new companies finding their look.', features: 'Strategy workshop\nLogo & identity\nBrand guidelines\nSocial templates', ctaText: 'Enquire', ctaLink: 'contact' },
        { name: 'Launch', price: '€24k', period: 'from', description: 'Identity plus website, launched together.', features: 'Everything in Kickstart\nWebsite design & build\nLaunch campaign\n3 months support', ctaText: 'Enquire', ctaLink: 'contact', featured: true, badge: 'Popular' },
        { name: 'Retainer', price: '€6k', period: '/month', description: 'An embedded creative team.', features: 'Dedicated designer\nWeekly design sprints\nMotion & social\nPriority turnaround', ctaText: 'Enquire', ctaLink: 'contact' },
      ] }),
      S.steps({ eyebrow: 'Process', title: 'How a project runs', items: [{ title: 'Discover', text: 'Workshops and research to find the story.' }, { title: 'Design', text: 'Concepts, refinement and a system that scales.' }, { title: 'Deliver', text: 'Launch assets, sites and guidelines.' }, { title: 'Grow', text: 'Ongoing support as you evolve.' }] }),
    ] },
    { name: 'Contact', slug: 'contact', seo: { title: 'Contact — Brightside' }, sections: [
      S.contactSection({ eyebrow: 'Contact', title: 'Tell us about your project', text: 'Share a few details and we’ll get back to you within 24 hours.', email: 'hello@brightside.studio', phone: '+351 21 555 0123', address: 'Rua das Flores 45, Lisbon' }),
    ] },
  ],
};

// ---------------------------------------------------------------------------
// 8. Blog — Field Notes
// ---------------------------------------------------------------------------
const fieldnotes: TemplateDef = {
  id: 'field-notes',
  name: 'Field Notes',
  category: 'Blog',
  description: 'A thoughtful editorial blog with featured stories, an article layout and newsletter signup.',
  themePreset: 'mono-editorial',
  themeOverrides: { colors: { primary: '#1f5f4a', accent: '#d9623b', surface: '#f5f2ec', background: '#fffdf9', heading: '#1b1b18', border: '#e7e1d6' }, fonts: { heading: 'Fraunces', body: 'Inter' }, radius: 8, headingWeight: 600 },
  siteName: 'Field Notes',
  contactEmail: 'letters@fieldnotes.blog',
  navbar: () => S.navbarSeed({ logo: 'Field Notes', cta: 'Subscribe', ctaLink: 'subscribe', align: 'center' }),
  footer: () => S.footerSeed({ logo: 'Field Notes', tagline: 'Essays on slow travel, food and craft. A new story every other Sunday.', columns: [{ title: 'Read', links: [{ label: 'Latest stories', link: 'home' }, { label: 'About', link: 'about' }, { label: 'Subscribe', link: 'subscribe' }] }], social: social('instagram', 'threads'), dark: false }),
  pages: () => {
    const posts = [
      { image: IMG('1528164344705-47542687000d', 900), category: 'Travel', date: 'May 12', title: 'Seven slow days on the Kumano Kodo', excerpt: 'Walking ancient pilgrimage trails through the forests of Japan.', link: 'kumano-kodo' },
      { image: IMG('1495474472287-4d71bcdd2085', 900), category: 'Food', date: 'Apr 28', title: 'In praise of the neighbourhood café', excerpt: 'Why the best coffee is rarely the most famous.', link: 'kumano-kodo' },
      { image: IMG('1469854523086-cc02fe5d8800', 900), category: 'Road trips', date: 'Apr 14', title: 'Ten thousand kilometres in a 1987 van', excerpt: 'What breaking down taught us about travelling well.', link: 'kumano-kodo' },
      { image: IMG('1488646953014-85cb44e25828', 900), category: 'Guides', date: 'Mar 30', title: 'How to plan a trip without a plan', excerpt: 'Leaving room for the unexpected — on purpose.', link: 'kumano-kodo' },
      { image: IMG('1507525428034-b723cf961d3e', 900), category: 'Travel', date: 'Mar 16', title: 'The quiet beaches of the Algarve', excerpt: 'Off-season mornings and empty coves.', link: 'kumano-kodo' },
      { image: IMG('1447933601403-0c6688de566e', 900), category: 'Craft', date: 'Mar 2', title: 'Meet the roaster who answers every email', excerpt: 'A small-batch coffee story from Oaxaca.', link: 'kumano-kodo' },
    ];
    return [
      { name: 'Home', slug: 'home', seo: { title: 'Field Notes — Essays on slow travel, food and craft' }, sections: [
        S.heroMinimal({ eyebrow: 'A journal of slow living', title: 'Stories from the long way round.', subtitle: 'Essays on slow travel, good food and the people who make things by hand.', align: 'center', titleSize: 'clamp(2.8rem, 2rem + 4vw, 5.5rem)', buttons: [{ text: 'Read the latest', link: 'kumano-kodo' }, { text: 'Subscribe', link: 'subscribe', variant: 'outline' }] }),
        S.blogGrid({ title: 'Latest stories', posts, bg: 'var(--c-surface)' }),
        S.newsletter({ title: 'A new story every other Sunday', text: 'Join 18,000 readers. No ads, no algorithms — just good writing in your inbox.', bg: 'var(--c-bg)' }),
      ] },
      { name: 'Kumano Kodo', slug: 'kumano-kodo', showInNav: false, seo: { title: 'Seven slow days on the Kumano Kodo — Field Notes', description: 'Walking ancient pilgrimage trails through the forests of Japan.' }, sections: [
        S.pageHeader({ eyebrow: 'Travel · May 12 · 8 min read', title: 'Seven slow days on the Kumano Kodo', subtitle: 'Walking ancient pilgrimage trails through the cedar forests of the Kii Peninsula.' }),
        n('section', { tag: 'section' }, { desktop: { paddingTop: '24px', paddingBottom: '96px', alignItems: 'center' } }, [
          n('image', { src: IMG('1528164344705-47542687000d', 1600), alt: 'Forest trail in Japan', caption: 'Morning mist on the Nakahechi route.', link: { type: 'none' }, lightbox: true }, { desktop: { width: '100%', maxWidth: '1000px', aspectRatio: '16 / 9', objectFit: 'cover', borderRadius: 'var(--radius)' } }),
          n('container', { link: { type: 'none' } }, { desktop: { maxWidth: '680px', gap: '22px', marginTop: '32px', width: '100%' } }, [
            n('text', { text: 'The first thing you notice on the Kumano Kodo is the quiet. Not silence — there are birds, streams, the creak of cedar in the wind — but a quiet that seems to slow your pace without asking.' }, { desktop: { fontSize: '19px', lineHeight: '1.8', color: 'var(--c-heading)' } }),
            n('text', { text: 'We walked the Nakahechi route over seven days, sleeping in family-run <em>minshuku</em> and soaking in hot springs each evening. Each day was between 10 and 20 kilometres, which sounds manageable until you meet the stairs.' }, { desktop: { fontSize: '18px', lineHeight: '1.8' } }),
            n('heading', { text: 'What to pack', level: 'h3' }, { desktop: { marginTop: '12px' } }),
            n('list', { icon: 'check', items: [{ text: 'Light rain jacket — the forest makes its own weather' }, { text: 'Trekking poles for the steep stone steps' }, { text: 'Cash for small shrines and village shops' }, { text: 'A notebook. You’ll want to remember this.' }] }, {}),
            n('text', { text: 'By the final morning at Kumano Hongu Taisha, the trail had done what pilgrimages are meant to do. We arrived slower than we started — and better for it.' }, { desktop: { fontSize: '18px', lineHeight: '1.8' } }),
          ]),
        ]),
        S.ctaBanner({ title: 'Enjoyed this story?', text: 'Get the next one delivered to your inbox.', buttons: [{ text: 'Subscribe free', link: 'subscribe' }], style: 'surface' }),
      ] },
      { name: 'About', slug: 'about', seo: { title: 'About — Field Notes' }, sections: [
        S.aboutSplit({ eyebrow: 'About', title: 'Written slowly, on purpose', text: ['Field Notes is an independent journal by writer Maren Holt and photographer Theo Vance. We publish one long-form story every two weeks.', 'No sponsored posts, no affiliate links — the journal is supported entirely by readers.'], image: IMG('1530789253388-582c481c54b0', 1200) }),
      ] },
      { name: 'Subscribe', slug: 'subscribe', seo: { title: 'Subscribe — Field Notes' }, sections: [
        S.newsletter({ title: 'Subscribe to Field Notes', text: 'Free, fortnightly, and always ad-free. Unsubscribe whenever you like.' }),
      ] },
    ];
  },
};

// ---------------------------------------------------------------------------
// 9. Real estate — Harbor & Vale
// ---------------------------------------------------------------------------
function listingCard(o: { image: string; price: string; title: string; address: string; beds: number; baths: number; sqft: string; tag?: string }): NodeSeed {
  const meta = (icon: string, label: string) => n('container', { link: { type: 'none' } }, { desktop: { display: 'flex', flexDirection: 'row', gap: '6px', alignItems: 'center', fontSize: '14px', color: 'var(--c-muted)' } }, [n('icon', { icon, shape: 'none', link: { type: 'none' } }, { desktop: { fontSize: '16px', color: 'var(--c-primary)' } }), n('text', { text: label }, { desktop: { fontSize: '14px' } })]);
  return n('card', { link: 'contact' }, { desktop: { padding: '0px', gap: '0px', overflow: 'hidden' } }, [
    n('image', { src: o.image, alt: o.title, caption: '', link: { type: 'none' }, lightbox: false }, { desktop: { width: '100%', aspectRatio: '4 / 3', objectFit: 'cover' } }),
    n('container', { link: { type: 'none' } }, { desktop: { padding: '22px 24px 24px', gap: '8px' } }, [
      n('text', { text: o.tag || 'For sale' }, { desktop: { fontSize: '12px', fontWeight: '700', letterSpacing: '0.1em', textTransform: 'uppercase', color: 'var(--c-accent)' } }),
      n('heading', { text: o.price, level: 'h3' }, { desktop: { fontSize: '26px' } }),
      n('text', { text: `<strong>${o.title}</strong><br>${o.address}` }, { desktop: { fontSize: '15px', color: 'var(--c-muted)' } }),
      n('container', { link: { type: 'none' } }, { desktop: { display: 'flex', flexDirection: 'row', gap: '18px', flexWrap: 'wrap', paddingTop: '14px', marginTop: '6px', borderTop: '1px solid var(--c-border)' } }, [meta('bed', `${o.beds} beds`), meta('bath', `${o.baths} baths`), meta('ruler', o.sqft)]),
    ]),
  ]);
}
const listings = [
  { image: IMG('1600585154340-be6161a56a0c', 900), price: '$1,295,000', title: 'Modern Coastal Retreat', address: '14 Seacliff Rd, Marblehead', beds: 4, baths: 3, sqft: '3,120 sq ft', tag: 'New listing' },
  { image: IMG('1512917774080-9991f1c4c750', 900), price: '$2,450,000', title: 'Hillside Villa with Pool', address: '88 Vista Ln, Beverly Farms', beds: 5, baths: 4, sqft: '4,600 sq ft' },
  { image: IMG('1600596542815-ffad4c1539a9', 900), price: '$865,000', title: 'Light-filled Family Home', address: '210 Elm St, Salem', beds: 3, baths: 2, sqft: '2,240 sq ft', tag: 'Open house Sat' },
  { image: IMG('1613490493576-7fde63acd811', 900), price: '$3,100,000', title: 'Architect’s Estate', address: '5 Harbor Point, Manchester', beds: 6, baths: 5, sqft: '6,050 sq ft' },
  { image: IMG('1564013799919-ab600027ffc6', 900), price: '$725,000', title: 'Classic Colonial', address: '41 Maple Ave, Danvers', beds: 4, baths: 2, sqft: '2,480 sq ft' },
  { image: IMG('1570129477492-45c003edd2be', 900), price: '$590,000', title: 'Cozy Craftsman', address: '9 Birch Ct, Beverly', beds: 3, baths: 2, sqft: '1,860 sq ft', tag: 'Price reduced' },
];
const listingsGrid = (items: typeof listings) => n('grid', {}, { desktop: { gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: '28px' }, tablet: { gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' }, mobile: { gridTemplateColumns: 'minmax(0, 1fr)' } }, items.map(listingCard), { animation: 'fade-up', name: 'Listings' });
const harbor: TemplateDef = {
  id: 'harbor-vale',
  name: 'Harbor & Vale Realty',
  category: 'Real Estate',
  description: 'An elegant real-estate site with featured listings, agent profiles and valuation requests.',
  themePreset: 'estate-navy',
  siteName: 'Harbor & Vale',
  contactEmail: 'homes@harborvale.com',
  navbar: () => S.navbarSeed({ logo: 'Harbor & Vale', cta: 'Book a valuation', ctaLink: 'contact', transparent: true }),
  footer: () => S.footerSeed({ logo: 'Harbor & Vale', tagline: 'Boutique real estate on Massachusetts’ North Shore since 2004.', columns: [
    { title: 'Properties', links: [{ label: 'For sale', link: 'listings' }, { label: 'Sold', link: 'listings' }, { label: 'Valuation', link: 'contact' }] },
    { title: 'Company', links: [{ label: 'About', link: 'about' }, { label: 'Agents', link: 'about' }, { label: 'Contact', link: 'contact' }] },
  ], social: social('instagram', 'facebook', 'linkedin') }),
  pages: () => [
    { name: 'Home', slug: 'home', seo: { title: 'Harbor & Vale — North Shore real estate' }, sections: [
      S.heroImage({ eyebrow: 'North Shore, Massachusetts', title: 'Find a home that fits the way you live', subtitle: 'Boutique real estate with local expertise, honest advice and 20 years of results.', buttons: [{ text: 'Browse listings', link: 'listings' }, { text: 'Free valuation', link: 'contact', variant: 'light', icon: 'none' }], image: IMG('1600585154340-be6161a56a0c', 2000) }),
      S.statsBand({ items: [{ value: '$1.4B', label: 'In homes sold' }, { value: '2,100+', label: 'Families moved' }, { value: '21 days', label: 'Average time to sale' }, { value: '102%', label: 'Of asking price' }] }),
      n('section', { tag: 'section' }, { ...S.SECTION_PAD(), desktop: { ...S.SECTION_PAD().desktop, backgroundColor: 'var(--c-surface)' } }, [S.sectionHeader({ eyebrow: 'Featured', title: 'Homes we love right now', subtitle: 'Hand-picked properties from our current listings.' }), listingsGrid(listings.slice(0, 3)), S.buttonRow([{ text: 'View all listings', link: 'listings', variant: 'outline', icon: 'arrow-right' }], 'center', 'md')], { name: 'Featured listings' }),
      S.features({ eyebrow: 'Why Harbor & Vale', title: 'A better way to buy and sell', items: [
        { icon: 'map-pin', title: 'Truly local', text: 'Our agents live in the towns they sell. We know every street, school and shortcut.' },
        { icon: 'camera', title: 'Stunning marketing', text: 'Architectural photography, film and print for every listing at no extra cost.' },
        { icon: 'handshake', title: 'Straight talk', text: 'Honest pricing advice and weekly updates from offer to closing.' },
      ] }),
      S.testimonialsSection({ eyebrow: 'Reviews', title: 'From our clients', bg: 'var(--c-surface)' }),
      S.ctaBanner({ title: 'Thinking of selling?', text: 'Get a free, no-obligation valuation from a local expert within 48 hours.', buttons: [{ text: 'Book a valuation', link: 'contact' }], style: 'image', image: IMG('1600607687939-ce8a6c25118c', 2000) }),
    ] },
    { name: 'Listings', slug: 'listings', seo: { title: 'Listings — Harbor & Vale' }, sections: [
      S.pageHeader({ eyebrow: 'Properties', title: 'Homes for sale', subtitle: 'Updated daily. Contact us to arrange a private viewing.', image: IMG('1512917774080-9991f1c4c750', 2000) }),
      n('section', { tag: 'section' }, S.SECTION_PAD(), [listingsGrid(listings)], { name: 'All listings' }),
    ] },
    { name: 'About', slug: 'about', seo: { title: 'About — Harbor & Vale' }, sections: [
      S.pageHeader({ eyebrow: 'About', title: 'Twenty years on the North Shore' }),
      S.aboutSplit({ eyebrow: 'Our approach', title: 'Small by design', text: 'We cap each agent at twelve active listings so every client gets real attention. It’s why 70% of our business comes from referrals.', image: IMG('1600566753190-17f0baa2a6c3', 1200), imageSide: 'right' }),
      S.teamSection({ eyebrow: 'Agents', title: 'Meet your agents', members: [
        { name: 'Catherine Vale', role: 'Founder & Broker', image: IMG('1573496359142-b8d87734a5a2', 700) },
        { name: 'Robert Hale', role: 'Senior Agent', image: IMG('1560250097-0b93528c311a', 700) },
        { name: 'Nina Alvarez', role: 'Buyer Specialist', image: IMG('1580489944761-15a19d654956', 700) },
      ] }),
    ] },
    { name: 'Contact', slug: 'contact', seo: { title: 'Contact — Harbor & Vale' }, sections: [
      S.pageHeader({ eyebrow: 'Contact', title: 'Let’s find your next home', image: IMG('1600607687939-ce8a6c25118c', 2000) }),
      S.contactSection({ eyebrow: 'Get in touch', title: 'Book a valuation or viewing', email: 'homes@harborvale.com', phone: '+1 (978) 555-0119', address: '3 Front Street, Marblehead, MA', hours: 'Mon–Sat, 9am–6pm', map: true }),
    ] },
  ],
};

// ---------------------------------------------------------------------------
// 10. Landing page — Pulse
// ---------------------------------------------------------------------------
const pulse: TemplateDef = {
  id: 'pulse-landing',
  name: 'Pulse — SaaS Landing',
  category: 'Landing Page',
  description: 'A high-converting single-page landing site for apps and startups, with anchor navigation.',
  themePreset: 'midnight-saas',
  siteName: 'Pulse',
  contactEmail: 'team@pulse.app',
  navigation: [{ label: 'Features', link: '#features' }, { label: 'How it works', link: '#how' }, { label: 'Pricing', link: '#pricing' }, { label: 'FAQ', link: '#faq' }],
  navbar: () => S.navbarSeed({ logo: '◉ Pulse', cta: 'Start free', ctaLink: '#pricing', styles: { backgroundColor: 'color-mix(in srgb, var(--c-bg) 85%, transparent)', borderBottom: '1px solid var(--c-border)', backdropFilter: 'blur(12px)' } }),
  footer: () => S.footerSeed({ logo: '◉ Pulse', tagline: 'Product analytics that answers questions in plain English.', columns: [
    { title: 'Product', links: [{ label: 'Features', link: '#features' }, { label: 'Pricing', link: '#pricing' }, { label: 'FAQ', link: '#faq' }] },
    { title: 'Company', links: [{ label: 'Contact', link: 'mailto:team@pulse.app' }, { label: 'Privacy' }, { label: 'Terms' }] },
  ], social: social('x', 'github', 'linkedin'), styles: { backgroundColor: '#06070d', borderTop: '1px solid var(--c-border)' } }),
  pages: () => [
    { name: 'Home', slug: 'home', seo: { title: 'Pulse — Product analytics in plain English', description: 'Ask questions about your product data in plain English and get answers in seconds.' }, sections: [
      n('section', { tag: 'section' }, { desktop: { paddingTop: '150px', paddingBottom: '80px', alignItems: 'center', textAlign: 'center', gap: '26px', backgroundImage: 'radial-gradient(60% 50% at 50% 0%, color-mix(in srgb, var(--c-primary) 35%, transparent) 0%, transparent 70%)' }, mobile: { paddingTop: '96px' } }, [
        n('text', { text: '✦ New: AI insights that explain why metrics changed' }, { desktop: { fontSize: '14px', padding: '8px 16px', borderRadius: '999px', border: '1px solid var(--c-border)', backgroundColor: 'var(--c-surface)', color: 'var(--c-heading)' } }),
        n('heading', { text: 'Know what your users want <mark>before they tell you</mark>', level: 'h1' }, { desktop: { maxWidth: '980px', fontSize: 'clamp(2.8rem, 2rem + 4vw, 5.2rem)' } }),
        n('text', { text: 'Pulse turns raw product events into clear answers. Ask anything in plain English — no SQL, no dashboards to maintain.' }, { desktop: { maxWidth: '640px', fontSize: '20px', color: 'var(--c-muted)' } }),
        S.buttonRow([{ text: 'Start free trial', link: '#pricing' }, { text: 'Watch demo', link: '#how', variant: 'ghost', icon: 'play' }], 'center'),
        n('text', { text: 'Free for 14 days · No credit card required' }, { desktop: { fontSize: '14px', color: 'var(--c-muted)' } }),
        n('image', { src: IMG('1551288049-bebda4e38f71', 1800), alt: 'Pulse analytics dashboard', caption: '', link: { type: 'none' }, lightbox: false }, { desktop: { width: '100%', maxWidth: '1100px', aspectRatio: '16 / 9', objectFit: 'cover', borderRadius: 'var(--radius-lg)', border: '1px solid var(--c-border)', boxShadow: '0 60px 120px -40px color-mix(in srgb, var(--c-primary) 45%, transparent)', marginTop: '32px' } }, undefined, { animation: 'fade-up' }),
      ], { name: 'Hero' }),
      S.logosStrip({ title: 'Powering product teams at', names: ['Linearity', 'Cobalt', 'Mosaic', 'Quanta', 'Orbital', 'Nimbus'] }),
      S.features({ eyebrow: 'Features', title: 'Everything you need to understand users', subtitle: 'From the first event to the board deck.', anchor: 'features', items: [
        { icon: 'message', title: 'Ask in plain English', text: '“Which onboarding step loses the most users?” Get a chart and an explanation in seconds.' },
        { icon: 'sparkles', title: 'Automatic insights', text: 'Pulse spots unusual changes and tells you why they happened.' },
        { icon: 'gauge', title: 'Real-time funnels', text: 'Build funnels and retention curves without writing a query.' },
        { icon: 'users', title: 'Cohort analysis', text: 'Compare segments by plan, channel or behaviour.' },
        { icon: 'lock', title: 'Privacy first', text: 'EU hosting, SOC 2 Type II, and PII redaction by default.' },
        { icon: 'code', title: '5-minute setup', text: 'One script tag or SDK. Works with your existing events.' },
      ] }),
      { ...S.steps({ eyebrow: 'How it works', title: 'From install to insight in an afternoon', bg: 'var(--c-surface)', items: [{ title: 'Connect', text: 'Add our snippet or pipe events from Segment.' }, { title: 'Ask', text: 'Type a question the way you’d ask a teammate.' }, { title: 'Act', text: 'Share answers, set alerts and track goals.' }] }), anchor: 'how' },
      S.testimonialsSection({ eyebrow: 'Loved by teams', title: 'Fewer dashboards. Better decisions.' }),
      S.pricingSection({ eyebrow: 'Pricing', title: 'Start free, scale as you grow', subtitle: 'All plans include unlimited seats.', anchor: 'pricing', bg: 'var(--c-surface)', plans: [
        { name: 'Starter', price: '$0', period: '/month', description: 'For side projects.', features: '10k events / month\nNatural-language queries\n30-day history', ctaText: 'Start free' },
        { name: 'Growth', price: '$99', period: '/month', description: 'For growing products.', features: '2M events / month\nAutomatic insights\nFunnels & cohorts\nSlack alerts', ctaText: 'Start 14-day trial', featured: true, badge: 'Most popular' },
        { name: 'Scale', price: '$499', period: '/month', description: 'For large teams.', features: 'Unlimited events\nSSO & audit logs\nData warehouse sync\nDedicated support', ctaText: 'Contact sales' },
      ] }),
      { ...S.faqSection({ eyebrow: 'FAQ', title: 'Frequently asked questions', items: [
        { question: 'How does Pulse understand my questions?', answer: 'Pulse maps your question to your event schema, generates a query, runs it and explains the result. You can always inspect the query.' },
        { question: 'Is my data used to train models?', answer: 'Never. Your data stays in your workspace and is never used for training.' },
        { question: 'Can I import historical data?', answer: 'Yes — import from CSV, Segment, Mixpanel or your warehouse.' },
        { question: 'What happens after the trial?', answer: 'You can choose a plan or drop to the free Starter plan. We never charge without asking.' },
      ] }), anchor: 'faq' },
      S.ctaBanner({ title: 'Start understanding your users today', text: 'Set up in five minutes. Free for 14 days.', buttons: [{ text: 'Start free trial', link: '#pricing' }], style: 'primary', boxed: true }),
    ] },
  ],
};

export const TEMPLATES: TemplateDef[] = [summit, ember, iris, nordhaus, nova, jordan, brightside, fieldnotes, harbor, pulse];

export function findTemplate(id: string): TemplateDef | undefined {
  return TEMPLATES.find((t) => t.id === id);
}

const LINK_KEYS = new Set(['link', 'ctaLink']);

/** Convert loose string links ("contact", "#faq") into LinkValue objects bound to real page ids. */
export function bindLinks(project: Project): void {
  const fix = (obj: any) => {
    if (!obj || typeof obj !== 'object') return;
    for (const [k, v] of Object.entries(obj)) {
      if (LINK_KEYS.has(k) && typeof v === 'string') obj[k] = normalizeLink(project, v);
      else if (Array.isArray(v)) v.forEach(fix);
      else if (v && typeof v === 'object' && !LINK_KEYS.has(k)) fix(v);
    }
  };
  for (const page of project.pages) walkNodes(page.elements, (node: ElementNode) => fix(node.props));
  for (const item of project.navigation.items) if (typeof (item as any).link === 'string') item.link = normalizeLink(project, (item as any).link);
}

/** Build a complete project from a template. */
export function projectFromTemplate(templateId: string, name?: string): Project {
  const t = findTemplate(templateId);
  if (!t) throw new Error(`Unknown template "${templateId}"`);
  const preset = findThemePreset(t.themePreset);
  const theme = deepClone(preset ? preset.theme : findThemePreset('modern-blue')!.theme);
  if (t.themeOverrides) {
    const { colors, fonts, ...rest } = t.themeOverrides;
    Object.assign(theme, rest);
    if (colors) Object.assign(theme.colors, colors);
    if (fonts) Object.assign(theme.fonts, fonts);
  }
  const now = nowIso();
  const siteName = name || t.siteName;
  const project: Project = {
    id: uid() + uid(),
    name: name || t.name,
    description: t.description,
    templateId: t.id,
    category: t.category,
    createdAt: now,
    updatedAt: now,
    revision: 0,
    theme,
    pages: [],
    navigation: { mode: t.navigation ? 'custom' : 'auto', items: [] },
    settings: { siteName, language: 'en', currency: t.category === 'Ecommerce' ? 'USD' : 'USD', contactEmail: t.contactEmail || '' },
    customCode: { css: '', js: '', head: '' },
  };
  const pages = t.pages();
  pages.forEach((p, i) => {
    const elements = [t.navbar(), ...p.sections, t.footer()].map(instantiate);
    const page = addPage(project, { name: p.name, slug: p.slug, elements, includeChrome: false, showInNav: p.showInNav ?? true, seo: { title: p.seo?.title || '', description: p.seo?.description || '' } });
    if (i === 0) {
      project.pages.forEach((x) => (x.isHome = false));
      page.isHome = true;
    }
  });
  if (t.navigation) project.navigation.items = t.navigation.map((it) => ({ id: uid(), label: it.label, link: it.link as any }));
  // Rename brand text when a custom name is given.
  if (name) {
    for (const page of project.pages) {
      walkNodes(page.elements, (node) => {
        if ((node.type === 'navbar' || node.type === 'footer') && node.props.logoText === t.siteName) node.props.logoText = name;
        if (node.type === 'footer' && typeof node.props.copyright === 'string') node.props.copyright = node.props.copyright.replace(t.siteName, name);
      });
    }
  }
  bindLinks(project);
  return project;
}
