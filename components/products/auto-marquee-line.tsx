"use client";

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { cn } from "@/lib/utils";

interface AutoMarqueeLineProps {
  children: ReactNode;
  className?: string;
  innerClassName?: string;
  style?: CSSProperties;
  /** Seconds to pause at the start before scrolling again. Default: 5. */
  pauseSeconds?: number;
  /** Scroll speed in pixels per second. Default: 34. */
  speedPxPerSec?: number;
  /** Center content when it does not overflow. */
  centerWhenFits?: boolean;
}

/**
 * Single-line horizontal auto-scrolling marquee (Storify v3.3.11):
 * - If content fits on one line, renders completely static (zero overhead).
 * - If content overflows, pauses cleanly at the start, scrolls smoothly to reveal the end,
 *   pauses briefly, resets smoothly, waits `pauseSeconds`, and repeats.
 */
export function AutoMarqueeLine({
  children,
  className,
  innerClassName,
  style,
  pauseSeconds = 5,
  speedPxPerSec = 34,
  centerWhenFits = false,
}: AutoMarqueeLineProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const [overflowPx, setOverflowPx] = useState(0);

  useEffect(() => {
    const container = containerRef.current;
    const track = trackRef.current;
    if (!container || !track) return;

    const measure = () => {
      const diff = Math.ceil(track.scrollWidth - container.clientWidth);
      setOverflowPx(diff > 4 ? diff + 12 : 0);
    };

    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(container);
    ro.observe(track);
    return () => ro.disconnect();
  }, [children]);

  useEffect(() => {
    const track = trackRef.current;
    if (!track || overflowPx <= 0) {
      if (track) {
        track.style.transform = "translate3d(0,0,0)";
        track.style.transition = "none";
      }
      return;
    }

    let cancelled = false;
    const timers: number[] = [];

    const wait = (ms: number) =>
      new Promise<void>((resolve) => {
        const id = window.setTimeout(resolve, ms);
        timers.push(id);
      });

    const scrollDurationMs = Math.max(2200, Math.round((overflowPx / speedPxPerSec) * 1000));
    const returnDurationMs = Math.max(900, Math.round(scrollDurationMs * 0.45));

    const run = async () => {
      // Initial pause at start so the user reads the beginning first
      track.style.transition = "none";
      track.style.transform = "translate3d(0,0,0)";
      await wait(2200);

      while (!cancelled) {
        if (cancelled) break;
        // Smooth horizontal scroll to reveal full text
        track.style.transition = `transform ${scrollDurationMs}ms linear`;
        track.style.transform = `translate3d(-${overflowPx}px,0,0)`;
        await wait(scrollDurationMs + 1400);

        if (cancelled) break;
        // Smooth glide back to start
        track.style.transition = `transform ${returnDurationMs}ms cubic-bezier(0.22, 1, 0.36, 1)`;
        track.style.transform = "translate3d(0,0,0)";
        await wait(returnDurationMs + pauseSeconds * 1000);
      }
    };

    void run();

    return () => {
      cancelled = true;
      for (const id of timers) window.clearTimeout(id);
      if (track) {
        track.style.transition = "none";
        track.style.transform = "translate3d(0,0,0)";
      }
    };
  }, [overflowPx, pauseSeconds, speedPxPerSec]);

  return (
    <div
      ref={containerRef}
      className={cn(
        "relative w-full overflow-hidden whitespace-nowrap",
        overflowPx > 0 && "storify-marquee-fade",
        overflowPx === 0 && centerWhenFits && "flex justify-center",
        className,
      )}
      style={style}
    >
      <div
        ref={trackRef}
        className={cn(
          "inline-flex w-max items-center whitespace-nowrap will-change-transform",
          innerClassName,
        )}
      >
        {children}
      </div>
    </div>
  );
}
