import {
  Heading, Pilcrow, RectangleHorizontal, ListChecks, Star, PanelTop, Square, Columns3, RectangleVertical, LayoutGrid, CreditCard, Minus,
  MoveVertical, Image, Clapperboard, GalleryHorizontalEnd, Map, Navigation, PanelBottom, Share2, Quote, BadgeDollarSign, ListCollapse,
  Building2, UtensilsCrossed, ShoppingBag, Mail, Code, Box, type LucideIcon,
} from 'lucide-react';

const ICONS: Record<string, LucideIcon> = {
  Heading, Pilcrow, RectangleHorizontal, ListChecks, Star, PanelTop, Square, Columns3, RectangleVertical, LayoutGrid, CreditCard, Minus,
  MoveVertical, Image, Clapperboard, GalleryHorizontalEnd, Map, Navigation, PanelBottom, Share2, Quote, BadgeDollarSign, ListCollapse,
  Building2, UtensilsCrossed, ShoppingBag, Mail, Code,
};

export function componentIcon(name: string | undefined): LucideIcon {
  return (name && ICONS[name]) || Box;
}
