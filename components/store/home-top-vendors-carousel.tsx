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
  ChevronLeft,
  ChevronRight,
  Share2,
  Star,
  Store,
} from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { AppImage } from "@/components/ui/app-image";
import { SpotlightCard } from "@/components/ui/spotlight-card";
import { StorifyShareSheet } from "@/components/store/storify-share-sheet";
import { StorefrontChatButton } from "@/components/chat/storefront-chat-button";
import { useAuth } from "@/hooks/use-auth";
import { useSavedStores } from "@/hooks/use-saved-stores";
import { useCurrency } from "@/providers/currency-provider";
import { useTheme } from "@/providers/theme-provider";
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

function formatCount(value: number): string {
  if (!Number.isFinite(value) || value <= 0) return "0";
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}M`;
  if (value >= 1_000) return `${(value / 1_000).toFixed(1)}K`;
  return String(value);
}

function formatRating(value: number): string {
  if (!Number.isFinite(value) || value <= 0) return "0.0";
  return value.toFixed(1);
}

function columnVars(columns: number): CSSProperties {
  return {
    "--tv-cols-md": Math.min(3, columns),
    "--tv-cols-lg": columns,
  } as CSSProperties;
}

export function HomeTopVendorsCarousel(props: HomeTopVendorsCarouselProps) {
  return <LegacyTopVendorsGrid {...props} />;
}

/**
 * Upgraded React Bits Spotlight Store Cards (Storify v3.3.4)
 */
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

  if (!vendors.length) return null;

  return (
    <section
      className={cn("py-5 lg:py-8", className)}
      style={
        display.backgroundColor
          ? { backgroundColor: display.backgroundColor }
          : undefined
      }
    >
      <div className="container mx-auto px-4">
        <div className="flex items-center justify-between gap-6">
          <div className="min-w-0">
            <h2 className="text-[length:var(--sec-title,1.125rem)] font-bold tracking-tight sm:text-[length:var(--sec-title-lg,1.5rem)]">
              {title}
            </h2>
            {subtitle ? (
              <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p>
            ) : null}
          </div>
          <div className="flex shrink-0 items-center gap-3">
            {viewAll ? (
              <Link
                href={viewAll.href}
                className="whitespace-nowrap text-xs font-semibold text-store-link hover:underline sm:text-sm"
              >
                {viewAll.label}
              </Link>
            ) : null}
            {isCarousel ? (
              <div className="hidden items-center gap-2 [@media(hover:hover)]:flex">
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  className="h-8 w-8 rounded-full sm:h-9 sm:w-9"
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
                  className="h-8 w-8 rounded-full sm:h-9 sm:w-9"
                  onClick={() => scrollByAmount(1)}
                  disabled={!canScrollRight}
                  aria-label={labels.scrollRight}
                >
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            ) : null}
          </div>
        </div>

        {isCarousel ? (
          <div
            ref={scrollerRef}
            style={columnVars(display.desktopColumns)}
            className="-mx-3 mt-1 -mb-5 flex gap-3.5 overflow-x-auto px-3 pt-3 pb-14 scroll-smooth sm:mt-5 sm:gap-5 sm:pb-16 lg:-mb-8 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            {vendors.map((vendor) => (
              <div
                key={vendor.id}
                className="shrink-0 basis-[78%] sm:basis-[calc((100%_-_1.25rem)/2)] md:basis-[calc((100%_-_(var(--tv-cols-md)_-_1)*1.25rem)/var(--tv-cols-md))] lg:basis-[calc((100%_-_(var(--tv-cols-lg)_-_1)*1.25rem)/var(--tv-cols-lg))]"
              >
                <VendorCard vendor={vendor} locale={locale} labels={labels} />
              </div>
            ))}
          </div>
        ) : (
          <div
            style={columnVars(display.desktopColumns)}
            className="mt-4 grid grid-cols-1 gap-3.5 sm:mt-8 sm:grid-cols-2 sm:gap-5 md:grid-cols-[repeat(var(--tv-cols-md),minmax(0,1fr))] lg:grid-cols-[repeat(var(--tv-cols-lg),minmax(0,1fr))]"
          >
            {vendors.map((vendor) => (
              <VendorCard
                key={vendor.id}
                vendor={vendor}
                locale={locale}
                labels={labels}
              />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

function VendorCard({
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
  const { resolvedTheme } = useTheme();
  const { isSaved, toggleStore } = useSavedStores();
  const [shareOpen, setShareOpen] = useState(false);

  const saved = isSaved(vendor.slug) || isSaved(vendor.id);

  const shopHref = useMemo(
    () => `/${locale}/vendors/${vendor.slug}`,
    [locale, vendor.slug],
  );

  const liveShareUrl = useMemo(() => {
    if (typeof window === "undefined") return shopHref;
    return `${window.location.origin}${shopHref}`;
  }, [shopHref]);

  const handleToggleSave = useCallback(async () => {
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
      Boolean(user),
    );
    if (nowSaved) {
      toast.success(`${vendor.storeName} saved to Saved Stores`);
    } else {
      toast.info(`${vendor.storeName} removed from Saved Stores`);
    }
  }, [toggleStore, user, vendor]);

  const displayTags =
    Array.isArray(vendor.tags) && vendor.tags.length >= 2
      ? vendor.tags.slice(0, 2)
      : ["Curated Shop", "Fast Dispatch"];

  const salesLabel = formatPrice(vendor.totalSalesRevenue ?? 0);

  const cardShadeStyle = {
    "--spotlight-card-border":
      resolvedTheme === "dark"
        ? "color-mix(in srgb, var(--primary) 28%, rgba(255, 255, 255, 0.08))"
        : "color-mix(in srgb, var(--primary) 24%, rgba(24, 24, 27, 0.08))",
    "--spotlight-card-shadow":
      resolvedTheme === "dark"
        ? "0 24px 52px -16px color-mix(in srgb, var(--primary) 38%, rgba(0, 0, 0, 0.78)), 0 8px 24px -10px color-mix(in srgb, var(--primary) 24%, transparent)"
        : "0 2px 6px color-mix(in srgb, var(--primary) 12%, rgba(24, 24, 27, 0.05)), 0 22px 48px -16px color-mix(in srgb, var(--primary) 32%, rgba(24, 24, 27, 0.16))",
  } as CSSProperties;

  return (
    <>
      <SpotlightCard
        theme={resolvedTheme}
        spotlightColor="var(--primary)"
        intensity={0.28}
        softness={0.82}
        borderGlow={0.55}
        proximity={90}
        flare={false}
        style={cardShadeStyle}
        className="group flex h-full flex-col bg-[radial-gradient(120%_85%_at_50%_0%,color-mix(in_srgb,var(--primary)_12%,transparent)_0%,transparent_72%)] !p-3 sm:!p-3.5"
      >
        {/* 1. Store Banner */}
        <Link
          href={shopHref}
          className="relative block aspect-[293/126] w-full overflow-hidden rounded-2xl bg-muted"
          aria-label={vendor.storeName}
        >
          {vendor.banner ? (
            <AppImage
              src={vendor.banner}
              alt={vendor.storeName}
              fill
              sizes="(max-width: 768px) 80vw, 25vw"
              className="object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04]"
            />
          ) : (
            <div className="absolute inset-0 grid place-items-center bg-linear-to-br from-primary/15 via-muted to-muted/50">
              <Store className="h-9 w-9 text-muted-foreground/40" />
            </div>
          )}
        </Link>

        {/* 2. Profile Photo overlapping banner + Real-time Share Button */}
        <div className="relative flex flex-1 flex-col px-0.5 pb-0.5 pt-8 sm:px-1 sm:pt-9">
          <Link
            href={shopHref}
            aria-label={`${vendor.storeName} logo`}
            className="absolute -top-7 left-1 flex h-14 w-14 items-center justify-center overflow-hidden rounded-full border-[3px] border-card bg-background shadow-md transition-transform group-hover:scale-105 sm:-top-8 sm:h-16 sm:w-16"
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
              <div className="grid h-full w-full place-items-center bg-amber-400 text-base font-bold text-black">
                {vendor.storeName.charAt(0).toUpperCase()}
              </div>
            )}
          </Link>

          {/* Real-time Working Share Icon Button */}
          <button
            type="button"
            onClick={() => setShareOpen(true)}
            aria-label={`Share ${vendor.storeName}`}
            className="absolute right-0.5 top-2 grid h-9 w-9 place-items-center rounded-full border border-primary/25 bg-primary/10 text-primary shadow-[0_6px_18px_-6px_color-mix(in_srgb,var(--primary)_45%,transparent)] backdrop-blur-sm transition-all hover:border-primary/45 hover:bg-primary/18 active:scale-95"
          >
            <Share2 className="h-4 w-4" />
          </button>

          {/* 3. Store Name + New Store / Verified Store Status with Icon */}
          <div className="pr-10">
            <Link
              href={shopHref}
              className="block truncate text-[15px] font-bold tracking-tight text-foreground hover:underline sm:text-base"
            >
              {vendor.storeName}
            </Link>
            <div className="mt-0.5 flex items-center gap-1.5 text-xs font-medium">
              {vendor.verified ? (
                <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
                  <BadgeCheck className="h-3.5 w-3.5 shrink-0" />
                  Verified Store
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-400">
                  <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                  New Store
                </span>
              )}
            </div>
          </div>

          {/* 4. Two Store Purpose / Category Pill Tags */}
          <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
            {displayTags.map((tag) => (
              <span
                key={tag}
                className="inline-flex max-w-[130px] truncate rounded-full border border-primary/20 bg-primary/[0.08] px-2.5 py-0.5 text-[11px] font-medium text-foreground/85 dark:border-primary/25 dark:bg-primary/[0.12]"
              >
                {tag}
              </span>
            ))}
          </div>

          {/* 5. Three Real-Time Metrics: Rating | Sales (Earned) | Items Sold */}
          <div className="mt-3.5 grid grid-cols-3 divide-x divide-primary/15 rounded-2xl border border-primary/20 bg-primary/[0.06] py-2.5 text-center shadow-[inset_0_1px_0_color-mix(in_srgb,var(--primary)_14%,transparent)] dark:border-primary/24 dark:bg-primary/[0.09]">
            <Stat
              label={labels.rating || "Rating"}
              value={
                <span className="inline-flex items-center justify-center gap-1">
                  <Star className="h-3 w-3 fill-amber-400 text-amber-400 sm:h-3.5 sm:w-3.5" />
                  {formatRating(vendor.rating)}
                </span>
              }
            />
            <Stat label="Sales" value={salesLabel} />
            <Stat label="Items Sold" value={formatCount(vendor.unitsSold)} />
          </div>

          {/* 6. Bottom Actions: Get in Touch (Chat) + Save Store (Bookmark) */}
          <div className="min-h-3 flex-1" aria-hidden />
          <div className="mt-3 flex items-center gap-2">
            <div className="min-w-0 flex-1">
              <StorefrontChatButton
                locale={locale}
                vendorId={vendor.id}
                vendorName={vendor.storeName}
                label="Get in Touch"
                variant="outline"
                className="h-10 w-full justify-center gap-1.5 rounded-full border-transparent bg-foreground text-xs font-semibold text-background hover:bg-foreground/90 hover:text-background dark:bg-white dark:text-black dark:hover:bg-white/90 sm:text-sm"
              />
            </div>

            <button
              type="button"
              onClick={() => void handleToggleSave()}
              aria-label={
                saved
                  ? `Remove ${vendor.storeName} from Saved Stores`
                  : `Save ${vendor.storeName} to Saved Stores`
              }
              aria-pressed={saved}
              className={cn(
                "grid h-10 w-10 shrink-0 place-items-center rounded-full border transition-all active:scale-95",
                saved
                  ? "border-primary/50 bg-primary/20 text-primary shadow-[0_6px_18px_-6px_color-mix(in_srgb,var(--primary)_45%,transparent)]"
                  : "border-primary/25 bg-primary/10 text-primary shadow-[0_6px_18px_-6px_color-mix(in_srgb,var(--primary)_35%,transparent)] hover:border-primary/45 hover:bg-primary/18",
              )}
            >
              <Bookmark
                className={cn("h-4 w-4", saved && "fill-current")}
              />
            </button>
          </div>
        </div>
      </SpotlightCard>

      <StorifyShareSheet
        open={shareOpen}
        onOpenChange={setShareOpen}
        title={vendor.storeName}
        url={liveShareUrl}
      />
    </>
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
