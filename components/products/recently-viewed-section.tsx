"use client";

import { useEffect, useState } from "react";
import { type Locale } from "@/config/i18n.config";
import {
  ModernProductCard,
  type ModernProduct,
} from "@/components/products/modern-product-card";
import {
  readRecentlyViewed,
  subscribeRecentlyViewed,
} from "@/lib/products/recently-viewed";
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

  if (items.length === 0) return null;

  return (
    <section className={cn("mt-8", className)}>
      <div className="mb-3 flex items-center justify-between gap-4">
        <h2 className="text-lg font-semibold tracking-tight text-foreground sm:text-xl">
          {title}
        </h2>
      </div>
      <div
        className="flex snap-x snap-mandatory gap-3 overflow-x-auto pb-2 scroll-smooth [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:gap-4"
        role="list"
        aria-label={title}
      >
        {items.map((product) => (
          <div
            key={product._id}
            role="listitem"
            className="w-[46%] min-w-[160px] shrink-0 snap-start sm:w-[31%] md:w-[24%] lg:w-[22%]"
          >
            <ModernProductCard
              product={product}
              locale={locale}
              showQuickView
              className="h-full min-w-0"
            />
          </div>
        ))}
      </div>
    </section>
  );
}
