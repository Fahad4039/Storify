import { Mail, Phone, User } from "lucide-react";

/**
 * Seamless Profile Loading Screen (Storify v3.5.5):
 * Replaces the single-line progress bar permanently with a default profile avatar
 * silhouette and clean label-only words (no fake numbers or filled details) that
 * cross-fade smoothly into the shopper's real details as soon as hydration finishes.
 */
export function CheckoutSkeleton() {
  return (
    <div
      role="status"
      aria-label="Preparing your checkout"
      className="fixed inset-0 z-[120] flex flex-col items-center justify-center bg-background/96 px-6 text-center"
    >
      <div className="mb-4 flex size-24 items-center justify-center rounded-full bg-muted/80 text-muted-foreground/75 ring-2 ring-border/60 shadow-md animate-pulse">
        <User className="h-10 w-10" aria-hidden="true" />
      </div>

      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">
        Preparing your checkout
      </p>

      <h2 className="mt-1.5 text-xl font-bold tracking-tight text-foreground/65 animate-pulse">
        Your Name
      </h2>

      <div className="mt-2.5 flex flex-col items-center gap-1.5 text-sm text-muted-foreground/70 animate-pulse">
        <span className="inline-flex items-center gap-1.5">
          <Mail className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Email address</span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <Phone className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Phone number</span>
        </span>
      </div>
    </div>
  );
}
