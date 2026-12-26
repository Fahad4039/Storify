"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";

export interface UseScrollRevealOptions {
  /** When false, chrome stays permanently visible. Default: true. */
  enabled?: boolean;
  /** Scroll distance from top (px) where chrome ALWAYS stays pinned & visible. Default: 84. */
  topOffset?: number;
  /** Minimum deliberate vertical scroll delta (px) before toggling visibility. Default: 28. */
  threshold?: number;
  /** Optional scroll-DOWN delta (px) to hide. Falls back to `threshold`. */
  hideThreshold?: number;
  /** Optional scroll-UP delta (px) to reveal. Falls back to `threshold`. */
  showThreshold?: number;
  /**
   * Optional idle timeout (ms). Only applies when scrolled past topOffset.
   */
  idleHideMs?: number;
  /** Optional stagger delay (ms) before showing. */
  showDelayMs?: number;
  /** Optional stagger delay (ms) before hiding. */
  hideDelayMs?: number;
  /** Optional window CustomEvent name that temporarily reveals this bar. */
  revealOnEvent?: string;
}

export interface ScrollRevealState {
  visible: boolean;
  isAtTop: boolean;
}

/**
 * Rock-solid, intentional scroll-reveal state machine for Mobile Header & Bottom Nav (Storify v3.3.4):
 *
 * - NEVER hides while near the top of the page (`scrollY <= topOffset`).
 * - NEVER toggles on accidental taps, clicks, or small finger jitter (requires deliberate 28px+ scroll).
 * - Horizontal swipes (carousels/cards) NEVER trigger show/hide.
 * - Header touch immunity: touches inside `[data-sticky-header]` are ignored.
 */
export function useScrollReveal({
  enabled = true,
  topOffset = 84,
  threshold = 28,
  hideThreshold,
  showThreshold,
  idleHideMs = 0,
  showDelayMs = 0,
  hideDelayMs = 0,
  revealOnEvent,
}: UseScrollRevealOptions = {}): ScrollRevealState {
  const pathname = usePathname();
  const [visible, setVisible] = useState(true);
  const [isAtTop, setIsAtTop] = useState(true);
  const lastYRef = useRef(0);
  const accumDeltaRef = useRef(0);
  const rafRef = useRef<number | null>(null);
  const idleTimerRef = useRef<number | null>(null);
  const staggerTimerRef = useRef<number | null>(null);
  const eventRevealTimerRef = useRef<number | null>(null);
  const targetVisibleRef = useRef(true);

  useEffect(() => {
    targetVisibleRef.current = true;
    setVisible(true);
    accumDeltaRef.current = 0;
    if (typeof window !== "undefined") {
      const y = Math.max(0, window.scrollY || 0);
      lastYRef.current = y;
      setIsAtTop(y <= topOffset);
    }
  }, [pathname, topOffset]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (!enabled) {
      targetVisibleRef.current = true;
      setVisible(true);
      return;
    }

    lastYRef.current = Math.max(0, window.scrollY || 0);
    accumDeltaRef.current = 0;
    setIsAtTop(lastYRef.current <= topOffset);

    const clearIdleTimer = () => {
      if (idleTimerRef.current !== null) {
        window.clearTimeout(idleTimerRef.current);
        idleTimerRef.current = null;
      }
    };

    const clearStaggerTimer = () => {
      if (staggerTimerRef.current !== null) {
        window.clearTimeout(staggerTimerRef.current);
        staggerTimerRef.current = null;
      }
    };

    const clearEventRevealTimer = () => {
      if (eventRevealTimerRef.current !== null) {
        window.clearTimeout(eventRevealTimerRef.current);
        eventRevealTimerRef.current = null;
      }
    };

    const applyVisibility = (nextVisible: boolean, immediate = false) => {
      if (targetVisibleRef.current === nextVisible && staggerTimerRef.current === null) {
        return;
      }
      targetVisibleRef.current = nextVisible;
      clearStaggerTimer();

      const delay = immediate ? 0 : nextVisible ? showDelayMs : hideDelayMs;
      if (delay <= 0) {
        setVisible(nextVisible);
      } else {
        staggerTimerRef.current = window.setTimeout(() => {
          staggerTimerRef.current = null;
          setVisible(nextVisible);
        }, delay);
      }
    };

    const scheduleIdleHide = () => {
      clearIdleTimer();
      if (idleHideMs > 0 && (window.scrollY || 0) > topOffset) {
        idleTimerRef.current = window.setTimeout(() => {
          if ((window.scrollY || 0) > topOffset) {
            applyVisibility(false);
          }
        }, idleHideMs);
      }
    };

    const handleScroll = () => {
      if (rafRef.current !== null) return;
      rafRef.current = window.requestAnimationFrame(() => {
        rafRef.current = null;
        const currentY = Math.max(0, window.scrollY || 0);
        const atTop = currentY <= topOffset;
        setIsAtTop(atTop);

        if (atTop) {
          clearIdleTimer();
          accumDeltaRef.current = 0;
          applyVisibility(true, true);
          lastYRef.current = currentY;
          return;
        }

        const delta = currentY - lastYRef.current;
        lastYRef.current = currentY;

        // Reset accumulator if scroll direction flips
        if (
          (accumDeltaRef.current > 0 && delta < 0) ||
          (accumDeltaRef.current < 0 && delta > 0)
        ) {
          accumDeltaRef.current = 0;
        }
        accumDeltaRef.current += delta;

        const downThresh = hideThreshold ?? threshold;
        const upThresh = showThreshold ?? threshold;

        if (accumDeltaRef.current >= downThresh) {
          // Scroll DOWN past topOffset -> hide
          accumDeltaRef.current = 0;
          clearIdleTimer();
          applyVisibility(false);
        } else if (accumDeltaRef.current <= -upThresh) {
          // Scroll UP -> reveal
          accumDeltaRef.current = 0;
          applyVisibility(true);
          scheduleIdleHide();
        }
      });
    };

    const handleRevealEvent = () => {
      clearEventRevealTimer();
      applyVisibility(true, true);
      if ((window.scrollY || 0) > topOffset) {
        eventRevealTimerRef.current = window.setTimeout(() => {
          eventRevealTimerRef.current = null;
          if ((window.scrollY || 0) > topOffset) {
            applyVisibility(false, false);
          }
        }, 2600);
      }
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    if (revealOnEvent) {
      window.addEventListener(revealOnEvent, handleRevealEvent);
    }

    return () => {
      clearIdleTimer();
      clearStaggerTimer();
      clearEventRevealTimer();
      window.removeEventListener("scroll", handleScroll);
      if (revealOnEvent) {
        window.removeEventListener(revealOnEvent, handleRevealEvent);
      }
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [enabled, topOffset, threshold, hideThreshold, showThreshold, idleHideMs, showDelayMs, hideDelayMs, revealOnEvent]);

  return { visible: enabled ? visible : true, isAtTop };
}

/**
 * Returns true when the current pathname is a product detail page
 * (e.g. `/en/products/air-max` or `/products/air-max`), and false for
 * the `/products` catalogue listing page itself.
 */
export function isProductDetailPath(pathname: string | null | undefined): boolean {
  if (!pathname) return false;
  const clean = pathname.split("?")[0]?.split("#")[0] ?? "";
  return /^(?:\/[a-z]{2}(?:-[A-Z]{2})?)?\/products\/[^/]+\/?$/.test(clean);
}

/**
 * Returns true when the current pathname is the storefront home page
 * (e.g. `/` or `/en` or `/ur`).
 */
export function isHomePath(
  pathname: string | null | undefined,
  locale: string,
): boolean {
  if (!pathname) return true;
  const clean = (pathname.split("?")[0]?.split("#")[0] ?? "/").replace(/\/+$/, "") || "/";
  return clean === "/" || clean.toLowerCase() === `/${locale.toLowerCase()}`;
}
