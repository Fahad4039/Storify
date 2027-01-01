"use client";

import { useEffect, useRef, useState, type PointerEvent } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Flame, Search, Store, Tag } from "lucide-react";
import { useActiveVisibility } from "@/hooks/use-active-visibility";
import { cn } from "@/lib/utils";

interface MobileHeaderSearchPillProps {
  placeholders: string[];
  onOpenSearch: () => void;
  className?: string;
}

const DEFAULT_PLACEHOLDERS = [
  "Search products...",
  "Search trending deals...",
  "Search brands & categories...",
];

const ROW_ICONS = [Search, Flame, Tag, Store] as const;

/**
 * Compact Header Box 2 search trigger (Storify Launch 1.0.1):
 * - Supports manual finger swipe UP and DOWN (just like Box 3) to switch rows & icons immediately.
 * - Follows the 10-second auto-cycle rule with directional vertical animation.
 * - Automatically pauses whenever the browser tab is hidden or header is off-screen.
 * - Resets timer to 0 on touch/swipe/click.
 */
export function MobileHeaderSearchPill({
  placeholders,
  onOpenSearch,
  className,
}: MobileHeaderSearchPillProps) {
  const reducedMotion = Boolean(useReducedMotion());
  const pillRef = useRef<HTMLButtonElement | null>(null);
  const items =
    placeholders.length > 0 ? placeholders : DEFAULT_PLACEHOLDERS;
  const isActive = useActiveVisibility(pillRef, items.length > 1);

  const [phraseIdx, setPhraseIdx] = useState(0);
  const [direction, setDirection] = useState<1 | -1>(1);
  const [resetTick, setResetTick] = useState(0);

  const pointerStartY = useRef<number | null>(null);
  const didSwipe = useRef(false);

  const safeIdx =
    items.length > 0
      ? ((phraseIdx % items.length) + items.length) % items.length
      : 0;
  const activePhrase = items[safeIdx] ?? DEFAULT_PLACEHOLDERS[0];
  const ActiveIcon = ROW_ICONS[safeIdx % ROW_ICONS.length] ?? Search;

  useEffect(() => {
    if (items.length <= 1 || !isActive) return;
    const timer = window.setInterval(() => {
      setDirection(1);
      setPhraseIdx((i) => (i + 1) % items.length);
    }, 10_000);
    return () => window.clearInterval(timer);
  }, [items.length, isActive, resetTick]);

  const stepRow = (dir: 1 | -1) => {
    if (items.length <= 1) return;
    setDirection(dir);
    setPhraseIdx((prev) => (prev + dir + items.length) % items.length);
    setResetTick((t) => t + 1);
  };

  const handlePointerDown = (e: PointerEvent<HTMLButtonElement>) => {
    pointerStartY.current = e.clientY;
    didSwipe.current = false;
    setResetTick((t) => t + 1);
  };

  const handlePointerMove = (e: PointerEvent<HTMLButtonElement>) => {
    if (pointerStartY.current === null || didSwipe.current || items.length <= 1) return;
    const deltaY = e.clientY - pointerStartY.current;
    if (Math.abs(deltaY) >= 14) {
      didSwipe.current = true;
      stepRow(deltaY < 0 ? 1 : -1);
    }
  };

  const handlePointerUp = () => {
    pointerStartY.current = null;
  };

  return (
    <button
      ref={pillRef}
      type="button"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onClick={() => {
        if (didSwipe.current) {
          didSwipe.current = false;
          return;
        }
        setResetTick((t) => t + 1);
        onOpenSearch();
      }}
      aria-label="Open search"
      className={cn(
        "flex min-w-0 flex-1 touch-pan-x select-none items-center gap-1.5 overflow-hidden text-left text-foreground/65 transition-colors hover:text-foreground",
        className,
      )}
    >
      <span className="relative flex h-4 w-4 shrink-0 items-center justify-center overflow-hidden">
        <AnimatePresence mode="wait" initial={false} custom={direction}>
          <motion.span
            key={`icon-${safeIdx}`}
            custom={direction}
            initial={reducedMotion ? { opacity: 0 } : { opacity: 0, y: direction > 0 ? 10 : -10, scale: 0.85 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: direction > 0 ? -10 : 10, scale: 0.85 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className="inline-flex items-center justify-center"
          >
            <ActiveIcon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          </motion.span>
        </AnimatePresence>
      </span>
      <span className="relative block h-[15px] min-w-0 flex-1 overflow-hidden">
        <AnimatePresence mode="wait" initial={false} custom={direction}>
          <motion.span
            key={`${safeIdx}-${activePhrase}`}
            custom={direction}
            initial={reducedMotion ? { opacity: 0 } : { opacity: 0, y: direction > 0 ? 11 : -11 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: direction > 0 ? -11 : 11 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className="block truncate text-[11px] font-medium leading-[15px]"
          >
            {activePhrase}
          </motion.span>
        </AnimatePresence>
      </span>
    </button>
  );
}
