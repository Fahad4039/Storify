"use client";

import { useEffect, useRef, useState } from "react";
import { Package } from "lucide-react";
import { AppImage } from "@/components/ui/app-image";
import Link from "@/components/language/link";
import { useActiveVisibility } from "@/hooks/use-active-visibility";
import { cn } from "@/lib/utils";
import { formatPreorderDate } from "@/components/checkout/checkout-helpers";
import { BadgeIcon } from "@/lib/products/badge-icons";

export interface CheckoutSummaryCarouselBadge {
  badgeId?: string;
  text?: string;
  name?: string;
  icon?: string;
  bgColor?: string;
  color?: string;
  textColor?: string;
}

export interface CheckoutSummaryCarouselItem {
  productId: string;
  variantId?: string;
  name: string;
  image?: string;
  price: number;
  compareAtPrice?: number | null;
  quantity: number;
  variantLabelLines: string[];
  finalSale?: boolean;
  featured?: boolean;
  isDigital?: boolean;
  customBadges?: CheckoutSummaryCarouselBadge[];
  purchaseType?: string;
  preorderReleaseDate?: string | Date | null;
  preorderDepositType?: string;
  preorderDepositValue?: number;
}

interface CheckoutSummaryCarouselProps {
  items: CheckoutSummaryCarouselItem[];
  totalUnits: number;
  editCartLabel?: string;
  onViewCart?: () => void;
  formatPrice: (amount: number) => string;
  autoAdvanceMs?: number;
}

/**
 * Flagship Mobile Horizontal Product Summary Carousel (Storify v3.5.4).
 * - Uniform fixed card height across all items (badges/discounts never stretch card height).
 * - Exact real built-in & admin badge colors matching the product page (no purple Featured, no AI sparkles).
 * - System-only 10-second horizontal auto-scroll pausing on touch, offscreen, or hidden browser tab.
 */
export function CheckoutSummaryCarousel({
  items,
  totalUnits,
  editCartLabel = "View Cart",
  onViewCart,
  formatPrice,
  autoAdvanceMs = 10_000,
}: CheckoutSummaryCarouselProps) {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const scrollerRef = useRef<HTMLDivElement>(null);
  const isVisible = useActiveVisibility(wrapperRef, items.length > 1);
  const [activeIndex, setActiveIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  const safeIndex =
    items.length > 0 ? Math.min(activeIndex, items.length - 1) : 0;
  const hasMultiple = items.length > 1;

  const scrollToIndex = (index: number) => {
    const el = scrollerRef.current;
    if (!el || items.length === 0) return;
    const target = ((index % items.length) + items.length) % items.length;
    setActiveIndex(target);
    const child = el.children[target] as HTMLElement | undefined;
    if (child) {
      const centeredLeft =
        child.offsetLeft - (el.clientWidth - child.clientWidth) / 2;
      el.scrollTo({
        left: Math.max(0, centeredLeft),
        behavior: "smooth",
      });
    }
  };

  useEffect(() => {
    if (!hasMultiple || paused || !isVisible) return;
    const timer = window.setInterval(() => {
      const el = scrollerRef.current;
      if (!el) return;
      setActiveIndex((prev) => {
        const next = (prev + 1) % items.length;
        const child = el.children[next] as HTMLElement | undefined;
        if (child) {
          const centeredLeft =
            child.offsetLeft - (el.clientWidth - child.clientWidth) / 2;
          el.scrollTo({
            left: Math.max(0, centeredLeft),
            behavior: "smooth",
          });
        }
        return next;
      });
    }, autoAdvanceMs);

    return () => window.clearInterval(timer);
  }, [hasMultiple, items.length, paused, isVisible, autoAdvanceMs]);

  const handleScroll = () => {
    const el = scrollerRef.current;
    if (!el || items.length === 0) return;
    const center = el.scrollLeft + el.clientWidth / 2;
    let closest = 0;
    let minDist = Infinity;
    for (let i = 0; i < el.children.length; i++) {
      const child = el.children[i] as HTMLElement;
      const childCenter = child.offsetLeft + child.clientWidth / 2;
      const dist = Math.abs(childCenter - center);
      if (dist < minDist) {
        minDist = dist;
        closest = i;
      }
    }
    if (closest !== activeIndex && closest >= 0 && closest < items.length) {
      setActiveIndex(closest);
    }
  };

  return (
    <div ref={wrapperRef} className="space-y-1">
      {/* Top meta bar: Order Items (N) · X / Y · View Cart */}
      <div className="flex items-center justify-between gap-2 px-1">
        <div className="flex items-center gap-2">
          <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
            Order Items ({totalUnits})
          </span>
          {hasMultiple ? (
            <span className="rounded-full border border-border/60 bg-background/80 px-2 py-0.5 text-[10px] font-semibold tabular-nums text-foreground">
              {safeIndex + 1} / {items.length}
            </span>
          ) : null}
        </div>
        {onViewCart ? (
          <button
            type="button"
            onClick={onViewCart}
            className="cursor-pointer bg-transparent text-xs font-semibold text-foreground underline underline-offset-4 transition-opacity hover:opacity-75"
          >
            {editCartLabel}
          </button>
        ) : (
          <Link
            href="/cart"
            className="text-xs font-semibold text-foreground underline underline-offset-4 transition-opacity hover:opacity-75"
          >
            {editCartLabel}
          </Link>
        )}
      </div>

      {/* Horizontal snapping cards track with uniform fixed card height */}
      <div
        ref={scrollerRef}
        onScroll={handleScroll}
        onPointerEnter={() => setPaused(true)}
        onPointerLeave={() => setPaused(false)}
        onTouchStart={() => setPaused(true)}
        onTouchEnd={() => setPaused(false)}
        onTouchCancel={() => setPaused(false)}
        className={cn(
          "-mx-2 flex snap-x snap-mandatory overflow-x-auto scroll-smooth py-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden",
          hasMultiple ? "gap-3.5 px-4" : "justify-center px-3",
        )}
      >
        {items.map((item, lineIndex) => {
          const lineKey = `summary-card-${item.productId}-${item.variantId || ""}-${lineIndex}`;
          const lineTotal = item.price * item.quantity;
          const hasCompareDiscount =
            typeof item.compareAtPrice === "number" &&
            item.compareAtPrice > item.price;
          const savingsAmount =
            hasCompareDiscount && item.compareAtPrice
              ? (item.compareAtPrice - item.price) * item.quantity
              : 0;
          const savingsPercent =
            hasCompareDiscount && item.compareAtPrice && item.compareAtPrice > 0
              ? Math.round(
                  ((item.compareAtPrice - item.price) / item.compareAtPrice) *
                    100,
                )
              : 0;

          const isPreorder = item.purchaseType === "preorder";
          const preorderDate =
            isPreorder && item.preorderReleaseDate
              ? (() => {
                  const parsed = new Date(item.preorderReleaseDate);
                  return !Number.isNaN(parsed.getTime())
                    ? formatPreorderDate(parsed)
                    : null;
                })()
              : null;

          const customBadges = Array.isArray(item.customBadges)
            ? item.customBadges.filter((b) => b && ((b.text && b.text.trim()) || (b.name && b.name.trim())))
            : [];

          const hasAnyBadge =
            hasCompareDiscount ||
            Boolean(item.featured) ||
            Boolean(item.isDigital) ||
            Boolean(item.finalSale) ||
            isPreorder ||
            customBadges.length > 0;

          return (
            <div
              key={lineKey}
              className={cn(
                "shrink-0 snap-center",
                hasMultiple ? "w-[88%]" : "mx-auto w-full max-w-[420px]",
              )}
            >
              <div
                className="flex h-[176px] flex-col justify-between overflow-hidden rounded-[22px] border border-primary/25 bg-background/95 p-3.5 backdrop-blur-md transition-shadow duration-300"
                style={{
                  boxShadow:
                    "0 1px 2px rgba(0, 0, 0, 0.06), 0 8px 20px -8px rgba(0, 0, 0, 0.14), 0 0 18px -6px color-mix(in srgb, var(--primary) 28%, transparent)",
                }}
              >
                {/* Top Row: Thumbnail + Qty Pill + Clamped Title & Variants */}
                <div className="flex items-start gap-3">
                  <div className="relative h-[74px] w-[74px] shrink-0 rounded-2xl border border-border/60 bg-muted/35 p-1.5">
                    <div className="relative h-full w-full overflow-hidden rounded-xl bg-background">
                      {item.image ? (
                        <AppImage
                          src={item.image}
                          alt={item.name}
                          fill
                          sizes="74px"
                          className="object-contain p-1"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-muted-foreground">
                          <Package className="h-5 w-5" />
                        </div>
                      )}
                    </div>
                    <span className="absolute -right-1.5 -top-1.5 inline-flex min-w-[22px] items-center justify-center rounded-full bg-foreground px-1.5 py-0.5 text-[10px] font-bold tabular-nums text-background shadow-sm ring-2 ring-background">
                      ×{item.quantity}
                    </span>
                  </div>

                  <div className="min-w-0 flex-1 space-y-1 pt-0.5">
                    <p className="line-clamp-2 text-[13.5px] font-bold leading-snug tracking-tight text-foreground">
                      {item.name}
                    </p>

                    {item.variantLabelLines.length > 0 ? (
                      <div className="flex items-center gap-1 overflow-hidden">
                        {item.variantLabelLines.slice(0, 2).map((part, idx) => (
                          <span
                            key={idx}
                            className="truncate rounded-md border border-border/60 bg-muted/40 px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground"
                          >
                            {part}
                          </span>
                        ))}
                      </div>
                    ) : null}
                  </div>
                </div>

                {/* Bottom Pricing + Compact Single-Row Real-Color Badges (never stretches card) */}
                <div className="space-y-1.5 border-t border-border/50 pt-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-medium text-muted-foreground">
                      {item.quantity > 1
                        ? `${formatPrice(item.price)} each`
                        : "Item price"}
                    </span>
                    <div className="flex items-baseline gap-1.5">
                      {hasCompareDiscount && item.compareAtPrice ? (
                        <span className="text-xs text-muted-foreground line-through tabular-nums">
                          {formatPrice(item.compareAtPrice * item.quantity)}
                        </span>
                      ) : null}
                      <span className="text-[15px] font-bold tabular-nums text-foreground">
                        {formatPrice(lineTotal)}
                      </span>
                    </div>
                  </div>

                  <div className="flex h-[22px] items-center gap-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                    {hasAnyBadge ? (
                      <>
                        {hasCompareDiscount && savingsPercent > 0 ? (
                          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-store-sale px-2 py-0.5 text-[10px] font-bold text-store-on-sale">
                            <BadgeIcon name="Percent" className="h-2.5 w-2.5 shrink-0" />
                            <span>-{savingsPercent}% OFF</span>
                          </span>
                        ) : null}

                        {hasCompareDiscount && savingsAmount > 0 ? (
                          <span className="inline-flex shrink-0 items-center rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300">
                            Save {formatPrice(savingsAmount)}
                          </span>
                        ) : null}

                        {item.featured ? (
                          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-highlight px-2 py-0.5 text-[10px] font-bold text-highlight-foreground">
                            <BadgeIcon name="Award" className="h-2.5 w-2.5 shrink-0" />
                            <span>Featured</span>
                          </span>
                        ) : null}

                        {item.isDigital ? (
                          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-violet-600 px-2 py-0.5 text-[10px] font-bold text-white">
                            <BadgeIcon name="Download" className="h-2.5 w-2.5 shrink-0" />
                            <span>Digital</span>
                          </span>
                        ) : null}

                        {isPreorder ? (
                          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-status-info px-2 py-0.5 text-[10px] font-bold text-status-on-info">
                            <BadgeIcon name="CalendarClock" className="h-2.5 w-2.5 shrink-0" />
                            <span>Pre-order{preorderDate ? ` · ${preorderDate}` : ""}</span>
                          </span>
                        ) : null}

                        {item.finalSale ? (
                          <span className="inline-flex shrink-0 items-center rounded-full bg-black px-2 py-0.5 text-[10px] font-bold text-white">
                            Final Sale
                          </span>
                        ) : null}

                        {customBadges.map((badge, bIdx) => (
                          <span
                            key={`cb-${badge.badgeId || badge.name || badge.text || bIdx}-${bIdx}`}
                            style={{
                              backgroundColor: badge.color || badge.bgColor || "var(--primary)",
                              color: badge.textColor || "#ffffff",
                            }}
                            className="inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold"
                          >
                            <BadgeIcon name={badge.icon} className="h-2.5 w-2.5 shrink-0" />
                            <span>{badge.name || badge.text}</span>
                          </span>
                        ))}
                      </>
                    ) : (
                      <span className="text-[10px] font-medium text-muted-foreground/75">
                        Standard item
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Minimized pagination dots centered directly below the items box */}
      {hasMultiple ? (
        <div className="flex items-center justify-center gap-1.5 pt-0.5">
          {items.map((_, idx) => {
            const isActive = idx === safeIndex;
            return (
              <button
                key={idx}
                type="button"
                aria-label={`View item ${idx + 1}`}
                onClick={() => scrollToIndex(idx)}
                className={cn(
                  "h-1.5 rounded-full transition-all duration-300",
                  isActive
                    ? "w-4 bg-foreground/85"
                    : "w-1.5 bg-muted-foreground/30 hover:bg-muted-foreground/55",
                )}
              />
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
