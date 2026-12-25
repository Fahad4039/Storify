"use client";

import { useState } from "react";
import { LOYALTY_CLASSES } from "@/lib/theme-colors/status";
import Link from "@/components/language/link";
import { useTranslations } from "next-intl";
import {
  Package,
  ShoppingBag,
  ChevronRight,
  Heart,
  Star,
  DollarSign,
  Bell,
  LogOut,
  MapPin,
  MessageSquare,
  Settings2,
  Shield,
  User,
  Wallet,
  FileText,
  Gift,
  Coins,
  Loader2,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { AppImage } from "@/components/ui/app-image";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { AnimatedPrice, SmoothCounter } from "@/components/ui/animated-price";
import { signOutAndReload } from "@/lib/auth/auth-client";
import { useCurrency } from "@/providers/currency-provider";
import { useAppSettings } from "@/providers/app-settings-provider";
import { useFallbackTranslator } from "@/hooks/use-fallback-translator";
import { formatCurrency } from "@/lib/intl/money";
import { resolveCurrency } from "@/lib/intl/currencies";
import { cn } from "@/lib/utils";
import type { LoyaltyTier } from "@/types";
import type { PendingReview } from "@/lib/catalog/review-eligibility";
import {
  EMPTY_ATTENTION,
  type OverviewAttention,
  type OverviewOrder,
} from "@/lib/customers/overview-attention";
import { AttentionCard } from "./overview-attention";
import { OrderRow } from "./order-row";

interface CustomerDashboardProps {
  locale: string;
  user: {
    name: string;
    email: string;
    image?: string;
  };
  stats: {
    totalOrders: number;
    wishlistCount: number;
    totalSpent?: number;
    loyaltyPoints?: number;
    pendingLoyaltyPoints?: number;
    loyaltyTier?: LoyaltyTier;
    memberSince?: string;
    notificationsCount?: number;
    inboxUnreadCount?: number;
  };
  storeCredit?: Array<{ currency: string; balance: number }>;
  attention?: OverviewAttention;
  recentOrders: OverviewOrder[];
  pendingReviews?: PendingReview[];
}

const tierColors: Record<LoyaltyTier, string> = LOYALTY_CLASSES;

interface AccountPopupTarget {
  title: string;
  href: string;
}

interface QuickOptionItem {
  key: string;
  href: string;
  icon: LucideIcon;
  label: string;
  count?: number;
}

const transparentCardClass =
  "flex items-center gap-3 rounded-2xl border-0 bg-foreground/[0.03] p-3.5 transition-colors hover:bg-foreground/[0.06] active:scale-[0.98] dark:bg-white/[0.04] dark:hover:bg-white/[0.07] xl:gap-4 xl:p-5";

export function CustomerDashboard({
  locale,
  user,
  stats,
  storeCredit = [],
  attention = EMPTY_ATTENTION,
  recentOrders,
  pendingReviews = [],
}: CustomerDashboardProps) {
  const t = useTranslations();
  const tf = useFallbackTranslator(t);
  const { currency, formatPrice } = useCurrency();
  const { loyaltyEnabled } = useAppSettings();

  const [activePopup, setActivePopup] = useState<AccountPopupTarget | null>(null);
  const [iframeLoaded, setIframeLoaded] = useState(false);

  const firstName =
    user.name?.trim().split(/\s+/)[0] || user.email.split("@")[0] || "";

  const hasAttentionOrder = Boolean(
    attention.addressHold || attention.payment || attention.inFlight,
  );

  const handleLogout = async () => {
    await signOutAndReload(locale);
  };

  const openSectionPopup = (title: string, href: string) => {
    setIframeLoaded(false);
    setActivePopup({ title, href });
  };

  const storeCurrency = String(currency?.code ?? "").toUpperCase();
  const heldCredit =
    storeCredit.find(
      (entry) =>
        entry.balance > 0 && entry.currency.toUpperCase() === storeCurrency,
    ) ?? storeCredit.find((entry) => entry.balance > 0);
  const creditValue = heldCredit
    ? heldCredit.currency.toUpperCase() === storeCurrency
      ? formatPrice(heldCredit.balance)
      : formatCurrency(
          heldCredit.balance,
          heldCredit.currency,
          resolveCurrency(heldCredit.currency).locale,
        )
    : formatPrice(0);

  // Unified transparent options strip — tapping any item opens a smooth bottom popup
  const quickOptions: QuickOptionItem[] = [
    {
      key: "orders",
      href: "/account/orders",
      icon: ShoppingBag,
      label: tf("account.myOrders", "My Orders"),
      count: stats.totalOrders,
    },
    {
      key: "notifications",
      href: "/account/notifications",
      icon: Bell,
      label: t("common.notifications"),
      count: stats.notificationsCount ?? 0,
    },
    {
      key: "inbox",
      href: "/account/inbox",
      icon: MessageSquare,
      label: t.has("account.inbox.title") ? t("account.inbox.title") : "Inbox",
      count: stats.inboxUnreadCount ?? 0,
    },
    {
      key: "quotes",
      href: "/account/quotes",
      icon: FileText,
      label: tf("account.quotes", "Quotes"),
    },
    {
      key: "wishlist",
      href: "/account/wishlist",
      icon: Heart,
      label: tf("common.wishlist", "Wishlist"),
      count: stats.wishlistCount,
    },
    {
      key: "store-credit",
      href: "/account/store-credit",
      icon: Wallet,
      label: tf("account.storeCredit", "Store credit"),
    },
    ...(loyaltyEnabled
      ? [
          {
            key: "points",
            href: "/account/points",
            icon: Coins,
            label: tf("account.points", "Points"),
          },
          {
            key: "refer",
            href: "/account/refer",
            icon: Gift,
            label: tf("account.referFriend", "Refer a friend"),
          },
        ]
      : []),
    {
      key: "profile",
      href: "/account/profile",
      icon: User,
      label: t("account.profile"),
    },
    {
      key: "preferences",
      href: "/account/preferences",
      icon: Settings2,
      label: t("customerProfile.preferences"),
    },
    {
      key: "addresses",
      href: "/account/addresses",
      icon: MapPin,
      label: t("account.addresses"),
    },
    {
      key: "security",
      href: "/account/security",
      icon: Shield,
      label: t("account.security"),
    },
  ];

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6 bg-transparent">
      {/* 1. Transparent Top Overview Header (Hey + Avatar + Balance / Points / Tier) */}
      <div className="flex flex-col gap-4 rounded-3xl border-0 bg-transparent p-2 sm:flex-row sm:items-center sm:justify-between sm:p-3">
        <div className="flex min-w-0 items-center gap-3.5">
          <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-full bg-foreground/10 sm:h-16 sm:w-16">
            {user.image ? (
              <AppImage
                src={user.image}
                alt={user.name || firstName}
                width={64}
                height={64}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="grid h-full w-full place-items-center bg-primary/15 text-lg font-bold text-primary">
                {(firstName || "U").slice(0, 1).toUpperCase()}
              </div>
            )}
          </div>
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Hey, {firstName}
            </p>
            <h1 className="truncate text-xl font-bold tracking-tight text-foreground sm:text-2xl">
              {user.name || firstName}
            </h1>
            <p className="truncate text-xs text-muted-foreground">
              @{user.email.split("@")[0]} · {user.email}
            </p>
          </div>
        </div>

        {loyaltyEnabled && stats.loyaltyTier ? (
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="outline" className={cn("border-0 bg-foreground/[0.06]", tierColors[stats.loyaltyTier])}>
              <Star className="mr-1 h-3 w-3" />
              {t(`customerProfile.${stats.loyaltyTier}`)}
            </Badge>
            {typeof stats.loyaltyPoints === "number" ? (
              <button
                type="button"
                onClick={() => openSectionPopup(tf("account.points", "Points"), "/account/points")}
                className="cursor-pointer text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
              >
                <SmoothCounter value={stats.loyaltyPoints} animateOnMount />{" "}
                {t("customerProfile.loyaltyPoints")}
              </button>
            ) : null}
            {Boolean(stats.pendingLoyaltyPoints) ? (
              <span className="text-xs text-muted-foreground">
                (
                {t("customerProfile.pendingPoints", {
                  points: stats.pendingLoyaltyPoints!.toLocaleString(locale),
                })}
                )
              </span>
            ) : null}
          </div>
        ) : null}
      </div>

      {/* 2. Transparent Overview Stat Cards (Orders, Total Spent, Wishlist, Store Credit) */}
      <div className="grid grid-cols-2 gap-2.5 xl:grid-cols-4 xl:gap-4">
        <button
          type="button"
          onClick={() => openSectionPopup(tf("account.myOrders", "My Orders"), "/account/orders")}
          className={cn(transparentCardClass, "text-left")}
        >
          <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-store-link xl:size-11">
            <ShoppingBag className="size-4 xl:size-5" aria-hidden />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-lg font-bold leading-6 tabular-nums xl:text-2xl xl:leading-8">
              <SmoothCounter value={stats.totalOrders} animateOnMount />
            </p>
            <p className="truncate text-xs text-muted-foreground xl:text-[13px]">
              {t("account.totalOrders")}
            </p>
          </div>
        </button>

        <div className={transparentCardClass}>
          <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-store-link xl:size-11">
            <DollarSign className="size-4 xl:size-5" aria-hidden />
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-lg font-bold leading-6 tabular-nums xl:text-2xl xl:leading-8">
              <AnimatedPrice amount={stats.totalSpent ?? 0} animateOnMount />
            </p>
            <p className="truncate text-xs text-muted-foreground xl:text-[13px]">
              {t("customerProfile.totalSpent")}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => openSectionPopup(tf("common.wishlist", "Wishlist"), "/account/wishlist")}
          className={cn(transparentCardClass, "text-left")}
        >
          <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-store-link xl:size-11">
            <Heart className="size-4 xl:size-5" aria-hidden />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-lg font-bold leading-6 tabular-nums xl:text-2xl xl:leading-8">
              <SmoothCounter value={stats.wishlistCount} animateOnMount />
            </p>
            <p className="truncate text-xs text-muted-foreground xl:text-[13px]">
              {t("account.wishlistItems")}
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => openSectionPopup(tf("account.storeCredit", "Store credit"), "/account/store-credit")}
          className={cn(transparentCardClass, "text-left")}
        >
          <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-store-link xl:size-11">
            <Wallet className="size-4 xl:size-5" aria-hidden />
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-lg font-bold leading-6 tabular-nums xl:text-2xl xl:leading-8">
              <SmoothCounter formatted={creditValue} animateOnMount />
            </p>
            <p className="truncate text-xs text-muted-foreground xl:text-[13px]">
              {tf("account.storeCredit", "Store credit")}
            </p>
          </div>
        </button>
      </div>

      {/* 3. Single-Line Transparent Scrollable Quick Options (opens real smooth bottom Sheet popup) */}
      <section aria-label="Account options" className="space-y-2.5">
        <div
          className="flex w-full items-center gap-2 overflow-x-auto pb-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          style={{ touchAction: "pan-x pan-y", WebkitOverflowScrolling: "touch" }}
        >
          {quickOptions.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => openSectionPopup(item.label, item.href)}
                className="inline-flex shrink-0 cursor-pointer items-center gap-2 whitespace-nowrap rounded-full border-0 bg-foreground/[0.045] px-3.5 py-2 text-xs font-semibold text-foreground transition-colors hover:bg-foreground/[0.09] active:scale-95 dark:bg-white/[0.06] dark:hover:bg-white/[0.11]"
              >
                <Icon className="h-3.5 w-3.5 shrink-0 text-store-link" aria-hidden />
                <span>{item.label}</span>
                {item.count && item.count > 0 ? (
                  <span className="rounded-full bg-primary/15 px-1.5 py-0.5 text-[10px] font-bold leading-none text-store-link tabular-nums">
                    {item.count > 99 ? "99+" : item.count}
                  </span>
                ) : null}
              </button>
            );
          })}

          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full border-0 bg-destructive/10 px-3.5 py-2 text-xs font-semibold text-destructive transition-colors hover:bg-destructive/15 active:scale-95"
          >
            <LogOut className="h-3.5 w-3.5 shrink-0" aria-hidden />
            <span>{t("auth.signOut")}</span>
          </button>
        </div>
      </section>

      {/* Attention / Rate your purchases */}
      <AttentionCard
        locale={locale}
        attention={attention}
        pendingReviews={pendingReviews}
      />

      {/* 4. Transparent Recent Orders */}
      {recentOrders.length > 0 || !hasAttentionOrder ? (
        <section aria-labelledby="recent-orders-title">
          <div className="mb-2 flex items-center justify-between">
            <h2 id="recent-orders-title" className="text-base font-semibold">
              {t("account.recentOrders")}
            </h2>
            <Button
              variant="ghost"
              size="sm"
              type="button"
              onClick={() =>
                openSectionPopup(tf("account.myOrders", "My Orders"), "/account/orders")
              }
              className="-mr-2 min-h-9 sm:mr-0"
            >
              {t("common.viewAll")}
              <ChevronRight className="ml-1 h-4 w-4" />
            </Button>
          </div>
          {recentOrders.length === 0 ? (
            <div className="rounded-2xl border-0 bg-foreground/[0.03] py-8 text-center text-muted-foreground dark:bg-white/[0.04]">
              <Package className="mx-auto mb-3 h-10 w-10 opacity-45" />
              <p className="text-sm">{t("account.noOrders")}</p>
              <Button variant="secondary" className="mt-4 rounded-xl border-0" asChild>
                <Link href="/products">{t("account.startShopping")}</Link>
              </Button>
            </div>
          ) : (
            <div className="divide-y divide-border/30 overflow-hidden rounded-2xl border-0 bg-foreground/[0.03] dark:bg-white/[0.04]">
              {recentOrders.map((order) => (
                <OrderRow
                  key={order._id}
                  locale={locale}
                  showYear
                  order={{
                    id: order._id,
                    orderNumber: order.orderNumber,
                    status: order.status,
                    total: order.totalAmount,
                    createdAt: order.createdAt,
                    product: order.product,
                    moreItems: order.moreItems,
                    itemCount: order.moreItems + 1,
                  }}
                />
              ))}
            </div>
          )}
        </section>
      ) : null}

      {/* Smooth Bottom Sheet Popup hosting any selected Account section in-place */}
      <Sheet
        open={Boolean(activePopup)}
        onOpenChange={(open) => {
          if (!open) setActivePopup(null);
        }}
      >
        <SheetContent
          side="bottom"
          showCloseButton={false}
          className="flex h-[84dvh] max-h-[88dvh] flex-col gap-0 overflow-hidden rounded-t-3xl border-0 p-0 sm:max-w-2xl"
        >
          <SheetHeader className="shrink-0 flex-row items-center justify-between border-b border-border/30 px-5 py-3.5">
            <SheetTitle className="truncate text-base font-bold">
              {activePopup?.title}
            </SheetTitle>
            {activePopup ? (
              <Link
                href={`/${locale}${activePopup.href}`}
                onClick={() => setActivePopup(null)}
                className="text-xs font-medium text-muted-foreground underline underline-offset-4 hover:text-foreground"
              >
                Full view
              </Link>
            ) : null}
          </SheetHeader>

          <div className="relative flex-1 overflow-hidden bg-transparent">
            {!iframeLoaded ? (
              <div className="absolute inset-0 z-10 flex items-center justify-center bg-background/60 backdrop-blur-xs">
                <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
              </div>
            ) : null}
            {activePopup ? (
              <iframe
                key={activePopup.href}
                src={`/${locale}${activePopup.href}`}
                title={activePopup.title}
                onLoad={() => setIframeLoaded(true)}
                className="h-full w-full border-0 bg-transparent"
              />
            ) : null}
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}
