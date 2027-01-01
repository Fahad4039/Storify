"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { useActiveVisibility } from "@/hooks/use-active-visibility";

interface AutoMarqueeLineProps {
  children: React.ReactNode;
  className?: string;
  innerClassName?: string;
  /** Seconds to hold at the start before scrolling. Default: 5s */
  pauseSeconds?: number;
  /** Scroll speed in px/sec when content overflows. Default: 34 */
  speedPxPerSec?: number;
  /** Center the content when it fits without overflowing. Default: true */
  centerWhenFits?: boolean;
}

/**
 * Single-line container that stays centered when content fits, and when content
 * overflows horizontally, supports direct hand/touch/pointer horizontal dragging
 * AND smoothly glides horizontally back and forth when idle.
 */
export function AutoMarqueeLine({
  children,
  className,
  innerClassName,
  pauseSeconds = 5,
  speedPxPerSec = 34,
  centerWhenFits = true,
}: AutoMarqueeLineProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const trackRef = useRef<HTMLDivElement | null>(null);
  const [overflowPx, setOverflowPx] = useState(0);
  const isActive = useActiveVisibility(containerRef, overflowPx > 2);
  const userInteractingRef = useRef(false);
  const resumeTimerRef = useRef<number | null>(null);
  const dragStateRef = useRef<{ active: boolean; startX: number; startScroll: number }>({
    active: false,
    startX: 0,
    startScroll: 0,
  });

  const markManualScroll = useCallback(() => {
    userInteractingRef.current = true;
    if (resumeTimerRef.current !== null) {
      window.clearTimeout(resumeTimerRef.current);
    }
    resumeTimerRef.current = window.setTimeout(() => {
      userInteractingRef.current = false;
    }, Math.max(4000, pauseSeconds * 1000));
  }, [pauseSeconds]);

  useEffect(() => {
    return () => {
      if (resumeTimerRef.current !== null) {
        window.clearTimeout(resumeTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const container = containerRef.current;
    const track = trackRef.current;
    if (!container || !track) return;

    const measure = () => {
      const diff = Math.ceil(track.scrollWidth - container.clientWidth);
      setOverflowPx(diff > 4 ? diff : 0);
    };

    measure();
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(measure) : null;
    ro?.observe(container);
    ro?.observe(track);
    window.addEventListener("resize", measure);
    return () => {
      ro?.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [children]);

  useEffect(() => {
    if (!isActive || overflowPx <= 2) return;
    const el = containerRef.current;
    if (!el) return;

    let rafId: number | null = null;
    let timerId: number | null = null;
    let cancelled = false;

    const durationMs = Math.min(9000, Math.max(2400, (overflowPx / speedPxPerSec) * 1000));

    const glideTo = (target: number, onDone: () => void) => {
      const startVal = el.scrollLeft;
      const delta = target - startVal;
      if (Math.abs(delta) < 2) {
        onDone();
        return;
      }
      const startTime = performance.now();
      let winScrolling = false;
      let winScrollClear: number | null = null;
      const onWinScroll = () => {
        winScrolling = true;
        if (winScrollClear !== null) window.clearTimeout(winScrollClear);
        winScrollClear = window.setTimeout(() => { winScrolling = false; }, 220);
      };
      window.addEventListener("scroll", onWinScroll, { passive: true });
      const cleanupWinScroll = () => {
        window.removeEventListener("scroll", onWinScroll);
        if (winScrollClear !== null) window.clearTimeout(winScrollClear);
      };
      const tick = (now: number) => {
        if (cancelled) {
          cleanupWinScroll();
          return;
        }
        if (userInteractingRef.current || winScrolling) {
          cleanupWinScroll();
          timerId = window.setTimeout(() => runCycle(target === 0 ? overflowPx : 0), 2500);
          return;
        }
        const t = Math.min(1, (now - startTime) / durationMs);
        const eased = -(Math.cos(Math.PI * t) - 1) / 2;
        el.scrollLeft = startVal + delta * eased;
        if (t < 1) {
          rafId = window.requestAnimationFrame(tick);
        } else {
          cleanupWinScroll();
          onDone();
        }
      };
      rafId = window.requestAnimationFrame(tick);
    };

    const runCycle = (nextTarget: number) => {
      timerId = window.setTimeout(() => {
        if (cancelled) return;
        if (userInteractingRef.current) {
          runCycle(nextTarget);
          return;
        }
        glideTo(nextTarget, () => {
          if (cancelled) return;
          runCycle(nextTarget > 0 ? 0 : overflowPx);
        });
      }, pauseSeconds * 1000);
    };

    runCycle(overflowPx);

    return () => {
      cancelled = true;
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      if (timerId !== null) window.clearTimeout(timerId);
    };
  }, [isActive, overflowPx, pauseSeconds, speedPxPerSec]);

  const overflowing = overflowPx > 2;

  return (
    <div
      ref={containerRef}
      onTouchStart={overflowing ? markManualScroll : undefined}
      onTouchMove={overflowing ? markManualScroll : undefined}
      onWheel={overflowing ? markManualScroll : undefined}
      onPointerDown={(e) => {
        if (!overflowing || e.pointerType === "touch") return;
        const el = containerRef.current;
        if (!el) return;
        markManualScroll();
        dragStateRef.current = {
          active: true,
          startX: e.clientX,
          startScroll: el.scrollLeft,
        };
      }}
      onPointerMove={(e) => {
        if (!dragStateRef.current.active || e.pointerType === "touch") return;
        const el = containerRef.current;
        if (!el) return;
        el.scrollLeft = dragStateRef.current.startScroll - (e.clientX - dragStateRef.current.startX);
      }}
      onPointerUp={() => {
        dragStateRef.current.active = false;
      }}
      onPointerLeave={() => {
        dragStateRef.current.active = false;
      }}
      style={{ touchAction: "pan-x pan-y" }}
      className={cn(
        "relative w-full min-w-0",
        overflowing
          ? "cursor-grab overflow-x-auto  active:cursor-grabbing [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden [mask-image:linear-gradient(to_right,transparent,black_3%,black_97%,transparent)]"
          : "overflow-hidden",
        className,
      )}
    >
      <div
        ref={trackRef}
        className={cn(
          "inline-flex min-w-full items-center whitespace-nowrap",
          !overflowing && centerWhenFits && "justify-center lg:justify-start",
          overflowing && "w-max justify-start px-1",
          innerClassName,
        )}
      >
        {children}
      </div>
    </div>
  );
}
