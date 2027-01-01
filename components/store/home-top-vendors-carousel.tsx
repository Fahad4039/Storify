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
  Check,
  Loader2,
  UserPlus,
  ChevronLeft,
  ChevronRight,
  Star,
  Store,
} from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { AppImage } from "@/components/ui/app-image";
import { SpotlightCard } from "@/components/ui/spotlight-card";
import { SpotlightShareIcon } from "@/components/ui/spotlight-share-icon";
import { StorifyShareSheet } from "@/components/store/storify-share-sheet";
import { StorefrontChatButton } from "@/components/chat/storefront-chat-button";
import { ElectronicsSectionHeading } from "@/components/store/sections/themes/electronics-section-heading";
import { useAuth } from "@/hooks/use-auth";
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
        <div className="flex flex-col items-center text-center">
          <ElectronicsSectionHeading
            title={title}
            className="text-[length:var(--sec-title,1.375rem)] sm:text-[length:var(--sec-title-lg,1.75rem)]"
          />
          {subtitle ? (
            <p className="mt-1.5 max-w-xl text-sm text-muted-foreground">{subtitle}</p>
          ) : null}
          {viewAll || (isCarousel && vendors.length > 1) ? (
            <div className="mt-2.5 flex items-center justify-center gap-3">
              {viewAll ? (
                <Link
                  href={viewAll.href}
                  className="whitespace-nowrap text-xs font-semibold text-store-link hover:underline sm:text-sm"
                >
                  {viewAll.label}
                </Link>
              ) : null}
              {isCarousel && vendors.length > 1 ? (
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
          ) : null}
        </div>

        {isCarousel ? (
          <div
            ref={scrollerRef}
            style={columnVars(display.desktopColumns)}
            className={cn(
              "-mx-3 mt-1 -mb-5 flex gap-3.5 overflow-x-auto px-3 pt-3 pb-14 scroll-smooth sm:mt-5 sm:gap-5 sm:pb-16 lg:-mb-8 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden",
              vendors.length === 1 && "justify-center",
              vendors.length <= 2 && "sm:justify-center",
            )}
          >
            {vendors.map((vendor) => (
              <div
                key={vendor.id}
                className={cn(
                  "shrink-0 basis-[82%] max-w-[360px] sm:max-w-none sm:basis-[calc((100%_-_1.25rem)/2)] md:basis-[calc((100%_-_(var(--tv-cols-md)_-_1)*1.25rem)/var(--tv-cols-md))] lg:basis-[calc((100%_-_(var(--tv-cols-lg)_-_1)*1.25rem)/var(--tv-cols-lg))]",
                  vendors.length === 1 && "mx-auto w-full max-w-[360px] sm:max-w-[380px]",
                )}
              >
                <VendorCard vendor={vendor} locale={locale} labels={labels} />
              </div>
            ))}
          </div>
        ) : (
          <div
            style={columnVars(display.desktopColumns)}
            className={cn(
              "mt-4 flex flex-wrap justify-center gap-3.5 sm:mt-8 sm:gap-5",
            )}
          >
            {vendors.map((vendor) => (
              <div
                key={vendor.id}
                className="w-full max-w-[360px] sm:w-[calc((100%_-_1.25rem)/2)] sm:max-w-[380px] md:w-[calc((100%_-_(var(--tv-cols-md)_-_1)*1.25rem)/var(--tv-cols-md))] lg:w-[calc((100%_-_(var(--tv-cols-lg)_-_1)*1.25rem)/var(--tv-cols-lg))]"
              >
                <VendorCard
                  vendor={vendor}
                  locale={locale}
                  labels={labels}
                />
              </div>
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
  const [isFollowing, setIsFollowing] = useState(false);
  const [followBusy, setFollowBusy] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);

  const shopHref = useMemo(
    () => `/${locale}/vendors/${vendor.slug}`,
    [locale, vendor.slug],
  );

  const liveShareUrl = useMemo(() => {
    if (typeof window === "undefined") return shopHref;
    return `${window.location.origin}${shopHref}`;
  }, [shopHref]);

  const handleToggleFollow = useCallback(async () => {
    if (!user) {
      if (typeof window !== "undefined") {
        window.dispatchEvent(
          new CustomEvent("storify:open-auth-sheet", {
            detail: {
              mode: "choose",
              redirectTo: window.location.pathname || `/${locale}/vendors/${vendor.slug}`,
              reason: "follow",
            },
          }),
        );
      }
      toast.info("Please sign in to follow stores");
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
      const confirmed = typeof json.data?.isFollowing === "boolean" ? json.data.isFollowing : next;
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
  }, [followBusy, isFollowing, locale, user, vendor.slug, vendor.storeName]);

  const displayTags =
    Array.isArray(vendor.tags) && vendor.tags.length >= 2
      ? vendor.tags.slice(0, 2)
      : ["Curated Shop", "Fast Dispatch"];

  const salesLabel = formatPrice(vendor.totalSalesRevenue ?? 0);

  const isDark = resolvedTheme === "dark";

  return (
    <>
      <SpotlightCard
        theme={isDark ? "dark" : "light"}
        spotlightColor={isDark ? "#ffffff" : "#18181b"}
        intensity={0.15}
        spotlightSize={240}
        softness={0.7}
        shape="circle"
        borderGlow={0.6}
        proximity={80}
        smoothing={0.3}
        grain={0}
        ambient
        flare
        className="group flex h-full flex-col !p-3.5 sm:!p-4"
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
            <div className="absolute inset-0 grid place-items-center bg-linear-to-br from-muted via-muted/80 to-muted/50">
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

          {/* Official React Bits Spotlight Share Icon Button */}
          <button
            type="button"
            onClick={() => setShareOpen(true)}
            aria-label={`Share ${vendor.storeName}`}
            className="absolute right-0.5 top-2 grid h-9 w-9 place-items-center rounded-full border border-border/70 bg-background/85 text-foreground shadow-xs backdrop-blur-sm transition-all hover:bg-foreground hover:text-background active:scale-95"
          >
            <SpotlightShareIcon className="h-4 w-4" />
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
                className="inline-flex max-w-[130px] truncate rounded-full border border-border/60 bg-muted/60 px-2.5 py-0.5 text-[11px] font-medium text-foreground/85"
              >
                {tag}
              </span>
            ))}
          </div>

          {/* 5. Three Real-Time Metrics: Rating | Sales (Earned) | Items Sold */}
          <div className="mt-3.5 grid grid-cols-3 divide-x divide-border/60 rounded-2xl border border-border/60 bg-muted/40 py-2.5 text-center">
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

          {/* 6. Bottom Actions: Get in Touch (Chat) + Follow Store */}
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
              disabled={followBusy}
              onClick={() => void handleToggleFollow()}
              aria-label={
                isFollowing
                  ? `Unfollow ${vendor.storeName}`
                  : `Follow ${vendor.storeName}`
              }
              aria-pressed={isFollowing}
              className={cn(
                "inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-full border px-3.5 text-xs font-semibold transition-all active:scale-95 disabled:opacity-60",
                isFollowing
                  ? "border-black/20 bg-muted text-foreground hover:bg-muted/80 dark:border-white/20"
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
