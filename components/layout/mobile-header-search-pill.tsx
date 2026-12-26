"use client";

import { useEffect, useState } from "react";
import { Search } from "lucide-react";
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
 * Compact search trigger with smooth auto-typing placeholder text.
 * Tapping opens the centered inline search popup in Box 2 of the header
 * instead of navigating away to `/products`.
 */
export function MobileHeaderSearchPill({
  placeholders,
  onOpenSearch,
  className,
}: MobileHeaderSearchPillProps) {
  const items =
    placeholders.length > 0 ? placeholders : DEFAULT_PLACEHOLDERS;

  const [phraseIdx, setPhraseIdx] = useState(0);
  const [charIdx, setCharIdx] = useState(0);
  const [deleting, setDeleting] = useState(false);

  const activePhrase = items[phraseIdx % items.length] ?? DEFAULT_PLACEHOLDERS[0];

  useEffect(() => {
    if (items.length === 0) return;

    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced) {
      setCharIdx(activePhrase.length);
      return;
    }

    let delay = deleting ? 36 : 65;
    if (!deleting && charIdx === activePhrase.length) {
      delay = 1600;
    } else if (deleting && charIdx === 0) {
      delay = 280;
    }

    const timer = window.setTimeout(() => {
      if (!deleting) {
        if (charIdx < activePhrase.length) {
          setCharIdx((c) => c + 1);
        } else {
          setDeleting(true);
        }
      } else {
        if (charIdx > 0) {
          setCharIdx((c) => c - 1);
        } else {
          setDeleting(false);
          setPhraseIdx((i) => (i + 1) % items.length);
        }
      }
    }, delay);

    return () => window.clearTimeout(timer);
  }, [activePhrase, charIdx, deleting, items.length]);

  const animatedPlaceholder = activePhrase.slice(0, charIdx) || "\u00A0";

  return (
    <button
      type="button"
      onClick={onOpenSearch}
      aria-label="Open search"
      className={cn(
        "flex min-w-0 flex-1 items-center gap-1.5 text-left text-foreground/60 transition-colors hover:text-foreground",
        className,
      )}
    >
      <Search className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span className="truncate text-[11px] font-medium leading-none">
        {animatedPlaceholder}
      </span>
    </button>
  );
}
