import {
  Bell,
  Bookmark,
  Compass,
  Flame,
  Gift,
  Grid2x2,
  Heart,
  HelpCircle,
  History,
  Home,
  Layers,
  LayoutDashboard,
  Mail,
  MapPin,
  Menu,
  MessageCircle,
  Moon,
  Package,
  Phone,
  PieChart,
  Plus,
  Rss,
  Search,
  Settings,
  ShoppingBag,
  ShoppingCart,
  Sparkles,
  Star,
  Store,
  Sun,
  Tag,
  Truck,
  User,
  type LucideIcon,
} from "lucide-react";

export type IconLibraryCategory =
  | "navigation"
  | "shopping"
  | "account"
  | "communication"
  | "general";

export interface IconLibraryEntry {
  key: IconLibraryKey;
  label: string;
  category: IconLibraryCategory;
  keywords: string[];
  icon: LucideIcon;
}

export const ICON_LIBRARY_KEYS = [
  "home",
  "search",
  "shop",
  "bag",
  "cart",
  "heart",
  "bell",
  "profile",
  "menu",
  "explore",
  "analytics",
  "history",
  "chat",
  "settings",
  "grid",
  "layers",
  "dashboard",
  "plus",
  "sparkles",
  "tag",
  "gift",
  "truck",
  "package",
  "map-pin",
  "phone",
  "mail",
  "help",
  "star",
  "bookmark",
  "flame",
  "rss",
  "sun",
  "moon",
] as const;

export type IconLibraryKey = (typeof ICON_LIBRARY_KEYS)[number];

export const ICON_LIBRARY: IconLibraryEntry[] = [
  { key: "home", label: "Home", category: "navigation", keywords: ["start", "main", "house"], icon: Home },
  { key: "search", label: "Search", category: "navigation", keywords: ["find", "lookup", "magnifier"], icon: Search },
  { key: "menu", label: "Menu", category: "navigation", keywords: ["bars", "drawer", "hamburger", "list"], icon: Menu },
  { key: "explore", label: "Explore", category: "navigation", keywords: ["compass", "discover", "browse"], icon: Compass },
  { key: "grid", label: "Categories", category: "navigation", keywords: ["apps", "grid", "catalog"], icon: Grid2x2 },
  { key: "layers", label: "Collections", category: "navigation", keywords: ["stack", "groups"], icon: Layers },
  { key: "dashboard", label: "Dashboard", category: "navigation", keywords: ["panel", "admin", "overview"], icon: LayoutDashboard },
  { key: "plus", label: "Plus / Action", category: "navigation", keywords: ["add", "create", "new"], icon: Plus },

  { key: "shop", label: "Store", category: "shopping", keywords: ["shop", "storefront", "market"], icon: Store },
  { key: "bag", label: "Shopping Bag", category: "shopping", keywords: ["buy", "bag", "tote"], icon: ShoppingBag },
  { key: "cart", label: "Cart", category: "shopping", keywords: ["basket", "checkout", "trolley"], icon: ShoppingCart },
  { key: "heart", label: "Wishlist", category: "shopping", keywords: ["favorite", "love", "saved"], icon: Heart },
  { key: "tag", label: "Deals / Tag", category: "shopping", keywords: ["sale", "price", "offer", "discount"], icon: Tag },
  { key: "gift", label: "Gift", category: "shopping", keywords: ["reward", "present", "bonus"], icon: Gift },
  { key: "truck", label: "Delivery", category: "shopping", keywords: ["shipping", "courier", "track"], icon: Truck },
  { key: "package", label: "Orders", category: "shopping", keywords: ["parcel", "box", "track"], icon: Package },
  { key: "flame", label: "Trending", category: "shopping", keywords: ["hot", "popular", "fire"], icon: Flame },

  { key: "profile", label: "Account", category: "account", keywords: ["user", "person", "me"], icon: User },
  { key: "bell", label: "Notifications", category: "account", keywords: ["alerts", "inbox", "updates"], icon: Bell },
  { key: "history", label: "History", category: "account", keywords: ["recent", "clock", "past"], icon: History },
  { key: "analytics", label: "Analytics", category: "account", keywords: ["chart", "stats", "pie"], icon: PieChart },
  { key: "bookmark", label: "Saved", category: "account", keywords: ["bookmark", "pin"], icon: Bookmark },
  { key: "settings", label: "Settings", category: "account", keywords: ["gear", "preferences", "options"], icon: Settings },

  { key: "chat", label: "Chat", category: "communication", keywords: ["message", "support", "talk"], icon: MessageCircle },
  { key: "phone", label: "Phone", category: "communication", keywords: ["call", "contact"], icon: Phone },
  { key: "mail", label: "Email", category: "communication", keywords: ["envelope", "contact", "inbox"], icon: Mail },
  { key: "help", label: "Help", category: "communication", keywords: ["faq", "question", "support"], icon: HelpCircle },
  { key: "rss", label: "Blog / Feed", category: "communication", keywords: ["news", "posts", "updates"], icon: Rss },

  { key: "map-pin", label: "Location", category: "general", keywords: ["pin", "city", "address", "deliver"], icon: MapPin },
  { key: "sparkles", label: "AI / Featured", category: "general", keywords: ["magic", "new", "ai"], icon: Sparkles },
  { key: "star", label: "Star / Top", category: "general", keywords: ["rating", "featured", "best"], icon: Star },
  { key: "sun", label: "Light Mode", category: "general", keywords: ["day", "theme", "bright"], icon: Sun },
  { key: "moon", label: "Dark Mode", category: "general", keywords: ["night", "theme", "dark"], icon: Moon },
];

const ICON_MAP: Record<string, LucideIcon> = Object.fromEntries(
  ICON_LIBRARY.map((entry) => [entry.key, entry.icon]),
);

export function isIconLibraryKey(value: unknown): value is IconLibraryKey {
  return typeof value === "string" && value in ICON_MAP;
}

export function normalizeIconLibraryKey(
  value: unknown,
  fallback: IconLibraryKey = "home",
): IconLibraryKey {
  return isIconLibraryKey(value) ? value : fallback;
}

export function IconLibraryGlyph({
  name,
  className,
  strokeWidth,
}: {
  name: string;
  className?: string;
  strokeWidth?: number;
}) {
  const Icon = ICON_MAP[name] ?? Home;
  return <Icon className={className} strokeWidth={strokeWidth} aria-hidden="true" />;
}
