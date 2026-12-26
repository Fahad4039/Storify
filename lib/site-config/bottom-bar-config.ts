import { isRecord } from "@/lib/utils";
import {
  normalizeIconLibraryKey,
  type IconLibraryKey,
} from "@/lib/site-config/icon-library";
import {
  readBoolean,
  readOneOf,
  readString,
} from "@/lib/site-config/normalize-primitives";

export const BOTTOM_BAR_VARIANTS = ["pill", "labels", "action"] as const;
export type BottomBarVariant = (typeof BOTTOM_BAR_VARIANTS)[number];

export const BOTTOM_BAR_SIZES = ["compact", "normal", "large"] as const;
export type BottomBarSize = (typeof BOTTOM_BAR_SIZES)[number];

export const BOTTOM_BAR_COLOR_MODES = ["auto", "light", "dark"] as const;
export type BottomBarColorMode = (typeof BOTTOM_BAR_COLOR_MODES)[number];

export const BOTTOM_BAR_TAB_ACTIONS = [
  "home",
  "products",
  "search",
  "categories",
  "cart",
  "wishlist",
  "notifications",
  "menu",
  "account",
  "custom",
] as const;
export type BottomBarTabAction = (typeof BOTTOM_BAR_TAB_ACTIONS)[number];

export interface BottomBarTabConfig {
  id: string;
  label: string;
  icon: IconLibraryKey;
  action: BottomBarTabAction;
  href: string;
  enabled: boolean;
}

export interface BottomBarSettings {
  enabled: boolean;
  variant: BottomBarVariant;
  size: BottomBarSize;
  colorMode: BottomBarColorMode;
  glassy: boolean;
  /** Background opacity / transparency ratio (0–100%). */
  bgOpacity: number;
  /** Smoothly hide on scroll down and glide back on scroll up, synced with the Header. */
  hideOnScroll: boolean;
  /** Automatically hide when there is no scrolling or touching for a few seconds. */
  idleAutoHide: boolean;
  /** Seconds of inactivity before auto-hiding (2–15s, default 4s). */
  idleHideSeconds: number;
  showBadges: boolean;
  actionLabel: string;
  actionHref: string;
  actionIcon: IconLibraryKey;
  tabs: BottomBarTabConfig[];
}

export const DEFAULT_BOTTOM_BAR_TABS: BottomBarTabConfig[] = [
  {
    id: "home",
    label: "Home",
    icon: "home",
    action: "home",
    href: "/",
    enabled: true,
  },
  {
    id: "shop",
    label: "Shop",
    icon: "search",
    action: "products",
    href: "/products",
    enabled: true,
  },
  {
    id: "cart",
    label: "Cart",
    icon: "cart",
    action: "cart",
    href: "/cart",
    enabled: true,
  },
  {
    id: "notifications",
    label: "Alerts",
    icon: "bell",
    action: "notifications",
    href: "/account/notifications",
    enabled: true,
  },
  {
    id: "account",
    label: "Account",
    icon: "profile",
    action: "account",
    href: "/account",
    enabled: true,
  },
];

export const DEFAULT_BOTTOM_BAR_SETTINGS: BottomBarSettings = {
  enabled: true,
  variant: "pill",
  size: "normal",
  colorMode: "auto",
  glassy: true,
  bgOpacity: 88,
  hideOnScroll: true,
  idleAutoHide: true,
  idleHideSeconds: 4,
  showBadges: true,
  actionLabel: "Shop",
  actionHref: "/products",
  actionIcon: "plus",
  tabs: DEFAULT_BOTTOM_BAR_TABS,
};

export function getDefaultBottomBarSettings(): BottomBarSettings {
  return JSON.parse(JSON.stringify(DEFAULT_BOTTOM_BAR_SETTINGS)) as BottomBarSettings;
}

function normalizeHref(value: unknown, fallback: string): string {
  if (typeof value !== "string") return fallback;
  const trimmed = value.trim();
  if (!trimmed) return fallback;
  if (trimmed.startsWith("/") || trimmed.startsWith("https://") || trimmed.startsWith("http://")) {
    return trimmed.slice(0, 300);
  }
  return `/${trimmed.replace(/^\/+/, "")}`.slice(0, 300);
}

function normalizeTab(raw: unknown, index: number): BottomBarTabConfig | null {
  if (!isRecord(raw)) return null;
  const fallback = DEFAULT_BOTTOM_BAR_TABS[index % DEFAULT_BOTTOM_BAR_TABS.length];
  const id = readString(raw.id, `tab-${index + 1}`).trim().slice(0, 40) || `tab-${index + 1}`;
  const label = readString(raw.label, fallback.label).trim().slice(0, 24) || fallback.label;
  const action = readOneOf(raw.action, BOTTOM_BAR_TAB_ACTIONS, fallback.action);
  const icon = normalizeIconLibraryKey(raw.icon, fallback.icon);
  const href = normalizeHref(raw.href, fallback.href);
  const enabled = readBoolean(raw.enabled, true);
  return { id, label, icon, action, href, enabled };
}

export function normalizeBottomBarSettings(value: unknown): BottomBarSettings {
  const defaults = getDefaultBottomBarSettings();
  if (!isRecord(value)) return defaults;

  const rawTabs = Array.isArray(value.tabs) ? value.tabs : null;
  const normalizedTabs = rawTabs
    ? rawTabs
        .slice(0, 6)
        .map((entry, idx) => normalizeTab(entry, idx))
        .filter((entry): entry is BottomBarTabConfig => entry !== null)
    : defaults.tabs;

  const tabs = normalizedTabs.length > 0 ? normalizedTabs : defaults.tabs;

  return {
    enabled: readBoolean(value.enabled, defaults.enabled),
    variant: readOneOf(value.variant, BOTTOM_BAR_VARIANTS, defaults.variant),
    size: readOneOf(value.size, BOTTOM_BAR_SIZES, defaults.size),
    colorMode: readOneOf(value.colorMode, BOTTOM_BAR_COLOR_MODES, defaults.colorMode),
    glassy: readBoolean(value.glassy, defaults.glassy),
    bgOpacity:
      typeof value.bgOpacity === "number" && Number.isFinite(value.bgOpacity)
        ? Math.min(100, Math.max(0, Math.round(value.bgOpacity)))
        : defaults.bgOpacity,
    hideOnScroll: readBoolean(value.hideOnScroll, defaults.hideOnScroll),
    idleAutoHide: readBoolean(value.idleAutoHide, defaults.idleAutoHide),
    idleHideSeconds:
      typeof value.idleHideSeconds === "number" &&
      Number.isFinite(value.idleHideSeconds)
        ? Math.min(15, Math.max(2, Math.round(value.idleHideSeconds)))
        : defaults.idleHideSeconds,
    showBadges: readBoolean(value.showBadges, defaults.showBadges),
    actionLabel: readString(value.actionLabel, defaults.actionLabel).trim().slice(0, 24) || defaults.actionLabel,
    actionHref: normalizeHref(value.actionHref, defaults.actionHref),
    actionIcon: normalizeIconLibraryKey(value.actionIcon, defaults.actionIcon),
    tabs,
  };
}
