"use client";

import { useEffect, useMemo, useRef, useState, type TouchEvent } from "react";
import dynamic from "next/dynamic";
import Link from "@/components/language/link";
import { AppImage } from "@/components/ui/app-image";
import { AnimatedPrice } from "@/components/ui/animated-price";
import { cn } from "@/lib/utils";
import { isColorOptionName, getSwatchColor } from "@/lib/products/color-swatch";
import { productTracksStock } from "@/lib/products/stock-policy";
import { HeaderBreadcrumbSync, type HeaderBreadcrumbItem } from "@/components/store/header-breadcrumb-bridge";
import {
  isSizeOptionName,
  normalizeOptionLabel,
  useProductPurchase,
} from "./product-purchase";
import { QuoteButton, QuotePrice } from "./product-purchase-rows";

const ProductBlurZoomViewer = dynamic(
  () =>
    import("./product-blur-zoom-viewer").then(
      (mod) => mod.ProductBlurZoomViewer,
    ),
  { ssr: false },
);

const PreorderWaitlistForm = dynamic(
  () =>
    import("./preorder-waitlist-form").then(
      (mod) => mod.PreorderWaitlistForm,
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

function isDarkFinishName(label?: string): boolean {
  if (!label) return false;
  const s = label.toLowerCase();
  return (
    s.includes("black") ||
    s.includes("graphite") ||
    s.includes("charcoal") ||
    s.includes("obsidian") ||
    s.includes("midnight") ||
    s.includes("dark") ||
    s.includes("onyx") ||
    s.includes("slate")
  );
}

export function WorthifiedProductHero({
  descriptionSummary,
  eyebrow,
  brandLabel,
  category,
  brand,
  vendorName,
  vendorSlug,
  vendorLogo,
  protectionRow = false,
  headerTrail,
}: WorthifiedProductHeroProps) {
  const {
    product,
    locale,
    fulfillment,
    t,
    tf,
    formatDisplayPrice,
    signedInEmail,
    selectedImage,
    setSelectedImage,
    quantity,
    setQuantity,
    selectedOptions,
    selectOptionValue,
    selectedVariant,
    unansweredOptions,
    variantChoicePrompt,
    quoteOnly,
    displayedPrice,
    displayedComparePrice,
    discountPercentage,
    currentStock,
    availableStock,
    preorderPurchase,
    preorderFull,
    preorderRemaining,
    preorderDateLabel,
    preorderTerms,
    quantityMin,
    quantityStep,
    quantityMax,
    quantityHint,
    quantityNoticeText,
    minimumOutOfReach,
    quantityUnavailableText,
    cartButtonText,
    buyButtonText,
    purchaseShut,
    isAddingToCart,
    handleAddToCart,
    handleBuyNow,
    setIsSizeGuideOpen,
  } = useProductPurchase();

  const [isFullscreenOpen, setIsFullscreenOpen] = useState(false);
  const [isSwitching, setIsSwitching] = useState(false);
  const [showQuickBar, setShowQuickBar] = useState(false);
  const buySectionRef = useRef<HTMLDivElement | null>(null);
  const touchStartXRef = useRef<number | null>(null);

  const media = useMemo(
    () => (Array.isArray(product.media) ? product.media : []),
    [product.media],
  );
  const safeIndex = Math.min(Math.max(0, selectedImage), Math.max(0, media.length - 1));
  const activeMedia = media[safeIndex];
  const canNavigate = media.length > 1;

  const inStock = availableStock > 0 && !minimumOutOfReach;

  // Sort options: non-color (Model/Storage/Size) first, Color/Finish second — matches Worthified AURA flow
  const sortedOptions = useMemo(() => {
    const opts = Array.isArray(product.options) ? product.options : [];
    return opts
      .map((opt, idx) => ({
        opt,
        idx,
        isColor: isColorOptionName(opt.name),
        isSize: isSizeOptionName(opt.name),
      }))
      .sort((a, b) => Number(a.isColor) - Number(b.isColor) || a.idx - b.idx);
  }, [product.options]);

  // Determine active color swatch for dark stage & quickbar dot
  const activeColorSelection = useMemo(() => {
    const colorOpt = sortedOptions.find((entry) => entry.isColor);
    if (!colorOpt) return null;
    const chosenVal = selectedOptions[colorOpt.idx];
    const match = colorOpt.opt.values.find((v) => v.value === chosenVal);
    return {
      value: chosenVal || "",
      colorCode: match?.colorCode || getSwatchColor(chosenVal || ""),
    };
  }, [sortedOptions, selectedOptions]);

  const darkStage = isDarkFinishName(activeColorSelection?.value);

  // Smooth stage crossfade when index changes
  const selectImageWithFade = (nextIdx: number) => {
    if (nextIdx === safeIndex || media.length === 0) return;
    setIsSwitching(true);
    window.setTimeout(() => {
      setSelectedImage(nextIdx);
      window.setTimeout(() => setIsSwitching(false), 60);
    }, 110);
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
    if (Math.abs(dx) > 40) {
      if (dx < 0) goNext();
      else goPrev();
    }
  };

  // Sticky Quick-Buy bar visibility once user scrolls past the hero buy buttons
  useEffect(() => {
    const target = buySectionRef.current;
    if (!target || typeof IntersectionObserver === "undefined") return;
    const obs = new IntersectionObserver(
      ([entry]) => {
        setShowQuickBar(!entry.isIntersecting && window.scrollY > 240);
      },
      { threshold: 0.05 },
    );
    obs.observe(target);
    return () => obs.disconnect();
  }, []);

  const stagePillText = selectedVariant?.name
    ? `${product.name} · ${selectedVariant.name}`
    : product.name;

  const counterText =
    media.length > 0
      ? `${String(safeIndex + 1).padStart(2, "0")} / ${String(media.length).padStart(2, "0")} · ${
          activeMedia?.type === "video" || activeMedia?.type === "external_video"
            ? "VIDEO"
            : "STUDIO"
        }`
      : "01 / 01 · STUDIO";

  // Build visible view tabs (up to 4 tabs for clean Worthified pill bar)
  const viewTabs = useMemo(() => {
    if (media.length <= 1) return [];
    const maxTabs = Math.min(media.length, 4);
    return Array.from({ length: maxTabs }, (_, idx) => {
      const item = media[idx];
      const isVid = item?.type === "video" || item?.type === "external_video";
      return {
        idx,
        label: isVid
          ? "Video"
          : idx === 0
            ? "Studio"
            : idx === 1
              ? "Detail"
              : idx === 2
                ? "View 3"
                : `View ${idx + 1}`,
      };
    });
  }, [media]);

  const savingsAmount =
    displayedComparePrice && displayedComparePrice > displayedPrice
      ? displayedComparePrice - displayedPrice
      : 0;

  // Fulfillment delivery text
  const deliveryLine = useMemo(() => {
    const parts: string[] = [];
    if (fulfillment?.deliveryDays) {
      const { min, max } = fulfillment.deliveryDays;
      parts.push(
        min && max && min !== max
          ? tf("product.deliveryWindow", "Delivery in {min}–{max} business days", { min, max })
          : tf("product.deliveryDays", "Delivery in {days} business days", { days: max || min }),
      );
    } else {
      parts.push(tf("product.expressDelivery", "Fast express delivery"));
    }
    if (fulfillment?.returns?.windowDays) {
      parts.push(
        tf("product.returnWindowDays", "{days}-day easy returns", {
          days: fulfillment.returns.windowDays,
        }),
      );
    } else {
      parts.push(tf("product.easyReturns", "Easy returns"));
    }
    return parts.join(" · ");
  }, [fulfillment, tf]);

  const handleDecrement = () => {
    const next = Math.max(quantityMin, quantity - quantityStep);
    setQuantity(next);
  };

  const handleIncrement = () => {
    const next = Math.min(quantityMax, quantity + quantityStep);
    setQuantity(next);
  };

  const scrollToSection = (sectionKey: string) => {
    const el =
      document.querySelector(`[data-section="${sectionKey}"]`) ||
      document.getElementById(sectionKey);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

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

      {/* Sticky Apple / Worthified Quick-Buy Pill */}
      {!quoteOnly ? (
        <div
          aria-label={tf("product.quickBuy", "Quick purchase bar")}
          className={cn(
            "fixed left-1/2 z-40 flex w-[min(760px,calc(100%-24px))] items-center justify-between gap-3 rounded-full border border-white/85 bg-[#fafaf8]/92 px-3 py-2 pl-4 shadow-[0_20px_50px_rgba(0,0,0,0.12)] backdrop-blur-xl transition-all duration-300 dark:border-white/15 dark:bg-zinc-900/92",
            "max-sm:bottom-[max(12px,env(safe-area-inset-bottom))] max-sm:top-auto sm:top-[82px]",
            showQuickBar
              ? "pointer-events-auto -translate-x-1/2 translate-y-0 opacity-100"
              : "pointer-events-none -translate-x-1/2 max-sm:translate-y-6 sm:-translate-y-5 opacity-0",
          )}
        >
          <div className="flex min-w-0 items-center gap-2.5">
            <span
              className="h-3.5 w-3.5 shrink-0 rounded-full border-2 border-white shadow-[0_0_0_1px_rgba(0,0,0,0.18)] dark:border-zinc-800"
              style={{
                background:
                  activeColorSelection?.colorCode ||
                  "linear-gradient(135deg,#ffffff,#c2cbc3)",
              }}
            />
            <div className="min-w-0">
              <div className="truncate text-[13px] font-bold tracking-tight text-[#111211] dark:text-zinc-100">
                {stagePillText}
              </div>
              <div className="hidden truncate text-[11px] text-[#6d736e] dark:text-zinc-400 sm:block">
                {deliveryLine}
              </div>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2.5">
            <span className="text-[13.5px] font-extrabold tracking-[-0.04em] text-[#111211] dark:text-zinc-100">
              {formatDisplayPrice(displayedPrice * quantity)}
            </span>
            <button
              type="button"
              onClick={handleAddToCart}
              disabled={purchaseShut}
              className="rounded-full bg-[#141815] px-4 py-2 text-xs font-semibold text-white transition hover:-translate-y-0.5 hover:bg-[#2d352f] disabled:cursor-not-allowed disabled:opacity-50 dark:bg-white dark:text-[#141815] dark:hover:bg-zinc-200"
            >
              {isAddingToCart
                ? tf("common.adding", "Adding...")
                : cartButtonText}
            </button>
          </div>
        </div>
      ) : null}

      {/* Breadcrumb + Stock Pill */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3.5 pt-2 text-xs text-[#858a85] dark:text-zinc-400 sm:pb-4 sm:pt-3">
        <nav
          aria-label={tf("common.breadcrumb", "Breadcrumb")}
          className="flex flex-wrap items-center gap-1.5"
        >
          <Link href="/" className="transition-colors hover:text-foreground">
            {t("common.home")}
          </Link>
          {category ? (
            <>
              <span aria-hidden>/</span>
              <Link
                href={`/categories/${category.slug}`}
                className="transition-colors hover:text-foreground"
              >
                {category.name}
              </Link>
            </>
          ) : null}
          {brand?.name ? (
            <>
              <span aria-hidden>/</span>
              <Link
                href={`/brands/${encodeURIComponent(brand.slug)}`}
                className="transition-colors hover:text-foreground"
              >
                {brand.name}
              </Link>
            </>
          ) : null}
          <span aria-hidden>/</span>
          <strong className="font-semibold text-[#111211] dark:text-zinc-100">
            {product.name}
          </strong>
        </nav>

        <span
          className={cn(
            "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold",
            preorderPurchase
              ? "bg-blue-500/12 text-blue-700 dark:bg-blue-500/20 dark:text-blue-300"
              : inStock
                ? "bg-[#e6ece7] text-[#344036] dark:bg-emerald-500/15 dark:text-emerald-300"
                : "bg-red-500/12 text-red-700 dark:bg-red-500/20 dark:text-red-300",
          )}
        >
          <i
            className={cn(
              "inline-block h-1.5 w-1.5 rounded-full",
              preorderPurchase
                ? "bg-blue-500"
                : inStock
                  ? "bg-[#4a8f58]"
                  : "bg-red-500",
            )}
          />
          {preorderPurchase
            ? tf("product.preorder", "Pre-order")
            : inStock
              ? t("product.inStock")
              : t("common.outOfStock")}
        </span>
      </div>

      {/* HERO 2-Column Stage + Configurator */}
      <section className="grid grid-cols-1 items-start gap-6 pb-6 lg:grid-cols-[1.08fr_0.92fr] lg:gap-12 xl:gap-16 lg:pb-10">
        {/* LEFT: Sticky Square Visual Stage */}
        <div className="lg:sticky lg:top-[88px]">
          <div
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTouchEnd}
            className={cn(
              "relative isolate grid aspect-square w-full place-items-center overflow-hidden rounded-[28px] shadow-[0_8px_30px_rgba(0,0,0,0.045)] transition-colors duration-500 sm:rounded-[34px] lg:rounded-[40px]",
              darkStage
                ? "bg-[#242a26] text-[#f4f5f2]"
                : "bg-[#e8ebe6] text-[#111211] dark:bg-zinc-900 dark:text-zinc-100",
            )}
          >
            {/* Top Overlay Pill & Prev/Next Arrows */}
            <div className="pointer-events-none absolute inset-x-3 top-3 z-[3] flex items-center justify-between gap-2 sm:inset-x-5 sm:top-5">
              <span
                className={cn(
                  "pointer-events-auto max-w-[70%] truncate rounded-full border px-3 py-1.5 text-[11px] font-semibold backdrop-blur-md",
                  darkStage
                    ? "border-white/15 bg-[#141815]/65 text-[#eef2ee]"
                    : "border-white/75 bg-white/80 text-[#1f2520] dark:border-white/15 dark:bg-zinc-900/75 dark:text-zinc-100",
                )}
              >
                {stagePillText}
              </span>

              {canNavigate ? (
                <div className="pointer-events-auto flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={goPrev}
                    aria-label={tf("product.gallery.prev", "Previous image")}
                    className={cn(
                      "grid h-8 w-8 place-items-center rounded-full border text-[13px] backdrop-blur-md transition hover:scale-105 sm:h-[34px] sm:w-[34px]",
                      darkStage
                        ? "border-white/20 bg-[#141815]/65 text-white hover:bg-[#141815]"
                        : "border-white/75 bg-white/80 text-[#171b18] hover:bg-white dark:border-white/15 dark:bg-zinc-900/75 dark:text-white",
                    )}
                  >
                    &#8592;
                  </button>
                  <button
                    type="button"
                    onClick={goNext}
                    aria-label={tf("product.gallery.next", "Next image")}
                    className={cn(
                      "grid h-8 w-8 place-items-center rounded-full border text-[13px] backdrop-blur-md transition hover:scale-105 sm:h-[34px] sm:w-[34px]",
                      darkStage
                        ? "border-white/20 bg-[#141815]/65 text-white hover:bg-[#141815]"
                        : "border-white/75 bg-white/80 text-[#171b18] hover:bg-white dark:border-white/15 dark:bg-zinc-900/75 dark:text-white",
                    )}
                  >
                    &#8594;
                  </button>
                </div>
              ) : null}
            </div>

            {/* Main Media Stage */}
            <button
              type="button"
              onClick={() => setIsFullscreenOpen(true)}
              aria-label={tf("product.gallery.zoom", "View fullscreen")}
              className="relative grid h-full w-full cursor-zoom-in place-items-center focus:outline-none"
            >
              {activeMedia?.url ? (
                <AppImage
                  src={
                    activeMedia.type === "video" || activeMedia.type === "external_video"
                      ? activeMedia.thumbnailUrl || activeMedia.url
                      : activeMedia.url
                  }
                  alt={activeMedia.alt || product.name}
                  fill
                  priority
                  sizes="(max-width: 1024px) 100vw, 54vw"
                  className={cn(
                    "h-full w-full object-cover transition-all duration-500 ease-out",
                    isSwitching ? "scale-[0.96] opacity-15" : "scale-100 opacity-100",
                  )}
                />
              ) : (
                <span className="text-sm text-muted-foreground">
                  {tf("product.gallery.noImage", "No image")}
                </span>
              )}
            </button>

            {/* Bottom Overlay Label + View Tabs */}
            <div className="pointer-events-none absolute inset-x-3 bottom-3 z-[3] flex items-end justify-between gap-2 sm:inset-x-5 sm:bottom-5">
              <div
                className={cn(
                  "text-[10px] uppercase leading-tight tracking-[0.12em]",
                  darkStage
                    ? "text-[#cfd6d0]"
                    : "text-[#5f6760] dark:text-zinc-300",
                )}
              >
                <strong
                  className={cn(
                    "block text-[11px] font-bold tracking-[0.04em]",
                    darkStage
                      ? "text-white"
                      : "text-[#232924] dark:text-white",
                  )}
                >
                  {brandLabel.toUpperCase()}
                </strong>
                <span>{counterText}</span>
              </div>

              {viewTabs.length > 1 ? (
                <div
                  role="tablist"
                  aria-label={tf("product.gallery.views", "Gallery views")}
                  className={cn(
                    "pointer-events-auto flex items-center gap-1 rounded-full border p-1 backdrop-blur-md",
                    darkStage
                      ? "border-white/15 bg-[#141815]/70"
                      : "border-white/75 bg-white/80 dark:border-white/15 dark:bg-zinc-900/75",
                  )}
                >
                  {viewTabs.map((tab) => {
                    const isActive = safeIndex === tab.idx;
                    return (
                      <button
                        key={tab.idx}
                        type="button"
                        role="tab"
                        aria-selected={isActive}
                        onClick={() => selectImageWithFade(tab.idx)}
                        className={cn(
                          "rounded-full px-2.5 py-1 text-[11px] font-semibold tracking-[-0.01em] transition-colors",
                          isActive
                            ? darkStage
                              ? "bg-white text-[#141815]"
                              : "bg-[#141815] text-white dark:bg-white dark:text-[#141815]"
                            : darkStage
                              ? "text-[#b8c0b9] hover:text-white"
                              : "text-[#5a625b] hover:text-[#111211] dark:text-zinc-300 dark:hover:text-white",
                        )}
                      >
                        {tab.label}
                      </button>
                    );
                  })}
                </div>
              ) : null}
            </div>
          </div>
        </div>

        {/* RIGHT: Product Configurator Copy */}
        <div className="px-0.5 pt-1">
          {eyebrow ? (
            <div className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#737a74] dark:text-zinc-400">
              {eyebrow}
            </div>
          ) : null}

          <h1 className="my-3 text-[clamp(32px,5vw,64px)] font-extrabold leading-[0.95] tracking-[-0.06em] text-[#111211] dark:text-zinc-50">
            {product.name}
          </h1>

          {descriptionSummary ? (
            <p className="m-0 max-w-[440px] text-[clamp(14px,1.2vw,16px)] leading-[1.55] text-[#6d736e] dark:text-zinc-400">
              {descriptionSummary}
            </p>
          ) : null}

          {/* Price Block */}
          <div className="my-5">
            <div className="flex flex-wrap items-baseline gap-2.5">
              {quoteOnly ? (
                <QuotePrice className="text-[clamp(24px,2.6vw,30px)] font-extrabold tracking-[-0.06em] text-[#111211] dark:text-zinc-50" />
              ) : (
                <>
                  <AnimatedPrice
                    amount={displayedPrice}
                    format={formatDisplayPrice}
                    className="text-[clamp(24px,2.6vw,30px)] font-extrabold tracking-[-0.06em] text-[#111211] dark:text-zinc-50"
                  />
                  {displayedComparePrice && displayedComparePrice > displayedPrice ? (
                    <span className="text-[14px] text-[#9da39d] line-through dark:text-zinc-500">
                      {formatDisplayPrice(displayedComparePrice)}
                    </span>
                  ) : null}
                  {savingsAmount > 0 ? (
                    <span className="rounded-full bg-[#dfece2] px-2.5 py-1 text-[11px] font-bold text-[#2d5a38] dark:bg-emerald-500/15 dark:text-emerald-300">
                      {discountPercentage > 0
                        ? `Save ${formatDisplayPrice(savingsAmount)} (${discountPercentage}% OFF)`
                        : `Save ${formatDisplayPrice(savingsAmount)}`}
                    </span>
                  ) : null}
                </>
              )}
            </div>

            {quantityUnavailableText ? (
              <p className="mt-2 text-xs font-medium text-amber-600 dark:text-amber-400">
                {quantityUnavailableText}
              </p>
            ) : !preorderPurchase &&
              productTracksStock(product) &&
              currentStock > 0 &&
              currentStock < 10 ? (
              <p className="mt-2 text-xs font-medium text-amber-600 dark:text-amber-400">
                {tf("product.lowStock", "Only {count} left in stock", {
                  count: currentStock,
                })}
              </p>
            ) : null}
          </div>

          {/* Dynamic Product Variant Pickers */}
          {sortedOptions.map(({ opt, idx, isColor, isSize }) => {
            const selectedVal = selectedOptions[idx];
            return (
              <div key={opt.name} className="mt-5">
                <div className="mb-2.5 flex items-center justify-between text-[11px] font-bold uppercase tracking-[0.05em] text-[#111211] dark:text-zinc-200">
                  <span className="flex items-center gap-2.5">
                    {normalizeOptionLabel(opt.name)}
                    {isSize ? (
                      <button
                        type="button"
                        onClick={() => setIsSizeGuideOpen(true)}
                        className="text-[11px] font-medium normal-case tracking-normal text-[#565b57] underline underline-offset-2 hover:text-foreground dark:text-zinc-400"
                      >
                        {t("product.sizeGuide")}
                      </button>
                    ) : null}
                  </span>
                  <small className="text-xs font-medium normal-case tracking-[-0.01em] text-[#6d736e] dark:text-zinc-400">
                    {selectedVal || tf("product.chooseOption", "Select")}
                  </small>
                </div>

                {isColor ? (
                  /* Worthified Finish Swatches */
                  <div className="flex flex-wrap items-center gap-3">
                    {opt.values.map((val) => {
                      const active = selectedVal === val.value;
                      const swatchBg =
                        val.colorCode ||
                        getSwatchColor(val.value) ||
                        "linear-gradient(135deg,#e2e5e2,#b5bbb6)";
                      return (
                        <button
                          key={val._id || val.value}
                          type="button"
                          onClick={() => selectOptionValue(idx, val.value)}
                          aria-label={val.value}
                          title={val.value}
                          className={cn(
                            "h-7 w-7 rounded-full border-[3px] border-[#f4f4f2] transition-transform duration-200 hover:scale-110 dark:border-zinc-950",
                            active
                              ? "shadow-[0_0_0_2px_#141815] dark:shadow-[0_0_0_2px_#ffffff]"
                              : "shadow-[0_0_0_1px_#c4cac4] dark:shadow-[0_0_0_1px_rgba(255,255,255,0.28)]",
                          )}
                          style={{ background: swatchBg }}
                        />
                      );
                    })}
                  </div>
                ) : (
                  /* Worthified Model Picker Cards */
                  <div className="grid grid-cols-2 gap-2.5 max-[380px]:grid-cols-1">
                    {opt.values.map((val) => {
                      const active = selectedVal === val.value;
                      return (
                        <button
                          key={val._id || val.value}
                          type="button"
                          onClick={() => selectOptionValue(idx, val.value)}
                          className={cn(
                            "rounded-[18px] border-[1.5px] px-3.5 py-3 text-left transition-all duration-200",
                            active
                              ? "border-[#141815] bg-white shadow-[0_10px_24px_rgba(0,0,0,0.06)] dark:border-white dark:bg-zinc-900"
                              : "border-black/10 bg-white/55 hover:border-black/35 hover:bg-white dark:border-white/12 dark:bg-zinc-900/50 dark:hover:border-white/35 dark:hover:bg-zinc-900",
                          )}
                        >
                          <div className="flex items-center justify-between gap-1.5">
                            <b className="text-[13.5px] font-bold text-[#111211] dark:text-zinc-100">
                              {val.value}
                            </b>
                            {active ? (
                              <span className="rounded-full bg-[#141815] px-2 py-0.5 text-[9.5px] font-bold text-white dark:bg-white dark:text-[#141815]">
                                Selected
                              </span>
                            ) : null}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}

          {variantChoicePrompt ? (
            <p
              role="status"
              className={cn(
                "mt-3 text-xs font-medium",
                unansweredOptions.length > 0
                  ? "text-muted-foreground"
                  : "text-amber-600 dark:text-amber-400",
              )}
            >
              {variantChoicePrompt}
            </p>
          ) : null}

          {/* Buy Row + Express Buy Now */}
          <div ref={buySectionRef} className="mt-5">
            {quoteOnly ? (
              <QuoteButton className="h-[52px] w-full rounded-[15px] bg-[#141815] text-sm font-bold text-white shadow-[0_12px_26px_rgba(0,0,0,0.13)] hover:bg-[#2b332d] dark:bg-white dark:text-[#141815]" />
            ) : (
              <>
                <div className="flex gap-2.5 max-[380px]:flex-col">
                  {/* Quantity Stepper */}
                  <div className="flex h-[52px] min-w-[104px] items-center justify-between gap-2 rounded-[15px] border border-black/10 bg-white px-3 dark:border-white/15 dark:bg-zinc-900 max-[380px]:w-full">
                    <button
                      type="button"
                      onClick={handleDecrement}
                      disabled={quantity <= quantityMin || purchaseShut}
                      aria-label={tf("common.decreaseQuantity", "Decrease quantity")}
                      className="px-1.5 py-1 text-lg text-[#555c56] transition hover:text-[#111211] disabled:opacity-35 dark:text-zinc-300 dark:hover:text-white"
                    >
                      &#8722;
                    </button>
                    <b className="text-sm font-bold text-[#111211] dark:text-white">
                      {quantity}
                    </b>
                    <button
                      type="button"
                      onClick={handleIncrement}
                      disabled={quantity >= quantityMax || purchaseShut}
                      aria-label={tf("common.increaseQuantity", "Increase quantity")}
                      className="px-1.5 py-1 text-lg text-[#555c56] transition hover:text-[#111211] disabled:opacity-35 dark:text-zinc-300 dark:hover:text-white"
                    >
                      +
                    </button>
                  </div>

                  {/* Add to Bag Button */}
                  <button
                    type="button"
                    onClick={handleAddToCart}
                    disabled={purchaseShut}
                    className="h-[52px] flex-1 rounded-[15px] bg-[#141815] px-5 text-[14px] font-bold text-white shadow-[0_12px_26px_rgba(0,0,0,0.13)] transition hover:-translate-y-0.5 hover:bg-[#2b332d] disabled:cursor-not-allowed disabled:opacity-50 dark:bg-white dark:text-[#141815] dark:hover:bg-zinc-200"
                  >
                    {isAddingToCart
                      ? tf("common.adding", "Adding...")
                      : `${cartButtonText}  ·  ${formatDisplayPrice(displayedPrice * quantity)}`}
                  </button>
                </div>

                {/* Express Buy Now Button */}
                <button
                  type="button"
                  onClick={handleBuyNow}
                  disabled={purchaseShut}
                  className="mt-2 h-[44px] w-full rounded-[14px] border-[1.5px] border-black/20 bg-white text-[13px] font-bold text-[#111211] transition hover:border-[#141815] disabled:cursor-not-allowed disabled:opacity-50 dark:border-white/20 dark:bg-zinc-900 dark:text-zinc-100 dark:hover:border-white"
                >
                  {buyButtonText}
                </button>
              </>
            )}

            {quantityHint ? (
              <p className="mt-2 text-xs text-muted-foreground">{quantityHint}</p>
            ) : null}
            {quantityNoticeText ? (
              <p role="status" className="mt-1.5 text-xs font-medium text-amber-600 dark:text-amber-400">
                {quantityNoticeText}
              </p>
            ) : null}

            {preorderFull ? (
              <div className="mt-3">
                <PreorderWaitlistForm
                  productKey={product.slug || String(product._id)}
                  variantId={
                    selectedVariant?.preorder?.enabled && selectedVariant?._id
                      ? String(selectedVariant._id)
                      : undefined
                  }
                  locale={locale}
                  signedInEmail={signedInEmail}
                />
              </div>
            ) : null}

            {preorderPurchase ? (
              <div className="mt-3 rounded-2xl border border-blue-500/20 bg-blue-500/5 px-3.5 py-2.5 text-xs text-blue-700 dark:text-blue-300">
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
                    Due today: {formatDisplayPrice(preorderTerms.dueNow)} · Due before shipping:{" "}
                    {formatDisplayPrice(preorderTerms.dueLater)}
                  </div>
                ) : null}
              </div>
            ) : null}
          </div>

          {/* Delivery Line */}
          <div className="mt-3.5 flex items-center gap-2 text-xs text-[#586059] dark:text-zinc-400">
            <i className="inline-block h-[7px] w-[7px] shrink-0 rounded-full bg-[#4d945c]" />
            <span>{deliveryLine}</span>
          </div>

          {/* Compact 3-Card Trust Strip */}
          <div className="my-4 grid grid-cols-1 gap-2 sm:grid-cols-3">
            <button
              type="button"
              onClick={() => scrollToSection("description")}
              className="rounded-2xl border border-black/10 bg-white/45 p-3 text-left text-[11px] text-[#6c736d] transition hover:border-[#141815] hover:bg-white dark:border-white/12 dark:bg-zinc-900/50 dark:text-zinc-400 dark:hover:border-white/40 dark:hover:bg-zinc-900"
            >
              <b className="mb-0.5 block text-[11.5px] text-[#222722] dark:text-zinc-100">
                {tf("product.trust.secureCheckout", "Secure checkout")}
              </b>
              {protectionRow
                ? tf("product.trust.protected", "Buyer payment protection")
                : tf("product.trust.methods", "Card, Online & COD")}
            </button>

            <button
              type="button"
              onClick={() => scrollToSection("overview")}
              className="rounded-2xl border border-black/10 bg-white/45 p-3 text-left text-[11px] text-[#6c736d] transition hover:border-[#141815] hover:bg-white dark:border-white/12 dark:bg-zinc-900/50 dark:text-zinc-400 dark:hover:border-white/40 dark:hover:bg-zinc-900"
            >
              <b className="mb-0.5 block text-[11.5px] text-[#222722] dark:text-zinc-100">
                {tf("product.trust.liveSupport", "Live support")}
              </b>
              {tf("product.trust.chatSeller", "Chat with seller")}
            </button>

            <button
              type="button"
              onClick={() => scrollToSection("product-details")}
              className="rounded-2xl border border-black/10 bg-white/45 p-3 text-left text-[11px] text-[#6c736d] transition hover:border-[#141815] hover:bg-white dark:border-white/12 dark:bg-zinc-900/50 dark:text-zinc-400 dark:hover:border-white/40 dark:hover:bg-zinc-900"
            >
              <b className="mb-0.5 block text-[11.5px] text-[#222722] dark:text-zinc-100">
                {fulfillment?.returns?.windowDays
                  ? tf("product.trust.returnsTitle", "Easy returns")
                  : tf("product.trust.qualityTitle", "Verified store")}
              </b>
              {fulfillment?.returns?.windowDays
                ? tf("product.returnWindowDays", "{days}-day return policy", {
                    days: fulfillment.returns.windowDays,
                  })
                : tf("product.trust.qualitySub", "Authentic product")}
            </button>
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
