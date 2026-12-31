"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Award, CalendarClock, Coins, Download } from "lucide-react";
import { InfoTip } from "@/components/ui/info-tip";
import { useLoyaltyEarnRule } from "@/hooks/use-loyalty-earn-rule";
import { useActiveVisibility } from "@/hooks/use-active-visibility";
import { estimateEarnedPoints } from "@/lib/loyalty/earn-estimate";
import { cn } from "@/lib/utils";

export interface CheckoutSummaryHighlightsProps {
  hasDigitalItems: boolean;
  hasFeaturedItems: boolean;
  hasPreorderItems: boolean;
  totalSavings: number;
  pointsBaseAmount: number;
  formatPrice: (amount: number) => string;
  intervalMs?: number;
  className?: string;
}

interface HighlightLine {
  id: string;
  text: string;
  tip: string;
  icon?: "coins" | "featured" | "digital" | "preorder";
}

/**
 * Single-line cycling order highlights ticker for Checkout Order Summary (Storify v3.5.4).
 * - Strictly 1 single line of text (no wrapping).
 * - Zero AI sparkle icons; text-only for Digital, Savings, Featured, and Pre-order lines,
 *   with the real Coins icon only on the loyalty points line.
 * - True directional vertical animation (Up = Up, Down = Down).
 * - 10-second timer pausing offscreen/hidden tab and resetting to 0 on tap, `?`, or swipe.
 */
export function CheckoutSummaryHighlights({
  hasDigitalItems,
  hasFeaturedItems,
  hasPreorderItems,
  totalSavings,
  pointsBaseAmount,
  formatPrice,
  intervalMs = 10_000,
  className,
}: CheckoutSummaryHighlightsProps) {
  const reducedMotion = Boolean(useReducedMotion());
  const containerRef = useRef<HTMLDivElement | null>(null);
  const earnRule = useLoyaltyEarnRule();
  const [index, setIndex] = useState(0);
  const [direction, setDirection] = useState<1 | -1>(1);
  const [resetTick, setResetTick] = useState(0);
  const pointerStartY = useRef<number | null>(null);
  const didSwipe = useRef(false);

  const earnedPoints = useMemo(() => {
    if (!earnRule.enabled || pointsBaseAmount <= 0) return 0;
    return estimateEarnedPoints(pointsBaseAmount, earnRule.spendPerPoint, earnRule.bonusPercent);
  }, [earnRule, pointsBaseAmount]);

  const lines = useMemo<HighlightLine[]>(() => {
    const out: HighlightLine[] = [];

    if (hasDigitalItems) {
      out.push({
        id: "digital",
        text: "Digital products unlock instant download access",
        tip: "Your digital downloads unlock right away on the Order Complete screen and in your account.",
        icon: "digital",
      });
    }

    if (totalSavings > 0.005) {
      out.push({
        id: "savings",
        text: `You save ${formatPrice(totalSavings)} on this order`,
        tip: "Includes all item discounts, promo codes, and applied credits on this order.",
      });
    }

    if (hasFeaturedItems) {
      out.push({
        id: "featured",
        text: "Includes curated Featured picks",
        tip: "Your bag includes hand-picked Featured products from top-rated stores.",
        icon: "featured",
      });
    }

    if (hasPreorderItems) {
      out.push({
        id: "preorder",
        text: "Pre-order items ship on release date",
        tip: "Pre-order items ship as soon as they are released. You'll receive live tracking updates.",
        icon: "preorder",
      });
    }

    if (earnedPoints > 0) {
      out.push({
        id: "points",
        text: `Earn ~${earnedPoints.toLocaleString()} coins on this order`,
        tip: "Points are added after order completion and can be exchanged into real Store Credit.",
        icon: "coins",
      });
    }

    return out;
  }, [hasDigitalItems, hasFeaturedItems, hasPreorderItems, totalSavings, earnedPoints, formatPrice]);

  const isVisible = useActiveVisibility(containerRef, lines.length > 1);

  const restartTimer = useCallback(() => {
    setResetTick((prev) => prev + 1);
  }, []);

  const stepLine = useCallback(
    (dir: 1 | -1) => {
      if (lines.length <= 1) return;
      setDirection(dir);
      setIndex((prev) => (prev + dir + lines.length) % lines.length);
      restartTimer();
    },
    [lines.length, restartTimer],
  );

  useEffect(() => {
    if (lines.length <= 1 || !isVisible) return;
    const id = window.setInterval(() => {
      setDirection(1);
      setIndex((prev) => (prev + 1) % lines.length);
    }, intervalMs);
    return () => window.clearInterval(id);
  }, [lines.length, isVisible, intervalMs, resetTick]);

  if (lines.length === 0) return null;

  const safeIndex = ((index % lines.length) + lines.length) % lines.length;
  const current = lines[safeIndex] ?? lines[0];

  const handlePointerDown = (e: PointerEvent<HTMLDivElement>) => {
    pointerStartY.current = e.clientY;
    didSwipe.current = false;
  };

  const handlePointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (pointerStartY.current === null || didSwipe.current) return;
    const deltaY = e.clientY - pointerStartY.current;
    if (Math.abs(deltaY) >= 16) {
      didSwipe.current = true;
      stepLine(deltaY < 0 ? 1 : -1);
    }
  };

  const handlePointerUp = () => {
    pointerStartY.current = null;
  };

  return (
    <div
      ref={containerRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onClick={() => {
        if (didSwipe.current) {
          didSwipe.current = false;
          return;
        }
        restartTimer();
      }}
      className={cn(
        "relative flex h-10 cursor-pointer touch-pan-x select-none items-center justify-between gap-2 overflow-hidden rounded-2xl border border-border/60 bg-background/85 px-3.5 text-xs font-medium text-foreground shadow-sm",
        className,
      )}
    >
      <div className="min-w-0 flex-1 overflow-hidden">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={current.id}
            initial={
              reducedMotion
                ? false
                : { opacity: 0, y: direction > 0 ? 10 : -10 }
            }
            animate={{ opacity: 1, y: 0 }}
            exit={
              reducedMotion
                ? { opacity: 0 }
                : { opacity: 0, y: direction > 0 ? -10 : 10 }
            }
            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            className="flex min-w-0 items-center gap-2 whitespace-nowrap"
          >
            {current.icon === "coins" ? (
              <Coins className="h-4 w-4 shrink-0 text-amber-500" />
            ) : current.icon === "featured" ? (
              <Award className="h-4 w-4 shrink-0 text-amber-500" />
            ) : current.icon === "digital" ? (
              <Download className="h-4 w-4 shrink-0 text-violet-500" />
            ) : current.icon === "preorder" ? (
              <CalendarClock className="h-4 w-4 shrink-0 text-blue-500" />
            ) : null}
            <span className="truncate leading-none">{current.text}</span>
          </motion.div>
        </AnimatePresence>
      </div>

      <div
        className="shrink-0"
        onClick={(e) => {
          e.stopPropagation();
          restartTimer();
        }}
      >
        <InfoTip text={current.tip} />
      </div>
    </div>
  );
}
