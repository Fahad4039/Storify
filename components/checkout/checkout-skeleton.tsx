/**
 * Genuine Checkout Loading Effect (Storify v3.5.7):
 * Pure shimmer shapes with zero placeholder names or fake text details.
 */
export function CheckoutSkeleton() {
  return (
    <div
      role="status"
      aria-label="Loading"
      className="fixed inset-0 z-[120] flex flex-col items-center justify-center bg-background/95 px-6"
    >
      <div className="w-full max-w-md space-y-5">
        <div className="min-h-[72svh] mx-auto size-20 rounded-full bg-muted/80 animate-pulse ring-1 ring-border/50" />
        <div className="space-y-2.5">
          <div className="mx-auto h-5 w-44 rounded-full bg-muted/80 animate-pulse" />
          <div className="mx-auto h-3.5 w-60 rounded-full bg-muted/60 animate-pulse" />
        </div>
        <div className="space-y-3 pt-2">
          <div className="h-12 w-full rounded-2xl bg-muted/70 animate-pulse" />
          <div className="h-12 w-full rounded-2xl bg-muted/60 animate-pulse" />
          <div className="h-24 w-full rounded-2xl bg-muted/50 animate-pulse" />
        </div>
      </div>
    </div>
  );
}
