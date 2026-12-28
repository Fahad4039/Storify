import { Skeleton } from "@/components/ui/skeleton";

/**
 * Step-by-step Checkout Loading Frame (Storify v3.4.9).
 * Replaces the legacy vertical 2-column skeleton with a fast, centered profile
 * reveal frame matching Step 0 (Contact Details) so there is zero layout jump.
 */
export function CheckoutSkeleton() {
  return (
    <div
      role="status"
      aria-label="Preparing your checkout"
      className="mx-auto flex min-h-[60dvh] w-full max-w-[540px] flex-col items-center justify-center px-4 py-10 text-center"
    >
      <div className="relative mb-5">
        <Skeleton className="h-24 w-24 rounded-full" />
      </div>
      <Skeleton className="h-3 w-36 rounded-full" />
      <Skeleton className="mt-3 h-7 w-48 rounded-xl" />
      <div className="mt-3 flex flex-col items-center gap-2">
        <Skeleton className="h-4 w-52 rounded-full" />
        <Skeleton className="h-4 w-36 rounded-full" />
      </div>
      <div className="mt-7 h-1 w-32 overflow-hidden rounded-full bg-border/60">
        <div className="h-full w-1/2 animate-pulse rounded-full bg-primary/70" />
      </div>
    </div>
  );
}
