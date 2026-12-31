"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useActiveVisibility } from "@/hooks/use-active-visibility";
import { cn } from "@/lib/utils";

interface AutoScrollTextProps {
  children: React.ReactNode;
  className?: string;
  title?: string;
}

/**
 * Single-line text that never cuts off long product titles or attribute rows:
 * when content overflows its container, users can drag/scroll it horizontally
 * by hand, and when idle it smoothly glides back and forth (paused offscreen).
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
  const manualRef = useRef(false);
  const resumeRef = useRef<number | null>(null);

  const pauseForManual = useCallback(() => {
    manualRef.current = true;
    if (resumeRef.current !== null) window.clearTimeout(resumeRef.current);
    resumeRef.current = window.setTimeout(() => {
      manualRef.current = false;
    }, 4500);
  }, []);

  useEffect(() => {
    return () => {
      if (resumeRef.current !== null) window.clearTimeout(resumeRef.current);
    };
  }, []);

  useEffect(() => {
    const wrap = wrapRef.current;
    const inner = innerRef.current;
    if (!wrap || !inner) return;

    const measure = () => {
      const diff = Math.ceil(inner.scrollWidth - wrap.clientWidth);
      setOverflowPx(diff > 4 ? diff : 0);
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
    const wrap = wrapRef.current;
    if (!wrap) return;

    let rafId: number | null = null;
    let timerId: number | null = null;
    let cancelled = false;
    let toEnd = true;
    const durationMs = Math.min(7000, Math.max(2200, overflowPx * 28));

    const step = () => {
      timerId = window.setTimeout(() => {
        if (cancelled) return;
        if (manualRef.current) {
          step();
          return;
        }
        const start = wrap.scrollLeft;
        const target = toEnd ? overflowPx : 0;
        const delta = target - start;
        const t0 = performance.now();
        let scrolling = false;
        let scrollClear: number | null = null;
        const onWinScroll = () => {
          scrolling = true;
          if (scrollClear !== null) window.clearTimeout(scrollClear);
          scrollClear = window.setTimeout(() => { scrolling = false; }, 220);
        };
        window.addEventListener("scroll", onWinScroll, { passive: true });
        const cleanupScroll = () => {
          window.removeEventListener("scroll", onWinScroll);
          if (scrollClear !== null) window.clearTimeout(scrollClear);
        };
        const tick = (now: number) => {
          if (cancelled || manualRef.current || scrolling) {
            cleanupScroll();
            if (!cancelled) step();
            return;
          }
          const p = Math.min(1, (now - t0) / durationMs);
          const eased = -(Math.cos(Math.PI * p) - 1) / 2;
          wrap.scrollLeft = start + delta * eased;
          if (p < 1) {
            rafId = window.requestAnimationFrame(tick);
          } else {
            cleanupScroll();
            toEnd = !toEnd;
            step();
          }
        };
        rafId = window.requestAnimationFrame(tick);
      }, 3600);
    };

    step();
    return () => {
      cancelled = true;
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      if (timerId !== null) window.clearTimeout(timerId);
    };
  }, [isVisible, overflowPx]);

  const overflowing = overflowPx > 2;

  return (
    <div
      ref={wrapRef}
      title={title}
      onTouchStart={overflowing ? pauseForManual : undefined}
      onTouchMove={overflowing ? pauseForManual : undefined}
      onWheel={overflowing ? pauseForManual : undefined}
      className={cn(
        "min-w-0 w-full whitespace-nowrap",
        overflowing
          ? "overflow-x-auto touch-pan-x [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          : "overflow-hidden",
        className,
      )}
    >
      <span ref={innerRef} className="inline-block whitespace-nowrap">
        {children}
      </span>
    </div>
  );
}
