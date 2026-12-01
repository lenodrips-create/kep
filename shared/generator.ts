/**
 * Prompt-to-website generator. Detects the kind of business from a prompt
 * and composes a complete multi-page site from section presets with
 * industry-specific copy. Used by the built-in assistant, the dashboard
 * "Generate with AI" flow and the MCP generate_website tool.
 */
import type { Page, Project } from './types';
import { instantiate, unsplash as IMG, type NodeSeed } from './components';
import * as S from './sections';
import { findThemePreset, matchThemePreset } from './theme';
import { addPage } from './ops';
import { bindLinks } from './templates';
import { deepClone, nowIso, uid } from './util';

type Item = { icon: string; title: string; text: string };

export interface IndustryProfile {
  id: string;
  label: string;
  keywords: string[];
  theme: string;
  noun: string;
  heroImage: string;
  aboutImage: string;
  gallery: string[];
  tagline: (name: string) => string;
  heroTitle: (name: string) => string;
  heroSubtitle: (name: string) => string;
  cta: string;
  services: Item[];
  stats: { value: string; label: string }[];
  faqs: { question: string; answer: string }[];
  pages: string[];
  heroStyle: 'image' | 'split' | 'minimal';
  extra?: 'menu' | 'products' | 'pricing' | 'listings' | 'gallery';
}

const P = (id: string, w = 1600) => IMG(id, w);

export const INDUSTRIES: IndustryProfile[] = [
  {
    id: 'trades', label: 'Home services', keywords: ['plumb', 'electric', 'hvac', 'roof', 'handyman', 'contractor', 'repair', 'heating', 'cooling', 'landscap', 'cleaning', 'painting', 'pest', 'locksmith', 'garage door'],
    theme: 'trade-orange', noun: 'service', heroImage: P('1581578731548-c64695cc6952'), aboutImage: P('1504307651254-35680f356dfd', 1200), gallery: [],
    tagline: (n) => `${n} — licensed, insured and on time.`,
    heroTitle: () => 'Fast, reliable service you can <mark>trust</mark>',
    heroSubtitle: (n) => `${n} delivers upfront pricing, same-day appointments and workmanship guaranteed for 2 years. Serving homes and businesses across the area.`,
    cta: 'Get a free quote',
    services: [
      { icon: 'wrench', title: 'Repairs', text: 'Leaks, breakdowns and faults fixed right the first time.' },
      { icon: 'hammer', title: 'Installations', text: 'New fixtures and systems installed to code.' },
      { icon: 'clock', title: '24/7 Emergency', text: 'Real people answer day and night, including holidays.' },
      { icon: 'shield-check', title: 'Inspections', text: 'Detailed reports with photos and honest recommendations.' },
      { icon: 'settings', title: 'Maintenance plans', text: 'Annual check-ups that prevent expensive surprises.' },
      { icon: 'building', title: 'Commercial', text: 'Reliable service for offices, shops and rentals.' },
    ],
    stats: [{ value: '4.9★', label: 'Google rating' }, { value: '12k+', label: 'Jobs completed' }, { value: '60 min', label: 'Avg. response' }, { value: '2 yr', label: 'Guarantee' }],
    faqs: [
      { question: 'Do you charge a call-out fee?', answer: 'No. We give you a fixed, upfront price before any work begins.' },
      { question: 'Are you licensed and insured?', answer: 'Yes — fully licensed, bonded and insured. Certificates available on request.' },
      { question: 'How quickly can you come out?', answer: 'Most calls are booked same day, and emergencies within the hour.' },
    ],
    pages: ['Home', 'Services', 'About', 'Contact'], heroStyle: 'split', extra: 'pricing',
  },
  {
    id: 'restaurant', label: 'Restaurant', keywords: ['restaurant', 'bistro', 'cafe', 'café', 'coffee', 'bakery', 'bar', 'pizz', 'sushi', 'diner', 'kitchen', 'food', 'brewery', 'eatery', 'grill', 'steakhouse', 'tavern'],
    theme: 'warm-bistro', noun: 'restaurant', heroImage: P('1517248135467-4c7edcad34c4', 2000), aboutImage: P('1414235077428-338989a2e8c0', 1200),
    gallery: [P('1555396273-367ea4eb4db5', 900), P('1504674900247-0877df9cc836', 900), P('1514362545857-3bc16c4c7d1b', 900), P('1600891964092-4316c288032e', 900)],
    tagline: (n) => `${n} — seasonal cooking, warm hospitality.`,
    heroTitle: () => 'Seasonal food, made with <em>care</em>',
    heroSubtitle: (n) => `${n} serves honest, ingredient-led dishes in a room made for long dinners. Open Tuesday to Sunday.`,
    cta: 'Reserve a table',
    services: [
      { icon: 'chef-hat', title: 'Seasonal menu', text: 'Dishes change with what our local farms are harvesting.' },
      { icon: 'wine', title: 'Natural wines', text: 'A short, thoughtful list of small producers.' },
      { icon: 'users', title: 'Private dining', text: 'Celebrations for up to 20 guests with a set menu.' },
    ],
    stats: [{ value: '12', label: 'Local farms' }, { value: '2016', label: 'Open since' }, { value: '4.8★', label: 'Guest rating' }],
    faqs: [
      { question: 'Do you take walk-ins?', answer: 'Yes, we keep the bar and a few tables for walk-ins every night.' },
      { question: 'Can you cater to allergies?', answer: 'Absolutely. Let us know when booking and our kitchen will adapt.' },
      { question: 'Is there parking nearby?', answer: 'Street parking is free after 6pm, and there is a garage one block away.' },
    ],
    pages: ['Home', 'Menu', 'About', 'Reservations'], heroStyle: 'image', extra: 'menu',
  },
  {
    id: 'health', label: 'Health clinic', keywords: ['dental', 'dentist', 'clinic', 'medical', 'doctor', 'physio', 'therapy', 'therapist', 'chiropract', 'health', 'vet', 'optomet', 'pharmacy', 'wellness'],
    theme: 'fresh-mint', noun: 'clinic', heroImage: P('1629909613654-28e377c37b09'), aboutImage: P('1576091160399-112ba8d25d1d', 1200), gallery: [],
    tagline: (n) => `${n} — gentle, modern care for the whole family.`,
    heroTitle: () => 'Modern care that puts you at ease',
    heroSubtitle: (n) => `At ${n}, experienced clinicians and the latest technology come together to give you calm, unhurried appointments.`,
    cta: 'Book an appointment',
    services: [
      { icon: 'stethoscope', title: 'Check-ups', text: 'Thorough assessments and clear, jargon-free advice.' },
      { icon: 'heart', title: 'Preventive care', text: 'Plans that keep you healthy, not just treat problems.' },
      { icon: 'sparkles', title: 'Specialist treatment', text: 'Advanced procedures performed in-house.' },
      { icon: 'users', title: 'Family care', text: 'Friendly appointments for children and adults.' },
      { icon: 'calendar', title: 'Online booking', text: 'Choose a time that suits you in seconds.' },
      { icon: 'shield-check', title: 'Insurance accepted', text: 'We work with most major insurance providers.' },
    ],
    stats: [{ value: '20+', label: 'Years of care' }, { value: '9k', label: 'Patients' }, { value: '4.9★', label: 'Patient rating' }],
    faqs: [
      { question: 'Are you accepting new patients?', answer: 'Yes, we welcome new patients of all ages.' },
      { question: 'Which insurance do you accept?', answer: 'We accept most major plans. Contact us and we will check yours.' },
      { question: 'What should I bring to my first visit?', answer: 'Photo ID, your insurance card and any recent records.' },
    ],
    pages: ['Home', 'Services', 'About', 'Contact'], heroStyle: 'split',
  },
  {
    id: 'fitness', label: 'Fitness', keywords: ['gym', 'fitness', 'yoga', 'pilates', 'crossfit', 'personal trainer', 'boxing', 'martial', 'studio', 'training'],
    theme: 'midnight-saas', noun: 'studio', heroImage: P('1534438327276-14e5300c3a48', 2000), aboutImage: P('1571019613454-1cb2f99b2d8b', 1200), gallery: [],
    tagline: (n) => `${n} — stronger every week.`,
    heroTitle: () => 'Train hard. Feel <mark>unstoppable</mark>.',
    heroSubtitle: (n) => `Coached classes, open gym and personal training at ${n}. Your first week is on us.`,
    cta: 'Claim free week',
    services: [
      { icon: 'dumbbell', title: 'Strength', text: 'Progressive programming for real-world strength.' },
      { icon: 'flame', title: 'Conditioning', text: 'High-energy classes that build serious engine.' },
      { icon: 'heart', title: 'Mobility & yoga', text: 'Recover better and move without pain.' },
    ],
    stats: [{ value: '60+', label: 'Weekly classes' }, { value: '15', label: 'Expert coaches' }, { value: '1,200', label: 'Members' }],
    faqs: [
      { question: 'I’m a beginner — is that okay?', answer: 'Absolutely. Every class has scaling options and coaches who will guide you.' },
      { question: 'Can I freeze my membership?', answer: 'Yes, up to two months per year at no cost.' },
    ],
    pages: ['Home', 'Classes', 'Pricing', 'Contact'], heroStyle: 'image', extra: 'pricing',
  },
  {
    id: 'professional', label: 'Professional services', keywords: ['law', 'lawyer', 'attorney', 'legal', 'accountant', 'accounting', 'tax', 'consult', 'financial', 'advisor', 'insurance', 'agency firm', 'bookkeep', 'architect'],
    theme: 'estate-navy', noun: 'firm', heroImage: P('1497366216548-37526070297c', 2000), aboutImage: P('1556761175-b413da4baf72', 1200), gallery: [],
    tagline: (n) => `${n} — clear advice, proven results.`,
    heroTitle: () => 'Expert advice for the decisions that matter',
    heroSubtitle: (n) => `${n} helps individuals and businesses navigate complex decisions with clarity, discretion and decades of experience.`,
    cta: 'Book a consultation',
    services: [
      { icon: 'briefcase', title: 'Business advisory', text: 'Structure, contracts and growth planning.' },
      { icon: 'scale', title: 'Disputes & compliance', text: 'Protect your interests with sound strategy.' },
      { icon: 'piggy-bank', title: 'Financial planning', text: 'Tax-efficient plans for the long term.' },
      { icon: 'users', title: 'Private clients', text: 'Personal matters handled with care.' },
      { icon: 'handshake', title: 'Transactions', text: 'Deals and acquisitions, start to finish.' },
      { icon: 'shield', title: 'Risk management', text: 'Identify and reduce exposure early.' },
    ],
    stats: [{ value: '25+', label: 'Years experience' }, { value: '1,500', label: 'Clients served' }, { value: '98%', label: 'Client retention' }],
    faqs: [
      { question: 'How much does a first consultation cost?', answer: 'Your first 30-minute consultation is free and confidential.' },
      { question: 'Do you offer fixed fees?', answer: 'Yes, most of our services are available on a fixed-fee basis.' },
    ],
    pages: ['Home', 'Services', 'About', 'Contact'], heroStyle: 'split',
  },
  {
    id: 'realestate', label: 'Real estate', keywords: ['real estate', 'realtor', 'property', 'properties', 'homes for sale', 'realty', 'estate agent', 'rental', 'mortgage'],
    theme: 'estate-navy', noun: 'agency', heroImage: P('1600585154340-be6161a56a0c', 2000), aboutImage: P('1600607687939-ce8a6c25118c', 1200), gallery: [P('1512917774080-9991f1c4c750', 900), P('1600596542815-ffad4c1539a9', 900), P('1613490493576-7fde63acd811', 900)],
    tagline: (n) => `${n} — local experts, better moves.`,
    heroTitle: () => 'Find the home that fits your life',
    heroSubtitle: (n) => `${n} combines local knowledge, honest advice and beautiful marketing to help you buy and sell with confidence.`,
    cta: 'Book a valuation',
    services: [
      { icon: 'home', title: 'Selling', text: 'Expert pricing and marketing that sells faster.' },
      { icon: 'key', title: 'Buying', text: 'Off-market access and strong negotiation.' },
      { icon: 'building', title: 'Rentals', text: 'Hands-off management for landlords.' },
    ],
    stats: [{ value: '$900M', label: 'Homes sold' }, { value: '18 days', label: 'Avg. time to sell' }, { value: '101%', label: 'Of asking price' }],
    faqs: [{ question: 'How is my home valued?', answer: 'We compare recent local sales, market trends and your home’s unique features.' }, { question: 'What are your fees?', answer: 'Transparent, competitive fees agreed in writing up front.' }],
    pages: ['Home', 'Listings', 'About', 'Contact'], heroStyle: 'image', extra: 'gallery',
  },
  {
    id: 'beauty', label: 'Salon & spa', keywords: ['salon', 'spa', 'beauty', 'hair', 'barber', 'nail', 'massage', 'skin', 'lash', 'makeup', 'esthetic'],
    theme: 'studio-coral', noun: 'salon', heroImage: P('1560066984-138dadb4c035', 2000), aboutImage: P('1522337360788-8b13dee7a37e', 1200), gallery: [P('1560066984-138dadb4c035', 900), P('1522337360788-8b13dee7a37e', 900), P('1487412947147-5cebf100ffc2', 900)],
    tagline: (n) => `${n} — look good, feel better.`,
    heroTitle: () => 'Feel like yourself, <em>only better</em>',
    heroSubtitle: (n) => `Hair, skin and wellness treatments at ${n}, delivered by experts in a calm, beautiful space.`,
    cta: 'Book now',
    services: [
      { icon: 'scissors', title: 'Hair', text: 'Cuts, color and styling tailored to you.' },
      { icon: 'sparkles', title: 'Skin', text: 'Facials and treatments for a lasting glow.' },
      { icon: 'leaf', title: 'Wellness', text: 'Massage and rituals to reset body and mind.' },
    ],
    stats: [{ value: '4.9★', label: 'Client rating' }, { value: '10', label: 'Specialists' }, { value: '8k', label: 'Happy clients' }],
    faqs: [{ question: 'Do I need to book in advance?', answer: 'We recommend booking ahead, but we accept walk-ins when available.' }, { question: 'What is your cancellation policy?', answer: 'Please give us 24 hours’ notice to avoid a cancellation fee.' }],
    pages: ['Home', 'Services', 'About', 'Contact'], heroStyle: 'split', extra: 'pricing',
  },
  {
    id: 'creative', label: 'Portfolio', keywords: ['photograph', 'portfolio', 'designer', 'artist', 'illustrat', 'videograph', 'filmmaker', 'creative', 'freelance', 'architect studio', 'model'],
    theme: 'mono-editorial', noun: 'studio', heroImage: P('1501594907352-04cda38ebc29', 2000), aboutImage: P('1534528741775-53994a69daeb', 1200),
    gallery: [P('1506905925346-21bda4d32df4', 1000), P('1441974231531-c6227db76b6e', 1000), P('1470071459604-3b5ec3a7fe05', 1000), P('1501594907352-04cda38ebc29', 1000), P('1519681393784-d120267933ba', 1000), P('1447752875215-b2761acb3c5d', 1000)],
    tagline: (n) => `${n} — selected work and commissions.`,
    heroTitle: (n) => `${n}. Work made with <em>intent</em>.`,
    heroSubtitle: () => 'A portfolio of selected projects, collaborations and commissions.',
    cta: 'Start a project',
    services: [
      { icon: 'camera', title: 'Commissions', text: 'Bespoke work for brands and publications.' },
      { icon: 'image', title: 'Prints', text: 'Limited editions on archival paper.' },
      { icon: 'compass', title: 'Workshops', text: 'Small-group sessions to grow your craft.' },
    ],
    stats: [{ value: '10+', label: 'Years' }, { value: '200', label: 'Projects' }, { value: '30', label: 'Publications' }],
    faqs: [{ question: 'Are you available for travel?', answer: 'Yes, I work worldwide.' }],
    pages: ['Home', 'Work', 'About', 'Contact'], heroStyle: 'minimal', extra: 'gallery',
  },
  {
    id: 'agency', label: 'Agency', keywords: ['agency', 'marketing', 'branding', 'design studio', 'web design', 'seo', 'advertising', 'digital', 'social media'],
    theme: 'studio-coral', noun: 'agency', heroImage: P('1522071820081-009f0129c71c', 2000), aboutImage: P('1552664730-d307ca884978', 1200), gallery: [P('1618005182384-a83a8bd57fbe', 1200), P('1557672172-298e090bd0f1', 1200), P('1550684376-efcbd6e3f031', 1200), P('1579546929518-9e396f3cc809', 1200)],
    tagline: (n) => `${n} — brands and websites that perform.`,
    heroTitle: () => 'We build brands people <mark>remember</mark>.',
    heroSubtitle: (n) => `${n} is an independent studio for strategy, identity, websites and campaigns.`,
    cta: 'Start a project',
    services: [
      { icon: 'sparkles', title: 'Strategy', text: 'Positioning and messaging that cut through.' },
      { icon: 'palette', title: 'Identity', text: 'Logos and systems built to scale.' },
      { icon: 'monitor', title: 'Websites', text: 'Fast, beautiful sites that convert.' },
      { icon: 'megaphone', title: 'Campaigns', text: 'Launches that get people talking.' },
      { icon: 'play', title: 'Motion', text: 'Animation and film for every channel.' },
      { icon: 'chart-line', title: 'Growth', text: 'SEO, paid and lifecycle marketing.' },
    ],
    stats: [{ value: '120+', label: 'Brands launched' }, { value: '18', label: 'Awards' }, { value: '9', label: 'Years' }],
    faqs: [{ question: 'What does a typical project cost?', answer: 'Most projects start from $8,000. We will give you a fixed quote after a discovery call.' }],
    pages: ['Home', 'Work', 'Services', 'Contact'], heroStyle: 'minimal', extra: 'gallery',
  },
  {
    id: 'saas', label: 'Software', keywords: ['saas', 'software', 'app', 'startup', 'platform', 'ai ', 'tool', 'api', 'product launch', 'tech'],
    theme: 'midnight-saas', noun: 'product', heroImage: P('1551288049-bebda4e38f71', 1800), aboutImage: P('1460925895917-afdab827c52f', 1200), gallery: [],
    tagline: (n) => `${n} — work smarter, ship faster.`,
    heroTitle: (n) => `${n} helps your team do <mark>more with less</mark>`,
    heroSubtitle: () => 'Automate busywork, see everything in one place and make better decisions — set up in minutes.',
    cta: 'Start free trial',
    services: [
      { icon: 'zap', title: 'Automations', text: 'Replace repetitive work with smart workflows.' },
      { icon: 'bar-chart', title: 'Real-time insights', text: 'Dashboards that update as things happen.' },
      { icon: 'users', title: 'Collaboration', text: 'Comments, mentions and shared views.' },
      { icon: 'lock', title: 'Enterprise security', text: 'SSO, audit logs and SOC 2 compliance.' },
      { icon: 'code', title: 'API & integrations', text: 'Connect the tools you already use.' },
      { icon: 'smartphone', title: 'Mobile apps', text: 'Stay in the loop wherever you are.' },
    ],
    stats: [{ value: '10k+', label: 'Teams' }, { value: '99.99%', label: 'Uptime' }, { value: '4.8★', label: 'G2 rating' }],
    faqs: [{ question: 'Is there a free plan?', answer: 'Yes — free forever for small teams, with paid plans as you grow.' }, { question: 'Can I cancel anytime?', answer: 'Yes. No contracts, no cancellation fees.' }],
    pages: ['Home', 'Features', 'Pricing', 'Contact'], heroStyle: 'minimal', extra: 'pricing',
  },
  {
    id: 'shop', label: 'Online store', keywords: ['shop', 'store', 'ecommerce', 'e-commerce', 'boutique', 'clothing', 'fashion', 'jewelry', 'jewellery', 'sell', 'products', 'brand'],
    theme: 'sunset-shop', noun: 'shop', heroImage: P('1490481651871-ab68de25d43d', 1400), aboutImage: P('1441986300917-64674bd600d8', 1200), gallery: [],
    tagline: (n) => `${n} — thoughtfully made, fairly priced.`,
    heroTitle: () => 'Made to be loved for years',
    heroSubtitle: (n) => `Discover the ${n} collection: quality essentials, free shipping over $100 and easy returns.`,
    cta: 'Shop now',
    services: [
      { icon: 'truck', title: 'Free shipping', text: 'On all orders over $100.' },
      { icon: 'package', title: 'Easy returns', text: '30 days, no questions asked.' },
      { icon: 'shield-check', title: 'Secure checkout', text: 'Encrypted payments you can trust.' },
      { icon: 'leaf', title: 'Responsibly made', text: 'Ethical sourcing and recycled packaging.' },
    ],
    stats: [{ value: '20k+', label: 'Happy customers' }, { value: '4.9★', label: 'Average review' }],
    faqs: [{ question: 'How long does delivery take?', answer: 'Orders arrive in 2–5 business days.' }, { question: 'Can I return an item?', answer: 'Yes, within 30 days of delivery.' }],
    pages: ['Home', 'Shop', 'About', 'Contact'], heroStyle: 'split', extra: 'products',
  },
  {
    id: 'gaming', label: 'Gaming', keywords: ['gaming', 'game', 'esports', 'e-sports', 'streamer', 'twitch', 'clan', 'guild', 'minecraft', 'server'],
    theme: 'neon-arena', noun: 'team', heroImage: P('1542751371-adc38448a05e', 2000), aboutImage: P('1511512578047-dfb367046420', 1200), gallery: [P('1550745165-9bc0b252726f', 900), P('1538481199705-c710c4e965fc', 900), P('1593305841991-05c297ba4575', 900)],
    tagline: (n) => `${n} — play to win.`,
    heroTitle: (n) => `${n}: <mark>level up</mark> together`,
    heroSubtitle: () => 'Tournaments, community events and highlights from the squad. Jump in and play.',
    cta: 'Join the community',
    services: [
      { icon: 'trophy', title: 'Tournaments', text: 'Weekly competitions with real prizes.' },
      { icon: 'gamepad', title: 'Community nights', text: 'Play with the pros and other members.' },
      { icon: 'play', title: 'Live streams', text: 'Watch every match and behind the scenes.' },
    ],
    stats: [{ value: '50k', label: 'Members' }, { value: '120', label: 'Tournaments' }, { value: '24/7', label: 'Servers online' }],
    faqs: [{ question: 'How do I join?', answer: 'Hop into our Discord and say hi — it’s free.' }],
    pages: ['Home', 'Team', 'Events', 'Contact'], heroStyle: 'image', extra: 'gallery',
  },
];

export const GENERIC_PROFILE: IndustryProfile = {
  id: 'generic', label: 'Business', keywords: [], theme: 'modern-blue', noun: 'business', heroImage: P('1497366216548-37526070297c', 2000), aboutImage: P('1522071820081-009f0129c71c', 1200), gallery: [],
  tagline: (n) => `${n} — quality you can count on.`,
  heroTitle: () => 'Quality work, <mark>honest service</mark>',
  heroSubtitle: (n) => `${n} helps customers get great results with friendly experts, clear pricing and a commitment to doing things right.`,
  cta: 'Get in touch',
  services: [
    { icon: 'sparkles', title: 'Expert service', text: 'Years of experience applied to every job.' },
    { icon: 'clock', title: 'On time', text: 'Clear timelines and no surprises.' },
    { icon: 'thumbs-up', title: 'Satisfaction guaranteed', text: 'We are not done until you are happy.' },
  ],
  stats: [{ value: '10+', label: 'Years' }, { value: '1,000+', label: 'Customers' }, { value: '4.9★', label: 'Rating' }],
  faqs: [{ question: 'How do I get started?', answer: 'Send us a message and we will reply within one business day.' }, { question: 'Where are you based?', answer: 'We serve customers locally and online.' }],
  pages: ['Home', 'Services', 'About', 'Contact'], heroStyle: 'split',
};

export function detectIndustry(text: string): IndustryProfile {
  const t = ` ${text.toLowerCase()} `;
  let best: { p: IndustryProfile; score: number } | null = null;
  for (const p of INDUSTRIES) {
    let score = 0;
    for (const k of p.keywords) if (t.includes(k)) score += k.length;
    if (score && (!best || score > best.score)) best = { p, score };
  }
  return best?.p || GENERIC_PROFILE;
}

/** Pull a business name out of prompts like 'for a plumbing company called "AquaFlow"'. */
export function extractBusinessName(prompt: string): string | null {
  const quoted = /["“']([^"”']{2,40})["”']/.exec(prompt);
  if (quoted) return quoted[1].trim();
  const called = /(?:called|named)\s+([A-Z][\w&'.-]*(?:\s+[A-Z&][\w&'.-]*){0,3})/.exec(prompt);
  if (called) return called[1].trim();
  return null;
}

function titleCase(s: string): string {
  return s.replace(/\b\w/g, (c) => c.toUpperCase());
}

export function guessNameFromPrompt(prompt: string, profile: IndustryProfile): string {
  const explicit = extractBusinessName(prompt);
  if (explicit) return explicit;
  const m = /for (?:a|an|my|our)\s+([a-z\s-]{3,40}?)(?:\s+(?:company|business|website|site|shop|studio|firm|agency|team|restaurant))?(?:[,.]|$| in | that | with )/i.exec(prompt);
  const kind = m ? m[1].trim() : profile.label;
  const map: Record<string, string> = { trades: 'Pro', restaurant: 'Table', health: 'Care', fitness: 'Fit', professional: 'Partners', realestate: 'Realty', beauty: 'Studio', creative: 'Studio', agency: 'Studio', saas: 'App', shop: 'Goods', gaming: 'Gaming', generic: 'Co.' };
  const word = kind.split(/\s+/).find((w) => w.length > 3) || 'Summit';
  return `${titleCase(word)} ${map[profile.id] || 'Co.'}`.replace(/\b(\w+) \1\b/i, '$1');
}

export interface GenerateOptions {
  prompt: string;
  name?: string;
  style?: string;
  pages?: string[];
}

function pageSections(profile: IndustryProfile, pageName: string, name: string, isHome: boolean): NodeSeed[] {
  const key = pageName.toLowerCase();
  const p = profile;
  const contactLink = 'contact';
  const svc = p.services;
  if (isHome) {
    const hero =
      p.heroStyle === 'image'
        ? S.heroImage({ eyebrow: p.tagline(name).split(' — ')[1] || p.label, title: p.heroTitle(name), subtitle: p.heroSubtitle(name), buttons: [{ text: p.cta, link: contactLink }, { text: 'Learn more', link: '#features', variant: 'light', icon: 'none' }], image: p.heroImage })
        : p.heroStyle === 'minimal'
          ? S.heroMinimal({ eyebrow: p.label, title: p.heroTitle(name), subtitle: p.heroSubtitle(name), buttons: [{ text: p.cta, link: contactLink }, { text: 'Learn more', link: '#features', variant: 'outline' }], align: p.id === 'saas' ? 'center' : 'start' })
          : S.heroSplit({ eyebrow: p.label, title: p.heroTitle(name), subtitle: p.heroSubtitle(name), buttons: [{ text: p.cta, link: contactLink }, { text: 'Our services', link: '#features', variant: 'outline' }], image: p.heroImage, bullets: [p.stats[0] ? `${p.stats[0].value} ${p.stats[0].label}` : 'Trusted by locals', 'Friendly, expert team'] });
    const out: NodeSeed[] = [hero];
    out.push(S.features({ eyebrow: 'What we offer', title: `Why people choose ${name}`, items: svc.slice(0, 3), anchor: 'features' }));
    out.push(S.statsBand({ items: p.stats, dark: true }));
    if (p.extra === 'menu') out.push(S.menuSection({ eyebrow: 'Menu', title: 'House favourites', bg: 'var(--c-surface)', groups: [{ title: '', items: [{ name: 'Seasonal salad', description: 'Garden leaves, citrus, toasted seeds', price: '$13' }, { name: 'Wood-fired flatbread', description: 'Tomato, mozzarella, basil', price: '$17' }, { name: 'Braised short rib', description: 'Polenta, gremolata', price: '$32' }, { name: 'Chocolate tart', description: 'Sea salt, crème fraîche', price: '$11' }] }] }));
    if (p.extra === 'products') out.push(S.productsSection({ eyebrow: 'Best sellers', title: 'Customer favourites', columns: 3 }));
    if (p.extra === 'gallery' && p.gallery.length) out.push(S.gallerySection({ eyebrow: 'Gallery', title: 'Recent work', images: p.gallery.map((src, i) => ({ src, alt: `${name} — image ${i + 1}` })), columns: 3, aspect: '4 / 3' }));
    out.push(S.aboutSplit({ eyebrow: `About ${name}`, title: 'People who care about doing it right', text: [`${name} was founded on a simple belief: great ${p.noun === 'service' ? 'service' : 'work'} comes from caring about the details.`, 'Today our team brings that same care to every customer.'], image: p.aboutImage, buttons: [{ text: 'More about us', link: 'about', variant: 'outline' }], bg: 'var(--c-surface)' }));
    out.push(S.testimonialsSection({ eyebrow: 'Reviews', title: 'What our customers say' }));
    out.push(S.ctaBanner({ title: `Ready to get started with ${name}?`, text: 'Get in touch today — we reply within one business day.', buttons: [{ text: p.cta, link: contactLink }] }));
    return out;
  }
  if (/contact|reserv|book|quote/.test(key)) {
    return [S.contactSection({ eyebrow: pageName, title: /reserv/.test(key) ? 'Reserve your table' : 'Get in touch', text: `Questions or ready to start? Send a message and the ${name} team will reply quickly.`, email: `hello@${name.toLowerCase().replace(/[^a-z0-9]+/g, '')}.com`, phone: '+1 (555) 010-2030', address: '100 Main Street, Springfield', hours: 'Mon–Sat, 9am–6pm', map: true })];
  }
  if (/about|story|team/.test(key)) {
    return [
      S.pageHeader({ eyebrow: 'About us', title: `The story behind ${name}`, subtitle: p.tagline(name) }),
      S.aboutSplit({ eyebrow: 'Our story', title: 'Built on care and craft', text: [`${name} started small, with a commitment to doing excellent work for every customer.`, 'We have grown since then, but our standards have not changed.'], image: p.aboutImage, stats: p.stats.slice(0, 3) }),
      S.teamSection({ eyebrow: 'Our team', title: 'Meet the team', members: [
        { name: 'Alex Morgan', role: 'Founder', image: IMG('1500648767791-00dcc994a43e', 700) },
        { name: 'Priya Patel', role: 'Operations Lead', image: IMG('1494790108377-be9c29b29330', 700) },
        { name: 'Daniel Kim', role: 'Senior Specialist', image: IMG('1507003211169-0a1dd7228f2d', 700) },
      ] }),
      S.ctaBanner({ title: 'Let’s work together', buttons: [{ text: p.cta, link: contactLink }] }),
    ];
  }
  if (/pric|plan|membership/.test(key)) {
    return [
      S.pageHeader({ eyebrow: 'Pricing', title: 'Simple, transparent pricing', subtitle: 'Choose the option that fits you best. No hidden fees.' }),
      S.pricingSection({ title: 'Plans', plans: [
        { name: 'Essential', price: '$29', period: '/month', description: 'Everything you need to start.', features: `Core ${p.noun} features\nEmail support\nCancel anytime`, ctaText: 'Get started', ctaLink: contactLink },
        { name: 'Plus', price: '$59', period: '/month', description: 'Our most popular option.', features: 'Everything in Essential\nPriority support\nAdvanced features', ctaText: 'Choose Plus', ctaLink: contactLink, featured: true, badge: 'Popular' },
        { name: 'Premium', price: '$99', period: '/month', description: 'For those who want it all.', features: 'Everything in Plus\nDedicated contact\nCustom options', ctaText: 'Contact us', ctaLink: contactLink },
      ] }),
      S.faqSection({ title: 'Questions', items: p.faqs, layout: 'split' }),
    ];
  }
  if (/menu/.test(key)) {
    return [
      S.pageHeader({ eyebrow: 'Menu', title: 'Our menu', subtitle: 'Seasonal and made to order.', image: p.heroImage }),
      S.menuSection({ title: 'Dinner', groups: [
        { title: 'Starters', items: [{ name: 'Seasonal soup', description: 'Ask your server', price: '$9' }, { name: 'Burrata', description: 'Tomato, basil, olive oil', price: '$15', tag: 'V' }, { name: 'Crispy calamari', description: 'Lemon aioli', price: '$14' }, { name: 'Garden salad', description: 'House vinaigrette', price: '$11', tag: 'VG' }] },
        { title: 'Mains', items: [{ name: 'Roast chicken', description: 'Herbs, potatoes, jus', price: '$27' }, { name: 'Market fish', description: 'Brown butter, capers', price: '$31' }, { name: 'Mushroom risotto', description: 'Parmesan, thyme', price: '$24', tag: 'V' }, { name: 'Steak frites', description: 'Peppercorn sauce', price: '$36' }] },
      ] }),
    ];
  }
  if (/shop|store|product|merch/.test(key)) {
    return [S.pageHeader({ eyebrow: 'Shop', title: 'Shop all', subtitle: 'Free shipping on orders over $100.' }), S.productsSection({ title: 'All products', columns: 3 })];
  }
  if (/work|portfolio|gallery|listing|project/.test(key)) {
    const imgs = (p.gallery.length ? p.gallery : [p.heroImage, p.aboutImage]).map((src, i) => ({ src, alt: `${name} ${pageName.toLowerCase()} ${i + 1}` }));
    return [S.pageHeader({ eyebrow: pageName, title: /listing/.test(key) ? 'Current listings' : 'Selected work', subtitle: 'A selection of recent projects.' }), S.gallerySection({ images: imgs, columns: 3, aspect: '4 / 3' })];
  }
  if (/blog|news|journal/.test(key)) {
    return [S.pageHeader({ eyebrow: 'Journal', title: 'News & articles' }), S.SECTION_PRESETS.find((x) => x.id === 'blog')!.create()];
  }
  if (/faq|help/.test(key)) return [S.pageHeader({ eyebrow: 'Help', title: 'Frequently asked questions' }), S.faqSection({ title: 'Everything you need to know', items: p.faqs })];
  // services / classes / features / events / generic
  return [
    S.pageHeader({ eyebrow: pageName, title: /class/.test(key) ? 'Classes for every level' : /feature/.test(key) ? `Everything ${name} can do` : `Our ${pageName.toLowerCase()}`, subtitle: p.tagline(name) }),
    S.features({ title: 'What we offer', style: 'plain', items: svc.length >= 6 ? svc.slice(0, 6) : [...svc, ...GENERIC_PROFILE.services].slice(0, 6) }),
    S.steps({ eyebrow: 'How it works', title: 'Simple from start to finish', bg: 'var(--c-surface)', items: [{ title: 'Get in touch', text: 'Tell us what you need.' }, { title: 'Get a plan', text: 'Clear options and pricing.' }, { title: 'Enjoy the result', text: 'We handle the rest.' }] }),
    S.faqSection({ title: 'Common questions', items: p.faqs, layout: 'split' }),
    S.ctaBanner({ title: 'Have a question?', buttons: [{ text: p.cta, link: contactLink }], style: 'dark', boxed: true }),
  ];
}

/** Build the page list + theme for a prompt (used for new projects and full regenerations). */
export function generateSite(opts: GenerateOptions): Project {
  const profile = detectIndustry(`${opts.prompt} ${opts.style || ''}`);
  const name = (opts.name || guessNameFromPrompt(opts.prompt, profile)).slice(0, 60);
  const stylePreset = opts.style ? matchThemePreset(opts.style) : matchThemePreset(opts.prompt);
  const preset = (stylePreset && /premium|luxury|elegant|dark|minimal|playful|bold|neon|modern|warm|fresh/i.test(`${opts.style || ''} ${opts.prompt}`) ? stylePreset : null) || findThemePreset(profile.theme) || findThemePreset('modern-blue')!;
  const now = nowIso();
  const project: Project = {
    id: uid() + uid(),
    name,
    description: profile.tagline(name),
    category: profile.label,
    createdAt: now,
    updatedAt: now,
    revision: 0,
    theme: deepClone(preset.theme),
    pages: [],
    navigation: { mode: 'auto', items: [] },
    settings: { siteName: name, language: 'en', currency: 'USD', contactEmail: `hello@${name.toLowerCase().replace(/[^a-z0-9]+/g, '')}.com` },
    customCode: { css: '', js: '', head: '' },
  };
  applyGeneratedPages(project, profile, name, opts.pages?.length ? opts.pages : profile.pages);
  return project;
}

export function applyGeneratedPages(project: Project, profile: IndustryProfile, name: string, pageNames: string[]): Page[] {
  const transparent = profile.heroStyle === 'image';
  const nav = () => S.navbarSeed({ logo: name, cta: profile.cta, ctaLink: 'contact', transparent, showCart: profile.extra === 'products' });
  const footer = () => S.footerSeed({ logo: name, tagline: profile.tagline(name), columns: [{ title: 'Explore', links: pageNames.map((p) => ({ label: p, link: p.toLowerCase().replace(/[^a-z0-9]+/g, '-') })) }, { title: 'Contact', links: [{ label: project.settings.contactEmail || 'Email us', link: project.settings.contactEmail ? `mailto:${project.settings.contactEmail}` : 'contact' }] }] });
  // Make sure there's a page with slug "contact" for CTA links.
  const names = [...pageNames];
  if (!names.some((n) => /contact|reserv|book/.test(n.toLowerCase()))) names.push('Contact');
  const created: Page[] = [];
  names.forEach((pageName, i) => {
    const isHome = i === 0;
    let sections = pageSections(profile, pageName, name, isHome);
    // pages after Home with a transparent nav need a header with an image to stay readable
    if (!isHome && transparent && sections[0] && !(sections[0].styles?.desktop?.backgroundImage)) {
      sections = [S.pageHeader({ eyebrow: pageName, title: pageName, image: profile.heroImage }), ...sections.slice(sections[0].name === 'Page header' ? 1 : 0)];
    }
    const slugBase = /contact|reserv/.test(pageName.toLowerCase()) && !names.some((n, j) => j !== i && n.toLowerCase() === 'contact') ? 'contact' : pageName;
    const elements = [nav(), ...sections, footer()].map(instantiate);
    const page = addPage(project, { name: pageName, slug: isHome ? 'home' : slugBase, elements, includeChrome: false, seo: { title: isHome ? `${name} — ${profile.tagline(name).split(' — ')[1] || profile.label}` : `${pageName} — ${name}`, description: isHome ? profile.heroSubtitle(name).replace(/<[^>]+>/g, '') : `${pageName} at ${name}. ${profile.tagline(name)}` } });
    if (isHome) {
      project.pages.forEach((x) => (x.isHome = false));
      page.isHome = true;
    }
    created.push(page);
  });
  bindLinks(project);
  return created;
}

/** Build the sections for a single generated page (used by "create an About page"). */
export function generatePageSections(project: Project, pageName: string, hint = ''): NodeSeed[] {
  const profile = detectIndustry(`${project.category || ''} ${project.description || ''} ${project.name} ${hint}`);
  return pageSections(profile, pageName, project.settings.siteName || project.name, false);
}
