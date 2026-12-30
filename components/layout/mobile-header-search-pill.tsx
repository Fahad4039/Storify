"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Search } from "lucide-react";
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

/**
 * Compact Header Box 2 search trigger (Storify v3.5.4):
 * - Follows the 10-second auto-cycle rule with true vertical upward transition.
 * - Automatically pauses whenever the browser tab is hidden or header is off-screen.
 * - Resets timer to 0 on touch/click.
 */
export function MobileHeaderSearchPill({
  placeholders,
  onOpenSearch,
  className,
}: MobileHeaderSearchPillProps) {
  const pillRef = useRef<HTMLButtonElement | null>(null);
  const items =
    placeholders.length > 0 ? placeholders : DEFAULT_PLACEHOLDERS;
  const isActive = useActiveVisibility(pillRef, items.length > 1);

  const [phraseIdx, setPhraseIdx] = useState(0);
  const [resetTick, setResetTick] = useState(0);

  const activePhrase = items[phraseIdx % items.length] ?? DEFAULT_PLACEHOLDERS[0];

  useEffect(() => {
    if (items.length <= 1 || !isActive) return;
    const timer = window.setInterval(() => {
      setPhraseIdx((i) => (i + 1) % items.length);
    }, 10_000);
    return () => window.clearInterval(timer);
  }, [items.length, isActive, resetTick]);

  return (
    <button
      ref={pillRef}
      type="button"
      onClick={() => {
        setResetTick((t) => t + 1);
        onOpenSearch();
      }}
      aria-label="Open search"
      className={cn(
        "flex min-w-0 flex-1 items-center gap-1.5 overflow-hidden text-left text-foreground/60 transition-colors hover:text-foreground",
        className,
      )}
    >
      <Search className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span className="relative block h-[14px] min-w-0 flex-1 overflow-hidden">
        <AnimatePresence mode="wait" initial={false}>
          <motion.span
            key={`${phraseIdx}-${activePhrase}`}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
            className="block truncate text-[11px] font-medium leading-[14px]"
          >
            {activePhrase}
          </motion.span>
        </AnimatePresence>
      </span>
    </button>
  );
}
