"use client";

import { useMemo, useRef, useState, type TouchEvent } from "react";
import dynamic from "next/dynamic";
import { AppImage } from "@/components/ui/app-image";
import { cn } from "@/lib/utils";
import { isColorOptionName } from "@/lib/products/color-swatch";
import {
  HeaderBreadcrumbSync,
  useHeaderAmbientColor,
  type HeaderBreadcrumbItem,
} from "@/components/store/header-breadcrumb-bridge";
import { AnimatedCartIcon } from "@/components/products/animated-cart-action";
import { dispatchCartFlyEvent } from "@/components/layout/cart-fly-animator";
import { OptionValueSelector } from "./option-value-selector";
import {
  isSizeOptionName,
  normalizeOptionLabel,
  useProductPurchase,
} from "./product-purchase";
import {
  PurchasePriceRow,
  QuantityStepper,
  QuoteButton,
} from "./product-purchase-rows";
import {
  RotatingInfoLine,
  SwipeToBuyControl,
} from "./product-mobile-bottom-bar";

const ProductBlurZoomViewer = dynamic(
  () =>
    import("./product-blur-zoom-viewer").then(
      (mod) => mod.ProductBlurZoomViewer,
    ),
  { ssr: false },
);

export interface WorthifiedProductHeroProps {
  descriptionSummary: string;
  eyebrow?: string;
  brandLabel: string;
  category?: { name: string; slug: string; image?: string };
  brand?: { name: string; slug: string; logo?: string };
  vendorName?: string;
  vendorSlug?: string;
  vendorLogo?: string;
  protectionRow?: boolean;
  headerTrail: HeaderBreadcrumbItem[];
}

type ActionPhase = "idle" | "loading" | "done";

/**
 * Meta / Instagram-style 5-dot sliding carousel indicator:
 * - Always renders up to 5 dots centered around the active image.
 * - Symmetrical sizing: outer 2 smallest (4px), inner 2 medium (6px), center/active largest (8px).
 */
function InstagramFiveDots({
  total,
  activeIndex,
  onSelect,
}: {
  total: number;
  activeIndex: number;
  onSelect: (index: number) => void;
}) {
  if (total <= 1) return null;

  const maxVisible = Math.min(5, total);
  let start = 0;
  if (total > 5) {
    start = Math.max(0, Math.min(activeIndex - 2, total - 5));
  }
  const indices = Array.from({ length: maxVisible }, (_, i) => start + i);

  return (
    <div
      role="tablist"
      aria-label="Gallery images"
      className="mt-3.5 flex items-center justify-center gap-1.5"
    >
      {indices.map((idx) => {
        const dist = Math.abs(idx - activeIndex);
        const isActive = dist === 0;
        const sizeClass =
          dist === 0
            ? "h-2 w-2 bg-foreground"
            : dist === 1
              ? "h-1.5 w-1.5 bg-foreground/40 hover:bg-foreground/65"
              : "h-1 w-1 bg-foreground/22 hover:bg-foreground/45";
        return (
          <button
            key={idx}
            type="button"
            role="tab"
            aria-selected={isActive}
            aria-label={`Image ${idx + 1} of ${total}`}
            onClick={() => onSelect(idx)}
            className={cn(
              "rounded-full transition-all duration-300 ease-out",
              sizeClass,
            )}
          />
        );
      })}
    </div>
  );
}

export function WorthifiedProductHero({
  descriptionSummary,
  category,
  brand,
  vendorName,
  vendorSlug,
  vendorLogo,
  headerTrail,
}: WorthifiedProductHeroProps) {
  const {
    product,
    detail,
    t,
    tf,
    formatDisplayPrice,
    selectedImage,
    setSelectedImage,
    quantity,
    selectedOptions,
    selectOptionValue,
    unansweredOptions,
    variantChoicePrompt,
    quoteOnly,
    displayedPrice,
    preorderPurchase,
    preorderDateLabel,
    preorderRemaining,
    preorderTerms,
    quantityHint,
    quantityNoticeText,
    cartButtonText,
    buyButtonText,
    purchaseShut,
    handleAddToCart,
    handleBuyNow,
    setIsSizeGuideOpen,
  } = useProductPurchase();

  const { visibility: vis } = detail;
  const ambientColor = useHeaderAmbientColor();
  const liveAccentColor = ambientColor
    ? `rgb(${ambientColor.primaryRgb})`
    : undefined;

  const [isFullscreenOpen, setIsFullscreenOpen] = useState(false);
  const [isSwitching, setIsSwitching] = useState(false);
  const [cartStatus, setCartStatus] = useState<ActionPhase>("idle");
  const [buyStatus, setBuyStatus] = useState<ActionPhase>("idle");
  const addBtnRef = useRef<HTMLButtonElement | null>(null);
  const touchStartXRef = useRef<number | null>(null);

  const media = useMemo(
    () => (Array.isArray(product.media) ? product.media : []),
    [product.media],
  );
  const safeIndex = Math.min(
    Math.max(0, selectedImage),
    Math.max(0, media.length - 1),
  );
  const activeMedia = media[safeIndex];
  const canNavigate = media.length > 1;

  // Color first, then Size, then remaining options — old inline transparent look
  const optionEntries = useMemo(() => {
    const opts = Array.isArray(product.options) ? product.options : [];
    return opts
      .map((opt, idx) => ({
        opt,
        idx,
        rank: isColorOptionName(opt.name)
          ? 0
          : isSizeOptionName(opt.name)
            ? 1
            : 2,
      }))
      .sort((a, b) => a.rank - b.rank || a.idx - b.idx);
  }, [product.options]);

  const selectImageWithFade = (nextIdx: number) => {
    if (nextIdx === safeIndex || media.length === 0) return;
    setIsSwitching(true);
    window.setTimeout(() => {
      setSelectedImage(nextIdx);
      window.setTimeout(() => setIsSwitching(false), 55);
    }, 95);
  };

  const goPrev = () => {
    if (!canNavigate) return;
    selectImageWithFade((safeIndex - 1 + media.length) % media.length);
  };

  const goNext = () => {
    if (!canNavigate) return;
    selectImageWithFade((safeIndex + 1) % media.length);
  };

  const handleTouchStart = (e: TouchEvent<HTMLDivElement>) => {
    touchStartXRef.current = e.touches[0]?.clientX ?? null;
  };

  const handleTouchEnd = (e: TouchEvent<HTMLDivElement>) => {
    const startX = touchStartXRef.current;
    touchStartXRef.current = null;
    if (startX === null || !canNavigate) return;
    const endX = e.changedTouches[0]?.clientX ?? startX;
    const dx = endX - startX;
    if (Math.abs(dx) > 36) {
      if (dx < 0) goNext();
      else goPrev();
    }
  };

  const triggerAnimatedAddToCart = async () => {
    if (purchaseShut || cartStatus !== "idle") return;
    setCartStatus("loading");
    try {
      const rect = addBtnRef.current?.getBoundingClientRect();
      if (rect) {
        dispatchCartFlyEvent({
          startX: rect.left + rect.width / 2,
          startY: rect.top + rect.height / 2,
          imageUrl:
            activeMedia?.type === "image"
              ? activeMedia.url
              : activeMedia?.thumbnailUrl || product.previewImage,
        });
      }
      await handleAddToCart();
      setCartStatus("done");
      window.setTimeout(() => setCartStatus("idle"), 1400);
    } catch {
      setCartStatus("idle");
    }
  };

  const triggerSwipeBuyNow = async () => {
    if (purchaseShut || buyStatus !== "idle") return;
    setBuyStatus("loading");
    try {
      await handleBuyNow();
      setBuyStatus("done");
      window.setTimeout(() => setBuyStatus("idle"), 1600);
    } catch {
      setBuyStatus("idle");
    }
  };

  const swipeLabel = preorderPurchase
    ? tf("product.swipeToPreorder", "Swipe to Pre-Order")
    : tf("product.swipeToBuyNow", "Swipe to Buy Now");

  return (
    <>
      <HeaderBreadcrumbSync
        trail={headerTrail}
        productContext={{
          categoryName: category?.name,
          categorySlug: category?.slug,
          categoryLogo: category?.image,
          brandName: brand?.name,
          brandSlug: brand?.slug,
          brandLogo: brand?.logo,
          vendorName,
          vendorSlug,
          vendorLogo,
        }}
      />

      {/* HERO 2-Column Stage + Configurator (Zero breadcrumb, zero floating quickbar) */}
      <section className="grid grid-cols-1 items-start gap-6 pb-4 pt-1 lg:grid-cols-[1.08fr_0.92fr] lg:gap-12 xl:gap-16 lg:pb-8">
        {/* LEFT: Clean Black/White Square Photo Box (Zero inner buttons/arrows) + Instagram 5-Dot Indicator */}
        <div className="lg:sticky lg:top-[84px]">
          <div
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTouchEnd}
            className="relative isolate grid aspect-square w-full place-items-center overflow-hidden rounded-[28px] border border-black/[0.06] bg-white shadow-[0_8px_30px_rgba(0,0,0,0.045)] transition-colors duration-300 dark:border-white/[0.08] dark:bg-zinc-950 sm:rounded-[34px] lg:rounded-[40px]"
          >
            <button
              type="button"
              onClick={() => setIsFullscreenOpen(true)}
              aria-label={tf("product.gallery.zoom", "View fullscreen")}
              className="relative grid h-full w-full cursor-zoom-in place-items-center focus:outline-none"
            >
              {activeMedia?.url ? (
                <AppImage
                  src={
                    activeMedia.type === "video" ||
                    activeMedia.type === "external_video"
                      ? activeMedia.thumbnailUrl || activeMedia.url
                      : activeMedia.url
                  }
                  alt={activeMedia.alt || product.name}
                  fill
                  priority
                  sizes="(max-width: 1024px) 100vw, 54vw"
                  className={cn(
                    "h-full w-full object-cover transition-all duration-300 ease-out",
                    isSwitching
                      ? "scale-[0.97] opacity-20"
                      : "scale-100 opacity-100",
                  )}
                />
              ) : (
                <span className="text-sm text-muted-foreground">
                  {tf("product.gallery.noImage", "No image")}
                </span>
              )}
            </button>
          </div>

          {/* Centered Meta / Instagram-style 5-dot sliding indicator */}
          <InstagramFiveDots
            total={media.length}
            activeIndex={safeIndex}
            onSelect={selectImageWithFade}
          />
        </div>

        {/* RIGHT: Product Configurator */}
        <div className="px-0.5 pt-1">
          {/* Product Title */}
          <h1 className="mb-3 mt-0 text-[clamp(30px,4.8vw,60px)] font-extrabold leading-[0.96] tracking-[-0.055em] text-foreground">
            {product.name}
          </h1>

          {/* Short Description (kept right below product title) */}
          {descriptionSummary ? (
            <p className="m-0 max-w-[460px] text-[clamp(14px,1.2vw,16px)] leading-[1.55] text-muted-foreground">
              {descriptionSummary}
            </p>
          ) : null}

          {/* Old Pricing Row (separate % OFF chip + live pulsing In Stock / Pre-order badge) */}
          <div className="my-5">
            <PurchasePriceRow />
          </div>

          {/* Old Transparent Inline Specification / Variant Selection (starts inline beside Color/Label) */}
          {optionEntries.length > 0 ? (
            <div className="space-y-3">
              {optionEntries.map(({ opt, idx }) => (
                <div
                  key={opt.name}
                  className="flex flex-wrap items-center gap-x-4 gap-y-2.5 bg-transparent py-1"
                >
                  <div className="flex items-center gap-2.5">
                    <span className="text-sm font-semibold text-foreground">
                      {normalizeOptionLabel(opt.name)}
                    </span>
                    {isSizeOptionName(opt.name) ? (
                      <button
                        type="button"
                        className="text-xs font-medium text-store-link underline-offset-2 hover:underline"
                        onClick={() => setIsSizeGuideOpen(true)}
                      >
                        {t("product.sizeGuide")}
                      </button>
                    ) : null}
                  </div>
                  <OptionValueSelector
                    size="sm"
                    option={opt}
                    selectedValue={selectedOptions[idx]}
                    onSelect={(value) => selectOptionValue(idx, value)}
                    resolveColor={(v) => v.colorCode ?? null}
                  />
                </div>
              ))}
              {variantChoicePrompt ? (
                <p
                  role="status"
                  className={cn(
                    "text-sm font-medium",
                    unansweredOptions.length > 0
                      ? "text-muted-foreground"
                      : "text-status-on-warning",
                  )}
                >
                  {variantChoicePrompt}
                </p>
              ) : null}
            </div>
          ) : null}

          {/* Separate One-by-One Animated Add to Cart + Rounded Swipe to Buy Now (Always Open, No Collapse/Expand) */}
          <div className="mt-5 space-y-3">
            {quoteOnly ? (
              <QuoteButton className="h-[52px] w-full rounded-full text-sm font-bold shadow-sm" />
            ) : (
              <>
                {/* Row 1: Quantity Stepper + Animated Add to Cart (always open) */}
                <div className="flex items-center gap-2.5">
                  {vis.quantity ? <QuantityStepper /> : null}
                  <button
                    ref={addBtnRef}
                    type="button"
                    onClick={() => void triggerAnimatedAddToCart()}
                    disabled={purchaseShut || cartStatus !== "idle"}
                    className={cn(
                      "relative flex h-[52px] min-w-0 flex-1 items-center justify-center gap-2 overflow-hidden rounded-full px-5 text-[13.5px] font-bold tracking-tight transition-all duration-200 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-55",
                      cartStatus === "done"
                        ? "border border-emerald-400/50 bg-emerald-500 text-white shadow-[0_6px_22px_rgba(16,185,129,0.35)]"
                        : "border border-border/55 bg-foreground text-background shadow-[0_8px_24px_rgba(0,0,0,0.14)] hover:opacity-92 dark:border-white/15",
                    )}
                  >
                    <AnimatedCartIcon
                      state={
                        cartStatus === "loading"
                          ? "adding"
                          : cartStatus === "done"
                            ? "added"
                            : "idle"
                      }
                      className={
                        cartStatus === "done" ? "text-white" : "text-background"
                      }
                      iconClassName="h-[18px] w-[18px]"
                    />
                    <span className="truncate whitespace-nowrap">
                      {cartStatus === "loading"
                        ? tf("common.addingToCart", "Adding to cart")
                        : cartStatus === "done"
                          ? tf("common.addedToCart", "Added to cart!")
                          : `${cartButtonText} · ${formatDisplayPrice(displayedPrice * quantity)}`}
                    </span>
                  </button>
                </div>

                {/* Row 2: Old Rounded Swipe to Buy Now (separate, always open) */}
                <div className="flex w-full items-center">
                  <SwipeToBuyControl
                    label={swipeLabel || buyButtonText}
                    disabled={purchaseShut}
                    status={buyStatus}
                    isPreorder={preorderPurchase}
                    accentColor={liveAccentColor}
                    onConfirm={triggerSwipeBuyNow}
                  />
                </div>
              </>
            )}

            {quantityHint ? (
              <p className="text-xs text-muted-foreground">{quantityHint}</p>
            ) : null}
            {quantityNoticeText ? (
              <p
                role="status"
                className="text-xs font-medium text-status-on-warning"
              >
                {quantityNoticeText}
              </p>
            ) : null}

            {preorderPurchase ? (
              <div className="rounded-2xl border border-blue-500/20 bg-blue-500/5 px-3.5 py-2.5 text-xs text-blue-700 dark:text-blue-300">
                <div className="flex flex-wrap items-center justify-between gap-2 font-semibold">
                  <span>
                    {preorderDateLabel
                      ? tf("product.preorderShips", "Expected ship date: {date}", {
                          date: preorderDateLabel,
                        })
                      : tf("product.preorderShipsSoon", "Expected to ship soon")}
                  </span>
                  {Number.isFinite(preorderRemaining) ? (
                    <span>{Math.max(0, preorderRemaining)} spots left</span>
                  ) : null}
                </div>
                {preorderTerms.dueLater > 0 ? (
                  <div className="mt-1 text-[11px] opacity-85">
                    Due today: {formatDisplayPrice(preorderTerms.dueNow)} · Due
                    before shipping: {formatDisplayPrice(preorderTerms.dueLater)}
                  </div>
                ) : null}
              </div>
            ) : null}
          </div>

          {/* Old One-by-One Rotating Buyer Protection / Points / Ask Ticker */}
          <div className="mt-4">
            <RotatingInfoLine
              amount={displayedPrice * quantity}
              preorderPurchase={preorderPurchase}
            />
          </div>
        </div>
      </section>

      {/* Fullscreen Zoom Viewer */}
      <ProductBlurZoomViewer
        open={isFullscreenOpen}
        onClose={() => setIsFullscreenOpen(false)}
        media={media}
        productName={product.name}
        selectedIndex={safeIndex}
        onSelect={setSelectedImage}
        autoZoomEnabled={true}
      />
    </>
  );
}
