import { Skeleton } from "@/components/ui/skeleton";
import { ProductSkeleton } from "@/components/products/product-skeleton";

export default function CollectionsLoading() {
  return (
    <div className="container mx-auto space-y-8 px-4 py-6 lg:py-10" aria-busy="true">
      <p className="sr-only" aria-live="polite">
        Loading collections...
      </p>
      <Skeleton className="h-8 w-52 rounded-full bg-foreground/[0.08]" />
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="space-y-2">
            <Skeleton className="aspect-[16/10] w-full rounded-[24px] bg-foreground/[0.06]" />
            <Skeleton className="h-4 w-2/3 rounded-full bg-foreground/[0.07]" />
          </div>
        ))}
      </div>
      <ProductSkeleton count={8} />
    </div>
  );
}
