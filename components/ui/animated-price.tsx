"use client";

import { type CSSProperties } from "react";
import { motion, useReducedMotion } from "motion/react";
import { useCurrency } from "@/providers/currency-provider";
import { RollingCounter } from "@/components/ui/rolling-counter";
import { cn } from "@/lib/utils";

interface AnimatedPriceProps {
  /** Numeric price value to display and animate toward on changes. */
  value?: number;
  /** Alias for `value`. */
  amount?: number;
  /** Optional custom formatter; defaults to `useCurrency().formatPrice`. */
  formatPrice?: (amount: number) => string;
  /** Alias for `formatPrice`. */
  format?: (amount: number) => string;
  className?: string;
  style?: CSSProperties;
  /** Animation duration in milliseconds (default 440ms). */
  durationMs?: number;
  /** Roll digits up from 0 on initial mount. Default: true. */
  animateOnMount?: boolean;
}

/**
 * Smooth GPU digit-rolling counter for prices across Storefront, Cart, Checkout, and Dashboards.
 */
export function AnimatedPrice({
  value,
  amount,
  formatPrice: formatPriceProp,
  format: formatProp,
  className,
  style,
  durationMs = 440,
  animateOnMount = true,
}: AnimatedPriceProps) {
  const { formatPrice: storeFormatPrice } = useCurrency();
  const resolvedFormat = formatPriceProp ?? formatProp ?? storeFormatPrice;
  const rawTarget = value ?? amount ?? 0;
  const safeTarget = Number.isFinite(rawTarget) ? rawTarget : 0;
  const formatted = resolvedFormat(safeTarget);

  return (
    <RollingCounter
      value={formatted}
      className={className}
      style={style}
      durationMs={durationMs}
      animateOnMount={animateOnMount}
    />
  );
}

interface AnimatedStrikethroughPriceProps {
  value?: number;
  amount?: number;
  formatPrice?: (amount: number) => string;
  format?: (amount: number) => string;
  className?: string;
  style?: CSSProperties;
}

/**
 * Compare-at (cut) price with an animated strikethrough line sweeping across.
 */
export function AnimatedStrikethroughPrice({
  value,
  amount,
  formatPrice,
  format,
  className,
  style,
}: AnimatedStrikethroughPriceProps) {
  const reducedMotion = Boolean(useReducedMotion());
  const resolvedValue = value ?? amount ?? 0;

  return (
    <span
      className={cn(
        "relative inline-flex shrink-0 items-center whitespace-nowrap tabular-nums",
        className,
      )}
      style={style}
    >
      <AnimatedPrice
        value={resolvedValue}
        formatPrice={formatPrice}
        format={format}
      />
      <motion.span
        key={`strike-${resolvedValue}`}
        aria-hidden="true"
        initial={reducedMotion ? { scaleX: 1 } : { scaleX: 0 }}
        animate={{ scaleX: 1 }}
        transition={{ duration: 0.48, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
        style={{ transformOrigin: "left center" }}
        className="pointer-events-none absolute left-0 right-0 top-1/2 h-[1.5px] -translate-y-1/2 rounded-full bg-current opacity-80"
      />
    </span>
  );
}
