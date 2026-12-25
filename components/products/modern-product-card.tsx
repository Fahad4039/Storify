"use client";

import Link from "@/components/language/link";
import { useRouter } from "@/hooks/use-locale-navigation";
import { useTranslations } from "next-intl";
import dynamic from "next/dynamic";
import {
  Heart,
  Star,
  ShoppingCart,
  Loader2,
  Check,
  ChevronRight,
  MapPin,
  Store,
} from "lucide-react";
import { memo, useRef, useState, useCallback, useEffect, useMemo, type CSSProperties } from "react";
import { AnimatePresence, motion } from "motion/react";
import { useSponsoredTracking } from "@/components/store/sponsored-tracker";
import { Skeleton } from "@/components/ui/skeleton";
import { AppImage } from "@/components/ui/app-image";
import { CardBrandLogo } from "@/components/products/card-brand-logo";
import { useCurrency } from "@/providers/currency-provider";
import { useCartActions } from "@/hooks/use-cart";
import { useWishlist } from "@/hooks/use-wishlist";
import { useCompare } from "@/hooks/use-compare";
import { useMediaQuery } from "@/hooks/use-media-query";
import { getSession } from "@/lib/auth/auth-client";
import { toast } from "@/components/ui/toast-notification";
import { refusalMessage } from "@/lib/api/client";
import { type Locale } from "@/config/i18n.config";
import { cn } from "@/lib/utils";
import { buildLoginUrl, currentBrowserPath } from "@/lib/auth/return-path";
import { formatProductCompareAtPrice, formatProductPrice, getProductDiscountPercentage, getProductPriceRange } from "@/lib/products/price-display";
import {
  productOnlyVariant,
  productRequiresVariantSelection,
} from "@/lib/products/variant-selection";
import {
  findColorOption,
  findColorVariantImage,
  getSwatchColor,
} from "@/lib/products/color-swatch";
import {
  getPurchasableQuantity,
  hasOrderableSelection,
} from "@/lib/products/stock-policy";
import {
  getQuoteButtonLabel,
  isQuoteOnlyProduct,
} from "@/lib/products/quote-pricing";
import { resolveOrderQuantityPolicy } from "@/lib/products/order-quantity-policy";
import {
  cartChangeErrorText,
  orderQuantityAddedText,
  orderQuantityBadgeText,
} from "@/lib/cart/order-quantity-copy";
import { metaContentId, trackAddToCart } from "@/lib/analytics/events";
import {
  useCardBrandDirectory,
  useProductCardConfig,
} from "@/components/products/product-card-config-context";
import {
  preloadQuickViewModal,
  useQuickViewOpener,
} from "@/components/products/quick-view-context";
import { preloadQuickViewProduct } from "@/components/products/quick-view-product";
import {
  useListingImageSizes,
  useListingView,
} from "@/components/products/listing-view";
import {
  cardButtonCss,
  cardChromeCss,
  cardDiscountChipCss,
  cardPreviewBorderCss,
  cardPreviewStageCss,
  cardTypographyCss,
  PRODUCT_CARD_PREVIEW_BORDER_CLASS,
  visibleProductCardGroups,
  productCardElementOn,
  resolveCardBrand,
  type ProductCardElement,
} from "@/lib/products/product-card-config";
import {
  getPrimaryProductMedia,
  getSecondProductImage,
} from "@/lib/products/card-media";
import {
  CARD_SWAP_IN_CLASS,
  CARD_SWAP_OUT_CLASS,
  CardStageLayer,
} from "@/components/products/card-stage-layer";

import type {
  ModernProduct,
  ProductMedia,
  ProductPreorder,
} from "@/lib/products/modern-product";
import { formatPreorderReleaseDate } from "@/lib/products/preorder-date";
import { useRenderNow } from "@/components/store/render-clock";
import { dispatchCartFlyEvent } from "@/components/layout/cart-fly-animator";

// Re-exported so the many card consumers that import the product shape from
// here keep working; the definition lives in lib/products/modern-product.ts.
export type { ModernProduct };

interface ModernProductCardProps {
  product: ModernProduct;
  locale: Locale;
  variant?: "default" | "compact";
  showQuickView?: boolean;
  /** The compare toggle. Off on surfaces where a second pill is noise. */
  showCompare?: boolean;
  showAddToCart?: boolean;
  showWishlist?: boolean;
  showColorSwatches?: boolean;
  showRating?: boolean;
  showBadges?: boolean;
  className?: string;
  /**
   * Eager-load and preload the shot. For the first row of a listing: those
   * cards are above the fold, one of them is the page's LCP element, and a
   * lazy image there waits for layout before the browser even requests it.
   */
  imagePriority?: boolean;
}

/**
 * The card's picture slot; the "Second image" hover shot keeps to it too.
 * From lg up the width is the grid's: four across unless a listing's toolbar
 * says otherwise (see `useListingImageSizes`).
 */
const CARD_IMAGE_SIZES_BELOW_LG = "(max-width: 640px) 46vw, (max-width: 1024px) 32vw";
const CARD_IMAGE_SIZES = `${CARD_IMAGE_SIZES_BELOW_LG}, 25vw`;

function TypingBadgeText({ text }: { text: string }) {
  const [len, setLen] = useState(1);

  useEffect(() => {
    if (!text) return;
    let idx = 1;
    let deleting = false;
    let timer: number | null = null;

    setLen(1);

    const tick = () => {
      if (!deleting) {
        if (idx < text.length) {
          idx += 1;
          setLen(idx);
          timer = window.setTimeout(tick, 75);
        } else {
          deleting = true;
          timer = window.setTimeout(tick, 2800);
        }
      } else {
        if (idx > 1) {
          idx -= 1;
          setLen(idx);
          timer = window.setTimeout(tick, 45);
        } else {
          deleting = false;
          timer = window.setTimeout(tick, 240);
        }
      }
    };

    timer = window.setTimeout(tick, 80);
    return () => {
      if (timer !== null) window.clearTimeout(timer);
    };
  }, [text]);

  return (
    <span className="inline-block whitespace-nowrap tabular-nums">
      {text.slice(0, Math.max(1, len))}
    </span>
  );
}

function getPreorderRemaining(preorder?: ProductPreorder) {
  const limit = Number(preorder?.limit || 0);
  if (!Number.isFinite(limit) || limit <= 0) return Number.POSITIVE_INFINITY;
  return Math.max(0, limit - Number(preorder?.reservedQuantity || 0));
}

/**
 * `now` is the render's clock (useRenderNow), so a cached page hydrates to
 * the answer its HTML was drawn with.
 */
function isPreorderOpen(preorder: ProductPreorder | undefined, now: number) {
  if (!preorder?.enabled) return false;
  const releaseDate = preorder.releaseDate
    ? new Date(preorder.releaseDate)
    : null;

  if (
    preorder.autoConvert !== false &&
    releaseDate &&
    !Number.isNaN(releaseDate.getTime()) &&
    releaseDate.getTime() < now
  ) {
    return false;
  }

  return getPreorderRemaining(preorder) > 0;
}

/**
 * The pre-order a purchase of this product (or one of its variants) would
 * actually be — the checkout's own rule (`resolvePurchaseType`): the
 * variant's settings when it has its own, else the product's, and only while
 * the window is open AND the item cannot be sold from stock (or is pre-order
 * only). An open pre-order alone put "Pre-order · Ships Oct 1" on a card
 * whose 50 units in stock were then sold, and shipped, as a normal order.
 */
function getPrimaryPreorder(product: ModernProduct, now: number) {
  const sellsAsPreorder = (
    settings: ProductPreorder | undefined,
    stock: number | undefined,
  ) =>
    isPreorderOpen(settings, now) &&
    (Boolean(settings?.preorderOnly) ||
      getPurchasableQuantity(product, stock ?? product.stock) <= 0);
  const variants = product.variants || [];
  if (variants.length === 0) {
    return sellsAsPreorder(product.preorder, product.stock)
      ? product.preorder
      : undefined;
  }
  for (const variant of variants) {
    const settings = variant.preorder?.enabled ? variant.preorder : product.preorder;
    if (sellsAsPreorder(settings, variant.stock)) return settings;
  }
  return undefined;
}

/**
 * In the page's language, not the browser's (which the server cannot know:
 * the two disagreeing is a hydration mismatch), and against the render's
 * clock for the same reason.
 */
function formatPreorderDate(
  value: ProductPreorder["releaseDate"] | undefined,
  locale: Locale,
  now: number,
) {
  return formatPreorderReleaseDate(value, { year: "auto", locale, now });
}

function getPreorderReserveLabel(preorder?: ProductPreorder) {
  const limit = Number(preorder?.limit || 0);
  if (!Number.isFinite(limit) || limit <= 0) return "";
  const reserved = Math.max(0, Number(preorder?.reservedQuantity || 0));
  const remaining = Math.max(0, limit - reserved);
  return `${remaining} left`;
}

// The 3D viewer, for the few products whose card shows a model: its code
// loads in the browser when such a card renders, rather than with every
// storefront page, which the card is part of. The placeholder is its own
// Suspense boundary, so a card drawn in the browser — a shelf tab, the next
// page of a grid — never blanks the section while the code arrives.
//
// The import sits in a loader of its own on purpose. Written inside
// `dynamic()`, Next lists it for the server to preload with the page, and
// Turbopack writes a chunk into that list that it never builds
// (https://github.com/vercel/next.js/issues/99149): the account wishlist page
// asked for a missing file on every visit. Without the list there is no
// preload to go wrong. `ssr: false` because <model-viewer> draws nothing until
// the browser has loaded its library anyway. `pnpm check:chunks` after any
// change here (see product-details-lazy.tsx).
function loadModelViewer() {
  return import("@/components/ui/model-viewer").then((module) => module.ModelViewer);
}
const ModelViewer = dynamic(loadModelViewer, {
  loading: () => <div className="h-full w-full bg-muted" aria-hidden />,
  ssr: false,
});

function ProductCardMedia({
  media,
  productName,
  hoverZoom = true,
  contain = false,
  priority = false,
  decorative = false,
  onLoad,
}: {
  media: ProductMedia | null;
  productName: string;
  /** See `ModernProductCardProps.imagePriority`. */
  priority?: boolean;
  /** Off when the configurator's preview hover effect is not "zoom". */
  hoverZoom?: boolean;
  /** A "contain" stage floats the shot on its padding instead of filling. */
  contain?: boolean;
  /**
   * A purely visual shot (the "Second image" hover): no alt text, so the
   * card's link is not read out with the product twice.
   */
  decorative?: boolean;
  /** Called once the picture has loaded and decoded. */
  onLoad?: () => void;
}) {
  const [isModelInteractive, setIsModelInteractive] = useState(false);
  const listingSizes = useListingImageSizes();

  if (!media) {
    return null;
  }

  const alt = decorative ? "" : media.alt || productName;

  if (media.type === "model") {
    return (
      <div
        className="h-full w-full"
        onMouseEnter={() => setIsModelInteractive(true)}
        onMouseLeave={() => setIsModelInteractive(false)}
        onFocus={() => setIsModelInteractive(true)}
        onBlur={() => setIsModelInteractive(false)}
      >
        <ModelViewer
          src={media.url}
          alt={alt}
          autoRotate={!isModelInteractive}
          cameraControls={isModelInteractive}
          loading="lazy"
          preferProxy
          poster={media.thumbnailUrl}
        />
      </div>
    );
  }

  if (media.type === "video") {
    return (
      <video
        src={media.url}
        poster={media.thumbnailUrl}
        muted
        playsInline
        preload="metadata"
        className="h-full w-full object-cover"
      />
    );
  }

  return (
    <AppImage
      // External videos point at a YouTube/Vimeo page, not an image — the
      // card shows their thumbnail instead (playback lives on the PDP).
      src={media.type === "external_video" ? media.thumbnailUrl : media.url}
      alt={alt}
      fill
      priority={priority}
      sizes={
        listingSizes
          ? `${CARD_IMAGE_SIZES_BELOW_LG}, ${listingSizes}`
          : CARD_IMAGE_SIZES
      }
      onLoad={onLoad}
      className={cn(
        contain ? "object-contain" : "object-cover",
        hoverZoom && "transition-transform duration-500 group-hover:scale-105",
      )}
    />
  );
}

// ============================================
// Main Component
// ============================================

// Memoized: grids re-render on cart/filter state changes; cards with
// unchanged product props skip reconciliation.
interface CardCycleBadge {
  key: string;
  label: string;
  kind: "discount" | "preorder" | "featured" | "outOfStock" | "custom";
  color?: string;
  textColor?: string;
}

/**
 * Cycles product card badges one-by-one (Discount, Pre-Order, Featured, Out of Stock, Custom Badges)
 * instead of stacking them vertically. Featured, Pre-Order, and Custom badges use a sleek glassy pill.
 */
function CyclingCardBadges({ badges }: { badges: CardCycleBadge[] }) {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    setIndex(0);
  }, [badges.length]);

  useEffect(() => {
    if (badges.length <= 1) return;
    const id = window.setInterval(() => {
      setIndex((prev) => (prev + 1) % badges.length);
    }, 4000);
    return () => window.clearInterval(id);
  }, [badges.length]);

  if (badges.length === 0) return null;
  const active = badges[index % badges.length] ?? badges[0];

  if (active.kind === "discount") {
    return (
      <span
        key={active.key}
        className="inline-flex items-center rounded-full bg-white/95 px-2.5 py-1 text-xs font-semibold text-store-sale-text shadow-sm ring-1 ring-black/5 transition-all duration-300 dark:bg-zinc-900/90 dark:font-bold dark:ring-white/15"
      >
        <TypingBadgeText text={active.label} />
      </span>
    );
  }

  if (active.kind === "outOfStock") {
    return (
      <span
        key={active.key}
        className="inline-flex items-center rounded-full bg-black px-2.5 py-1 text-xs font-semibold text-white shadow-sm transition-all duration-300"
      >
        <TypingBadgeText text={active.label} />
      </span>
    );
  }

  if (active.kind === "preorder") {
    return (
      <span
        key={active.key}
        className="inline-flex items-center rounded-full bg-status-info px-2.5 py-1 text-xs font-medium text-status-on-info shadow-sm transition-all duration-300"
      >
        <TypingBadgeText text={active.label} />
      </span>
    );
  }

  if (active.kind === "featured") {
    return (
      <span
        key={active.key}
        className="inline-flex items-center rounded-full bg-highlight px-2.5 py-1 text-xs font-medium text-highlight-foreground shadow-sm transition-all duration-300"
      >
        <TypingBadgeText text={active.label} />
      </span>
    );
  }

  // Custom Badges — solid real badge color and box (no dot, no transparent glass)
  return (
    <span
      key={active.key}
      style={{
        backgroundColor: active.color || "var(--primary)",
        color: active.textColor || "#ffffff",
      }}
      className="inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium shadow-sm transition-all duration-300"
    >
      <TypingBadgeText text={active.label} />
    </span>
  );
}

/**
 * Compact metadata line (Brand, Color, Category, Specification):
 * - Automatically flips vertically one-by-one (matching Product Page Buyer Protection / Chat style).
 * - Also allows smooth manual horizontal finger scrolling without ever blocking vertical page scroll.
 */
function RotatingCardMeta({
  items,
  style,
}: {
  items: string[];
  style?: CSSProperties;
}) {
  const [index, setIndex] = useState(0);
  const [manualScrollMode, setManualScrollMode] = useState(false);
  const resumeTimerRef = useRef<number | null>(null);
  const itemsKey = items.join("|");

  useEffect(() => {
    setIndex(0);
  }, [itemsKey]);

  useEffect(() => {
    if (items.length <= 1 || manualScrollMode) return;
    const id = window.setInterval(() => {
      setIndex((prev) => (prev + 1) % items.length);
    }, 8000);
    return () => window.clearInterval(id);
  }, [items.length, manualScrollMode]);

  useEffect(() => {
    return () => {
      if (resumeTimerRef.current !== null) {
        window.clearTimeout(resumeTimerRef.current);
      }
    };
  }, []);

  if (items.length === 0) return null;
  const current = items[index % items.length] ?? items[0];

  const activateManualScroll = () => {
    setManualScrollMode(true);
    if (resumeTimerRef.current !== null) {
      window.clearTimeout(resumeTimerRef.current);
    }
    resumeTimerRef.current = window.setTimeout(() => {
      setManualScrollMode(false);
    }, 8000);
  };

  // When the user touches/scrolls horizontally, reveal all metadata items in a
  // native horizontal scroll strip (touch-pan-x) that never stops page scrolling.
  if (manualScrollMode && items.length > 1) {
    return (
      <div
        onTouchStart={activateManualScroll}
        onScroll={activateManualScroll}
        className="w-full overflow-x-auto py-0.5 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        <div className="flex w-max items-center gap-2 whitespace-nowrap px-0.5 text-xs leading-snug text-muted-foreground sm:text-[13px]" style={style}>
          {items.map((item, idx) => (
            <span key={`${idx}-${item}`} className="inline-flex shrink-0 items-center gap-2">
              {idx > 0 ? <span aria-hidden="true" className="opacity-35">·</span> : null}
              <span>{item}</span>
            </span>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div
      onTouchStart={() => {
        if (items.length > 1) activateManualScroll();
      }}
      onWheel={(e) => {
        if (items.length > 1 && Math.abs(e.deltaX) > Math.abs(e.deltaY)) {
          activateManualScroll();
        }
      }}
      className="relative min-h-[20px] w-full overflow-x-auto overflow-y-hidden py-0.5 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
    >
      <AnimatePresence mode="wait" initial={false}>
        <motion.p
          key={`${index}-${current}`}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
          className="w-max min-w-full whitespace-nowrap px-0.5 text-xs leading-snug text-muted-foreground sm:text-[13px]"
          style={style}
        >
          {current}
        </motion.p>
      </AnimatePresence>
    </div>
  );
}

export const ModernProductCard = memo(function ModernProductCard({
  product,
  locale,
  imagePriority = false,
  showQuickView = true,
  showCompare = true,
  showAddToCart = true,
  showWishlist = true,
  showColorSwatches = false,
  showRating = true,
  showBadges = true,
  className,
}: ModernProductCardProps) {
  const t = useTranslations();
  const router = useRouter();
  const { currency, formatPrice } = useCurrency();
  // Actions only, so a cart change does not re-render every card on the page.
  const { addItem } = useCartActions();
  const { isInWishlist, addToWishlist, removeFromWishlist } = useWishlist();
  const {
    isComparing,
    toggle: toggleCompare,
    isFull: compareIsFull,
  } = useCompare();

  const [isAddingToCart, setIsAddingToCart] = useState(false);
  const [justAddedToCart, setJustAddedToCart] = useState(false);
  const [isTogglingWishlist, setIsTogglingWishlist] = useState(false);
  // Fixed consistent card ratio so horizontal cards never grow/shrink on scroll
  const now = useRenderNow();

  // Paid placements report impressions (≥50% visible for 1s, deduped per
  // session) and clicks. A no-op for organic cards.
  const cardRef = useRef<HTMLAnchorElement>(null);
  useSponsoredTracking(
    cardRef,
    product.sponsored ? product.sponsoredCampaignId : undefined,
  );

  const inWishlist = isInWishlist(product._id);
  const inCompare = isComparing(product.slug);
  // The merchant's quantity rule (lib/products/order-quantity-policy.ts). A
  // shelf below the minimum sells nothing, so the card reads it as sold out,
  // as the "In stock" filter does — asked of each variant, since two variants
  // never pool their units to reach a minimum.
  const quantityPolicy = resolveOrderQuantityPolicy(product);
  const isOutOfStock = !hasOrderableSelection(product);
  const primaryPreorder = getPrimaryPreorder(product, now);
  const preorderAvailable = Boolean(primaryPreorder);
  const isUnavailable = isOutOfStock && !preorderAvailable;
  // Sold by quote: the card prints no money at all — not the price, not a
  // compare-at, not a "% OFF" chip, since a discount off a price nobody is
  // shown is meaningless. The cart controls become a "Request a quote" cue
  // that follows the card's own link to the product page, where the request
  // form lives.
  const quoteOnly = isQuoteOnlyProduct(product);
  const minimumBadge = quoteOnly ? null : orderQuantityBadgeText(t, quantityPolicy);
  const priceLabel = quoteOnly
    ? t("product.priceOnRequest")
    : formatProductPrice(product, formatPrice);
  const compareAtLabel = quoteOnly
    ? null
    : formatProductCompareAtPrice(product, formatPrice);
  const priceRange = getProductPriceRange(product);
  const needsVariantSelection = productRequiresVariantSelection(product);
  const primaryMedia = getPrimaryProductMedia(product);
  const cartImage =
    primaryMedia?.type === "image"
      ? primaryMedia.url
      : primaryMedia?.thumbnailUrl || product.images[0];
  const onlyVariant = productOnlyVariant(product);
  const clickPreorderSettings = onlyVariant?.preorder?.enabled
    ? onlyVariant.preorder
    : product.preorder;
  const clickStock = getPurchasableQuantity(
    product,
    onlyVariant?.stock ?? product.stock,
  );
  const preorderPurchaseAvailable =
    isPreorderOpen(clickPreorderSettings, now) &&
    (clickPreorderSettings?.preorderOnly || clickStock <= 0);
  const preorderDateLabel = formatPreorderDate(
    primaryPreorder?.releaseDate,
    locale,
    now,
  );
  const preorderReserveLabel = getPreorderReserveLabel(primaryPreorder);
  const discountPercentage = quoteOnly
    ? 0
    : getProductDiscountPercentage(product);
  // Distance when the shopper gave a real point. No city fallback: the grid
  // only sets `distanceKm` under a location filter, and printing a city on
  // every card of an unfiltered grid would be noise on results nobody asked to
  // place.
  //
  // The number is the distance to the merchant's nearest collection point, not
  // to their registered address — see `lib/locations/vendor-distance.ts`.
  //
  // Three bands, because one rounding rule cannot serve the whole range:
  // under 1 km rounds to "0 km away", which reads as a bug rather than as
  // "very close"; and above 10 km a decimal ("12.4 km away") implies a
  // precision that a geocoded shop address does not have.
  const originLabel = (() => {
    if (typeof product.distanceKm !== "number") return "";
    if (product.distanceKm < 1) return t("location.veryClose");

    return t("location.kmAway", {
      km:
        product.distanceKm < 10
          ? Math.round(product.distanceKm * 10) / 10
          : Math.round(product.distanceKm),
    });
  })();
  const collectNearbyLabel = t.has("location.collectNearby")
    ? t("location.collectNearby")
    : "Collect nearby";
  // Drives the price treatment: only a real markdown earns the sale pill.
  const hasDiscount = discountPercentage > 0 && Boolean(compareAtLabel);
  const percentOffLabel = t.has("product.percentOff")
    ? t("product.percentOff", { percent: discountPercentage })
    : `${discountPercentage}% OFF`;
  const chooseOptionsLabel = t.has("product.chooseOptions")
    ? t("product.chooseOptions")
    : "Choose options";
  const preorderLabel = t.has("product.preorder")
    ? t("product.preorder")
    : "Pre-order";
  const preorderNowLabel = t.has("product.preorderNow")
    ? t("product.preorderNow")
    : "Pre-order now";

  // The layout's one shared modal. Null outside the provider (admin
  // previews) — the control then hides.
  const openQuickView = useQuickViewOpener() ?? undefined;
  // Quick view loads the full product (the card carries no picker data) and
  // its own code, so a control that opens it starts both when it is pointed
  // at or touched.
  const preloadQuickView = () => {
    preloadQuickViewModal();
    void preloadQuickViewProduct(product.slug);
  };
  const quickViewIntent = openQuickView
    ? {
        onMouseEnter: preloadQuickView,
        onFocus: preloadQuickView,
        onTouchStart: preloadQuickView,
      }
    : {};

  // Get color options for swatches
  const colorOption = findColorOption(product.options);
  const allColorValues = showColorSwatches ? colorOption?.values || [] : [];
  // A five-dot strip; the "+N" note (Visibility → Variant count) says how
  // many colours it could not fit, or how many more variants exist when
  // every colour is already shown.
  const colorValues = allColorValues.slice(0, 5);
  const colorOverflow = Math.max(0, allColorValues.length - colorValues.length);

  // The swatch the shopper clicked: the card shows that colour's picture and
  // names it, without leaving the page. Null until one is clicked.
  const [activeColorIndex, setActiveColorIndex] = useState<number | null>(null);
  const activeColor =
    activeColorIndex === null ? undefined : colorValues[activeColorIndex];
  // Cards arrive with each colour's picture resolved (storefront-product-cards);
  // a colour with none keeps the card's own picture.
  const activeColorImage = activeColor
    ? findColorVariantImage(product, activeColor)
    : null;

  // The Variant name element: the colour clicked, else the product's first
  // colour, whether or not the swatches are on the card (a surface that hides
  // swatches hides it too).
  const variantName = activeColor?.value ?? colorOption?.values?.[0]?.value;

  // ---- Configurator-driven layout (admin → Online store → Product card).
  // Element presence/order comes from the config groups; the legacy show*
  // props still gate on top so surfaces can suppress pieces contextually.
  const cardConfig = useProductCardConfig();
  const vis = cardConfig.visibility;
  const cardAction = cardConfig.action;
  const cardStyle = cardConfig.style;
  const cardBrands = useCardBrandDirectory();
  /**
   * Every control ON the card wears the Action button's radius — the hover
   * pills, the heart and compare toggles, the touch quick-add — so a merchant
   * who squares the button off does not find round pills beside it.
   */
  const buttonRadius = { borderRadius: cardStyle.cartRadius };
  const typography = cardStyle.typography;
  const orderedGroups = visibleProductCardGroups(cardConfig.groups);
  // A listing toolbar set to list view: picture beside the details, from lg.
  const listView = useListingView() === "list";
  const cartOn =
    showAddToCart && productCardElementOn(cardConfig.groups, "cart");
  const priceOn = productCardElementOn(cardConfig.groups, "price");
  const ratingOn =
    showRating &&
    productCardElementOn(cardConfig.groups, "rating") &&
    product.reviewCount > 0;
  const categoryName =
    typeof product.category === "object" ? product.category?.name : undefined;
  const sellerName = product.vendorId?.storeName;
  const cardBrand = resolveCardBrand(product.brand, cardBrands);
  const rotatingMetaItems = useMemo(() => {
    const seen = new Set<string>();
    const list: string[] = [];
    for (const raw of [variantName, categoryName, cardBrand?.name]) {
      const clean = typeof raw === "string" ? raw.trim() : "";
      if (clean && !seen.has(clean.toLowerCase())) {
        seen.add(clean.toLowerCase());
        list.push(clean);
      }
    }
    return list;
  }, [variantName, categoryName, cardBrand?.name]);
  const primaryMetaKey = useMemo(() => {
    for (const group of cardConfig.groups) {
      for (const item of group.items) {
        if (item.on && (item.key === "variant" || item.key === "category" || item.key === "brand")) {
          return item.key;
        }
      }
    }
    return "variant";
  }, [cardConfig.groups]);
  const soldCount = product.soldCount ?? 0;
  const variantTotal = product.variants?.length ?? 0;
  // Only count real additional color options, never total storage/size variant combinations
  const variantExtra = colorOverflow;
  // The hover-revealed add-to-cart stays only while no persistent ADD TO
  // CART button exists — with one, it would be a duplicate control on the
  // same card. A persistent View / Quick view button leaves it in place.
  // A quote-only card always shows its button rather than waiting for the
  // "Always show" style switch: the whole point of the card is to send the
  // shopper to the request form, and a hover-only cue leaves a phone with no
  // visible route to it.
  const persistentCart = cartOn && (vis.cartButtonAlways || quoteOnly);
  // The hover bar exists only where a pointer can hover. A phone never shows
  // it — the corner button stands in — yet rendering it there put fourteen
  // invisible elements per card into the HTML and into hydration: a fifth of
  // the home page's DOM. False on the server and while hydrating, so a
  // desktop adds the bars right after, well before a hover can reach one.
  const canHover = useMediaQuery("(hover: hover)");
  // "Second image" hover: the gallery's next picture after the primary.
  // Rendered only where a pointer can hover, so a phone never downloads it.
  // Not while a swatch's colour is on show: the gallery's next picture would
  // be a different colour.
  const secondImageUrl =
    cardStyle.previewHover === "second-image" && canHover && !activeColorImage
      ? getSecondProductImage(product)
      : null;
  // The swap starts once that picture has loaded: a hover over one still on
  // its way, or broken, keeps the primary instead of emptying the stage.
  const [loadedSecondImage, setLoadedSecondImage] = useState<string | null>(
    null,
  );
  const swapOnHover =
    secondImageUrl !== null && loadedSecondImage === secondImageUrl;
  // The picture on the stage: the clicked colour's, else the product's own.
  const stageMedia = activeColorImage
    ? { _id: `colour-${activeColorIndex}`, type: "image" as const, url: activeColorImage }
    : primaryMedia;
  const contained = cardStyle.previewFit === "contain";

  const handleAddToCart = useCallback(
    async (e: React.MouseEvent) => {
      e.preventDefault();
      e.stopPropagation();

      if (quoteOnly || isUnavailable || isAddingToCart) return;

      // Pick the first available variant directly (no Quick View popup needed)
      const chosenVariant =
        onlyVariant ??
        product.variants?.find(
          (v) =>
            v.isActive !== false &&
            getPurchasableQuantity(product, v.stock) >= quantityPolicy.minOrderQuantity,
        ) ??
        product.variants?.find(
          (v) => v.isActive !== false && isPreorderOpen(v.preorder ?? product.preorder, now),
        ) ??
        product.variants?.find((v) => v.isActive !== false) ??
        product.variants?.[0];

      // Capture tap origin before async call so fly-to-header launches from exact button center
      const originRect = (e.currentTarget as HTMLElement | null)?.getBoundingClientRect();

      // A product sold in a minimum or in packs goes in as its minimum — the
      // card has no stepper, and one unit would only be refused.
      const quantity = quantityPolicy.minOrderQuantity;
      const chosenPrice = chosenVariant?.price ?? priceRange.min;
      setIsAddingToCart(true);
      try {
        await addItem({
          productId: product._id,
          variantId: chosenVariant?._id,
          name: chosenVariant
            ? `${product.name} - ${chosenVariant.name}`
            : product.name,
          price: chosenPrice,
          image: cartImage,
          quantity,
        });
        trackAddToCart({
          currency: currency.code,
          value: chosenPrice * quantity,
          items: [
            {
              item_id: String(product._id),
              meta_id: metaContentId(product._id, chosenVariant?._id),
              item_name: product.name,
              item_variant: chosenVariant?._id,
              price: chosenPrice,
              quantity,
            },
          ],
        });
        // Trigger green checkmark + live fly-to-header cart animation
        setJustAddedToCart(true);
        if (originRect) {
          dispatchCartFlyEvent({
            startX: originRect.left + originRect.width / 2,
            startY: originRect.top + originRect.height / 2,
            imageUrl: cartImage,
          });
        }
        window.setTimeout(() => setJustAddedToCart(false), 1400);
        // Said in numbers when more than one went in, so a minimum never
        // lands in the bag unannounced.
        toast.success(quantity > 1 ? orderQuantityAddedText(t, quantity) : t("cart.itemAdded"));
      } catch (error) {
        toast.error(refusalMessage(error) ?? cartChangeErrorText(t, error, t("common.error")));
      } finally {
        setIsAddingToCart(false);
      }
    },
    [
      addItem,
      cartImage,
      currency.code,
      isAddingToCart,
      isUnavailable,
      quoteOnly,
      needsVariantSelection,
      openQuickView,
      onlyVariant,
      priceRange.min,
      product,
      quantityPolicy.minOrderQuantity,
      router,
      t,
    ],
  );

  const handleWishlistToggle = useCallback(
    async (e: React.MouseEvent) => {
      e.preventDefault();
      e.stopPropagation();

      if (isTogglingWishlist) return;

      setIsTogglingWishlist(true);
      try {
        // Asked at tap time rather than subscribed at render: fifty cards
        // subscribing to the session store made every builder preview frame
        // fetch the session, and a card only needs the answer here. Sign in
        // and come back to this listing — the tap didn't save the item, so
        // an empty wishlist page would be a dead end.
        const { data: session } = await getSession();
        if (!session?.user) {
          router.push(buildLoginUrl(locale, currentBrowserPath()));
          return;
        }
        if (inWishlist) {
          const success = await removeFromWishlist(product._id);
          if (success) {
            toast.success(t("wishlist.removed"));
          }
        } else {
          const success = await addToWishlist(product._id);
          if (success) {
            toast.success(t("wishlist.added"));
          }
        }
      } catch {
        toast.error(t("common.error"));
      } finally {
        setIsTogglingWishlist(false);
      }
    },
    [
      product._id,
      inWishlist,
      addToWishlist,
      removeFromWishlist,
      t,
      isTogglingWishlist,
      router,
      locale,
    ],
  );

  const handleQuickView = useCallback(
    (e: React.MouseEvent) => {
      e.preventDefault();
      e.stopPropagation();
      openQuickView?.(product);
    },
    [product, openQuickView],
  );

  // ---- Element renderers (order and grouping come from the configurator).
  // Docked rating: one star + score riding the price row (the card's shipped
  // look). The standalone flavor renders when price is absent; the full
  // five-star row when the merchant switched minimized off.
  const minimizedRating = (docked: boolean) =>
    ratingOn ? (
      <div
        className={cn(
          "shrink-0 items-center gap-1 text-sm text-muted-foreground",
          docked ? "hidden @min-[215px]:flex" : "flex px-0.5",
        )}
        title={`${product.rating.toFixed(1)} (${product.reviewCount} ${t("common.reviews").toLowerCase()})`}
      >
        <Star
          className={cn(
            "h-3.5 w-3.5",
            cardStyle.ratingColor
              ? "fill-current"
              : "fill-current text-(--store-rating,#a86500)",
          )}
          style={
            cardStyle.ratingColor ? { color: cardStyle.ratingColor } : undefined
          }
        />
        <span className="font-medium text-foreground">
          {product.rating.toFixed(1)}
        </span>
      </div>
    ) : null;

  // Where this ships from / preorder facts — the configurator's "delivery"
  // element.
  const hasOriginLine = Boolean(originLabel || product.collectNearby);
  const hasPreorderLine =
    preorderAvailable && Boolean(preorderDateLabel || preorderReserveLabel);
  const metaNodes = (
    <>
      {/* Where this ships from. Only rendered once the shopper has set a
          location — on an unfiltered grid it is noise on every card, but
          inside a location filter it is the reason the product is here. */}
      {hasOriginLine ? (
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-muted-foreground sm:text-xs">
          {originLabel ? (
            <span className="flex min-w-0 items-center gap-1">
              <MapPin className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span className="truncate">{originLabel}</span>
            </span>
          ) : null}
          {/* Deliberately a text line beside the distance rather than a fifth
              image pill: that stack already reaches four on hover and would
              collide with the action row on a phone-width card. It also reads
              as what it is — a fact about this seller, not a promotion. */}
          {product.collectNearby ? (
            <span className="flex items-center gap-1 font-medium text-status-on-positive">
              <Store className="h-3 w-3 shrink-0" aria-hidden="true" />
              {collectNearbyLabel}
            </span>
          ) : null}
        </div>
      ) : null}
      {/* Preorder Line */}
      {hasPreorderLine ? (
        <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-medium text-status-on-info sm:text-xs">
          {preorderDateLabel ? <span>Ships {preorderDateLabel}</span> : null}
          {preorderDateLabel && preorderReserveLabel ? (
            <span className="text-muted-foreground">/</span>
          ) : null}
          {preorderReserveLabel ? <span>{preorderReserveLabel}</span> : null}
        </div>
      ) : null}
    </>
  );

  const renderElement = (key: ProductCardElement): React.ReactNode => {
    switch (key) {
      case "preview": {
        const showNotchCart = cartOn && !quoteOnly && !isUnavailable;
        return (
          <div key={key} className="relative">
          <div
            onLoadCapture={(event) => {
              const target = event.target as HTMLImageElement | null;
              if (
                target &&
                target.tagName === "IMG" &&
                target.naturalWidth > 0 &&
                target.naturalHeight > 0
              ) {
                const raw = target.naturalWidth / target.naturalHeight;
                void raw;
              }
            }}
            className={cn(
              "storify-product-card-stage relative overflow-hidden border-0 outline-none ring-0",
              !cardStyle.previewBackground &&
                "bg-muted dark:bg-card",
            )}
            style={{
              ...cardPreviewStageCss(cardStyle),
              border: "none",
              outline: "none",
              borderRadius: Math.max(Number(cardStyle.previewRadius) || 0, 26),
            }}
          >
            {stageMedia ? (
              // A contained stage floats the product shot with air on every
              // side; a covered one bleeds it to the edges.
              <CardStageLayer
                contained={contained}
                padding={cardStyle.previewPadding}
                className={swapOnHover ? CARD_SWAP_OUT_CLASS : undefined}
              >
                <ProductCardMedia
                  media={stageMedia}
                  productName={product.name}
                  priority={imagePriority}
                  contain={contained}
                  hoverZoom={cardStyle.previewHover === "zoom"}
                />
              </CardStageLayer>
            ) : (
              <div className="flex h-full items-center justify-center text-muted-foreground">
                {t("common.noImage")}
              </div>
            )}

            {/* "Second image" hover effect: the next gallery shot takes the
                primary's place, in the same frame, while the primary fades
                out of it. */}
            {secondImageUrl ? (
              <CardStageLayer
                contained={contained}
                padding={cardStyle.previewPadding}
                className={swapOnHover ? CARD_SWAP_IN_CLASS : "opacity-0"}
              >
                <ProductCardMedia
                  media={{ _id: "second-image", type: "image", url: secondImageUrl }}
                  productName={product.name}
                  contain={contained}
                  hoverZoom={false}
                  decorative
                  onLoad={() => setLoadedSecondImage(secondImageUrl)}
                />
              </CardStageLayer>
            ) : null}

            {/* Top Left Badges — cycles one-by-one with glassy look for Featured, Pre-Order & Custom Badges */}
            {showBadges && (() => {
              const cycleList: CardCycleBadge[] = [];
              if (vis.discountChipOnImage && discountPercentage > 0) {
                cycleList.push({
                  key: "discount",
                  label: `-${discountPercentage}%`,
                  kind: "discount",
                });
              }
              if (preorderAvailable) {
                cycleList.push({
                  key: "preorder",
                  label: preorderLabel,
                  kind: "preorder",
                });
              }
              if (product.featured && !product.sponsored) {
                cycleList.push({
                  key: "featured",
                  label: t("common.featured"),
                  kind: "featured",
                });
              }
              if (Array.isArray(product.customBadges)) {
                for (const cb of product.customBadges) {
                  if (cb?.name) {
                    cycleList.push({
                      key: `custom-${cb.badgeId || cb.name}`,
                      label: cb.name,
                      kind: "custom",
                      color: cb.color,
                      textColor: cb.textColor,
                    });
                  }
                }
              }
              if (isUnavailable) {
                cycleList.push({
                  key: "oos",
                  label: t("common.outOfStock"),
                  kind: "outOfStock",
                });
              }
              if (!product.sponsored && cycleList.length === 0) return null;
              return (
                <div className="absolute left-3 top-3 z-10 flex flex-col items-start gap-1.5">
                  {product.sponsored && (
                    <span className="inline-flex items-center rounded-full bg-black/70 px-2.5 py-1 text-xs font-medium text-white shadow-sm backdrop-blur-sm">
                      {t.has("common.sponsored")
                        ? t("common.sponsored")
                        : "Sponsored"}
                    </span>
                  )}
                  <CyclingCardBadges badges={cycleList} />
                </div>
              );
            })()}

            {/* Wishlist Button - Top Right */}
            {showWishlist && (
              <button
                onClick={handleWishlistToggle}
                disabled={isTogglingWishlist}
                style={buttonRadius}
                className={cn(
                  "absolute right-2 top-2 z-10 flex h-8 w-8 items-center justify-center border-0 bg-transparent shadow-none transition-transform duration-200 active:scale-90 before:absolute before:-inset-1.5 before:content-[''] sm:right-2.5 sm:top-2.5",
                  inWishlist
                    ? "text-red-500"
                    : "text-neutral-900 dark:text-white",
                )}
                aria-label={
                  inWishlist
                    ? t("wishlist.removeFromWishlist")
                    : t("wishlist.addToWishlist")
                }
              >
                {isTogglingWishlist ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin sm:h-5 sm:w-5" />
                ) : (
                  <span className="relative inline-flex items-center justify-center">
                    <span
                      aria-hidden="true"
                      className="storify-heart-spark-left pointer-events-none absolute left-1/2 top-1/2 -ml-1 -mt-1 h-1.5 w-1.5 rounded-[2px] bg-current opacity-0"
                    />
                    <span
                      aria-hidden="true"
                      className="storify-heart-spark-right pointer-events-none absolute left-1/2 top-1/2 -ml-1 -mt-1 h-1.5 w-1.5 rounded-[2px] bg-current opacity-0"
                    />
                    <Heart
                      className={cn(
                        "storify-card-heart-icon h-4 w-4 transition-all sm:h-5 sm:w-5",
                        inWishlist && "fill-red-500 text-red-500",
                      )}
                    />
                  </span>
                )}
              </button>
            )}

            {/* Compact transparent Bottom-Right Cart Icon cleanly inside image (Storify v3.3.11) */}
            {showNotchCart && (
              <button
                type="button"
                onClick={handleAddToCart}
                disabled={isAddingToCart}
                aria-label={
                  preorderPurchaseAvailable
                    ? preorderNowLabel
                    : t("common.addToCart")
                }
                className={cn(
                  "absolute bottom-2 right-2 z-10 flex h-8 w-8 items-center justify-center rounded-full border-0 bg-transparent shadow-none transition-transform duration-200 before:absolute before:-inset-1.5 before:content-[''] active:scale-90 sm:bottom-2.5 sm:right-2.5",
                  justAddedToCart
                    ? "text-emerald-500"
                    : "text-neutral-900 dark:text-white",
                )}
              >
                {isAddingToCart ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : justAddedToCart ? (
                  <Check className="h-4 w-4" strokeWidth={2.8} />
                ) : (
                  <ShoppingCart className="storify-card-cart-icon h-[18px] w-[18px]" strokeWidth={2.1} />
                )}
              </button>
            )}
          </div>
          </div>
        );
      }

      case "swatch": {
        if (colorValues.length === 0) return null;
        return (
          <div key={key} className="flex items-center gap-1 px-0.5">
            {colorValues.map((v, index) => {
              const color = getSwatchColor(v.value, v.colorCode) || "#e5e7eb";
              const isLight =
                color === "#ffffff" ||
                color === "#fffdd0" ||
                color === "#fef3c7";
              const active = index === activeColorIndex;
              return (
                // A swatch shows its colour on this card; it does not open the
                // product, which the rest of the card does.
                <button
                  key={v._id}
                  type="button"
                  onClick={(event) => {
                    event.preventDefault();
                    event.stopPropagation();
                    setActiveColorIndex(active ? null : index);
                  }}
                  aria-label={v.value}
                  aria-pressed={active}
                  title={v.value}
                  className={cn(
                    "h-4 w-4 cursor-pointer rounded-full transition-transform hover:scale-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    isLight ? "border border-border" : "border-0",
                    // Marked inside its own edge, so the picked dot stays the
                    // size of the others: a dark band with a light hairline
                    // inside it, which reads on dark and light colours alike.
                    active &&
                      "shadow-[inset_0_0_0_2px_var(--foreground),inset_0_0_0_3px_var(--background)]",
                  )}
                  style={{ backgroundColor: color }}
                />
              );
            })}
            {vis.variantCount && variantExtra > 0 && (
              <span className="ps-0.5 text-xs font-semibold text-sky-600">
                +{variantExtra}
              </span>
            )}
          </div>
        );
      }

      case "brand":
        if (primaryMetaKey !== "brand") return null;
        return rotatingMetaItems.length > 0 ? (
          <RotatingCardMeta
            key={key}
            items={rotatingMetaItems}
            style={cardTypographyCss(typography.brand)}
          />
        ) : null;

      case "seller":
        if (!sellerName) return null;
        return (
          <p
            key={key}
            className="truncate px-0.5 text-xs font-semibold text-foreground"
            style={cardTypographyCss(typography.seller)}
          >
            {sellerName}
          </p>
        );

      case "name":
        return (
          <div key={key} className="space-y-1 px-0.5">
            {/* Product Name. Two lines max so long model names keep their
                useful distinguishing text without making the card overly
                tall. */}
            <h3
              className="line-clamp-2 text-[13px] font-semibold leading-tight text-foreground transition-colors group-hover:text-primary group-focus-within:text-primary sm:text-sm"
              style={cardTypographyCss(typography.product)}
            >
              {product.name}
            </h3>
          </div>
        );

      case "variant":
        if (primaryMetaKey !== "variant") return null;
        return rotatingMetaItems.length > 0 ? (
          <RotatingCardMeta
            key={key}
            items={rotatingMetaItems}
            style={cardTypographyCss(typography.variant)}
          />
        ) : null;

      case "category":
        if (primaryMetaKey !== "category") return null;
        return rotatingMetaItems.length > 0 ? (
          <RotatingCardMeta
            key={key}
            items={rotatingMetaItems}
            style={cardTypographyCss(typography.category)}
          />
        ) : null;

      case "price":
        /* Price & Rating Row. Carries the @container so the docked rating can
           size off the real card width — grids and carousels give the card
           anywhere from ~170px to ~310px, which no viewport breakpoint tracks
           reliably. */
        return (
          <div
            key={key}
            className="@container flex items-center justify-between gap-2 px-0.5 pt-2.5"
          >
            <div className="flex min-w-0 flex-nowrap items-baseline gap-x-1.5 overflow-hidden">
              <span
                className={cn(
                  "shrink-0 whitespace-nowrap text-[clamp(11px,3.1vw,14px)] font-bold leading-none tabular-nums",
                  hasDiscount && cardStyle.pricePill
                    ? "inline-flex items-center rounded-[6px] border border-store-sale px-1.5 py-0.5 font-semibold text-store-sale-text sm:border-2 sm:px-2"
                    : "text-foreground",
                )}
                style={cardTypographyCss(typography.price)}
              >
                {priceLabel}
              </span>
              {hasDiscount && compareAtLabel && (
                <span
                  className="truncate whitespace-nowrap text-[clamp(11px,3.1vw,14px)] font-medium leading-none text-muted-foreground line-through tabular-nums"
                  style={cardTypographyCss(typography.discounted)}
                >
                  {compareAtLabel}
                </span>
              )}
              {vis.discountChip && discountPercentage > 0 && (
                <span
                  className={cn(
                    "whitespace-nowrap rounded-full px-2 py-0.5 text-[10px] font-bold",
                    !cardStyle.discountChipBackground &&
                      "bg-store-sale-surface",
                    !cardStyle.discountChipColor &&
                      "text-store-on-sale-surface",
                  )}
                  style={cardDiscountChipCss(cardStyle)}
                >
                  {percentOffLabel}
                </span>
              )}
              {/* "Min. 6": the quick add puts the minimum in the bag, so the
                  card says so first. Nothing for single units or a quote. */}
              {minimumBadge ? (
                <span className="whitespace-nowrap text-[11px] text-muted-foreground sm:text-xs">
                  {minimumBadge}
                </span>
              ) : null}
            </div>
            {vis.ratingMinimized ? minimizedRating(true) : null}
          </div>
        );

      case "rating": {
        if (!ratingOn) return null;
        if (vis.ratingMinimized) {
          // Docked into the price row; standalone only when price is absent.
          return priceOn ? null : <div key={key}>{minimizedRating(false)}</div>;
        }
        const ratio = Math.max(0, Math.min(1, product.rating / 5));
        return (
          <div
            key={key}
            className="flex items-center gap-1.5 px-0.5 text-xs text-muted-foreground"
            title={`${product.rating.toFixed(1)} (${product.reviewCount} ${t("common.reviews").toLowerCase()})`}
          >
            <span className="relative inline-flex" aria-hidden="true">
              <span className="flex">
                {Array.from({ length: 5 }, (_, index) => (
                  <Star
                    key={index}
                    className="h-3.5 w-3.5 fill-muted text-muted-foreground/40"
                  />
                ))}
              </span>
              {/* Fractional fill: a clipped filled copy over the gray row. */}
              <span
                className="absolute inset-y-0 left-0 flex overflow-hidden"
                style={{ width: `${ratio * 100}%` }}
              >
                {Array.from({ length: 5 }, (_, index) => (
                  <Star
                    key={index}
                    className={cn(
                      "h-3.5 w-3.5 shrink-0",
                      cardStyle.ratingColor
                        ? "fill-current"
                        : "fill-current text-(--store-rating,#a86500)",
                    )}
                    style={
                      cardStyle.ratingColor
                        ? { color: cardStyle.ratingColor }
                        : undefined
                    }
                  />
                ))}
              </span>
            </span>
            {vis.ratingCount && <span>({product.reviewCount})</span>}
            {vis.itemSold && soldCount > 0 && (
              <span className="border-s border-border ps-2">
                {t.has("product.itemsSold")
                  ? t("product.itemsSold", { count: soldCount })
                  : `${soldCount} sold`}
              </span>
            )}
          </div>
        );
      }

      case "delivery": {
        if (!hasOriginLine && !hasPreorderLine) return null;
        return (
          <div key={key} className="space-y-1 px-0.5">
            {metaNodes}
          </div>
        );
      }

      case "stock":
        // Storify v3.4.1: Out of Stock is shown strictly as the black image badge (no dot), never below the card.
        return null;

      case "cart": {
        // The persistent button row; the hover/touch controls on the preview
        // stage cover the default (cartButtonAlways off) arrangement.
        if (!persistentCart) return null;
        const buttonClass = cn(
          "flex h-10 w-full items-center justify-center gap-1.5 text-xs font-semibold transition-colors",
          cardStyle.cartVariant === "outline"
            ? "text-foreground group-hover:border-foreground/25"
            : cn(
                !cardStyle.cartBackground &&
                  "bg-store-secondary text-store-on-secondary hover:bg-store-secondary/90",

              ),
        );
        const buttonStyle = cardButtonCss(cardStyle);
        const customLabel = cardAction.label.trim();

        // Quote-only overrides every configured card action: "Add to cart"
        // cannot work, and "View"/"Quick view" would bury the one thing the
        // shopper can actually do. A styled span, not a control — the card is
        // already a link to the product page, where the form is.
        if (quoteOnly) {
          // Storify v3.4.1: Hide Request a Quote text/button on home product cards; keep it on the Product page only.
          return null;
        }

        if (cardAction.cart === "view") {
          // The whole card is the link, so the View affordance is a styled
          // span, not a nested control.
          return (
            <span key={key} className={buttonClass} style={buttonStyle}>
              {customLabel || t("common.view")}
            </span>
          );
        }

        if (cardAction.cart === "quick-view") {
          return (
            <button
              key={key}
              type="button"
              onClick={openQuickView ? handleQuickView : undefined}
              {...quickViewIntent}
              className={buttonClass}
              style={buttonStyle}
            >
              <span className="min-w-0 truncate whitespace-nowrap">
                {customLabel || t("product.quickView")}
              </span>
            </button>
          );
        }

        return (
          <button
            key={key}
            type="button"
            onClick={handleAddToCart}
            {...(needsVariantSelection ? quickViewIntent : {})}
            disabled={isAddingToCart || isUnavailable}
            className={cn(
              buttonClass,
              isUnavailable && "cursor-not-allowed opacity-50",
            )}
            style={buttonStyle}
          >
            {isAddingToCart ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : null}
            <span className="min-w-0 truncate whitespace-nowrap">
              {needsVariantSelection
                ? chooseOptionsLabel
                : preorderPurchaseAvailable
                  ? preorderNowLabel
                  : customLabel || t("common.addToCart")}
            </span>
          </button>
        );
      }

      default:
        return null;
    }
  };

  const groupNodes = orderedGroups.flatMap((keys, index) => {
    const children = keys
      .map((elementKey) => renderElement(elementKey))
      .filter(Boolean);
    // A group whose elements all declined to render (e.g. only "stock"
    // while in stock) must not leave an empty box adding a double gap.
    if (children.length === 0) return [];
    // A closing group holding only the action button pins to the bottom
    // edge when a host stretches the card, so a shelf row's buttons
    // line up whatever the copy above them did.
    const pinned =
      index === orderedGroups.length - 1 &&
      keys.length === 1 &&
      keys[0] === "cart";
    return [
      {
        media: keys.includes("preview"),
        node: (
          <div
            key={index}
            className={cn(
              "flex flex-col",
              // In list view the action button sits under the details,
              // not pinned to the foot of a stretched card.
              pinned && !listView && "mt-auto",
            )}
            style={{ gap: cardStyle.itemGap }}
          >
            {children}
          </div>
        ),
      },
    ];
  });

  return (
    <Link
      ref={cardRef}
      href={`/products/${product.slug}`}
      // Paid placements are marked for crawlers, per Google's guidance on
      // sponsored links.
      rel={product.sponsored ? "sponsored" : undefined}
      data-has-bg={cardStyle.cardBackground ? "true" : undefined}
      className={cn(
        "storify-product-card group flex flex-col self-start transition-transform active:scale-[0.98] [@media(hover:hover)]:active:scale-100",
        // A list row: a rule under it, the last one without (the grid's gap
        // is 20px in list view, so the rule sits mid-way between rows).
        listView &&
          "lg:border-b lg:border-border/70 lg:pb-5 lg:last:border-b-0 lg:last:pb-0",
        className,
      )}
      style={{ gap: cardStyle.groupGap, ...cardChromeCss(cardStyle), border: "none", outline: "none", borderRadius: Math.max(Number(cardStyle.cardRadius) || 0, 28) }}
    >
      {listView ? (
        // List view: the group holding the picture becomes a fixed column
        // (36 = 144px, `LISTING_LIST_IMAGE_WIDTH`) and every other group
        // stacks beside it. Below lg the two columns stack again, which is
        // the grid card exactly.
        <div
          className="flex flex-col lg:flex-row lg:items-start lg:gap-5"
          style={{ rowGap: cardStyle.groupGap }}
        >
          <div
            className="flex flex-col lg:w-36 lg:shrink-0"
            style={{ gap: cardStyle.groupGap }}
          >
            {groupNodes.filter((group) => group.media).map((group) => group.node)}
          </div>
          <div
            className="flex min-w-0 flex-1 flex-col"
            style={{ gap: cardStyle.groupGap }}
          >
            {groupNodes.filter((group) => !group.media).map((group) => group.node)}
          </div>
        </div>
      ) : (
        groupNodes.map((group) => group.node)
      )}
    </Link>
  );
});

// ============================================
// Skeleton Loader
// ============================================

export function ModernProductCardSkeleton({
  className,
}: {
  className?: string;
}) {
  // Mirror the stage the loaded card will take, so the swap from skeleton
  // to card doesn't reshape the grid.
  const { style } = useProductCardConfig();
  const stage = cardPreviewStageCss(style);
  const listView = useListingView() === "list";
  return (
    <div
      className={cn(
        "self-start space-y-3",
        // List view mirrors the row: picture in the 144px column, details
        // beside it, the same rule under it. Without this the stage took the
        // row's full width and drew one huge square. Below lg it stacks,
        // like the card.
        listView &&
          "lg:flex lg:items-start lg:gap-5 lg:space-y-0 lg:border-b lg:border-border/70 lg:pb-5 lg:last:border-b-0 lg:last:pb-0",
        className,
      )}
    >
      <Skeleton style={stage} className={cn(listView && "lg:w-36 lg:shrink-0")} />
      <div className={cn("space-y-1.5 px-0.5", listView && "lg:min-w-0 lg:flex-1 lg:max-w-md")}>
        <div className="flex gap-1">
          <Skeleton className="h-4 w-4 rounded-full" />
          <Skeleton className="h-4 w-4 rounded-full" />
          <Skeleton className="h-4 w-4 rounded-full" />
          <Skeleton className="h-4 w-4 rounded-full" />
        </div>
        <div className="space-y-1">
          <Skeleton className="h-3.5 w-full" />
          <Skeleton className="h-3.5 w-3/5" />
        </div>
        <Skeleton className="h-3 w-1/3" />
        <div className="flex items-center justify-between pt-1">
          <Skeleton className="h-5 w-16" />
          <Skeleton className="h-4 w-16" />
        </div>
      </div>
    </div>
  );
}
