/**
 * Seamless Checkout Loading Veil (Storify v3.5.0).
 * Covers the viewport cleanly while auth/cart hydrate so the header, footer,
 * and gray skeleton placeholders never flash before the single v3.4.8 profile
 * loading screen (`CheckoutProfileIntroOverlay`) appears.
 */
export function CheckoutSkeleton() {
  return (
    <div
      role="status"
      aria-label="Preparing your checkout"
      className="fixed inset-0 z-[120] flex flex-col items-center justify-center bg-background/95 px-6 text-center"
    >
      <div className="h-1 w-28 overflow-hidden rounded-full bg-border/60">
        <div className="h-full w-1/2 animate-pulse rounded-full bg-primary/80" />
      </div>
    </div>
  );
}
