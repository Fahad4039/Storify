"use client";

import Link from "@/components/language/link";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import {
  AlertCircle,
  BadgeCheck,
  Bookmark,
  Check,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Star,
  Store,
  UserPlus,
} from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { AppImage } from "@/components/ui/app-image";
import { ElectronicsSectionHeading } from "@/components/store/sections/themes/electronics-section-heading";
import { useAuth } from "@/hooks/use-auth";
import { useSavedStores } from "@/hooks/use-saved-stores";
import { useCurrency } from "@/providers/currency-provider";
import { type Locale } from "@/config/i18n.config";
import type { TopVendorCard } from "@/lib/storefront/section-data/top-vendors";
import type { TopVendorsDisplay } from "@/lib/storefront/sections/top-vendors";

export type { TopVendorCard };

export interface TopVendorsLabels {
  rating: string;
  sold: string;
  price: string;
  goToShop: string;
  scrollLeft: string;
  scrollRight: string;
}

interface HomeTopVendorsCarouselProps {
  locale: Locale;
  title: string;
  subtitle?: string;
  viewAll?: { label: string; href: string };
  vendors: TopVendorCard[];
  labels: TopVendorsLabels;
  display: TopVendorsDisplay;
  className?: string;
}

function formatRating(value: number) {
  return Number.isFinite(value) ? value.toFixed(1) : "0.0";
}

function formatCount(value: number) {
  return new Intl.NumberFormat("en", {
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(Math.max(0, Math.round(value)));
}

function normalizeSellerHref(href: string) {
  return href.replace(/\/vendors(\/|$)/, "/sellers$1");
}

function normalizeSellerTitle(text: string) {
  return text.replace(/\bVendors\b/g, "Sellers").replace(/\bVendor\b/g, "Seller");
}

export function HomeTopVendorsCarousel(props: HomeTopVendorsCarouselProps) {
  return <LegacyTopVendorsGrid {...props} />;
}

export function LegacyTopVendorsGrid({
  locale,
  title,
  subtitle,
  viewAll,
  vendors,
  labels,
  display,
  className,
}: HomeTopVendorsCarouselProps) {
  const scrollerRef = useRef<HTMLDivElement | null>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);
  const isCarousel = display.layout === "carousel";
  const { user } = useAuth();
  const { isSynced, syncFromServer } = useSavedStores();

  useEffect(() => {
    if (user && !isSynced) {
      void syncFromServer();
    }
  }, [user, isSynced, syncFromServer]);

  const updateScrollState = useCallback(() => {
    const el = scrollerRef.current;
    if (!el) return;
    const left = el.scrollLeft;
    const max = el.scrollWidth - el.clientWidth;
    setCanScrollLeft(left > 1);
    setCanScrollRight(left < max - 1);
  }, []);

  const scrollByAmount = useCallback((direction: -1 | 1) => {
    const el = scrollerRef.current;
    if (!el) return;
    const step = Math.max(320, Math.floor(el.clientWidth * 0.9));
    el.scrollBy({ left: direction * step, behavior: "smooth" });
  }, []);

  useEffect(() => {
    const el = scrollerRef.current;
    if (!el) return;

    updateScrollState();
    const onScroll = () => updateScrollState();
    el.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", updateScrollState);

    return () => {
      el.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", updateScrollState);
    };
  }, [updateScrollState, isCarousel]);

  const columnVars = {
    "--tv-cols-md": String(Math.min(display.columns, 3)),
    "--tv-cols-lg": String(display.columns),
  } as CSSProperties;

  const displayTitle = normalizeSellerTitle(title || "Top Sellers");
  const displaySubtitle = subtitle ? normalizeSellerTitle(subtitle) : undefined;
  const sellerViewAll = viewAll
    ? {
        label: normalizeSellerTitle(viewAll.label),
        href: normalizeSellerHref(viewAll.href),
      }
    : undefined;

  return (
    <section
      className={cn(
        "relative bg-transparent",
        className,
        !className?.includes("py-") && "py-10 sm:py-14",
      )}
    >
      <div className="container mx-auto px-4">
        <div className="mb-7 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <ElectronicsSectionHeading title={displayTitle} />
            {displaySubtitle ? (
              <p className="mt-1.5 text-sm text-muted-foreground">{displaySubtitle}</p>
            ) : null}
          </div>
          <div className="flex items-center gap-2">
            {isCarousel ? (
              <div className="hidden items-center gap-1.5 sm:flex">
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  className="h-9 w-9 rounded-full bg-transparent"
                  onClick={() => scrollByAmount(-1)}
                  disabled={!canScrollLeft}
                  aria-label={labels.scrollLeft}
                >
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  className="h-9 w-9 rounded-full bg-transparent"
                  onClick={() => scrollByAmount(1)}
                  disabled={!canScrollRight}
                  aria-label={labels.scrollRight}
                >
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            ) : null}
            {sellerViewAll ? (
              <Link
                href={sellerViewAll.href}
                className="text-sm font-semibold text-foreground transition hover:opacity-75"
              >
                {sellerViewAll.label}
              </Link>
            ) : null}
          </div>
        </div>

        {isCarousel ? (
          <div
            ref={scrollerRef}
            style={columnVars}
            className="no-scrollbar -mx-4 flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 pb-2"
          >
            {vendors.map((vendor) => (
              <div
                key={vendor.id}
                className="w-[82vw] max-w-[340px] shrink-0 snap-start sm:w-[320px] md:w-[calc((100%_-_(var(--tv-cols-md)_-_1)*1rem)/var(--tv-cols-md))] lg:w-[calc((100%_-_(var(--tv-cols-lg)_-_1)*1rem)/var(--tv-cols-lg))]"
              >
                <SellerCard vendor={vendor} locale={locale} labels={labels} />
              </div>
            ))}
          </div>
        ) : (
          <div
            style={columnVars}
            className="flex flex-wrap justify-center gap-5"
          >
            {vendors.map((vendor) => (
              <div
                key={vendor.id}
                className="w-full max-w-[360px] sm:w-[calc((100%_-_1.25rem)/2)] sm:max-w-[380px] md:w-[calc((100%_-_(var(--tv-cols-md)_-_1)*1.25rem)/var(--tv-cols-md))] lg:w-[calc((100%_-_(var(--tv-cols-lg)_-_1)*1.25rem)/var(--tv-cols-lg))]"
              >
                <SellerCard vendor={vendor} locale={locale} labels={labels} />
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

function SellerCard({
  vendor,
  locale,
  labels,
}: {
  vendor: TopVendorCard;
  locale: Locale;
  labels: TopVendorsLabels;
}) {
  const { user } = useAuth();
  const { formatPrice } = useCurrency();
  const { isSaved, toggleStore } = useSavedStores();
  const [isFollowing, setIsFollowing] = useState(false);
  const [followBusy, setFollowBusy] = useState(false);

  const saved = Boolean(user) && (isSaved(vendor.slug) || isSaved(vendor.id));

  const shopHref = useMemo(
    () => `/${locale}/sellers/${vendor.slug}`,
    [locale, vendor.slug],
  );

  const handleToggleFollow = useCallback(async () => {
    if (!user) {
      if (typeof window !== "undefined") {
        window.dispatchEvent(
          new CustomEvent("storify:open-auth-sheet", {
            detail: {
              mode: "choose",
              redirectTo: window.location.pathname || shopHref,
              reason: "follow",
            },
          }),
        );
      }
      toast.info("Please sign in to follow sellers");
      return;
    }
    if (followBusy) return;
    const next = !isFollowing;
    setIsFollowing(next);
    setFollowBusy(true);
    try {
      const res = await fetch(`/api/vendors/${encodeURIComponent(vendor.slug)}/follow`, {
        method: next ? "POST" : "DELETE",
      });
      const json = (await res.json().catch(() => null)) as
        | { success?: boolean; data?: { isFollowing?: boolean }; message?: string }
        | null;
      if (!res.ok || !json?.success) {
        throw new Error(json?.message || "Could not update follow status");
      }
      const confirmed =
        typeof json.data?.isFollowing === "boolean" ? json.data.isFollowing : next;
      setIsFollowing(confirmed);
      if (confirmed) {
        toast.success(`Following ${vendor.storeName}`);
      } else {
        toast.info(`Unfollowed ${vendor.storeName}`);
      }
    } catch (error) {
      setIsFollowing(!next);
      toast.error(error instanceof Error ? error.message : "Could not update follow status");
    } finally {
      setFollowBusy(false);
    }
  }, [followBusy, isFollowing, shopHref, user, vendor.slug, vendor.storeName]);

  const handleToggleSave = useCallback(async () => {
    if (!user) {
      if (typeof window !== "undefined") {
        window.dispatchEvent(
          new CustomEvent("storify:open-auth-sheet", {
            detail: {
              mode: "choose",
              redirectTo: window.location.pathname || shopHref,
              reason: "wishlist",
            },
          }),
        );
      }
      toast.info("Please sign in to save stores");
      return;
    }
    const { saved: nowSaved } = await toggleStore(
      {
        id: vendor.id,
        slug: vendor.slug,
        storeName: vendor.storeName,
        logo: vendor.logo,
        banner: vendor.banner,
        verified: vendor.verified,
        rating: vendor.rating,
        unitsSold: vendor.unitsSold,
        totalSalesRevenue: vendor.totalSalesRevenue,
        tags: vendor.tags,
      },
      true,
    );
    if (nowSaved) {
      toast.success(`${vendor.storeName} saved`);
    } else {
      toast.info(`${vendor.storeName} removed from saved`);
    }
  }, [shopHref, toggleStore, user, vendor]);

  const displayTags =
    Array.isArray(vendor.tags) && vendor.tags.length >= 2
      ? vendor.tags.slice(0, 2)
      : ["Curated Shop", "Fast Dispatch"];

  const netWorthLabel = formatPrice(vendor.totalSalesRevenue ?? 0);

  return (
    <div className="group flex h-full flex-col rounded-3xl border border-border/55 bg-transparent p-3.5 transition-colors hover:border-border/80 dark:border-white/15 sm:p-4">
      {/* 1. Store Banner with Profile Photo tucked cleanly below */}
      <div className="relative">
        <Link
          href={shopHref}
          className="relative block aspect-[293/126] w-full overflow-hidden rounded-2xl bg-muted/40"
          aria-label={vendor.storeName}
        >
          {vendor.banner ? (
            <AppImage
              src={vendor.banner}
              alt={vendor.storeName}
              fill
              sizes="(max-width: 768px) 80vw, 25vw"
              className="object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
            />
          ) : (
            <div className="absolute inset-0 grid place-items-center bg-linear-to-br from-muted/60 via-muted/40 to-transparent">
              <Store className="h-9 w-9 text-muted-foreground/40" />
            </div>
          )}
        </Link>

        {/* Centered Profile Photo overlapping banner edge cleanly */}
        <Link
          href={shopHref}
          aria-label={`${vendor.storeName} logo`}
          className="relative z-10 mx-auto -mt-8 flex h-16 w-16 items-center justify-center overflow-hidden rounded-full border-[3px] border-background bg-background shadow-md transition-transform group-hover:scale-105"
        >
          {vendor.logo ? (
            <AppImage
              src={vendor.logo}
              alt={`${vendor.storeName} logo`}
              width={64}
              height={64}
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="grid h-full w-full place-items-center bg-black text-base font-bold text-white dark:bg-white dark:text-black">
              {vendor.storeName.charAt(0).toUpperCase()}
            </div>
          )}
        </Link>
      </div>

      {/* 2. Seller Name + Verified / New Store */}
      <div className="mt-2.5 flex flex-1 flex-col text-center">
        <Link
          href={shopHref}
          className="block truncate text-[15px] font-bold tracking-tight text-foreground hover:underline sm:text-base"
        >
          {vendor.storeName}
        </Link>
        <div className="mt-0.5 flex items-center justify-center gap-1.5 text-xs font-medium">
          {vendor.verified ? (
            <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
              <BadgeCheck className="h-3.5 w-3.5 shrink-0" />
              Verified Seller
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-400">
              <AlertCircle className="h-3.5 w-3.5 shrink-0" />
              New Store
            </span>
          )}
        </div>

        {/* 3. Tags */}
        <div className="mt-2.5 flex flex-wrap items-center justify-center gap-1.5">
          {displayTags.map((tag) => (
            <span
              key={tag}
              className="inline-flex max-w-[130px] truncate rounded-full border border-border/55 bg-transparent px-2.5 py-0.5 text-[11px] font-medium text-foreground/85 dark:border-white/15"
            >
              {tag}
            </span>
          ))}
        </div>

        {/* 4. Transparent Metrics: Rating | Net Worth (Total Sales) | Items Sold */}
        <div className="mt-3.5 grid grid-cols-3 divide-x divide-border/50 rounded-2xl border border-border/55 bg-transparent py-2.5 text-center dark:divide-white/10 dark:border-white/15">
          <Stat
            label={labels.rating || "Rating"}
            value={
              <span className="inline-flex items-center justify-center gap-1">
                <Star className="h-3 w-3 fill-amber-400 text-amber-400 sm:h-3.5 sm:w-3.5" />
                {formatRating(vendor.rating)}
              </span>
            }
          />
          <Stat label="Net Worth" value={netWorthLabel} />
          <Stat label="Items Sold" value={formatCount(vendor.unitsSold)} />
        </div>

        {/* 5. Clean Bottom Actions: ONLY Follow + Save (Save requires login like Wishlist) */}
        <div className="min-h-3 flex-1" aria-hidden />
        <div className="mt-3.5 flex items-center gap-2">
          <button
            type="button"
            disabled={followBusy}
            onClick={() => void handleToggleFollow()}
            aria-label={isFollowing ? `Unfollow ${vendor.storeName}` : `Follow ${vendor.storeName}`}
            aria-pressed={isFollowing}
            className={cn(
              "inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-full border px-4 text-xs font-semibold transition-all active:scale-95 disabled:opacity-60 sm:text-sm",
              isFollowing
                ? "border-border/70 bg-transparent text-foreground hover:bg-muted/40 dark:border-white/20"
                : "border-black bg-black text-white hover:bg-black/90 dark:border-white dark:bg-white dark:text-black dark:hover:bg-white/90",
            )}
          >
            {followBusy ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : isFollowing ? (
              <Check className="h-3.5 w-3.5" />
            ) : (
              <UserPlus className="h-3.5 w-3.5" />
            )}
            <span>{isFollowing ? "Following" : "Follow"}</span>
          </button>

          <button
            type="button"
            onClick={() => void handleToggleSave()}
            aria-label={saved ? `Remove ${vendor.storeName} from Saved` : `Save ${vendor.storeName}`}
            aria-pressed={saved}
            className={cn(
              "inline-flex h-10 items-center justify-center gap-1.5 rounded-full border px-3.5 text-xs font-semibold transition-all active:scale-95",
              saved
                ? "border-black bg-black text-white dark:border-white dark:bg-white dark:text-black"
                : "border-border/65 bg-transparent text-foreground hover:bg-muted/40 dark:border-white/20",
            )}
          >
            <Bookmark className={cn("h-3.5 w-3.5", saved && "fill-current")} />
            <span>{saved ? "Saved" : "Save"}</span>
          </button>
        </div>
      </div>
    </div>
  );
}

function Stat({
  value,
  label,
}: {
  value: React.ReactNode;
  label: string;
}) {
  return (
    <div className="flex min-w-0 flex-col items-center justify-center px-1">
      <span className="max-w-full truncate text-xs font-bold leading-none tabular-nums text-foreground sm:text-sm">
        {value}
      </span>
      <span className="mt-1 truncate text-[10px] font-medium text-muted-foreground">
        {label}
      </span>
    </div>
  );
}
