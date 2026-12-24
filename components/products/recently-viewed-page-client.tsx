"use client";

import { useEffect, useState } from "react";
import Link from "@/components/language/link";
import { ArrowLeft, Clock } from "lucide-react";
import { type Locale } from "@/config/i18n.config";
import {
  ModernProductCard,
  type ModernProduct,
} from "@/components/products/modern-product-card";
import { ElectronicsSectionHeading } from "@/components/store/sections/themes/electronics-section-heading";
import { Button } from "@/components/ui/button";
import {
  readRecentlyViewed,
  subscribeRecentlyViewed,
} from "@/lib/products/recently-viewed";
import { CARD_BROWSER_GRID_GAP } from "@/components/store/product-grid-columns";
import { cn } from "@/lib/utils";

export function RecentlyViewedPageClient({ locale }: { locale: Locale }) {
  const [items, setItems] = useState<ModernProduct[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    const sync = () => {
      setItems(readRecentlyViewed());
      setLoaded(true);
    };
    sync();
    return subscribeRecentlyViewed(sync);
  }, []);

  return (
    <main className="container mx-auto min-h-[60vh] bg-transparent px-4 py-6 sm:py-10">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <ElectronicsSectionHeading
          title="Recently Viewed"
          as="h1"
          emphasis="first"
          className="text-left text-[24px] sm:text-[32px]"
        />
        <Button asChild variant="outline" size="sm" className="rounded-full bg-background/60 backdrop-blur-md">
          <Link href="/products" className="inline-flex items-center gap-1.5">
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Browse Products</span>
          </Link>
        </Button>
      </div>

      {!loaded ? null : items.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-3xl border border-border/50 bg-background/45 px-6 py-16 text-center backdrop-blur-md">
          <Clock className="mb-3 h-9 w-9 text-muted-foreground/60" />
          <p className="text-base font-semibold text-foreground">
            No recently viewed products yet
          </p>
          <p className="mt-1 max-w-sm text-sm text-muted-foreground">
            Products you explore will appear here automatically so you can jump back in anytime.
          </p>
          <Button asChild className="mt-5 rounded-full">
            <Link href="/products">Explore Catalogue</Link>
          </Button>
        </div>
      ) : (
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
      )}
    </main>
  );
}
