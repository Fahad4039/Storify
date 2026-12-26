"use client";

import { useEffect, useRef } from "react";
import {
  BadgePercent,
  Gift,
  Headphones,
  RotateCcw,
  ShieldCheck,
  Truck,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import type { ServiceBenefitItem } from "./service-benefits";

const ICON_MAP: Record<string, LucideIcon> = {
  truck: Truck,
  shield: ShieldCheck,
  returns: RotateCcw,
  support: Headphones,
  wallet: Wallet,
  discount: BadgePercent,
  gift: Gift,
};

const ICON_THEME: Record<string, { bg: string; color: string }> = {
  truck: { bg: "rgba(37, 99, 235, 0.14)", color: "#2563EB" },
  shield: { bg: "rgba(16, 185, 129, 0.14)", color: "#059669" },
  returns: { bg: "rgba(245, 158, 11, 0.16)", color: "#D97706" },
  support: { bg: "rgba(139, 92, 246, 0.14)", color: "#7C3AED" },
  wallet: { bg: "rgba(14, 165, 233, 0.14)", color: "#0284C7" },
  discount: { bg: "rgba(244, 63, 94, 0.14)", color: "#E11D48" },
  gift: { bg: "rgba(236, 72, 153, 0.14)", color: "#DB2777" },
};

export function ServiceBenefitsRail({ items }: { items: ServiceBenefitItem[] }) {
  const railRef = useRef<HTMLDivElement | null>(null);
  const pausedUntilRef = useRef(0);

  useEffect(() => {
    const el = railRef.current;
    if (!el || items.length <= 1) return;

    const pause = () => {
      pausedUntilRef.current = Date.now() + 6000;
    };

    el.addEventListener("pointerdown", pause, { passive: true });
    el.addEventListener("touchstart", pause, { passive: true });
    el.addEventListener("wheel", pause, { passive: true });

    let idx = 0;
    const timer = window.setInterval(() => {
      if (Date.now() < pausedUntilRef.current) return;
      const cards = el.querySelectorAll<HTMLElement>("[data-benefit-card]");
      if (cards.length <= 1) return;
      idx = (idx + 1) % cards.length;
      const target = cards[idx];
      if (target) {
        el.scrollTo({
          left: target.offsetLeft - el.offsetLeft,
          behavior: "smooth",
        });
      }
    }, 3400);

    return () => {
      window.clearInterval(timer);
      el.removeEventListener("pointerdown", pause);
      el.removeEventListener("touchstart", pause);
      el.removeEventListener("wheel", pause);
    };
  }, [items.length]);

  return (
    <div
      ref={railRef}
      className="flex snap-x snap-mandatory gap-3 overflow-x-auto pb-1.5 scroll-smooth [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden lg:grid lg:grid-cols-4 lg:gap-4 lg:overflow-visible"
    >
      {items.map((item) => {
        const Icon = ICON_MAP[item.icon] ?? Truck;
        const palette = ICON_THEME[item.icon] ?? ICON_THEME.truck;
        return (
          <div
            key={item.id}
            data-benefit-card
            className="flex min-w-[82%] shrink-0 snap-center items-center gap-3.5 rounded-2xl border border-border/50 bg-background/70 px-4 py-3.5 shadow-xs backdrop-blur-md transition-transform active:scale-[0.98] sm:min-w-[46%] lg:min-w-0"
          >
            <div
              className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl shadow-xs"
              style={{ backgroundColor: palette.bg, color: palette.color }}
            >
              <Icon className="h-5 w-5" aria-hidden />
            </div>
            <div className="min-w-0 space-y-0.5">
              {item.title ? (
                <p className="truncate text-sm font-semibold text-foreground">
                  {item.title}
                </p>
              ) : null}
              {item.text ? (
                <p className="line-clamp-2 text-xs leading-relaxed text-muted-foreground">
                  {item.text}
                </p>
              ) : null}
            </div>
          </div>
        );
      })}
    </div>
  );
}
