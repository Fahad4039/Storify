import { Skeleton } from "@/components/ui/skeleton";
import { CARD_GRID_GAP } from "@/components/store/product-grid-columns";

/**
 * Modern live-matching skeleton for the Product Detail page (Storify v3.5.6).
 * Mirrors the real mobile & desktop layout: rounded gallery stage, centered
 * title + price row, horizontal spec pills, and rounded action capsule.
 */
export function ProductDetailsSkeleton() {
  return (
    <div className="mx-auto w-full max-w-6xl space-y-10" aria-hidden="true">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2 lg:gap-10 xl:gap-12">
        {/* Live-matching rounded fanned gallery stage */}
        <div className="lg:sticky lg:top-[calc(var(--storefront-header-height,4rem)+1.5rem)] lg:self-start">
          <div className="mx-auto w-full max-w-xl">
            <Skeleton className="aspect-[4/4.3] w-full rounded-[28px] bg-foreground/[0.06]" />
            <div className="mt-3 flex items-center justify-center gap-1.5">
              {Array.from({ length: 4 }).map((_, i) => (
                <Skeleton
                  key={i}
                  className={
                    i === 0
                      ? "h-1.5 w-6 rounded-full bg-foreground/20"
                      : "h-1.5 w-1.5 rounded-full bg-foreground/10"
                  }
                />
              ))}
            </div>
          </div>
        </div>

        {/* Live-matching buy box */}
        <div className="mx-auto flex w-full max-w-xl flex-col justify-center space-y-5 lg:max-w-none">
          {/* Title + price row */}
          <div className="space-y-3">
            <Skeleton className="mx-auto h-7 w-4/5 rounded-full bg-foreground/[0.08] lg:mx-0 lg:h-8" />
            <div className="flex items-center justify-center gap-2.5 lg:justify-start">
              <Skeleton className="h-7 w-28 rounded-full bg-foreground/[0.08]" />
              <Skeleton className="h-5 w-16 rounded-full bg-foreground/[0.05]" />
              <Skeleton className="h-6 w-20 rounded-full bg-foreground/[0.06]" />
            </div>
          </div>

          {/* Horizontal specification pills row */}
          <div className="flex items-center justify-center gap-2 py-1 lg:justify-start">
            <Skeleton className="h-8 w-16 rounded-full bg-foreground/[0.06]" />
            <Skeleton className="h-8 w-20 rounded-full bg-foreground/[0.08]" />
            <Skeleton className="h-8 w-18 rounded-full bg-foreground/[0.06]" />
            <Skeleton className="h-8 w-16 rounded-full bg-foreground/[0.05]" />
          </div>

          {/* Rounded Cart + Swipe-to-Buy action row */}
          <div className="flex items-center gap-2.5 pt-1">
            <Skeleton className="h-[52px] w-[52px] shrink-0 rounded-full bg-foreground/[0.07]" />
            <Skeleton className="h-[52px] flex-1 rounded-full bg-foreground/[0.09]" />
          </div>

          {/* Info tabs strip */}
          <div className="flex items-center gap-2 pt-3">
            <Skeleton className="h-9 w-24 rounded-full bg-foreground/[0.07]" />
            <Skeleton className="h-9 w-24 rounded-full bg-foreground/[0.05]" />
            <Skeleton className="h-9 w-28 rounded-full bg-foreground/[0.05]" />
          </div>
          <div className="space-y-2 pt-1">
            <Skeleton className="h-3.5 w-full rounded-full bg-foreground/[0.05]" />
            <Skeleton className="h-3.5 w-5/6 rounded-full bg-foreground/[0.05]" />
            <Skeleton className="h-3.5 w-2/3 rounded-full bg-foreground/[0.04]" />
          </div>
        </div>
      </div>
    </div>
  );
}

export function ReviewsSkeleton() {
  return (
    <div className="space-y-4 py-6" aria-hidden="true">
      <Skeleton className="h-7 w-36 rounded-full bg-foreground/[0.08]" />
      <div className="space-y-3">
        {Array.from({ length: 2 }).map((_, i) => (
          <div
            key={i}
            className="space-y-2.5 rounded-2xl border border-border/40 bg-foreground/[0.02] p-4"
          >
            <Skeleton className="h-4 w-32 rounded-full bg-foreground/[0.07]" />
            <Skeleton className="h-3.5 w-full rounded-full bg-foreground/[0.05]" />
            <Skeleton className="h-3.5 w-3/4 rounded-full bg-foreground/[0.04]" />
          </div>
        ))}
      </div>
    </div>
  );
}

export function RelatedProductsSkeleton() {
  return (
    <div
      className={`grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 ${CARD_GRID_GAP}`}
      aria-hidden="true"
    >
      {Array.from({ length: 4 }).map((_, i) => (
        <div key={i} className="space-y-2.5">
          <Skeleton className="aspect-square w-full rounded-[26px] bg-foreground/[0.06]" />
          <div className="space-y-1.5 px-1">
            <Skeleton className="h-3.5 w-4/5 rounded-full bg-foreground/[0.08]" />
            <Skeleton className="h-3 w-1/2 rounded-full bg-foreground/[0.05]" />
            <Skeleton className="h-4 w-20 rounded-full bg-foreground/[0.08]" />
          </div>
        </div>
      ))}
    </div>
  );
}
