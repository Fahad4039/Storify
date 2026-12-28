"use client";

import { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  CalendarClock,
  ChevronLeft,
  ChevronRight,
  Package,
  Sparkles,
} from "lucide-react";
import { AppImage } from "@/components/ui/app-image";
import Link from "@/components/language/link";
import { cn } from "@/lib/utils";
import { formatPreorderDate } from "@/components/checkout/checkout-helpers";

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
  purchaseType?: string;
  preorderReleaseDate?: string | Date | null;
  preorderDepositType?: string;
  preorderDepositValue?: number;
}

interface CheckoutSummaryCarouselProps {
  items: CheckoutSummaryCarouselItem[];
  totalUnits: number;
  editCartLabel: string;
  formatPrice: (amount: number) => string;
  autoAdvanceMs?: number;
}

/**
 * Horizontal auto-scrolling product card carousel for Checkout Step 3 (Order Summary).
 * - Displays complete product details per card: image, title, variants, qty, unit/line price,
 *   compare-at discount & savings amount, Final Sale badge, and Pre-order release/deposit info.
 * - Auto-advances smoothly every 15 seconds (pauses on user touch/hover) and loops cleanly.
 */
export function CheckoutSummaryCarousel({
  items,
  totalUnits,
  editCartLabel,
  formatPrice,
  autoAdvanceMs = 15_000,
}: CheckoutSummaryCarouselProps) {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  const safeIndex = items.length > 0 ? Math.min(activeIndex, items.length - 1) : 0;

  const scrollToIndex = (index: number) => {
    const el = scrollerRef.current;
    if (!el || items.length === 0) return;
    const target = ((index % items.length) + items.length) % items.length;
    setActiveIndex(target);
    el.scrollTo({
      left: target * el.clientWidth,
      behavior: "smooth",
    });
  };

  useEffect(() => {
    if (items.length <= 1 || paused) return;
    const timer = window.setInterval(() => {
      const el = scrollerRef.current;
      if (!el) return;
      setActiveIndex((prev) => {
        const next = (prev + 1) % items.length;
        el.scrollTo({
          left: next * el.clientWidth,
          behavior: "smooth",
        });
        return next;
      });
    }, autoAdvanceMs);

    return () => window.clearInterval(timer);
  }, [items.length, paused, autoAdvanceMs]);

  const handleScroll = () => {
    const el = scrollerRef.current;
    if (!el || el.clientWidth <= 0) return;
    const idx = Math.round(el.scrollLeft / el.clientWidth);
    if (idx !== activeIndex && idx >= 0 && idx < items.length) {
      setActiveIndex(idx);
    }
  };

  return (
    <div className="rounded-3xl border border-border/60 bg-background/85 p-4 shadow-sm">
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Items ({totalUnits})
          </span>
          {items.length > 1 ? (
            <span className="rounded-full border border-border/60 bg-muted/40 px-2 py-0.5 text-[10px] font-semibold tabular-nums text-muted-foreground">
              {safeIndex + 1} / {items.length}
            </span>
          ) : null}
        </div>
        <Link
          href="/cart"
          className="text-xs font-semibold text-foreground underline underline-offset-4 hover:opacity-80"
        >
          {editCartLabel}
        </Link>
      </div>

      {/* Horizontal snapping card track */}
      <div
        ref={scrollerRef}
        onScroll={handleScroll}
        onPointerEnter={() => setPaused(true)}
        onPointerLeave={() => setPaused(false)}
        onTouchStart={() => setPaused(true)}
        onTouchEnd={() => setPaused(false)}
        className="flex snap-x snap-mandatory overflow-x-auto scroll-smooth [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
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

          return (
            <div key={lineKey} className="w-full shrink-0 snap-center pr-0.5">
              <div className="rounded-2xl border border-border/60 bg-muted/20 p-3.5">
                <div className="flex items-start gap-3.5">
                  <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-xl border border-border/60 bg-background p-1.5">
                    {item.image ? (
                      <AppImage
                        src={item.image}
                        alt={item.name}
                        fill
                        sizes="80px"
                        className="object-contain p-1"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-muted-foreground">
                        <Package className="h-6 w-6" />
                      </div>
                    )}
                  </div>

                  <div className="min-w-0 flex-1 space-y-1.5">
                    <p className="text-sm font-bold leading-snug text-foreground break-words [overflow-wrap:anywhere]">
                      {item.name}
                    </p>

                    {item.variantLabelLines.length > 0 ? (
                      <div className="flex flex-wrap gap-1">
                        {item.variantLabelLines.map((part, idx) => (
                          <span
                            key={idx}
                            className="rounded-md border border-border/50 bg-background/80 px-1.5 py-0.5 text-[11px] font-medium text-muted-foreground break-words"
                          >
                            {part}
                          </span>
                        ))}
                      </div>
                    ) : null}

                    {/* Quantity + Line Price */}
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <span className="inline-flex items-center rounded-full border border-border/50 bg-background/80 px-2.5 py-0.5 text-[11px] font-semibold text-foreground">
                        Qty: {item.quantity}
                        {item.quantity > 1
                          ? ` × ${formatPrice(item.price)}`
                          : ""}
                      </span>

                      <div className="flex items-baseline gap-1.5">
                        {hasCompareDiscount && item.compareAtPrice ? (
                          <span className="text-xs text-muted-foreground line-through tabular-nums">
                            {formatPrice(item.compareAtPrice * item.quantity)}
                          </span>
                        ) : null}
                        <span className="text-sm font-bold tabular-nums text-foreground">
                          {formatPrice(lineTotal)}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Essential Badges / Notices Row (Discount Savings, Final Sale, Pre-order) */}
                {hasCompareDiscount || item.finalSale || isPreorder ? (
                  <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-border/50 pt-2.5">
                    {hasCompareDiscount && savingsAmount > 0 ? (
                      <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                        <Sparkles className="h-3 w-3 shrink-0" />
                        <span>
                          You save {formatPrice(savingsAmount)}
                          {savingsPercent > 0 ? ` (${savingsPercent}% off)` : ""}
                        </span>
                      </span>
                    ) : null}

                    {item.finalSale ? (
                      <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/35 bg-amber-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-amber-700 dark:text-amber-300">
                        <AlertTriangle className="h-3 w-3 shrink-0" />
                        <span>Final Sale · Non-returnable</span>
                      </span>
                    ) : null}

                    {isPreorder ? (
                      <span className="inline-flex items-center gap-1 rounded-full border border-sky-500/30 bg-sky-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-sky-700 dark:text-sky-300">
                        <CalendarClock className="h-3 w-3 shrink-0" />
                        <span>
                          Pre-order
                          {preorderDate ? ` · Ships ${preorderDate}` : ""}
                        </span>
                      </span>
                    ) : null}
                  </div>
                ) : null}
              </div>
            </div>
          );
        })}
      </div>

      {/* Navigation controls & progress dots when multiple items */}
      {items.length > 1 ? (
        <div className="mt-3 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => scrollToIndex(safeIndex - 1)}
            aria-label="Previous item"
            className="flex h-7 w-7 items-center justify-center rounded-full border border-border/60 bg-background/80 text-muted-foreground transition-colors hover:text-foreground"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
          </button>

          <div className="flex items-center gap-1.5">
            {items.map((_, idx) => (
              <button
                key={idx}
                type="button"
                aria-label={`View item ${idx + 1}`}
                onClick={() => scrollToIndex(idx)}
                className={cn(
                  "h-1.5 rounded-full transition-all duration-300",
                  idx === safeIndex
                    ? "w-5 bg-foreground"
                    : "w-1.5 bg-muted-foreground/35 hover:bg-muted-foreground/60",
                )}
              />
            ))}
          </div>

          <button
            type="button"
            onClick={() => scrollToIndex(safeIndex + 1)}
            aria-label="Next item"
            className="flex h-7 w-7 items-center justify-center rounded-full border border-border/60 bg-background/80 text-muted-foreground transition-colors hover:text-foreground"
          >
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>
      ) : null}
    </div>
  );
}
