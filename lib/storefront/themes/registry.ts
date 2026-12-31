import {
  MARKETPLACE_GROUP_PRESETS,
  MARKETPLACE_HOME_PRESET,
  MARKETPLACE_PRODUCT_PRESET,
} from "./presets";
import {
  legacySettingsView,
  normalizeThemeTokens,
  resolveThemeDefaults,
  type ThemeTokenOverrides,
  type ThemeTokens,
} from "./tokens";
import { readCustomCss } from "./custom-css";
import type { ThemeManifest } from "./types";

/**
 * Storify v10000.0.0 — New Unified Marketplace Theme Token Defaults.
 * Every single token (colors, light/dark schemes, fonts, radii, borders,
 * shadows, layout width, hero slider, buttons, scrollbar, custom CSS) is
 * connected to Admin Panel -> Online Store -> Theme Editor & Customize.
 */
const MARKETPLACE_TOKENS: ThemeTokenOverrides = {
  type: {
    headingFont: "plus-jakarta-sans",
    bodyFont: "plus-jakarta-sans",
    headingWeight: "700",
    headingTracking: -0.025,
    buttonWeight: "600",
    buttonTracking: 0.01,
  },
  shape: {
    cardRadius: 16,
    buttonRadius: 12,
    badgeRadius: 999,
    cardBorder: 1,
    cardShadow: "soft",
    overlayShadow: "soft",
  },
  layout: {
    pageWidth: "1440",
    pagePadding: 16,
    sliderWidth: "full",
    sliderHeight: "threeQuarters",
  },
  buttons: {
    height: 44,
  },
};

/**
 * The single unified Storify Marketplace theme (v10000.0.0).
 * All legacy themes (Electronics, Fashion, Furniture, Classic) are removed so
 * the storefront runs one ultra-fast, modern Marketplace frontend where every
 * section, color, font, card, header, and footer is editable from Admin Panel.
 */
export const marketplaceTheme: ThemeManifest = {
  id: "marketplace",
  version: "10000.0.0",
  status: "stable",
  name: "Storify Marketplace",
  description:
    "Modern multi-vendor marketplace storefront — 100% Admin-editable colors, typography, cards, sections, header, and footer.",
  accent: "from-zinc-900 to-zinc-700",
  preview: {
    card: "/templates/marketplace/preview-card.jpg",
    mobile: "/templates/marketplace/preview-mobile.jpg",
  },
  tokens: MARKETPLACE_TOKENS,
  headingStyle: "two-tone",
  categoriesPage: "tiles",
  productCard: "electronics",
  preferredVariants: {
    "category-list": "circles",
    "countdown-offer": "deals-panel",
    "product-group": "centered",
    "brand-list": "strip",
    "products-main": "electronics",
    "category-header": "electronics",
    "category-main": "electronics",
    "cart-main": "electronics",
    "service-benefits": "electronics",
  },
  presets: {
    templates: {
      home: MARKETPLACE_HOME_PRESET,
      product: MARKETPLACE_PRODUCT_PRESET,
    },
    groups: MARKETPLACE_GROUP_PRESETS,
  },
};

/** Backward-compatible export alias for any internal script or test reference. */
export const essentialTheme: ThemeManifest = marketplaceTheme;

/** Single-theme gallery: only the new Storify Marketplace theme is shipped. */
export const THEME_MANIFESTS: ThemeManifest[] = [marketplaceTheme];

export function getThemePreferredVariants(
  themeId: string,
): Readonly<Record<string, string>> | undefined {
  return (
    THEME_MANIFESTS.find((manifest) => manifest.id === themeId) ??
    marketplaceTheme
  ).preferredVariants;
}

export function themeUsesTwoToneHeadings(themeId: string): boolean {
  return (
    (
      THEME_MANIFESTS.find((manifest) => manifest.id === themeId) ??
      marketplaceTheme
    ).headingStyle === "two-tone"
  );
}

export function themeCategoriesPageTiles(themeId: string): "cards" | "tiles" {
  return (
    (
      THEME_MANIFESTS.find((manifest) => manifest.id === themeId) ??
      marketplaceTheme
    ).categoriesPage ?? "tiles"
  );
}

/**
 * Every store (fresh install or upgraded from any legacy theme ID like
 * "electronics", "essential", "women-fashion", or "furniture") resolves
 * cleanly to the new Storify Marketplace theme without breaking anything.
 */
export function getActiveThemeManifest(_activeTheme: unknown): ThemeManifest {
  return marketplaceTheme;
}

interface ResolvedTheme {
  id: string;
  defaults: ThemeTokens;
  tokens: ThemeTokens;
  settings: Record<string, unknown>;
  customCss: string;
}

export function getThemeDefaults(manifest: ThemeManifest): ThemeTokens {
  return resolveThemeDefaults(manifest.tokens);
}

/**
 * Resolve `settings.onlineStore` into the active Marketplace theme and its
 * Admin-editable tokens. Automatically carries over any previously saved
 * merchant overrides if the store is upgrading from an older theme ID.
 */
export function resolveActiveTheme(onlineStore: unknown): ResolvedTheme {
  const source =
    typeof onlineStore === "object" && onlineStore !== null
      ? (onlineStore as {
          activeTheme?: unknown;
          themeSettings?: Record<string, unknown>;
        })
      : {};
  const manifest = getActiveThemeManifest(source.activeTheme);
  const ts =
    source.themeSettings &&
    typeof source.themeSettings === "object" &&
    !Array.isArray(source.themeSettings)
      ? source.themeSettings
      : undefined;
  const legacyKey =
    typeof source.activeTheme === "string" && source.activeTheme.trim()
      ? source.activeTheme.trim()
      : "electronics";
  const rawValues =
    ts?.[manifest.id] ?? ts?.[legacyKey] ?? ts?.["electronics"] ?? ts?.["essential"];
  const defaults = getThemeDefaults(manifest);
  const tokens = normalizeThemeTokens(defaults, rawValues);
  const customCss =
    readCustomCss(onlineStore, manifest.id) ||
    readCustomCss(onlineStore, legacyKey);
  return {
    id: manifest.id,
    defaults,
    tokens,
    settings: legacySettingsView(tokens),
    customCss,
  };
}
