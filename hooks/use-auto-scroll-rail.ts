"use client";

import { useEffect, useRef, type RefObject } from "react";

export interface UseAutoScrollRailOptions {
  /** Enable one-by-one horizontal auto-scrolling. Default: true. */
  enabled?: boolean;
  /** Time between each smooth step (ms). Default: 3400. */
  intervalMs?: number;
  /** Resume delay after the user touches or hovers the rail (ms). Default: 3600. */
  pauseAfterInteractionMs?: number;
  /** Optional custom step width in px; defaults to the first child's width + gap. */
  stepPx?: number;
}

/**
 * Smooth, battery-friendly one-by-one horizontal auto-scroller for storefront
 * carousels (categories, product cards, brand logos, top vendors).
 *
 * - Steps one card/icon forward at a time using native `scrollBy({ behavior: "smooth" })`.
 * - Reverses direction gently (ping-pong) upon reaching either end so there is
 *   never an awkward jump back to zero.
 * - Automatically pauses while the user is touching/dragging/hovering, while
 *   off-screen (IntersectionObserver), while the tab is hidden, or when
 *   `prefers-reduced-motion: reduce` is active.
 */
export function useAutoScrollRail<T extends HTMLElement>(
  ref: RefObject<T | null>,
  {
    enabled = true,
    intervalMs = 10000,
    pauseAfterInteractionMs = 10000,
    stepPx,
  }: UseAutoScrollRailOptions = {},
) {
  const directionRef = useRef<1 | -1>(1);
  const pausedUntilRef = useRef<number>(0);
  const hoveringRef = useRef<boolean>(false);
  const touchingRef = useRef<boolean>(false);
  const inViewRef = useRef<boolean>(true);

  useEffect(() => {
    if (!enabled || typeof window === "undefined") return;
    const el = ref.current;
    if (!el) return;

    const prefersReduced =
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced) return;

    const markUserInteraction = () => {
      pausedUntilRef.current = Date.now() + pauseAfterInteractionMs;
    };

    const onPointerEnter = () => {
      hoveringRef.current = true;
    };
    const onPointerLeave = () => {
      hoveringRef.current = false;
      markUserInteraction();
    };
    const onTouchStart = () => {
      touchingRef.current = true;
      markUserInteraction();
    };
    const onTouchEnd = () => {
      touchingRef.current = false;
      markUserInteraction();
    };
    const onWheel = () => {
      markUserInteraction();
    };

    el.addEventListener("pointerenter", onPointerEnter, { passive: true });
    el.addEventListener("pointerleave", onPointerLeave, { passive: true });
    el.addEventListener("touchstart", onTouchStart, { passive: true });
    el.addEventListener("touchend", onTouchEnd, { passive: true });
    el.addEventListener("touchcancel", onTouchEnd, { passive: true });
    el.addEventListener("wheel", onWheel, { passive: true });

    let observer: IntersectionObserver | null = null;
    if (typeof IntersectionObserver !== "undefined") {
      observer = new IntersectionObserver(
        (entries) => {
          const entry = entries[0];
          if (entry) {
            inViewRef.current = entry.isIntersecting;
          }
        },
        { threshold: 0.15 },
      );
      observer.observe(el);
    }

    const computeStep = (container: T): number => {
      if (typeof stepPx === "number" && stepPx > 0) return stepPx;
      const firstChild = container.firstElementChild as HTMLElement | null;
      if (firstChild) {
        const rect = firstChild.getBoundingClientRect();
        const style = window.getComputedStyle(container);
        const gap = parseFloat(style.columnGap || style.gap || "12") || 12;
        if (rect.width > 24) {
          return Math.round(rect.width + gap);
        }
      }
      return Math.max(140, Math.round(container.clientWidth * 0.48));
    };

    const timer = window.setInterval(() => {
      const node = ref.current;
      if (!node) return;
      if (
        document.hidden ||
        !inViewRef.current ||
        hoveringRef.current ||
        touchingRef.current ||
        Date.now() < pausedUntilRef.current
      ) {
        return;
      }

      const maxScroll = node.scrollWidth - node.clientWidth;
      if (maxScroll <= 12) return;

      const isRtl = window.getComputedStyle(node).direction === "rtl";
      const current = isRtl ? Math.abs(node.scrollLeft) : node.scrollLeft;
      const step = computeStep(node);

      if (directionRef.current === 1 && current >= maxScroll - 6) {
        directionRef.current = -1;
      } else if (directionRef.current === -1 && current <= 6) {
        directionRef.current = 1;
      }

      const delta = directionRef.current * step * (isRtl ? -1 : 1);
      node.scrollBy({ left: delta, behavior: "smooth" });
    }, Math.max(1800, intervalMs));

    return () => {
      window.clearInterval(timer);
      observer?.disconnect();
      el.removeEventListener("pointerenter", onPointerEnter);
      el.removeEventListener("pointerleave", onPointerLeave);
      el.removeEventListener("touchstart", onTouchStart);
      el.removeEventListener("touchend", onTouchEnd);
      el.removeEventListener("touchcancel", onTouchEnd);
      el.removeEventListener("wheel", onWheel);
    };
  }, [enabled, intervalMs, pauseAfterInteractionMs, ref, stepPx]);
}
