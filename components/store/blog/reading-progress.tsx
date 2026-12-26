"use client";

import { useEffect, useRef, useSyncExternalStore, type ReactNode } from "react";
import { createPortal } from "react-dom";

function getBodyHost(): HTMLElement | null {
  return typeof document !== "undefined" ? document.body : null;
}

const subscribeNever = () => () => {};
const noHostOnServer = () => null;

/**
 * Blog article reading progress bar (Storify v3.4.0):
 * - Always pinned at the very top edge (`top-0`, z-[70]) — above the header
 *   at the exact same position as the top navigation loading bar, whether
 *   the header is visible or hidden. Never sits in the middle or below the header.
 */
export function ReadingProgress({ children }: { children: ReactNode }) {
  const regionRef = useRef<HTMLDivElement>(null);
  const fillRef = useRef<HTMLDivElement>(null);
  const host = useSyncExternalStore(subscribeNever, getBodyHost, noHostOnServer);

  useEffect(() => {
    const region = regionRef.current;
    const fill = fillRef.current;
    if (!region || !fill || !host) return;

    let frame = 0;
    let lastProgress = -1;
    const update = () => {
      frame = 0;
      const rect = region.getBoundingClientRect();
      const start = window.scrollY + rect.top;
      const end = window.scrollY + rect.bottom - window.innerHeight;
      const progress =
        end > start
          ? Math.min(1, Math.max(0, (window.scrollY - start) / (end - start)))
          : 0;
      if (progress === lastProgress) return;
      lastProgress = progress;
      fill.style.transform = `scaleX(${progress})`;
      fill.style.opacity = progress > 0 ? "1" : "0";
    };
    const schedule = () => {
      if (!frame) frame = window.requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    const observer = new ResizeObserver(schedule);
    observer.observe(region);
    return () => {
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      observer.disconnect();
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, [host]);

  return (
    <>
      <div ref={regionRef}>{children}</div>
      {host
        ? createPortal(
            <div
              aria-hidden="true"
              className="pointer-events-none fixed inset-x-0 top-0 z-[70] h-[3px]"
            >
              <div
                ref={fillRef}
                className="h-full w-full origin-left bg-primary opacity-0 transition-opacity duration-200 motion-reduce:transition-none rtl:origin-right"
                style={{ transform: "scaleX(0)" }}
              />
            </div>,
            host,
          )
        : null}
    </>
  );
}
