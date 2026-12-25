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
import { ElectronicsSectionHeading } from "@/components/store/sections/themes/electronics-section-heading";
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
    <section className={cn("container mx-auto mt-6 px-4 pb-2", className)}>
      <div className="mb-3 sm:mb-5">
        <ElectronicsSectionHeading title={title} />
      </div>
      <div
        ref={scrollerRef}
        className="grid max-w-full auto-cols-[54%] grid-flow-col gap-x-[var(--card-grid-gap-x,0.875rem)] overflow-x-auto overflow-y-hidden pb-1 scroll-smooth snap-x snap-mandatory sm:auto-cols-[calc((100%_-_var(--card-grid-gap-x,1.25rem))_/_2)] sm:gap-x-[var(--card-grid-gap-x,1.25rem)] md:auto-cols-[calc((100%_-_var(--card-grid-gap-x,1.25rem)_*_2)_/_3)] lg:auto-cols-[calc((100%_-_var(--card-grid-gap-x,1.25rem)_*_3)_/_4)] [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        role="list"
        aria-label={title}
      >
        {items.map((product) => (
          <ModernProductCard
            key={product._id}
            product={product}
            locale={locale}
            showQuickView
            className="min-w-0 snap-start"
          />
        ))}
      </div>
    </section>
  );
}
