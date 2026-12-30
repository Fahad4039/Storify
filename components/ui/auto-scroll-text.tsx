"use client";

import { useEffect, useRef, useState } from "react";
import { useActiveVisibility } from "@/hooks/use-active-visibility";
import { cn } from "@/lib/utils";

interface AutoScrollTextProps {
  children: React.ReactNode;
  className?: string;
  title?: string;
}

/**
 * Single-line text that never cuts off long product titles or attribute rows:
 * when content overflows its container, it smoothly glides horizontally back
 * and forth, pausing automatically when offscreen or when the browser tab is hidden.
 */
export function AutoScrollText({
  children,
  className,
  title,
}: AutoScrollTextProps) {
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const innerRef = useRef<HTMLSpanElement | null>(null);
  const [overflowPx, setOverflowPx] = useState(0);
  const isVisible = useActiveVisibility(wrapRef, overflowPx > 2);
  const [offset, setOffset] = useState(0);

  useEffect(() => {
    const wrap = wrapRef.current;
    const inner = innerRef.current;
    if (!wrap || !inner) return;

    const measure = () => {
      const diff = Math.ceil(inner.scrollWidth - wrap.clientWidth);
      setOverflowPx(diff > 4 ? diff : 0);
      if (diff <= 4) setOffset(0);
    };

    measure();
    if (typeof ResizeObserver !== "undefined") {
      const ro = new ResizeObserver(measure);
      ro.observe(wrap);
      ro.observe(inner);
      return () => ro.disconnect();
    }
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [children]);

  useEffect(() => {
    if (!isVisible || overflowPx <= 2) return;
    let atEnd = false;
    const id = window.setInterval(() => {
      atEnd = !atEnd;
      setOffset(atEnd ? -overflowPx : 0);
    }, 3600);
    return () => window.clearInterval(id);
  }, [isVisible, overflowPx]);

  const durationMs = Math.min(7000, Math.max(2200, overflowPx * 28));

  return (
    <div
      ref={wrapRef}
      title={title}
      className={cn("min-w-0 w-full overflow-hidden whitespace-nowrap", className)}
    >
      <span
        ref={innerRef}
        className="inline-block whitespace-nowrap will-change-transform"
        style={
          overflowPx > 2
            ? {
                transform: `translate3d(${offset}px, 0, 0)`,
                transition: `transform ${durationMs}ms ease-in-out`,
              }
            : undefined
        }
      >
        {children}
      </span>
    </div>
  );
}
