"use client";

import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { useReducedMotion } from "motion/react";
import { cn } from "@/lib/utils";

const DIGITS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9] as const;

interface RollingDigitProps {
  digit: number;
  delayMs?: number;
  durationMs?: number;
  reducedMotion: boolean;
}

function RollingDigit({
  digit,
  delayMs = 0,
  durationMs = 480,
  reducedMotion,
}: RollingDigitProps) {
  return (
    <span
      aria-hidden="true"
      className="relative inline-block h-[1.15em] overflow-hidden align-bottom leading-[1.15em]"
      style={{ width: "0.62em" }}
    >
      <span
        className="flex flex-col will-change-transform"
        style={{
          transform: `translate3d(0, -${digit * 10}%, 0)`,
          transition: reducedMotion
            ? "none"
            : `transform ${durationMs}ms cubic-bezier(0.22, 1, 0.36, 1) ${delayMs}ms`,
        }}
      >
        {DIGITS.map((d) => (
          <span
            key={d}
            className="flex h-[1.15em] items-center justify-center leading-[1.15em]"
          >
            {d}
          </span>
        ))}
      </span>
    </span>
  );
}

export interface RollingCounterProps {
  /** Number or pre-formatted numeric string (e.g. "1,090", "$2,605.00", 42). */
  value: string | number;
  className?: string;
  style?: CSSProperties;
  /** Roll digits up from 0 when first appearing in the viewport. Default: true. */
  animateOnMount?: boolean;
  /** Transition duration per digit in ms. Default: 480ms. */
  durationMs?: number;
}

/**
 * Site-wide GPU-Accelerated Smooth Odometer / Digit-Rolling Counter (Storify v3.4.4):
 * - Rolls each digit column vertically (0 -> 1 -> ... -> target) on GPU `translate3d`.
 * - Non-digit symbols (currency codes, commas, decimals, %) stay crisp and stationary.
 * - On live updates (+ / - quantity, price changes, live KPIs), only changed digits roll
 *   smoothly with zero jitter or reset.
 */
export function RollingCounter({
  value,
  className,
  style,
  animateOnMount = true,
  durationMs = 480,
}: RollingCounterProps) {
  const reducedMotion = Boolean(useReducedMotion());
  const text = String(value ?? "");
  const containerRef = useRef<HTMLSpanElement | null>(null);
  const [revealed, setRevealed] = useState(!animateOnMount || reducedMotion);
  const hasMountedOnceRef = useRef(false);

  // Trigger smooth 0 -> target roll when scrolled into view (or immediately if visible)
  useEffect(() => {
    if (!animateOnMount || reducedMotion || revealed) return;
    const el = containerRef.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      const raf = window.requestAnimationFrame(() => setRevealed(true));
      return () => window.cancelAnimationFrame(raf);
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          window.requestAnimationFrame(() => setRevealed(true));
          observer.disconnect();
        }
      },
      { threshold: 0.05 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [animateOnMount, reducedMotion, revealed]);

  useEffect(() => {
    if (revealed) {
      const id = window.setTimeout(() => {
        hasMountedOnceRef.current = true;
      }, durationMs + 180);
      return () => window.clearTimeout(id);
    }
    return undefined;
  }, [revealed, durationMs]);

  const chars = useMemo(() => Array.from(text), [text]);
  const hasDigits = useMemo(() => /\d/.test(text), [text]);

  if (!hasDigits) {
    return (
      <span className={cn("tabular-nums", className)} style={style}>
        {text}
      </span>
    );
  }

  // Assign stable right-to-left keys for digit slots so adding/removing leading digits
  // (e.g. 9 -> 10 or 999 -> 1,000) keeps existing right-hand digits anchored cleanly.
  let digitOrder = 0;

  return (
    <span
      ref={containerRef}
      aria-label={text}
      className={cn(
        "inline-flex items-baseline whitespace-nowrap tabular-nums",
        className,
      )}
      style={style}
    >
      <span className="sr-only">{text}</span>
      {chars.map((ch, idx) => {
        const fromRight = chars.length - 1 - idx;
        if (ch >= "0" && ch <= "9") {
          const targetDigit = ch.charCodeAt(0) - 48;
          const displayDigit = revealed ? targetDigit : 0;
          const stagger = hasMountedOnceRef.current ? 0 : Math.min(digitOrder * 32, 180);
          digitOrder += 1;
          return (
            <RollingDigit
              key={`d-${fromRight}`}
              digit={displayDigit}
              delayMs={stagger}
              durationMs={durationMs}
              reducedMotion={reducedMotion}
            />
          );
        }
        return (
          <span
            key={`s-${fromRight}-${ch}`}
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
