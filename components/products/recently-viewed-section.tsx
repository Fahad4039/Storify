"use client";

import { useEffect, useState } from "react";
import Link from "@/components/language/link";
import { ArrowRight } from "lucide-react";
import { type Locale } from "@/config/i18n.config";
import {
  ModernProductCard,
  type ModernProduct,
} from "@/components/products/modern-product-card";
import { ElectronicsSectionHeading } from "@/components/store/sections/themes/electronics-section-heading";
import {
  readRecentlyViewed,
  subscribeRecentlyViewed,
} from "@/lib/products/recently-viewed";
import { CARD_BROWSER_GRID_GAP } from "@/components/store/product-grid-columns";
import { cn } from "@/lib/utils";

interface RecentlyViewedSectionProps {
  locale: Locale;
  excludeProductId?: string;
  limit?: number;
  title?: string;
  showViewAll?: boolean;
  className?: string;
}

/**
 * Vertical-card grid of recently viewed products (Storify v3.4.0).
 * Mounted right after "You May Also Like" on product pages and reused on `/recently-viewed`.
 */
export function RecentlyViewedSection({
  locale,
  excludeProductId,
  limit = 4,
  title = "Recently Viewed",
  showViewAll = true,
  className,
}: RecentlyViewedSectionProps) {
  const [items, setItems] = useState<ModernProduct[]>([]);

  useEffect(() => {
    const sync = () => {
      const all = readRecentlyViewed().filter(
        (p) => !excludeProductId || String(p._id) !== String(excludeProductId),
      );
      setItems(limit > 0 ? all.slice(0, limit) : all);
    };
    sync();
    return subscribeRecentlyViewed(sync);
  }, [excludeProductId, limit]);

  if (items.length === 0) return null;

  return (
    <section className={cn("container mx-auto mt-4 px-4 py-2", className)}>
      <div className="mb-4 flex items-center justify-between gap-3">
        <ElectronicsSectionHeading
          title={title}
          as="h2"
          className="text-left text-[20px] sm:text-[24px]"
        />
        {showViewAll ? (
          <Link
            href="/recently-viewed"
            className="inline-flex shrink-0 items-center gap-1 rounded-full border border-border/55 bg-background/60 px-3.5 py-1.5 text-xs font-semibold text-foreground backdrop-blur-md transition hover:bg-background/90"
          >
            <span>View All</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        ) : null}
      </div>

      <div
        className={cn(
          "grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4",
          CARD_BROWSER_GRID_GAP,
        )}
      >
        {items.map((product) => (
          <ModernProductCard
            key={String(product._id)}
            product={product}
            locale={locale}
          />
        ))}
      </div>
    </section>
  );
}
