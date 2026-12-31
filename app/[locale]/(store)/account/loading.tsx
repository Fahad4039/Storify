import { Skeleton } from "@/components/ui/skeleton";

/**
 * Minimal live-matching Account/Profile loading view (Storify v3.5.6).
 * Replaces old boxy white-on-white skeletons with a clean top 3D card stage
 * and hairline accordion rows.
 */
export default function AccountLoading() {
  return (
    <div className="mx-auto w-full max-w-4xl space-y-5" aria-busy="true">
      <p className="sr-only" aria-live="polite">
        Loading account...
      </p>
      <Skeleton className="h-56 w-full rounded-3xl bg-foreground/[0.06]" />
      <div className="divide-y divide-border/50 rounded-2xl border border-border/50 px-4">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="flex items-center justify-between py-4">
            <div className="flex items-center gap-3">
              <Skeleton className="h-5 w-5 rounded-full bg-foreground/[0.07]" />
              <Skeleton className="h-5 w-32 rounded-full bg-foreground/[0.08]" />
            </div>
            <Skeleton className="h-4 w-4 rounded-full bg-foreground/[0.06]" />
          </div>
        ))}
      </div>
    </div>
  );
}
