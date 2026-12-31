import { Skeleton } from "@/components/ui/skeleton";
import { ProductSkeleton } from "@/components/products/product-skeleton";

export default function CollectionDetailLoading() {
  return (
    <div className="container mx-auto space-y-6 px-4 py-6" aria-busy="true">
      <p className="sr-only" aria-live="polite">
        Loading collection...
      </p>
      <div className="flex items-center justify-between gap-3">
        <Skeleton className="h-8 w-52 rounded-full bg-foreground/[0.08]" />
        <Skeleton className="h-9 w-32 rounded-full bg-foreground/[0.06]" />
      </div>
      <ProductSkeleton count={8} />
    </div>
  );
}
