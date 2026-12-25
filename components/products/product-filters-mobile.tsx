"use client";

import { useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { X } from "lucide-react";
import { usePathname, useRouter } from "@/hooks/use-locale-navigation";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetFooter,
} from "@/components/ui/sheet";
import {
  ProductFilters,
  resolvePriceBounds,
  type ProductFiltersProps,
} from "@/components/products/product-filters";
import { ProductsMobileToolbar } from "@/components/products/products-mobile-toolbar";

function countActiveFilters({
  currentCategory,
  currentCollection,
  currentMinPrice,
  currentMaxPrice,
  priceRange,
  currentPickupNearby,
}: ProductFiltersProps): number {
  let count = 0;
  if (currentCategory) count += currentCategory.split(",").filter(Boolean).length;
  if (currentCollection) count += currentCollection.split(",").filter(Boolean).length;
  if (currentPickupNearby) count += 1;

  const bounds = resolvePriceBounds(priceRange);
  const min = currentMinPrice ? parseInt(currentMinPrice) : bounds.min;
  const max = currentMaxPrice ? parseInt(currentMaxPrice) : bounds.max;
  if (min > bounds.min || max < bounds.max) count += 1;

  return count;
}

export function ProductFiltersMobile({
  sort,
  ...props
}: ProductFiltersProps & {
  /** A `<ProductsSort>` carrying `PRODUCTS_MOBILE_TOOLBAR_SORT_CLASS`. */
  sort?: ReactNode;
}) {
  const t = useTranslations();
  const router = useRouter();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const activeCount = countActiveFilters(props);

  const bounds = resolvePriceBounds(props.priceRange);
  const min = props.currentMinPrice ? parseInt(props.currentMinPrice) : bounds.min;
  const max = props.currentMaxPrice ? parseInt(props.currentMaxPrice) : bounds.max;
  const hasPriceFilter = min > bounds.min || max < bounds.max;

  const activeChips: Array<{ key: string; label: string }> = [];
  if (props.currentCategory) {
    for (const slug of props.currentCategory.split(",").filter(Boolean)) {
      const matched = props.categories?.find((c) => c.slug === slug);
      activeChips.push({
        key: `cat-${slug}`,
        label: matched?.name || slug,
      });
    }
  }
  if (props.currentCollection) {
    for (const slug of props.currentCollection.split(",").filter(Boolean)) {
      const matched = props.collections?.find((c) => c.slug === slug);
      activeChips.push({
        key: `col-${slug}`,
        label: matched?.name || slug,
      });
    }
  }
  if (hasPriceFilter) {
    activeChips.push({
      key: "price",
      label: `Price: ${min} – ${max}`,
    });
  }
  if (props.currentPickupNearby) {
    activeChips.push({
      key: "pickup",
      label: "Pickup nearby",
    });
  }

  const clearAllFilters = () => {
    router.push(pathname);
    setOpen(false);
  };

  return (
    <>
      <ProductsMobileToolbar
        filtersLabel={t("common.filters")}
        activeCount={activeCount}
        onOpenFilters={() => setOpen(true)}
        sort={sort}
      />

      {/* Active filter hints right below toolbar so shoppers always see what is applied */}
      {activeChips.length > 0 ? (
        <div className="mb-4 -mt-2 flex flex-wrap items-center gap-1.5 lg:hidden">
          {activeChips.map((chip) => (
            <button
              key={chip.key}
              type="button"
              onClick={() => setOpen(true)}
              className="inline-flex items-center gap-1 rounded-full border border-primary/25 bg-primary/10 px-2.5 py-1 text-[11px] font-semibold text-primary"
            >
              <span>{chip.label}</span>
            </button>
          ))}
          <button
            type="button"
            onClick={clearAllFilters}
            className="inline-flex items-center gap-1 rounded-full border border-border/60 bg-muted/60 px-2.5 py-1 text-[11px] font-semibold text-muted-foreground transition hover:text-foreground"
          >
            <X className="h-3 w-3" />
            <span>{t.has("common.clearAll") ? t("common.clearAll") : "Clear all"}</span>
          </button>
        </div>
      ) : null}

      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent
          side="bottom"
          className="mx-auto flex max-h-[84dvh] w-full max-w-lg flex-col gap-0 rounded-t-3xl border-t border-border/60 bg-background/95 p-0 backdrop-blur-2xl dark:border-white/15 dark:bg-zinc-950/95"
        >
          <div className="flex justify-center pt-2.5">
            <span className="h-1 w-10 rounded-full bg-muted-foreground/30" aria-hidden="true" />
          </div>

          <SheetHeader className="flex flex-row items-center justify-between border-b border-border/50 px-5 py-3">
            <SheetTitle className="flex items-center gap-2 text-base font-bold">
              <span>{t("common.filters")}</span>
              {activeCount > 0 ? (
                <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1.5 text-[11px] font-bold text-primary-foreground">
                  {activeCount}
                </span>
              ) : null}
            </SheetTitle>
            {activeCount > 0 ? (
              <button
                type="button"
                onClick={clearAllFilters}
                className="text-xs font-semibold text-primary hover:underline"
              >
                {t.has("common.clearAll") ? t("common.clearAll") : "Clear all"}
              </button>
            ) : null}
          </SheetHeader>

          <div className="flex-1 overflow-y-auto px-5 py-4">
            <ProductFilters {...props} />
          </div>

          <SheetFooter className="flex flex-row items-center gap-2.5 border-t border-border/50 px-5 py-3.5 pb-[max(0.875rem,env(safe-area-inset-bottom))]">
            {activeCount > 0 ? (
              <Button
                type="button"
                variant="outline"
                onClick={clearAllFilters}
                className="rounded-full px-4"
              >
                {t.has("common.clearAll") ? t("common.clearAll") : "Clear"}
              </Button>
            ) : null}
            <SheetClose asChild>
              <Button className="flex-1 rounded-full">
                {t("productsPage.filters.showResults")}
              </Button>
            </SheetClose>
          </SheetFooter>
        </SheetContent>
      </Sheet>
    </>
  );
}
