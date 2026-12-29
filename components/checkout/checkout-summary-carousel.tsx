"use client";

import { useEffect, useRef, useState } from "react";
import { motion } from "motion/react";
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
  editCartLabel?: string;
  onViewCart?: () => void;
  formatPrice: (amount: number) => string;
  autoAdvanceMs?: number;
}

/**
 * Flagship Mobile Horizontal Product Summary Carousel (Storify v3.5.1).
 * - Subtle primary-color border glow on every item card.
 * - Single-item box is centered cleanly in the viewport (never pushed to a side).
 * - Multi-item carousel snaps centered with smooth 15-second auto-advance.
 */
export function CheckoutSummaryCarousel({
  items,
  totalUnits,
  editCartLabel = "View Cart",
  onViewCart,
  formatPrice,
  autoAdvanceMs = 15_000,
}: CheckoutSummaryCarouselProps) {
  const scrollerRef = useRef<HTMLDivElement>(null);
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
    if (!hasMultiple || paused) return;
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
  }, [hasMultiple, items.length, paused, autoAdvanceMs]);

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
    <div className="space-y-2.5">
      {/* Compact top meta bar */}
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

      {/* Horizontal snapping cards track — centered for single item, snap-center for multiple */}
      <div
        ref={scrollerRef}
        onScroll={handleScroll}
        onPointerEnter={() => setPaused(true)}
        onPointerLeave={() => setPaused(false)}
        onTouchStart={() => setPaused(true)}
        onTouchEnd={() => setPaused(false)}
        className={cn(
          "flex snap-x snap-mandatory overflow-x-auto scroll-smooth py-1.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden",
          hasMultiple ? "gap-3 px-2" : "justify-center px-1",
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

          return (
            <div
              key={lineKey}
              className={cn(
                "shrink-0 snap-center",
                hasMultiple ? "w-[88%]" : "mx-auto w-full max-w-[420px]",
              )}
            >
              <div
                className="flex h-full flex-col justify-between rounded-[22px] border border-primary/40 bg-background/92 p-3.5 ring-1 ring-primary/15 backdrop-blur-md transition-shadow"
                style={{
                  boxShadow:
                    "0 0 0 1px color-mix(in srgb, var(--primary) 18%, transparent), 0 0 22px -6px color-mix(in srgb, var(--primary) 38%, transparent), 0 10px 24px -14px rgba(0,0,0,0.22)",
                }}
              >
                {/* Top Row: Studio Thumbnail + Floating Qty Pill + Title & Variants */}
                <div className="flex items-start gap-3.5">
                  <div className="relative h-[82px] w-[82px] shrink-0 rounded-2xl border border-primary/25 bg-muted/35 p-1.5">
                    <div className="relative h-full w-full overflow-hidden rounded-xl bg-background">
                      {item.image ? (
                        <AppImage
                          src={item.image}
                          alt={item.name}
                          fill
                          sizes="82px"
                          className="object-contain p-1"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-muted-foreground">
                          <Package className="h-6 w-6" />
                        </div>
                      )}
                    </div>
                    <span className="absolute -right-1.5 -top-1.5 inline-flex min-w-[24px] items-center justify-center rounded-full bg-foreground px-1.5 py-0.5 text-[10px] font-bold tabular-nums text-background shadow-sm ring-2 ring-background">
                      ×{item.quantity}
                    </span>
                  </div>

                  <div className="min-w-0 flex-1 space-y-1.5 pt-0.5">
                    <p className="text-[14px] font-bold leading-snug tracking-tight text-foreground break-words [overflow-wrap:anywhere]">
                      {item.name}
                    </p>

                    {item.variantLabelLines.length > 0 ? (
                      <div className="flex flex-wrap gap-1">
                        {item.variantLabelLines.map((part, idx) => (
                          <span
                            key={idx}
                            className="rounded-lg border border-border/60 bg-muted/40 px-2 py-0.5 text-[11px] font-medium text-muted-foreground break-words"
                          >
                            {part}
                          </span>
                        ))}
                      </div>
                    ) : null}
                  </div>
                </div>

                {/* Bottom Pricing + Essential Status Strip */}
                <div className="mt-3 space-y-2 border-t border-border/50 pt-2.5">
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

                  {hasCompareDiscount || item.finalSale || isPreorder ? (
                    <div className="flex flex-wrap items-center gap-1.5">
                      {hasCompareDiscount && savingsAmount > 0 ? (
                        <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                          <Sparkles className="h-3 w-3 shrink-0" />
                          <span>
                            Save {formatPrice(savingsAmount)}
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
            </div>
          );
        })}
      </div>

      {/* Animated 15-second progress dots + subtle controls */}
      {hasMultiple ? (
        <div className="flex items-center justify-between gap-2 px-1">
          <button
            type="button"
            onClick={() => scrollToIndex(safeIndex - 1)}
            aria-label="Previous item"
            className="flex h-7 w-7 items-center justify-center rounded-full border border-border/60 bg-background/85 text-muted-foreground transition-colors hover:text-foreground"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
          </button>

          <div className="flex items-center gap-1.5">
            {items.map((_, idx) => {
              const isActive = idx === safeIndex;
              return (
                <button
                  key={idx}
                  type="button"
                  aria-label={`View item ${idx + 1}`}
                  onClick={() => scrollToIndex(idx)}
                  className={cn(
                    "relative h-1.5 overflow-hidden rounded-full transition-all duration-300",
                    isActive
                      ? "w-7 bg-muted-foreground/25"
                      : "w-1.5 bg-muted-foreground/35 hover:bg-muted-foreground/60",
                  )}
                >
                  {isActive ? (
                    <motion.span
                      key={`fill-${safeIndex}-${paused ? "paused" : "run"}`}
                      initial={{ width: "0%" }}
                      animate={{ width: paused ? "100%" : "100%" }}
                      transition={{
                        duration: paused ? 0.15 : autoAdvanceMs / 1000,
                        ease: "linear",
                      }}
                      className="absolute inset-y-0 left-0 rounded-full bg-foreground"
                    />
                  ) : null}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => scrollToIndex(safeIndex + 1)}
            aria-label="Next item"
            className="flex h-7 w-7 items-center justify-center rounded-full border border-border/60 bg-background/85 text-muted-foreground transition-colors hover:text-foreground"
          >
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>
      ) : null}
    </div>
  );
}
