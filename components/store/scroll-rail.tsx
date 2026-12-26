"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from "react";
import { cn } from "@/lib/utils";
import { useAutoScrollRail } from "@/hooks/use-auto-scroll-rail";

/** Which physical edge of a rail still hides content. */
interface RailEdges {
  left: boolean;
  right: boolean;
}

const NO_EDGES: RailEdges = { left: false, right: false };

export function useRailEdges<T extends HTMLElement>(
  ref: RefObject<T | null>,
): { edges: RailEdges; measure: () => void } {
  const [edges, setEdges] = useState<RailEdges>(NO_EDGES);

  const measure = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    const max = el.scrollWidth - el.clientWidth;
    const rtl = getComputedStyle(el).direction === "rtl";
    const left = (rtl ? max + el.scrollLeft : el.scrollLeft) > 4;
    const right = (rtl ? -el.scrollLeft : max - el.scrollLeft) > 4;
    el.toggleAttribute("data-rail-l", left);
    el.toggleAttribute("data-rail-r", right);
    setEdges((current) =>
      current.left === left && current.right === right
        ? current
        : { left, right },
    );
  }, [ref]);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    for (const child of Array.from(el.children)) observer.observe(child);
    return () => observer.disconnect();
  }, [measure, ref]);

  return { edges, measure };
}

export function ScrollRail({
  className,
  children,
  autoScroll = true,
  autoScrollIntervalMs = 3600,
  ...rest
}: {
  className?: string;
  children: ReactNode;
  autoScroll?: boolean;
  autoScrollIntervalMs?: number;
} & Omit<React.HTMLAttributes<HTMLDivElement>, "className" | "children">) {
  const ref = useRef<HTMLDivElement>(null);
  const { measure } = useRailEdges(ref);

  useAutoScrollRail(ref, {
    enabled: autoScroll,
    intervalMs: autoScrollIntervalMs,
  });

  return (
    <div
      ref={ref}
      data-rail
      onScroll={measure}
      className={cn("overflow-x-auto scroll-smooth", className)}
      {...rest}
    >
      {children}
    </div>
  );
}
