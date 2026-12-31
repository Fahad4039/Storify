import { Skeleton } from "@/components/ui/skeleton";

export default function BrandsLoading() {
  return (
    <div className="container mx-auto space-y-6 px-4 py-6 lg:py-10" aria-busy="true">
      <p className="sr-only" aria-live="polite">
        Loading brands...
      </p>
      <Skeleton className="h-8 w-40 rounded-full bg-foreground/[0.08]" />
      <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 lg:grid-cols-5">
        {Array.from({ length: 10 }).map((_, i) => (
          <div key={i} className="space-y-2">
            <Skeleton className="aspect-[4/3] w-full rounded-[24px] bg-foreground/[0.06]" />
            <Skeleton className="mx-auto h-3.5 w-2/3 rounded-full bg-foreground/[0.07]" />
          </div>
        ))}
      </div>
    </div>
  );
}
