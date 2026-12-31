"use client";

import type { LucideIcon } from "lucide-react";
import {
  Anchor,
  ArrowUpRight,
  Award,
  BadgeCheck,
  Bell,
  Bookmark,
  Box,
  Briefcase,
  Brush,
  Calendar,
  CalendarClock,
  Camera,
  CheckCircle2,
  CircleDollarSign,
  Clock,
  CloudDownload,
  Coffee,
  Coins,
  Compass,
  Cpu,
  Crown,
  Diamond,
  Download,
  Droplets,
  Feather,
  FileCode2,
  Film,
  Flag,
  Flame,
  Footprints,
  Gamepad2,
  Gem,
  Gift,
  Glasses,
  Globe,
  Hammer,
  HardDrive,
  Headphones,
  Heart,
  Hexagon,
  Hourglass,
  Infinity as InfinityIcon,
  KeyRound,
  Layers,
  Leaf,
  Lock,
  MapPin,
  Medal,
  Megaphone,
  Monitor,
  Moon,
  Music,
  Navigation,
  Package,
  Palette,
  Percent,
  RefreshCw,
  Repeat,
  Rocket,
  Scissors,
  Shield,
  ShieldCheck,
  Shirt,
  ShoppingBag,
  Smartphone,
  Snowflake,
  Sprout,
  Star,
  Store,
  Sun,
  Tag,
  Tags,
  ThumbsUp,
  Ticket,
  Timer,
  TrendingUp,
  Trophy,
  Truck,
  Unlock,
  Utensils,
  Wallet,
  Watch,
  Wrench,
  Zap,
  BookOpen,
} from "lucide-react";

export type SystemBadgeKey = "discount" | "preorder" | "featured" | "digital";

export interface BadgeIconEntry {
  id: string;
  label: string;
  keywords: string;
  icon: LucideIcon;
}

/**
 * Full curated React icon library (lucide-react) for Storefront & Admin product badges.
 * Every icon is distinct and practical (no AI sparkles).
 */
export const BADGE_ICON_CATALOG: BadgeIconEntry[] = [
  { id: "Percent", label: "Percent", keywords: "discount sale off deal promo", icon: Percent },
  { id: "Tag", label: "Tag", keywords: "price discount sale label", icon: Tag },
  { id: "Tags", label: "Tags", keywords: "bundle multi offer sale", icon: Tags },
  { id: "CalendarClock", label: "Pre-order", keywords: "preorder schedule upcoming release time", icon: CalendarClock },
  { id: "Clock", label: "Clock", keywords: "limited time flash fast soon", icon: Clock },
  { id: "Hourglass", label: "Hourglass", keywords: "waiting countdown preorder", icon: Hourglass },
  { id: "Timer", label: "Timer", keywords: "flash deal quick countdown", icon: Timer },
  { id: "Calendar", label: "Calendar", keywords: "date launch release event", icon: Calendar },
  { id: "Award", label: "Award", keywords: "featured top best quality ribbon", icon: Award },
  { id: "Crown", label: "Crown", keywords: "vip luxury premium featured king", icon: Crown },
  { id: "Trophy", label: "Trophy", keywords: "winner bestseller top rated", icon: Trophy },
  { id: "Medal", label: "Medal", keywords: "verified gold award featured", icon: Medal },
  { id: "Star", label: "Star", keywords: "featured favorite top rating", icon: Star },
  { id: "Gem", label: "Gem", keywords: "exclusive rare luxury jewel", icon: Gem },
  { id: "Diamond", label: "Diamond", keywords: "premium rare edition", icon: Diamond },
  { id: "Flame", label: "Flame", keywords: "hot trending popular fire", icon: Flame },
  { id: "Zap", label: "Lightning", keywords: "instant fast flash express", icon: Zap },
  { id: "Rocket", label: "Rocket", keywords: "new launch fast boost", icon: Rocket },
  { id: "TrendingUp", label: "Trending", keywords: "rising popular bestseller", icon: TrendingUp },
  { id: "Download", label: "Download", keywords: "digital instant file ebook software", icon: Download },
  { id: "CloudDownload", label: "Cloud File", keywords: "digital cloud download instant", icon: CloudDownload },
  { id: "FileCode2", label: "Digital Code", keywords: "software script license digital", icon: FileCode2 },
  { id: "Cpu", label: "Tech Chip", keywords: "hardware electronics processor digital", icon: Cpu },
  { id: "Monitor", label: "Screen", keywords: "desktop digital display software", icon: Monitor },
  { id: "HardDrive", label: "Storage", keywords: "drive digital backup data", icon: HardDrive },
  { id: "Smartphone", label: "Mobile", keywords: "phone app mobile device", icon: Smartphone },
  { id: "Headphones", label: "Audio", keywords: "music sound podcast headphones", icon: Headphones },
  { id: "Coins", label: "Coins", keywords: "points rewards cashback loyalty money", icon: Coins },
  { id: "CircleDollarSign", label: "Cash", keywords: "money price credit cashback", icon: CircleDollarSign },
  { id: "Wallet", label: "Wallet", keywords: "store credit balance pay", icon: Wallet },
  { id: "Gift", label: "Gift", keywords: "bonus free present reward", icon: Gift },
  { id: "Ticket", label: "Voucher", keywords: "coupon pass ticket deal", icon: Ticket },
  { id: "ShieldCheck", label: "Verified", keywords: "authentic warranty safe guarantee", icon: ShieldCheck },
  { id: "BadgeCheck", label: "Official", keywords: "certified genuine original brand", icon: BadgeCheck },
  { id: "CheckCircle2", label: "Approved", keywords: "checked ready confirmed", icon: CheckCircle2 },
  { id: "Shield", label: "Protected", keywords: "secure protection coverage", icon: Shield },
  { id: "Lock", label: "Locked", keywords: "exclusive private secure", icon: Lock },
  { id: "Unlock", label: "Unlocked", keywords: "open access instant", icon: Unlock },
  { id: "KeyRound", label: "License Key", keywords: "digital key activation code", icon: KeyRound },
  { id: "Package", label: "Package", keywords: "box parcel shipping delivery", icon: Package },
  { id: "Truck", label: "Delivery", keywords: "free shipping express courier", icon: Truck },
  { id: "Box", label: "Bundle Box", keywords: "pack kit combo box", icon: Box },
  { id: "Layers", label: "Multi Pack", keywords: "bundle layers set collection", icon: Layers },
  { id: "ShoppingBag", label: "Bag", keywords: "shop buy retail store", icon: ShoppingBag },
  { id: "Store", label: "Store", keywords: "pickup local shop merchant", icon: Store },
  { id: "MapPin", label: "Local", keywords: "nearby pickup location", icon: MapPin },
  { id: "Globe", label: "Global", keywords: "worldwide international shipping", icon: Globe },
  { id: "Compass", label: "Explore", keywords: "outdoor travel adventure", icon: Compass },
  { id: "Navigation", label: "Express", keywords: "fast direct route", icon: Navigation },
  { id: "Heart", label: "Loved", keywords: "favorite wishlist popular love", icon: Heart },
  { id: "ThumbsUp", label: "Recommended", keywords: "liked top pick staff choice", icon: ThumbsUp },
  { id: "Bookmark", label: "Saved", keywords: "pick curated collection", icon: Bookmark },
  { id: "Flag", label: "Highlight", keywords: "featured milestone banner", icon: Flag },
  { id: "Bell", label: "Alert", keywords: "new arrival drop restock", icon: Bell },
  { id: "Megaphone", label: "Promo", keywords: "announcement campaign offer", icon: Megaphone },
  { id: "Sun", label: "Summer", keywords: "bright seasonal warm day", icon: Sun },
  { id: "Moon", label: "Night", keywords: "dark edition midnight", icon: Moon },
  { id: "Snowflake", label: "Winter", keywords: "cold holiday seasonal frost", icon: Snowflake },
  { id: "Leaf", label: "Eco", keywords: "organic green sustainable natural", icon: Leaf },
  { id: "Sprout", label: "Fresh", keywords: "new organic plant eco", icon: Sprout },
  { id: "Droplets", label: "Waterproof", keywords: "resistant liquid clean", icon: Droplets },
  { id: "Music", label: "Music", keywords: "audio track digital album", icon: Music },
  { id: "Film", label: "Video", keywords: "media course digital movie", icon: Film },
  { id: "BookOpen", label: "E-Book", keywords: "guide manual digital book", icon: BookOpen },
  { id: "Camera", label: "Photo", keywords: "preset photography lens", icon: Camera },
  { id: "Gamepad2", label: "Gaming", keywords: "game digital console key", icon: Gamepad2 },
  { id: "Palette", label: "Design", keywords: "art creative template theme", icon: Palette },
  { id: "Brush", label: "Handmade", keywords: "craft custom artisan", icon: Brush },
  { id: "Scissors", label: "Tailored", keywords: "custom cut craft", icon: Scissors },
  { id: "Wrench", label: "Service", keywords: "tools repair hardware", icon: Wrench },
  { id: "Hammer", label: "Heavy Duty", keywords: "build durable rugged", icon: Hammer },
  { id: "Coffee", label: "Lifestyle", keywords: "drink cafe morning", icon: Coffee },
  { id: "Utensils", label: "Kitchen", keywords: "food dining home", icon: Utensils },
  { id: "Shirt", label: "Apparel", keywords: "fashion clothing wear", icon: Shirt },
  { id: "Watch", label: "Watch", keywords: "luxury accessory timepiece", icon: Watch },
  { id: "Footprints", label: "Footwear", keywords: "shoes sneakers run", icon: Footprints },
  { id: "Glasses", label: "Eyewear", keywords: "style frames sunglasses", icon: Glasses },
  { id: "Briefcase", label: "Pro", keywords: "business work office", icon: Briefcase },
  { id: "RefreshCw", label: "Refurbished", keywords: "renewed eco swap", icon: RefreshCw },
  { id: "Repeat", label: "Subscription", keywords: "recurring refill auto", icon: Repeat },
  { id: "ArrowUpRight", label: "New Drop", keywords: "launch upgrade next", icon: ArrowUpRight },
  { id: "Infinity", label: "Lifetime", keywords: "unlimited forever access", icon: InfinityIcon },
  { id: "Hexagon", label: "Edition", keywords: "series collector badge", icon: Hexagon },
  { id: "Anchor", label: "Classic", keywords: "heritage essential core", icon: Anchor },
  { id: "Feather", label: "Lightweight", keywords: "soft ultra light", icon: Feather },
];

const ICON_MAP = new Map<string, LucideIcon>(
  BADGE_ICON_CATALOG.map((entry) => [entry.id.toLowerCase(), entry.icon]),
);

export const DEFAULT_SYSTEM_BADGES: Array<{
  systemKey: SystemBadgeKey;
  name: string;
  slug: string;
  icon: string;
  color: string;
  textColor: string;
  displayOrder: number;
}> = [
  {
    systemKey: "discount",
    name: "Discount",
    slug: "discount",
    icon: "Percent",
    color: "#e11d48",
    textColor: "#ffffff",
    displayOrder: 0,
  },
  {
    systemKey: "preorder",
    name: "Pre-order",
    slug: "preorder",
    icon: "CalendarClock",
    color: "#2563eb",
    textColor: "#ffffff",
    displayOrder: 1,
  },
  {
    systemKey: "featured",
    name: "Featured",
    slug: "featured",
    icon: "Award",
    color: "#d97706",
    textColor: "#ffffff",
    displayOrder: 2,
  },
  {
    systemKey: "digital",
    name: "Digital",
    slug: "digital",
    icon: "Download",
    color: "#7c3aed",
    textColor: "#ffffff",
    displayOrder: 3,
  },
];

export function getBadgeIconComponent(iconName?: string | null): LucideIcon | null {
  if (!iconName) return null;
  return ICON_MAP.get(iconName.trim().toLowerCase()) ?? null;
}

export function BadgeIcon({
  name,
  fallback,
  className = "h-3 w-3 shrink-0",
}: {
  name?: string | null;
  fallback?: string;
  className?: string;
}) {
  const Icon = getBadgeIconComponent(name) ?? getBadgeIconComponent(fallback);
  if (!Icon) return null;
  return <Icon className={className} aria-hidden="true" />;
}
