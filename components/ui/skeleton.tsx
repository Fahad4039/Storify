import { cn } from "@/lib/utils"

function Skeleton({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="skeleton"
      // Smooth shimmer sweep over the neutral skeleton token (respects Branding
      // skeleton color and reduced motion automatically across the entire site).
      className={cn(
        "storify-skeleton-shimmer relative overflow-hidden rounded-xl border border-foreground/[0.06] bg-foreground/[0.07] backdrop-blur-sm dark:border-white/[0.08] dark:bg-white/[0.07]",
        className,
      )}
      {...props}
    />
  )
}

export { Skeleton }
