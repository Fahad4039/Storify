import {
  LayoutDashboard,
  ShoppingBag,
  User,
  MapPin,
  Shield,
  Settings2,
  Coins,
  Wallet,
  Gift,
  FileText,
  Handshake,
  MessageSquare,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";

/**
 * Navigation map shared between the account sidebar and mobile account chrome.
 * Notifications and Wishlist are intentionally excluded here — they open live
 * in real time exclusively from Header Box 3.
 */
export interface AccountNavItem {
  href: string;
  labelKey: string;
  fallbackLabel?: string;
  icon: LucideIcon;
  exact?: boolean;
  /** Feature flags that hide the item when the corresponding program is off. */
  gate?: "loyalty" | "referrals" | "quotes" | "affiliates";
  /** Which sidebar stat feeds the live unread badge. */
  badge?: "inbox";
}

export const ACCOUNT_NAV_ITEMS: AccountNavItem[] = [
  { href: "/account", labelKey: "account.overview", fallbackLabel: "Overview", icon: LayoutDashboard, exact: true },
  { href: "/account/orders", labelKey: "account.orders", fallbackLabel: "Orders", icon: ShoppingBag },
  { href: "/account/inbox", labelKey: "account.inbox.title", fallbackLabel: "Inbox", icon: MessageSquare, badge: "inbox" },
  { href: "/account/store-credit", labelKey: "account.storeCredit", fallbackLabel: "Store Credits", icon: Wallet },
  { href: "/account/points", labelKey: "account.points", fallbackLabel: "Points", icon: Coins, gate: "loyalty" },
  { href: "/account/quotes", labelKey: "account.quotes", fallbackLabel: "Quotes", icon: FileText, gate: "quotes" },
  { href: "/account/refer", labelKey: "account.referrals", fallbackLabel: "Referrals", icon: Gift, gate: "referrals" },
  { href: "/account/affiliate", labelKey: "account.affiliate", fallbackLabel: "Affiliate", icon: Handshake, gate: "affiliates" },
  { href: "/account/profile", labelKey: "account.profile", fallbackLabel: "Profile", icon: User },
  { href: "/account/addresses", labelKey: "account.addresses", fallbackLabel: "Addresses", icon: MapPin },
  { href: "/account/security", labelKey: "account.security", fallbackLabel: "Security", icon: Shield },
  { href: "/account/preferences", labelKey: "customerProfile.preferences", fallbackLabel: "Preferences", icon: Settings2 },
];
