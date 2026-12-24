import { cn } from "@/lib/utils"

function Skeleton({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="skeleton"
      // Smooth shimmer sweep over the neutral skeleton token (respects Branding
      // skeleton color and reduced motion automatically across the entire site).
      className={cn(
        "storify-skeleton-shimmer relative overflow-hidden rounded-md bg-skeleton",
        className,
      )}
      {...props}
    />
  )
}

export { Skeleton }
