"use client";

import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { motion, useReducedMotion } from "motion/react";
import { useCurrency } from "@/providers/currency-provider";
import { cn } from "@/lib/utils";

const DIGITS = ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9"] as const;

/**
 * Single GPU-composited vertical digit drum (0-9).
 * Uses `translate3d` so digit rolling runs strictly on the compositor thread
 * with zero per-frame React re-renders or CPU churn.
 */
function OdometerDigit({
  digit,
  durationMs = 380,
  reducedMotion = false,
}: {
  digit: number;
  durationMs?: number;
  reducedMotion?: boolean;
}) {
  const safeDigit = Math.max(0, Math.min(9, digit));

  if (reducedMotion) {
    return <span className="inline-block tabular-nums">{safeDigit}</span>;
  }

  return (
    <span
      aria-hidden="true"
      className="relative inline-block h-[1.15em] overflow-hidden align-bottom tabular-nums"
      style={{ lineHeight: "1.15em" }}
    >
      <span
        className="flex flex-col will-change-transform"
        style={{
          transform: `translate3d(0, -${(safeDigit * 1.15).toFixed(2)}em, 0)`,
          transition: `transform ${durationMs}ms cubic-bezier(0.22, 1, 0.36, 1)`,
        }}
      >
        {DIGITS.map((d) => (
          <span
            key={d}
            className="flex h-[1.15em] shrink-0 items-center justify-center leading-none"
          >
            {d}
          </span>
        ))}
      </span>
    </span>
  );
}

/**
 * Renders any formatted numeric string (currency, integer, decimal, percent,
 * compact KPI like "$1,090.00" or "2,550") with silky GPU-accelerated per-digit
 * rolling drums. On mount, optionally rolls smoothly from 0 -> target value.
 */
export function SmoothCounter({
  value,
  formatted,
  format,
  animateOnMount = false,
  durationMs = 420,
  className,
  style,
}: {
  /** Numeric value (used when `formatted` is not supplied). */
  value?: number;
  /** Pre-formatted string containing digits to roll (e.g. "LRD 2,605.00" or "1,090"). */
  formatted?: string;
  /** Optional custom formatter when passing numeric `value`. */
  format?: (val: number) => string;
  /** When true, rolls digits smoothly from 0 on initial client mount. */
  animateOnMount?: boolean;
  /** Transition duration in ms (default 420ms). */
  durationMs?: number;
  className?: string;
  style?: CSSProperties;
}) {
  const reducedMotion = Boolean(useReducedMotion());
  const safeVal = Number.isFinite(value ?? NaN) ? (value as number) : 0;

  const targetText = useMemo(() => {
    if (typeof formatted === "string") return formatted;
    if (format) return format(safeVal);
    return safeVal.toLocaleString();
  }, [formatted, format, safeVal]);

  const [mounted, setMounted] = useState(!animateOnMount);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    if (!animateOnMount || reducedMotion) {
      setMounted(true);
      return;
    }
    rafRef.current = window.requestAnimationFrame(() => {
      setMounted(true);
    });
    return () => {
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
      }
    };
  }, [animateOnMount, reducedMotion]);

  const displayText = useMemo(() => {
    if (mounted || reducedMotion) return targetText;
    return targetText.replace(/\d/g, "0");
  }, [mounted, reducedMotion, targetText]);

  const chars = useMemo(() => Array.from(displayText), [displayText]);

  return (
    <span
      className={cn("inline-flex items-center leading-[1.15] tabular-nums", className)}
      style={style}
      aria-label={targetText}
    >
      <span className="sr-only">{targetText}</span>
      {chars.map((ch, idx) => {
        // Key right-to-left so adding a leading digit (e.g. 99 -> 100) keeps
        // existing ones/tens columns smoothly rolling without remounting.
        const rtlKey = chars.length - idx;
        if (ch >= "0" && ch <= "9") {
          return (
            <OdometerDigit
              key={`d-${rtlKey}`}
              digit={ch.charCodeAt(0) - 48}
              durationMs={durationMs}
              reducedMotion={reducedMotion}
            />
          );
        }
        return (
          <span
            key={`c-${rtlKey}-${ch}`}
            aria-hidden="true"
            className="inline-block whitespace-pre"
          >
            {ch}
          </span>
        );
      })}
    </span>
  );
}

interface AnimatedPriceProps {
  /** Numeric price value to display and animate toward on changes. */
  value?: number;
  /** Alias for `value`. */
  amount?: number;
  /** Optional custom formatter; defaults to `useCurrency().formatPrice`. */
  formatPrice?: (amount: number) => string;
  /** Alias for `formatPrice`. */
  format?: (amount: number) => string;
  /** Optional mount roll from 0 -> target. */
  animateOnMount?: boolean;
  className?: string;
  style?: CSSProperties;
  /** Animation duration in milliseconds (default 380ms). */
  durationMs?: number;
}

/**
 * Smooth GPU-composited odometer counter for prices across the storefront,
 * cart, checkout, account, vendor, and admin dashboards.
 * Renders the exact formatted value on SSR/hydration with zero JS rAF loop.
 */
export function AnimatedPrice({
  value,
  amount,
  formatPrice: formatPriceProp,
  format: formatProp,
  animateOnMount = false,
  className,
  style,
  durationMs = 380,
}: AnimatedPriceProps) {
  const { formatPrice: storeFormatPrice } = useCurrency();
  const resolvedFormat = formatPriceProp ?? formatProp ?? storeFormatPrice;
  const rawTarget = value ?? amount ?? 0;
  const safeTarget = Number.isFinite(rawTarget) ? rawTarget : 0;
  const formatted = resolvedFormat(safeTarget);

  return (
    <SmoothCounter
      formatted={formatted}
      animateOnMount={animateOnMount}
      durationMs={durationMs}
      className={className}
      style={style}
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
        "relative inline-flex shrink-0 items-center whitespace-nowrap font-normal tabular-nums",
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
        transition={{ duration: 0.42, delay: 0.06, ease: [0.22, 1, 0.36, 1] }}
        style={{ transformOrigin: "left center" }}
        className="pointer-events-none absolute left-0 right-0 top-1/2 h-[1.5px] -translate-y-1/2 rounded-full bg-current opacity-80"
      />
    </span>
  );
}
