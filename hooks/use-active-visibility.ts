"use client";

import { useEffect, useState, type RefObject } from "react";

/**
 * Global Viewport & Browser-Tab Active Visibility Hook (Storify v3.5.4).
 *
 * Returns `true` ONLY while:
 * 1. The browser tab / app window is in the foreground (`document.visibilityState === "visible"`), AND
 * 2. The target element (when `ref` is provided) is currently visible on screen (`IntersectionObserver`).
 *
 * Whenever the user switches apps/tabs or scrolls the element off-screen,
 * automatic timers and animations pause cleanly right where they are and
 * resume automatically when back in view.
 */
export function useActiveVisibility(
  ref?: RefObject<Element | null>,
  enabled = true,
): boolean {
  const [pageVisible, setPageVisible] = useState<boolean>(() =>
    typeof document === "undefined"
      ? true
      : document.visibilityState === "visible",
  );
  const [inViewport, setInViewport] = useState<boolean>(true);

  useEffect(() => {
    if (!enabled || typeof document === "undefined") return;
    const syncVisibility = () => {
      setPageVisible(document.visibilityState === "visible");
    };
    const hidePage = () => setPageVisible(false);
    syncVisibility();
    document.addEventListener("visibilitychange", syncVisibility);
    window.addEventListener("blur", hidePage);
    window.addEventListener("focus", syncVisibility);
    return () => {
      document.removeEventListener("visibilitychange", syncVisibility);
      window.removeEventListener("blur", hidePage);
      window.removeEventListener("focus", syncVisibility);
    };
  }, [enabled]);

  useEffect(() => {
    if (!enabled) return;
    const target = ref?.current;
    if (!target || typeof IntersectionObserver === "undefined") {
      setInViewport(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.some((entry) => entry.isIntersecting);
        setInViewport(visible);
      },
      { threshold: 0.05 },
    );
    observer.observe(target);
    return () => observer.disconnect();
  }, [ref, enabled]);

  if (!enabled) return false;
  return pageVisible && inViewport;
}
