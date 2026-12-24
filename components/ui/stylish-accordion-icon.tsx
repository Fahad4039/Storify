"use client";

import { cn } from "@/lib/utils";

/**
 * Custom architectural wide `+` / `−` icon (Storify v3.3.12):
 * - No circular background badge.
 * - Horizontal bar is slightly wider than the compact vertical bar.
 * - Smoothly collapses the vertical bar into a sleek minus (`−`) when open
 *   (never rotates into a cross `×`).
 */
export function StylishAccordionIcon({
  open,
  className,
}: {
  open: boolean;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex h-5 w-6 shrink-0 items-center justify-center text-foreground/80 transition-colors duration-200",
        open && "text-foreground",
        className,
      )}
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 24 16"
        fill="none"
        className="h-4 w-6 overflow-visible"
        aria-hidden="true"
      >
        {/* Sleek wider horizontal bar (stays visible as the minus when open) */}
        <line
          x1="2"
          y1="8"
          x2="22"
          y2="8"
          stroke="currentColor"
          strokeWidth="1.9"
          strokeLinecap="round"
        />
        {/* Compact vertical bar (collapses cleanly into minus when open) */}
        <line
          x1="12"
          y1="2.75"
          x2="12"
          y2="13.25"
          stroke="currentColor"
          strokeWidth="1.9"
          strokeLinecap="round"
          style={{
            transformOrigin: "12px 8px",
            transform: open ? "scaleY(0)" : "scaleY(1)",
            opacity: open ? 0 : 1,
            transition:
              "transform 220ms cubic-bezier(0.22, 1, 0.36, 1), opacity 180ms ease",
          }}
        />
      </svg>
    </span>
  );
}
