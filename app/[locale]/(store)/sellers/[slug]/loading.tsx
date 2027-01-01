import { Skeleton } from "@/components/ui/skeleton";

export default function SellerStoreLoading() {
  return (
    <div className="container mx-auto min-h-[70svh] px-4 py-6">
      <Skeleton className="h-40 w-full rounded-2xl sm:h-48" />
      <div className="-mt-10 flex flex-col items-center gap-3">
        <Skeleton className="h-20 w-20 rounded-full border-4 border-background" />
        <Skeleton className="h-6 w-44" />
        <Skeleton className="h-4 w-64" />
      </div>
      <div className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
        {Array.from({ length: 8 }).map((_, i) => (
          <Skeleton key={i} className="aspect-[4/5] w-full rounded-2xl" />
        ))}
      </div>
    </div>
  );
}
