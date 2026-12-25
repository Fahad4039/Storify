"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { motion, useReducedMotion } from "motion/react";
import { useCurrency } from "@/providers/currency-provider";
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
  /** Animation duration in milliseconds (default 320ms). */
  durationMs?: number;
}

/**
 * Smooth GPU-friendly counter animation for prices across the storefront.
 * Renders the exact initial value on SSR/first mount (zero hydration mismatch),
 * then smoothly rolls between values whenever quantity, variant, or currency totals change.
 */
export function AnimatedPrice({
  value,
  amount,
  formatPrice: formatPriceProp,
  format: formatProp,
  className,
  style,
  durationMs = 320,
}: AnimatedPriceProps) {
  const { formatPrice: storeFormatPrice } = useCurrency();
  const resolvedFormat = formatPriceProp ?? formatProp ?? storeFormatPrice;
  const rawTarget = value ?? amount ?? 0;
  const reducedMotion = Boolean(useReducedMotion());
  const safeTarget = Number.isFinite(rawTarget) ? rawTarget : 0;
  const [displayed, setDisplayed] = useState<number>(safeTarget);
  const currentRef = useRef<number>(safeTarget);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    const startVal = currentRef.current;
    if (
      reducedMotion ||
      !Number.isFinite(startVal) ||
      Math.abs(safeTarget - startVal) < 0.001
    ) {
      currentRef.current = safeTarget;
      setDisplayed(safeTarget);
      return;
    }

    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }

    const startTime = performance.now();
    const delta = safeTarget - startVal;

    const tick = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / durationMs);
      // Cubic ease-out for crisp, natural deceleration
      const eased = 1 - Math.pow(1 - progress, 3);
      const next = progress >= 1 ? safeTarget : startVal + delta * eased;
      currentRef.current = next;
      setDisplayed(next);

      if (progress < 1) {
        rafRef.current = window.requestAnimationFrame(tick);
      } else {
        rafRef.current = null;
      }
    };

    rafRef.current = window.requestAnimationFrame(tick);
    return () => {
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [safeTarget, durationMs, reducedMotion]);

  return (
    <span className={cn("tabular-nums", className)} style={style}>
      {resolvedFormat(displayed)}
    </span>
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
 * Compare-at (cut) price with an animated strikethrough line sweeping across
 * and matching the full font size of the active price.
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
        className="pointer-events-none absolute left-0 right-0 top-1/2 h-[2px] -translate-y-1/2 rounded-full bg-current opacity-85"
      />
    </span>
  );
}
