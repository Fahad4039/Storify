"use client";

import { useState } from "react";
import { Check } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { usePathname, useRouter } from "@/hooks/use-locale-navigation";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
} from "@/components/ui/select";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  hasLocationCoordinates,
  normalizeDistanceSortForLocation,
} from "@/lib/locations/shopper-location";
import { defaultListingSort } from "@/lib/products/listing-sort";
import { toast } from "@/components/ui/toast-notification";
import { cn } from "@/lib/utils";

interface ProductsSortLabels {
  label: string;
  /**
   * "Best match". Optional, and the switch for the option: a listing that
   * never carries a search (a category page) has no match to rank by. Even
   * with a label the option only appears while the URL carries a search.
   */
  bestMatch?: string;
  mostPopular: string;
  bestRating: string;
  newest: string;
  priceLowHigh: string;
  priceHighLow: string;
  /**
   * Distance ordering. Optional, and the switch for the option itself: a caller
   * that has no location filter has nothing to measure from, so supplying no
   * label is how it says "this store does not sort by distance". Even with a
   * label the option only appears once the URL carries a point.
   */
  nearest?: string;
}

const SORT_VALUES = [
  "popular",
  "rating",
  "createdAt",
  "price-asc",
  "price-desc",
] as const;

/**
 * Lines-then-arrow sort mark. Drawn here rather than taken from lucide, whose
 * `ArrowDownWideNarrow` puts the arrow on the leading side — the mirror of this
 * layout. Same 24px grid and stroke weight as the icon set around it.
 */
function SortMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M3 6h9" />
      <path d="M3 12h6" />
      <path d="M3 18h3" />
      <path d="M18 4v16" />
      <path d="m14 16 4 4 4-4" />
    </svg>
  );
}

/**
 * Sort control for the products toolbar.
 *
 * Sorting used to sit in the filter sidebar as a radio list. It is not a filter,
 * and buyers look for it beside the heading rather than at the bottom of a long
 * facet column — so it lives here, and the sidebar renders with
 * `showSort={false}`.
 *
 * Writes only `sortBy`, preserving every other search param, so changing the
 * sort never silently clears an active category or price filter.
 */
export function ProductsSort({
  currentSort = "popular",
  labels,
  triggerClassName,
  variant = "pill",
  browseDefault,
}: {
  currentSort?: string;
  labels: ProductsSortLabels;
  /**
   * The order the page runs with no `sortBy` and no search — "popular"
   * unless the page sets its own (a vendor's chosen order). Picking it
   * clears `sortBy`; every other choice is written into the URL.
   */
  browseDefault?: string;
  /** Themed trigger overrides — the Electronics toolbar squares the pill off. */
  triggerClassName?: string;
  /**
   * `pill`: one button reading "Sort by" until a choice is made.
   * `labeled`: a "Sort by" label beside a select box that always shows the
   * current order — the horizontal-filter toolbars' form.
   */
  variant?: "pill" | "labeled";
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [mobileOpen, setMobileOpen] = useState(false);

  // Same rule the sidebar and the storefront query apply: distance ordering is
  // bound to coordinates in the URL, never to a saved cookie location, so a
  // stale shared link falls back instead of pointing at a hidden option.
  const canSortByDistance =
    Boolean(labels.nearest) &&
    hasLocationCoordinates(searchParams.get("lat"), searchParams.get("lng"));
  const visibleSort = normalizeDistanceSortForLocation(
    currentSort,
    searchParams.get("lat"),
    searchParams.get("lng"),
  );
  // While searching, the default order is how well each product matches;
  // "Most popular" becomes a choice like any other, so it has to be written
  // into the URL instead of being implied by an absent `sortBy`.
  const canSortByRelevance =
    Boolean(labels.bestMatch) && Boolean(searchParams.get("search")?.trim());
  const defaultSort =
    browseDefault && !canSortByRelevance
      ? browseDefault
      : defaultListingSort(canSortByRelevance);
  const allowed: readonly string[] = [
    ...(canSortByRelevance ? ["relevance"] : []),
    ...SORT_VALUES,
    ...(canSortByDistance ? ["distance"] : []),
  ];
  const value =
    visibleSort && allowed.includes(visibleSort) ? visibleSort : defaultSort;

  const handleChange = (next: string) => {
    const params = new URLSearchParams(searchParams.toString());
    if (next === defaultSort) {
      params.delete("sortBy");
    } else {
      params.set("sortBy", next);
    }
    params.delete("page");
    const query = params.toString();
    router.push(query ? `${pathname}?${query}` : pathname);
  };

  // At rest the pill reads "Sort by" — the control names itself, as a button
  // does. Once a shopper picks something other than the default it shows their
  // choice instead, so an active sort is never hidden behind a generic label.
  const optionLabels: Record<string, string> = {
    popular: labels.mostPopular,
    rating: labels.bestRating,
    createdAt: labels.newest,
    "price-asc": labels.priceLowHigh,
    "price-desc": labels.priceHighLow,
    ...(labels.bestMatch ? { relevance: labels.bestMatch } : {}),
    ...(labels.nearest ? { distance: labels.nearest } : {}),
  };
  const triggerLabel =
    value === defaultSort ? labels.label : (optionLabels[value] ?? labels.label);

  const sortChoices: { value: string; label: string }[] = [
    ...(canSortByRelevance && labels.bestMatch
      ? [{ value: "relevance", label: labels.bestMatch }]
      : []),
    { value: "popular", label: labels.mostPopular },
    ...(canSortByDistance && labels.nearest
      ? [{ value: "distance", label: labels.nearest }]
      : []),
    { value: "rating", label: labels.bestRating },
    { value: "createdAt", label: labels.newest },
    { value: "price-asc", label: labels.priceLowHigh },
    { value: "price-desc", label: labels.priceHighLow },
  ];

  const options = (
    <SelectContent position="popper" align="end" sideOffset={6}>
      {sortChoices.map((opt) => (
        <SelectItem key={opt.value} value={opt.value}>
          {opt.label}
        </SelectItem>
      ))}
    </SelectContent>
  );

  const mobileSheet = (
    <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
      <SheetContent
        side="bottom"
        className="mx-auto flex w-full max-w-lg flex-col gap-0 rounded-t-3xl border-t border-border/60 bg-background/92 p-0 backdrop-blur-2xl dark:border-white/15 dark:bg-zinc-950/92"
      >

        <SheetHeader className="border-b border-border/50 px-5 py-3.5">
          <SheetTitle>{labels.label}</SheetTitle>
        </SheetHeader>
        <div className="flex flex-col gap-1.5 p-4 pb-6">
          {sortChoices.map((opt) => {
            const active = opt.value === value;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => {
                  handleChange(opt.value);
                  toast.success(`Sorted by: ${opt.label}`);
                  setMobileOpen(false);
                }}
                className={cn(
                  "flex w-full cursor-pointer items-center justify-between rounded-2xl px-4 py-3 text-left text-sm font-medium transition-colors",
                  active
                    ? "bg-primary/12 text-primary ring-1 ring-primary/30"
                    : "bg-muted/35 text-foreground hover:bg-muted/70",
                )}
              >
                <span>{opt.label}</span>
                {active ? <Check className="size-4 shrink-0" /> : null}
              </button>
            );
          })}
        </div>
      </SheetContent>
    </Sheet>
  );

  if (variant === "labeled") {
    return (
      <div className="flex items-center gap-3">
        <span className="text-sm text-foreground/80">{labels.label}</span>
        <Select value={value} onValueChange={handleChange}>
          <SelectTrigger
            aria-label={labels.label}
            className={cn(
              "min-w-40 justify-between gap-3 rounded-md px-4 shadow-none data-[size=default]:h-10",
              triggerClassName,
            )}
          >
            <span className="truncate">{optionLabels[value] ?? labels.label}</span>
          </SelectTrigger>
          {options}
        </Select>
      </div>
    );
  }

  return (
    <>
      <button
        type="button"
        aria-label={labels.label}
        onClick={() => setMobileOpen(true)}
        className={cn(
          "inline-flex h-10 cursor-pointer items-center gap-2 rounded-full border border-border/50 bg-background/60 px-5 text-sm font-medium shadow-sm backdrop-blur-xl transition-colors hover:bg-background/80 focus-visible:ring-[3px] focus-visible:ring-ring dark:border-white/15 dark:bg-zinc-900/60 dark:hover:bg-zinc-900/80 lg:hidden",
          triggerClassName,
          "h-11",
        )}
      >
        <span className="truncate">{triggerLabel}</span>
        {value !== defaultListingSort(canSortByRelevance) ? (
          <span className="h-2 w-2 shrink-0 rounded-full bg-primary" aria-hidden="true" />
        ) : null}
        <SortMark className="size-4 shrink-0 opacity-75" />
      </button>
      {mobileSheet}

      <div className="hidden lg:inline-flex">
        <Select value={value} onValueChange={handleChange}>
          <SelectTrigger
            aria-label={labels.label}
            className={cn(
              "gap-2 rounded-full border-border/50 bg-background/65 px-5 font-medium shadow-sm backdrop-blur-xl dark:border-white/15 dark:bg-zinc-900/65 data-[size=default]:h-10",
              triggerClassName,
            )}
            icon={<SortMark className="size-4 shrink-0 opacity-70" />}
          >
            <span className="truncate">{triggerLabel}</span>
          </SelectTrigger>
          {options}
        </Select>
      </div>
    </>
  );
}
