import { BadgeCheck, MapPin, Star, Store, Truck } from "lucide-react";
import { AppImage } from "@/components/ui/app-image";
import { cn } from "@/lib/utils";
import type { StorefrontVendor } from "@/lib/storefront/storefront-vendors";

/**
 * Fully resolved strings — interpolation happens on the page, where `t()` can
 * be called with ICU values. Passing templates down and running `.replace()`
 * here would mean fetching an ICU message without its arguments, which
 * next-intl rejects outright.
 */
interface VendorStorefrontHeaderLabels {
  /** e.g. "(312 reviews)". Empty when the store has no approved reviews. */
  reviews: string;
  /** e.g. "1.2k sold". Rendered only when units have been delivered. */
  sold: string;
  /** e.g. "1.2k followers". Empty when the store has no followers yet. */
  followers?: string;
  /** e.g. "Ships in 1–2 days". Empty when the vendor set no processing window. */
  ships: string;
  pickupAvailable: string;
  /** Shown only when `vendor.verified` — the admin-awarded badge. */
  verified: string;
  /** Accessible name for the collapsed share control. */
  share: string;
}

interface VendorStorefrontHeaderProps {
  vendor: StorefrontVendor;
  /** City + country. Absent when the vendor keeps their location private. */
  location?: string;
  labels: VendorStorefrontHeaderLabels;
  /** Follow control; rendered before Share as the higher-value action. */
  followAction?: React.ReactNode;
  /** Direct store contact control, such as live chat. */
  contactAction?: React.ReactNode;
  /** The vendor's banner height (page settings); "standard" as it shipped. */
  bannerSize?: "compact" | "standard" | "tall";
}

/**
 * The banner box per size. "standard" is the header exactly as it shipped;
 * the others keep its aspect-first rule (uncropped on narrow screens) and
 * move only the cap.
 */
const BANNER_FRAME: Record<NonNullable<VendorStorefrontHeaderProps["bannerSize"]>, string> = {
  compact: "aspect-[1360/240] max-h-28 lg:max-h-32",
  standard: "aspect-[1360/314] max-h-40 lg:max-h-48",
  tall: "aspect-[1360/420] max-h-56 lg:max-h-72",
};

/**
 * Deterministic hue from the store name, so a vendor with no banner still gets
 * a stable, filled header box. Without this the banner element disappeared
 * entirely and the page height jumped from vendor to vendor.
 */
function bannerHue(storeName: string): number {
  let hash = 0;
  for (let i = 0; i < storeName.length; i += 1) {
    hash = (hash * 31 + storeName.charCodeAt(i)) % 360;
  }
  return hash;
}

/** Compact count for the trust row — "1.2k sold" beats "1,204 sold" at 13px. */
export function formatVendorCount(value: number, locale: string): string {
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}M`;
  if (value >= 1_000) return `${(value / 1_000).toFixed(1)}k`;
  return value.toLocaleString(locale);
}

/**
 * One storefront fact, as a soft pill.
 *
 * These used to be a full-bleed bordered strip with vertical dividers, which
 * spent a rule, a background and ~56px of height on four short facts. A pill
 * row carries the same information with no frame at all, and lets the single
 * accent-coloured pill (Verified) actually stand out.
 */
function FactPill({
  icon: Icon,
  children,
  tone = "muted",
}: {
  icon: typeof MapPin;
  children: React.ReactNode;
  tone?: "muted" | "success";
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium backdrop-blur-sm",
        tone === "success"
          ? "border-emerald-500/25 bg-emerald-500/12 text-emerald-700 dark:text-emerald-400"
          : "border-border/50 bg-background/60 text-muted-foreground",
      )}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span className="min-w-0">{children}</span>
    </span>
  );
}

/**
 * Store identity block for the vendor storefront.
 *
 * No card frame: the banner is the only visual mass here, so a border around
 * the whole block just competed with the tab rule directly beneath it. The logo
 * is 96px and overlaps the banner so the two read as one unit, and the facts a
 * buyer checks before browsing — rating, sales, location, dispatch window —
 * sit as pills rather than in a bordered strip.
 *
 * Share and chat are quiet ghost controls: Follow is the only filled button in
 * the header, and sharing is a low-frequency action that was occupying the most
 * valuable slot on the page.
 */
export function VendorStorefrontHeader({
  vendor,
  location,
  labels,
  followAction,
  contactAction,
  bannerSize = "standard",
}: VendorStorefrontHeaderProps) {
  const hue = bannerHue(vendor.storeName);
  const initial = vendor.storeName.trim().slice(0, 1).toUpperCase() || "?";

  return (
    <section className="rounded-3xl border border-border/50 bg-card/65 p-3 pb-5 shadow-sm backdrop-blur-md dark:bg-card/50 sm:p-5 sm:pb-6">
      {/* Banner. aspect-ratio, not a fixed height, so narrow screens keep the
          upload uncropped; the max-height caps it on wide ones, where the full
          1360/314 box pushed the store name and every product below the fold. */}
      <div
        className={cn(
          "relative w-full overflow-hidden rounded-2xl bg-muted/60",
          BANNER_FRAME[bannerSize] ?? BANNER_FRAME.standard,
        )}
      >
        {vendor.banner ? (
          <AppImage
            src={vendor.banner}
            alt=""
            fill
            priority
            className="object-cover"
            sizes="100vw"
          />
        ) : (
          <div
            aria-hidden="true"
            className="h-full w-full"
            style={{
              backgroundImage: `linear-gradient(120deg, hsl(${hue} 42% 88%), hsl(${
                (hue + 40) % 360
              } 38% 76%))`,
            }}
          />
        )}

        {/* Bottom fade. Dims only the band the logo overlaps, so the overlap
            reads as one composed unit against any upload — a busy product shot
            included — without washing out the banner itself. */}
        <div
          aria-hidden="true"
          className="absolute inset-x-0 bottom-0 h-1/2 bg-linear-to-t from-background/70 to-transparent"
        />
      </div>

      {/* Centered Store Profile Identity Block (Storify v3.4.1):
          Centered DP overlapping banner, glassy Follow + Chat centered neatly,
          Share removed from body (handled cleanly in Header Box 3). */}
      <div className="flex flex-col items-center text-center">
        <div className="relative z-10 -mt-12 h-24 w-24 shrink-0 overflow-hidden rounded-full border-4 border-background bg-muted shadow-md sm:-mt-14 sm:h-28 sm:w-28">
          {vendor.logo ? (
            <AppImage
              src={vendor.logo}
              alt={vendor.storeName}
              width={112}
              height={112}
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="grid h-full w-full place-items-center bg-foreground text-2xl font-bold text-background">
              {initial}
            </div>
          )}
        </div>

        <div className="mt-3 flex w-full max-w-2xl flex-col items-center">
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            {vendor.storeName}
          </h1>
          {vendor.description ? (
            <p className="mt-1.5 line-clamp-2 max-w-xl text-sm text-muted-foreground sm:text-base">
              {vendor.description}
            </p>
          ) : null}

          <div className="mt-3 flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 text-[13px] text-muted-foreground">
            {vendor.rating > 0 ? (
              <span className="inline-flex items-center gap-1.5">
                <Star
                  className="h-3.5 w-3.5 fill-current text-amber-500"
                  aria-hidden="true"
                />
                <strong className="font-semibold text-foreground">
                  {vendor.rating.toFixed(1)}
                </strong>
                {labels.reviews ? <span>{labels.reviews}</span> : null}
              </span>
            ) : null}

            {vendor.rating > 0 && vendor.unitsSold > 0 ? (
              <span aria-hidden="true">·</span>
            ) : null}

            {vendor.unitsSold > 0 ? <span>{labels.sold}</span> : null}

            {labels.followers && (vendor.rating > 0 || vendor.unitsSold > 0) ? (
              <span aria-hidden="true">·</span>
            ) : null}

            {labels.followers ? <span>{labels.followers}</span> : null}
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
            {location ? <FactPill icon={MapPin}>{location}</FactPill> : null}

            {labels.ships ? (
              <FactPill icon={Truck}>{labels.ships}</FactPill>
            ) : null}

            {vendor.pickup ? (
              <FactPill icon={Store}>{labels.pickupAvailable}</FactPill>
            ) : null}

            {vendor.verified ? (
              <FactPill icon={BadgeCheck} tone="success">
                {labels.verified}
              </FactPill>
            ) : null}
          </div>

          {(followAction || contactAction) ? (
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
              {followAction}
              {contactAction}
            </div>
          ) : null}
        </div>
      </div>
    </section>
  );
}
