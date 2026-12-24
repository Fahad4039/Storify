"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { Skeleton } from "@/components/ui/skeleton";

/**
 * Real-Time Glassy Skeleton & Progress Navigation Feedback (Storify v3.4.1):
 * - Immediately displays the top progress accent on tap/click.
 * - If a route transition takes >140ms, smoothly reveals a lightweight frosted
 *   glass skeleton overlay across the page body (below the header) and clears
 *   instantly when the destination page commits.
 */
export function InstantNavBar() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [progress, setProgress] = useState(0);
  const [visible, setVisible] = useState(false);
  const [showSkeleton, setShowSkeleton] = useState(false);
  const timerRef = useRef<number | null>(null);
  const hideRef = useRef<number | null>(null);
  const skeletonDelayRef = useRef<number | null>(null);
  const safetyRef = useRef<number | null>(null);

  const clearTimers = () => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (hideRef.current !== null) {
      window.clearTimeout(hideRef.current);
      hideRef.current = null;
    }
    if (skeletonDelayRef.current !== null) {
      window.clearTimeout(skeletonDelayRef.current);
      skeletonDelayRef.current = null;
    }
    if (safetyRef.current !== null) {
      window.clearTimeout(safetyRef.current);
      safetyRef.current = null;
    }
  };

  useEffect(() => {
    clearTimers();
    setShowSkeleton(false);
    if (visible) {
      setProgress(100);
      hideRef.current = window.setTimeout(() => {
        setVisible(false);
        setProgress(0);
      }, 180);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname, searchParams]);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) {
        return;
      }
      const target = e.target as HTMLElement | null;
      const anchor = target?.closest("a[href]") as HTMLAnchorElement | null;
      if (!anchor) return;
      if (anchor.dataset.noSkeleton === "true") return;
      const href = anchor.getAttribute("href");
      if (
        !href ||
        href.startsWith("#") ||
        href.startsWith("mailto:") ||
        href.startsWith("tel:") ||
        anchor.target === "_blank"
      ) {
        return;
      }
      try {
        const url = new URL(anchor.href, window.location.href);
        if (url.origin !== window.location.origin) return;
        if (url.pathname === window.location.pathname && url.search === window.location.search) {
          return;
        }
      } catch {
        return;
      }

      clearTimers();
      setVisible(true);
      setProgress(26);
      timerRef.current = window.setInterval(() => {
        setProgress((prev) => (prev < 86 ? prev + Math.max(2, (88 - prev) * 0.14) : prev));
      }, 160);
      skeletonDelayRef.current = window.setTimeout(() => {
        setShowSkeleton(true);
      }, 140);
      // Safety net so skeleton never gets stuck if navigation is aborted
      safetyRef.current = window.setTimeout(() => {
        clearTimers();
        setShowSkeleton(false);
        setVisible(false);
        setProgress(0);
      }, 6500);
    };

    document.addEventListener("click", onClick, true);
    return () => {
      document.removeEventListener("click", onClick, true);
      clearTimers();
    };
  }, []);

  if (!visible && !showSkeleton) return null;

  return (
    <>
      {visible ? (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-x-0 top-0 z-[120] h-[3px] bg-transparent"
        >
          <div
            className="h-full bg-primary shadow-[0_0_8px_var(--primary)] transition-[width,opacity] duration-200 ease-out"
            style={{
              width: `${Math.min(100, progress)}%`,
              opacity: progress >= 100 ? 0 : 1,
            }}
          />
        </div>
      ) : null}

      {showSkeleton ? (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-x-0 bottom-0 top-[76px] z-[65] overflow-hidden bg-background/68 backdrop-blur-md animate-in fade-in duration-150 lg:top-[84px]"
        >
          <div className="container mx-auto space-y-5 px-4 py-5">
            <Skeleton className="h-44 w-full rounded-3xl sm:h-56" />
            <div className="flex items-center justify-between gap-3">
              <Skeleton className="h-6 w-40 rounded-full" />
              <Skeleton className="h-6 w-20 rounded-full" />
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
              {Array.from({ length: 4 }).map((_, idx) => (
                <div
                  key={idx}
                  className="space-y-2.5 rounded-2xl border border-foreground/[0.06] bg-background/45 p-2.5 backdrop-blur-sm"
                >
                  <Skeleton className="aspect-square w-full rounded-xl" />
                  <Skeleton className="h-4 w-4/5 rounded-full" />
                  <Skeleton className="h-4 w-1/2 rounded-full" />
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
