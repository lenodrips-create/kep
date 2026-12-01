/**
 * Icon set used inside generated websites. Icons are rendered as inline SVG so
 * exported sites have no icon-font or CDN dependency.
 */
import {
  ArrowRight, ArrowUpRight, Award, BadgeCheck, BarChart3, Bath, BedDouble, Bell, BookOpen, Briefcase, Brush, Building2,
  Calendar, Camera, Car, ChartLine, Check, CheckCircle2, ChefHat, ChevronDown, ChevronRight, Clock, Cloud, Code2, Coffee, Compass,
  Cpu, CreditCard, Crown, Diamond, Droplets, Dumbbell, Flame, Gamepad2, Gauge, Gift, Globe, GraduationCap, Hammer, Handshake,
  Headphones, Heart, House, Image, Key, Layers, Leaf, LifeBuoy, Lightbulb, Lock, Mail, MapPin, Maximize2, Megaphone, MessageCircle,
  Mic, Minus, Monitor, Moon, Music, Package, Palette, PenTool, Phone, PiggyBank, Pizza, Play, Plus, Quote, Rocket, Ruler, Scissors,
  Search, Send, Settings, Shield, ShieldCheck, ShoppingBag, ShoppingCart, Smartphone, Sparkles, Star, Sun, Swords, Tag, Target,
  ThumbsUp, Timer, Trophy, Truck, Users, Utensils, Wine, Wrench, X, Zap, Menu, Sofa, Trees, Plane, Stethoscope, Scale,
  type IconNode,
} from 'lucide';

const LUCIDE: Record<string, IconNode> = {
  'arrow-right': ArrowRight, 'arrow-up-right': ArrowUpRight, award: Award, 'badge-check': BadgeCheck, 'bar-chart': BarChart3,
  bath: Bath, bed: BedDouble, bell: Bell, 'book-open': BookOpen, briefcase: Briefcase, brush: Brush, building: Building2,
  calendar: Calendar, camera: Camera, car: Car, 'chart-line': ChartLine, check: Check, 'check-circle': CheckCircle2,
  'chef-hat': ChefHat, 'chevron-down': ChevronDown, 'chevron-right': ChevronRight, clock: Clock, cloud: Cloud, code: Code2,
  coffee: Coffee, compass: Compass, cpu: Cpu, 'credit-card': CreditCard, crown: Crown, diamond: Diamond, droplets: Droplets,
  dumbbell: Dumbbell, flame: Flame, gamepad: Gamepad2, gauge: Gauge, gift: Gift, globe: Globe, 'graduation-cap': GraduationCap,
  hammer: Hammer, handshake: Handshake, headphones: Headphones, heart: Heart, home: House, image: Image, key: Key, layers: Layers,
  leaf: Leaf, 'life-buoy': LifeBuoy, lightbulb: Lightbulb, lock: Lock, mail: Mail, 'map-pin': MapPin, maximize: Maximize2,
  megaphone: Megaphone, message: MessageCircle, mic: Mic, minus: Minus, monitor: Monitor, moon: Moon, music: Music,
  package: Package, palette: Palette, 'pen-tool': PenTool, phone: Phone, 'piggy-bank': PiggyBank, pizza: Pizza, play: Play,
  plus: Plus, quote: Quote, rocket: Rocket, ruler: Ruler, scissors: Scissors, search: Search, send: Send, settings: Settings,
  shield: Shield, 'shield-check': ShieldCheck, 'shopping-bag': ShoppingBag, 'shopping-cart': ShoppingCart, smartphone: Smartphone,
  sparkles: Sparkles, star: Star, sun: Sun, swords: Swords, tag: Tag, target: Target, 'thumbs-up': ThumbsUp, timer: Timer,
  trophy: Trophy, truck: Truck, users: Users, utensils: Utensils, wine: Wine, wrench: Wrench, x: X, zap: Zap, menu: Menu,
  sofa: Sofa, trees: Trees, plane: Plane, stethoscope: Stethoscope, scale: Scale,
};

/** Brand marks (24x24 paths). Sourced from Simple Icons (CC0) where available. */
import { siFacebook, siInstagram, siX, siYoutube, siGithub, siTiktok, siDribbble, siBehance, siPinterest, siDiscord, siTwitch, siWhatsapp, siThreads, siSpotify } from 'simple-icons';

const LINKEDIN_PATH =
  'M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 1 1 0-4.125 2.062 2.062 0 0 1 0 4.125zM7.119 20.452H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z';

export const SOCIAL_NETWORKS: Record<string, { label: string; path: string }> = {
  facebook: { label: 'Facebook', path: siFacebook.path },
  instagram: { label: 'Instagram', path: siInstagram.path },
  x: { label: 'X', path: siX.path },
  linkedin: { label: 'LinkedIn', path: LINKEDIN_PATH },
  youtube: { label: 'YouTube', path: siYoutube.path },
  github: { label: 'GitHub', path: siGithub.path },
  tiktok: { label: 'TikTok', path: siTiktok.path },
  dribbble: { label: 'Dribbble', path: siDribbble.path },
  behance: { label: 'Behance', path: siBehance.path },
  pinterest: { label: 'Pinterest', path: siPinterest.path },
  discord: { label: 'Discord', path: siDiscord.path },
  twitch: { label: 'Twitch', path: siTwitch.path },
  whatsapp: { label: 'WhatsApp', path: siWhatsapp.path },
  threads: { label: 'Threads', path: siThreads.path },
  spotify: { label: 'Spotify', path: siSpotify.path },
};

export const ICON_NAMES = Object.keys(LUCIDE).sort();

function attrString(attrs: Record<string, string | number | undefined>): string {
  return Object.entries(attrs)
    .filter(([, v]) => v !== undefined)
    .map(([k, v]) => `${k}="${String(v).replace(/"/g, '&quot;')}"`)
    .join(' ');
}

/** Render a line icon as an inline SVG string. */
export function iconSvg(name: string, opts: { size?: number | string; strokeWidth?: number; className?: string } = {}): string {
  const node = LUCIDE[name] || LUCIDE.star;
  const size = opts.size ?? 24;
  const inner = node.map(([tag, attrs]) => `<${tag} ${attrString(attrs as any)}/>`).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${opts.strokeWidth ?? 2}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"${opts.className ? ` class="${opts.className}"` : ''}>${inner}</svg>`;
}

export function socialSvg(network: string, size: number | string = 20): string {
  const n = SOCIAL_NETWORKS[network] || SOCIAL_NETWORKS.x;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="${n.path}"/></svg>`;
}

export function hasIcon(name: string): boolean {
  return name in LUCIDE;
}
