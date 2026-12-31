import { Skeleton } from "@/components/ui/skeleton";
import { ProductSkeleton } from "@/components/products/product-skeleton";

export default function CategoryDetailLoading() {
  return (
    <div className="container mx-auto space-y-6 px-4 py-6" aria-busy="true">
      <p className="sr-only" aria-live="polite">
        Loading category...
      </p>
      <div className="flex items-center gap-4 rounded-3xl border border-border/50 p-4 sm:p-5">
        <Skeleton className="h-16 w-16 shrink-0 rounded-2xl bg-foreground/[0.07] sm:h-20 sm:w-20" />
        <div className="min-w-0 flex-1 space-y-2">
          <Skeleton className="h-7 w-48 max-w-full rounded-full bg-foreground/[0.08]" />
          <Skeleton className="h-3.5 w-72 max-w-full rounded-full bg-foreground/[0.05]" />
        </div>
      </div>
      <ProductSkeleton count={8} />
    </div>
  );
}
