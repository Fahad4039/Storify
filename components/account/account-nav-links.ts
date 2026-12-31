import {
  Coins,
  FileText,
  Gift,
  Wallet,
  LayoutDashboard,
  MapPin,
  MessageSquare,
  Package,
  Settings2,
  Shield,
  User,
} from "lucide-react";
import type { LoyaltyTier } from "@/types";

export interface AccountStats {
  ordersCount?: number;
  wishlistCount?: number;
  addressesCount?: number;
  notificationsCount?: number;
  loyaltyTier?: LoyaltyTier;
  loyaltyPoints?: number;
}

export interface AccountNavLink {
  labelKey: string;
  labelFallback?: string;
  href: string;
  icon: typeof LayoutDashboard;
  countKey?: keyof AccountStats;
  /**
   * Reached from elsewhere, so the sidebar leaves it out; the top bar still
   * names the page after it.
   */
  hideInSidebar?: boolean;
  /** Shown only while the store runs loyalty points (Settings → Loyalty). */
  requiresLoyalty?: boolean;
}

/**
 * Notifications and Wishlist are intentionally excluded from Profile navigation —
 * they open live in real time exclusively from Header Box 3.
 */
export const dashboardLinks: AccountNavLink[] = [
  {
    labelKey: "common.overview",
    href: "/account",
    icon: LayoutDashboard,
  },
  {
    labelKey: "account.orders",
    href: "/account/orders",
    icon: Package,
    countKey: "ordersCount",
  },
  {
    labelKey: "account.inbox.title",
    labelFallback: "Inbox",
    href: "/account/inbox",
    icon: MessageSquare,
  },
  {
    labelKey: "account.quotes",
    labelFallback: "Quotes",
    href: "/account/quotes",
    icon: FileText,
  },
  {
    labelKey: "account.storeCredit",
    labelFallback: "Store credit",
    href: "/account/store-credit",
    icon: Wallet,
  },
  {
    labelKey: "account.points",
    labelFallback: "Points",
    href: "/account/points",
    icon: Coins,
    requiresLoyalty: true,
  },
  {
    labelKey: "account.refer.navTitle",
    labelFallback: "Refer a friend",
    href: "/account/refer",
    icon: Gift,
  },
];

export const settingsLinks: AccountNavLink[] = [
  {
    labelKey: "account.profile",
    href: "/account/profile",
    icon: User,
  },
  {
    labelKey: "customerProfile.preferences",
    href: "/account/preferences",
    icon: Settings2,
  },
  {
    labelKey: "account.addresses",
    href: "/account/addresses",
    icon: MapPin,
    countKey: "addressesCount",
  },
  {
    labelKey: "account.security",
    href: "/account/security",
    icon: Shield,
  },
];
