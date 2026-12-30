"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { CalendarClock, Coins, Sparkles, Tag, Zap, type LucideIcon } from "lucide-react";
import { InfoTip } from "@/components/ui/info-tip";
import { useLoyaltyEarnRule } from "@/hooks/use-loyalty-earn-rule";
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
  Icon: LucideIcon;
  iconClass: string;
}

/**
 * Single-line cycling order highlights ticker for Checkout Order Summary (Storify v3.5.3).
 * - Rotates applicable order perks one by one every 10 seconds.
 * - Tapping the row, tapping `?`, or swiping up/down resets the 10-second timer back to 0.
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
  const earnRule = useLoyaltyEarnRule();
  const estimatedPoints = estimateEarnedPoints(earnRule, pointsBaseAmount, 0);

  const lines = useMemo<HighlightLine[]>(() => {
    const list: HighlightLine[] = [];

    if (hasDigitalItems) {
      list.push({
        id: "digital",
        text: "Digital products get instant access",
        tip: "Your digital items unlock right away on the order confirmation screen and in your account.",
        Icon: Zap,
        iconClass: "text-cyan-600 dark:text-cyan-400",
      });
    }

    if (totalSavings > 0.005) {
      list.push({
        id: "savings",
        text: `Congratulations! You saved ${formatPrice(totalSavings)} overall on your items`,
        tip: "Includes all product discounts and applied promo savings on this order.",
        Icon: Tag,
        iconClass: "text-emerald-600 dark:text-emerald-400",
      });
    }

    if (hasFeaturedItems) {
      list.push({
        id: "featured",
        text: "You're living in the future with Featured items",
        tip: "Your cart includes hand-picked Featured products selected by our store.",
        Icon: Sparkles,
        iconClass: "text-violet-600 dark:text-violet-400",
      });
    }

    if (hasPreorderItems) {
      list.push({
        id: "preorder",
        text: "Pre-order items need extra time before dispatch",
        tip: "Pre-order products ship as soon as their scheduled release window opens.",
        Icon: CalendarClock,
        iconClass: "text-sky-600 dark:text-sky-400",
      });
    }

    if (estimatedPoints > 0) {
      list.push({
        id: "points",
        text: `You'll earn about ${estimatedPoints.toLocaleString()} points on this order`,
        tip: "They're yours to spend after delivery and the return window.",
        Icon: Coins,
        iconClass: "text-amber-500 dark:text-amber-400",
      });
    }

    return list;
  }, [
    hasDigitalItems,
    totalSavings,
    formatPrice,
    hasFeaturedItems,
    hasPreorderItems,
    estimatedPoints,
  ]);

  const [index, setIndex] = useState(0);
  const [direction, setDirection] = useState<1 | -1>(1);
  const [timerEpoch, setTimerEpoch] = useState(0);
  const pointerStartY = useRef<number | null>(null);
  const didSwipe = useRef(false);

  const safeIndex = lines.length > 0 ? index % lines.length : 0;
  const active = lines[safeIndex];

  const resetTimer = useCallback(() => {
    setTimerEpoch((prev) => prev + 1);
  }, []);

  const stepLine = useCallback(
    (dir: 1 | -1) => {
      if (lines.length <= 1) {
        resetTimer();
        return;
      }
      setDirection(dir);
      setIndex((prev) => (prev + dir + lines.length) % lines.length);
      resetTimer();
    },
    [lines.length, resetTimer],
  );

  useEffect(() => {
    if (lines.length <= 1) return;
    const timer = window.setInterval(() => {
      setDirection(1);
      setIndex((prev) => (prev + 1) % lines.length);
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [lines.length, intervalMs, timerEpoch]);

  if (!active) return null;

  const ActiveIcon = active.Icon;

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

  const handleTap = () => {
    if (didSwipe.current) {
      didSwipe.current = false;
      return;
    }
    resetTimer();
  };

  return (
    <div
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onClick={handleTap}
      className={cn(
        "relative flex min-h-[42px] touch-pan-x select-none items-center justify-between gap-2 overflow-hidden rounded-2xl border border-border/60 bg-background/85 px-3.5 py-2.5 text-xs font-medium text-foreground shadow-sm",
        lines.length > 1 && "cursor-pointer",
        className,
      )}
    >
      <div className="min-w-0 flex-1 overflow-hidden">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={active.id}
            initial={
              reducedMotion
                ? { opacity: 0 }
                : { opacity: 0, y: direction > 0 ? 10 : -10 }
            }
            animate={{ opacity: 1, y: 0 }}
            exit={
              reducedMotion
                ? { opacity: 0 }
                : { opacity: 0, y: direction > 0 ? -10 : 10 }
            }
            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            className="flex items-center gap-2"
          >
            <ActiveIcon
              className={cn("h-4 w-4 shrink-0", active.iconClass)}
              aria-hidden="true"
            />
            <span className="leading-snug text-foreground/95">{active.text}</span>
          </motion.div>
        </AnimatePresence>
      </div>

      <div
        className="shrink-0"
        onClick={(e) => {
          e.stopPropagation();
          resetTimer();
        }}
        onPointerDown={(e) => {
          e.stopPropagation();
          resetTimer();
        }}
      >
        <InfoTip text={active.tip} />
      </div>
    </div>
  );
}
