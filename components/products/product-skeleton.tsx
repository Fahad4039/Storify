import { Skeleton } from "@/components/ui/skeleton";
import { CARD_GRID_GAP } from "@/components/store/product-grid-columns";
import { cn } from "@/lib/utils";

interface ProductSkeletonProps {
  count?: number;
  /** Column overrides matching the grid it stands in for. */
  className?: string;
}

/**
 * Modern live-matching product grid skeleton (Storify v3.5.6) for Search,
 * Categories, Collections, and Brands pages. Mirrors the rounded 26px card stage
 * with clean minimal title, attribute, and price shimmer lines.
 */
export function ProductSkeleton({ count = 8, className }: ProductSkeletonProps) {
  return (
    <div
      className={cn(
        "grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4",
        CARD_GRID_GAP,
        className,
      )}
      aria-hidden="true"
    >
      {Array.from({ length: count }).map((_, i) => (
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
