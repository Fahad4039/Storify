"use client";

import { useEffect, useRef, useState } from "react";
import { type Locale } from "@/config/i18n.config";
import {
  ModernProductCard,
  type ModernProduct,
} from "@/components/products/modern-product-card";
import {
  readRecentlyViewed,
  subscribeRecentlyViewed,
} from "@/lib/products/recently-viewed";
import { useAutoScrollRail } from "@/hooks/use-auto-scroll-rail";
import { cn } from "@/lib/utils";

interface RecentlyViewedSectionProps {
  locale: Locale;
  excludeProductId?: string;
  title?: string;
  limit?: number;
  className?: string;
}

export function RecentlyViewedSection({
  locale,
  excludeProductId,
  title = "Recently Viewed",
  limit = 10,
  className,
}: RecentlyViewedSectionProps) {
  const [items, setItems] = useState<ModernProduct[]>([]);
  const scrollerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const sync = () => {
      const all = readRecentlyViewed().filter(
        (item) => !excludeProductId || item._id !== excludeProductId,
      );
      setItems(all.slice(0, limit));
    };
    sync();
    return subscribeRecentlyViewed(sync);
  }, [excludeProductId, limit]);

  useAutoScrollRail(scrollerRef, { enabled: items.length > 1, intervalMs: 4000 });

  if (items.length === 0) return null;

  return (
    <section className={cn("container mx-auto mt-6 px-4 pb-3", className)}>
      <div className="overflow-hidden rounded-2xl border border-border/40 bg-card/80 p-3.5 shadow-xs backdrop-blur-sm sm:p-5 lg:p-6">
        <div className="mb-3.5 flex items-center justify-between gap-3 sm:mb-5">
          <h2 className="text-[length:var(--sec-title,1.125rem)] font-bold tracking-tight text-foreground sm:text-[length:var(--sec-title-lg,1.5rem)]">
            {title}
          </h2>
          <span className="rounded-full border border-border/50 bg-background/70 px-2.5 py-0.5 text-[11px] font-medium text-muted-foreground">
            {items.length} {items.length === 1 ? "item" : "items"}
          </span>
        </div>
        <div
          ref={scrollerRef}
          className="grid max-w-full auto-cols-[56%] grid-flow-col gap-x-[var(--card-grid-gap-x,0.875rem)] overflow-x-auto overflow-y-hidden pb-2 scroll-smooth snap-x snap-mandatory sm:auto-cols-[calc((100%_-_var(--card-grid-gap-x,1.25rem))_/_2)] sm:gap-x-[var(--card-grid-gap-x,1.25rem)] md:auto-cols-[calc((100%_-_var(--card-grid-gap-x,1.25rem)_*_2)_/_3)] lg:auto-cols-[calc((100%_-_var(--card-grid-gap-x,1.25rem)_*_3)_/_4)] [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          role="list"
          aria-label={title}
        >
          {items.map((product) => (
            <ModernProductCard
              key={product._id}
              product={product}
              locale={locale}
              showQuickView
              className="min-w-0 snap-start rounded-xl border border-border/40 bg-card transition-all hover:shadow-md"
            />
          ))}
        </div>
      </div>
    </section>
  );
}
