import { Skeleton } from "@/components/ui/skeleton";
import { CARD_GRID_GAP } from "@/components/store/product-grid-columns";

// Skeletons for the product detail route (Storify v3.4.4).
// Mirrors the modern ProductFanCarousel / CarouselGallery layout + centered
// single-line title, price, spec pills, and swipe action bar so loading transitions
// feel seamless with zero layout shift.

export function ProductDetailsSkeleton() {
  return (
    <div className="min-h-[85dvh] space-y-10" aria-hidden="true">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2 lg:gap-10 xl:gap-12">
        {/* Modern Fan / Carousel Gallery Skeleton (matches ProductFanCarousel) */}
        <div className="lg:sticky lg:top-[calc(var(--storefront-header-height,4rem)+1.5rem)] lg:self-start">
          <div className="relative mx-auto flex w-full max-w-[440px] flex-col items-center gap-3.5 lg:max-w-none">
            <div className="relative flex w-full items-center justify-center overflow-hidden px-4 py-1">
              {/* Subtle side-peek cards */}
              <Skeleton className="pointer-events-none absolute left-1 hidden h-[78%] w-16 rounded-[24px] opacity-40 sm:block" />
              <Skeleton className="pointer-events-none absolute right-1 hidden h-[78%] w-16 rounded-[24px] opacity-40 sm:block" />

              {/* Main centered CarouselGallery card */}
              <div className="relative aspect-[4/4.3] w-full max-w-[390px] overflow-hidden rounded-[28px] bg-foreground/[0.05] lg:max-w-[520px]">
                <Skeleton className="h-full w-full rounded-[28px]" />
                {/* Top-left floating badge pill */}
                <Skeleton className="absolute left-3.5 top-3.5 h-6 w-20 rounded-full bg-background/55" />
                {/* Top-right floating wishlist circle */}
                <Skeleton className="absolute right-3.5 top-3.5 h-9 w-9 rounded-full bg-background/55" />
                {/* Bottom-left rating pill */}
                <Skeleton className="absolute bottom-3.5 left-3.5 h-6 w-16 rounded-full bg-background/55" />
              </div>
            </div>

            {/* Carousel pill indicators */}
            <div className="flex items-center justify-center gap-1.5">
              <Skeleton className="h-1.5 w-6 rounded-full" />
              <Skeleton className="h-1.5 w-1.5 rounded-full" />
              <Skeleton className="h-1.5 w-1.5 rounded-full" />
              <Skeleton className="h-1.5 w-1.5 rounded-full" />
            </div>
          </div>
        </div>

        {/* Buy box — centered mobile / left-aligned desktop matching ProductDetails */}
        <div className="mx-auto w-full max-w-xl lg:max-w-none">
          <div className="space-y-5">
            {/* Title + Price + Badges */}
            <div className="flex flex-col items-center space-y-3 lg:items-start">
              <Skeleton className="h-7 w-4/5 rounded-full lg:h-8" />
              <div className="flex items-center justify-center gap-2.5 lg:justify-start">
                <Skeleton className="h-7 w-28 rounded-full" />
                <Skeleton className="h-6 w-20 rounded-full" />
                <Skeleton className="h-6 w-16 rounded-full" />
              </div>
            </div>

            {/* Specification pills row (Colour / Storage / Qty) */}
            <div className="flex items-center justify-center gap-2 lg:justify-start">
              <Skeleton className="h-4 w-12 rounded-full" />
              <Skeleton className="h-8 w-20 rounded-full" />
              <Skeleton className="h-8 w-20 rounded-full" />
              <Skeleton className="h-8 w-16 rounded-full" />
            </div>

            {/* Cart Circle + Swipe-to-Buy-Now Pill */}
            <div className="flex items-center gap-2.5 pt-1">
              <Skeleton className="h-[52px] w-[52px] shrink-0 rounded-full" />
              <Skeleton className="h-[52px] flex-1 rounded-full" />
            </div>

            {/* Rotating info line (Buyer Protection / Points / Chat) */}
            <div className="flex justify-center lg:justify-start">
              <Skeleton className="h-4 w-52 rounded-full" />
            </div>

            {/* Desktop collapsible / detail rows */}
            <div className="hidden space-y-2.5 pt-4 lg:block">
              <Skeleton className="h-11 w-full rounded-xl" />
              <Skeleton className="h-11 w-full rounded-xl" />
            </div>
          </div>
        </div>
      </div>

      {/* Tabs + description */}
      <section className="py-4">
        <div className="mb-6 flex items-center justify-center gap-2 lg:justify-start">
          <Skeleton className="h-9 w-24 rounded-full" />
          <Skeleton className="h-9 w-24 rounded-full" />
          <Skeleton className="h-9 w-28 rounded-full" />
        </div>
        <div className="max-w-4xl space-y-3">
          <Skeleton className="h-6 w-36 rounded-full" />
          <Skeleton className="h-4 w-full rounded-full" />
          <Skeleton className="h-4 w-11/12 rounded-full" />
          <Skeleton className="h-4 w-4/5 rounded-full" />
        </div>
      </section>
    </div>
  );
}

// Mirrors ReviewsListSkeleton in reviews-list.tsx so the lazy chunk swapping in does not reshape it.
export function ReviewsSkeleton() {
  return (
    <div className="py-8" aria-hidden="true">
      <Skeleton className="mb-5 h-8 w-36 rounded-full" />
      <div className="flex items-center gap-4 pt-4">
        <Skeleton className="h-8 w-24 rounded-full" />
        <Skeleton className="h-8 w-32 rounded-full" />
        <Skeleton className="ms-auto h-8 w-56 rounded-full" />
      </div>
      <div className="space-y-3">
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="space-y-3 py-8">
            <Skeleton className="h-4 w-40 rounded-full" />
            <Skeleton className="h-5 w-64 rounded-full" />
            <Skeleton className="h-16 w-full rounded-2xl" />
            <Skeleton className="h-4 w-52 rounded-full" />
          </div>
        ))}
      </div>
    </div>
  );
}

// Matches the 4-up related-products grid (modern-product-card layout).
export function RelatedProductsSkeleton() {
  return (
    <div
      className={`grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 ${CARD_GRID_GAP}`}
      aria-hidden="true"
    >
      {Array.from({ length: 4 }).map((_, i) => (
        <div key={i} className="overflow-hidden rounded-2xl bg-foreground/[0.04]">
          <Skeleton className="aspect-square w-full rounded-none" />
          <div className="space-y-3 p-4">
            <Skeleton className="h-4 w-3/4 rounded-full" />
            <Skeleton className="h-3 w-1/2 rounded-full" />
            <div className="flex items-center justify-between pt-2">
              <Skeleton className="h-5 w-16 rounded-full" />
              <Skeleton className="h-8 w-18 rounded-full" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
