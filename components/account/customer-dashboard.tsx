"use client";

import { useState } from "react";
import Link from "@/components/language/link";
import { useTranslations } from "next-intl";
import {
  ArrowRight,
  ArrowRightLeft,
  Coins,
  LayoutDashboard,
  Loader2,
  LogOut,
  MapPin,
  MessageSquare,
  Package,
  Settings2,
  Shield,
  ShoppingBag,
  User,
  Wallet,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { StylishAccordionIcon } from "@/components/ui/stylish-accordion-icon";
import { signOutAndReload } from "@/lib/auth/auth-client";
import { useCurrency } from "@/providers/currency-provider";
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
import { ProfileLanyardCard } from "./profile-lanyard-card";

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

/** Two-tone Top Selling / You May Also Like heading texture for Profile words */
const GRADIENT_WORD_CLASS =
  "bg-gradient-to-r from-foreground to-foreground/35 bg-clip-text text-transparent";

const DEFAULT_POINTS_PER_CREDIT = 100; // 1,000 points = 10 Real Store Credit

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

  // Footer-style single-open accordion: null by default (Overview closed until user opens it)
  const [openSection, setOpenSection] = useState<string | null>(null);
  const [livePoints, setLivePoints] = useState<number>(Math.max(0, stats.loyaltyPoints ?? 0));
  const [extraCreditAdded, setExtraCreditAdded] = useState<number>(0);
  const [exchangeInput, setExchangeInput] = useState<string>("1000");
  const [exchanging, setExchanging] = useState(false);

  const toggleSection = (key: string) => {
    setOpenSection((prev) => (prev === key ? null : key));
  };

  const handleLogout = async () => {
    await signOutAndReload(locale);
  };

  const storeCurrency = String(currency?.code ?? "USD").toUpperCase();
  const heldCredit =
    storeCredit.find(
      (entry) =>
        entry.balance > 0 && entry.currency.toUpperCase() === storeCurrency,
    ) ?? storeCredit.find((entry) => entry.balance > 0);

  const currentCreditAmount = (heldCredit?.balance ?? 0) + extraCreditAdded;
  const creditValue = heldCredit
    ? heldCredit.currency.toUpperCase() === storeCurrency
      ? formatPrice(currentCreditAmount)
      : formatCurrency(
          currentCreditAmount,
          heldCredit.currency,
          resolveCurrency(heldCredit.currency).locale,
        )
    : formatPrice(currentCreditAmount);

  const parsedPoints = Math.max(0, Math.floor(Number(exchangeInput) || 0));
  const previewCredit = Math.round((parsedPoints / DEFAULT_POINTS_PER_CREDIT) * 100) / 100;

  const handleExchangePoints = async () => {
    if (exchanging) return;
    if (parsedPoints <= 0) {
      toast.error("Enter how many points to exchange.");
      return;
    }
    if (parsedPoints > livePoints) {
      toast.error("You don't have enough points for that amount.");
      return;
    }
    setExchanging(true);
    try {
      const res = await fetch("/api/account/loyalty/convert-to-credit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ points: parsedPoints }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) {
        toast.error(json?.message || "Could not exchange points right now.");
        return;
      }
      const added = Number(json?.data?.creditAdded ?? previewCredit);
      const remaining = Number(json?.data?.remainingPoints ?? Math.max(0, livePoints - parsedPoints));
      setLivePoints(remaining);
      setExtraCreditAdded((prev) => prev + added);
      toast.success(
        `Exchanged ${parsedPoints.toLocaleString()} points into ${formatPrice(added)} Real Store Credit!`,
      );
    } catch {
      toast.error("Could not exchange points right now.");
    } finally {
      setExchanging(false);
    }
  };

  const hasAttentionOrder = Boolean(
    attention.addressHold || attention.payment || attention.inFlight,
  );

  const accordionSections: Array<{
    key: string;
    title: string;
    icon: typeof LayoutDashboard;
    badge?: string | number;
    renderContent: () => React.ReactNode;
  }> = [
    {
      key: "overview",
      title: tf("account.overview", "Overview"),
      icon: LayoutDashboard,
      renderContent: () => (
        <div className="space-y-4">
          <AttentionCard
            locale={locale}
            attention={attention}
            pendingReviews={pendingReviews}
          />
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            <Link
              href="/account/orders"
              className="flex items-center gap-2.5 rounded-2xl border border-border/60 bg-background/60 p-3 transition hover:bg-muted/40"
            >
              <ShoppingBag className="h-4 w-4 shrink-0 bg-transparent text-foreground/80" />
              <div className="min-w-0">
                <p className="text-base font-bold tabular-nums text-foreground">
                  {stats.totalOrders}
                </p>
                <p className="truncate text-[11px] text-muted-foreground">
                  {tf("account.totalOrders", "Orders")}
                </p>
              </div>
            </Link>
            <div className="flex items-center gap-2.5 rounded-2xl border border-border/60 bg-background/60 p-3">
              <Wallet className="h-4 w-4 shrink-0 bg-transparent text-foreground/80" />
              <div className="min-w-0">
                <p className="truncate text-base font-bold tabular-nums text-foreground">
                  {creditValue}
                </p>
                <p className="truncate text-[11px] text-muted-foreground">
                  {tf("account.storeCredit", "Store Credits")}
                </p>
              </div>
            </div>
            <div className="col-span-2 flex items-center gap-2.5 rounded-2xl border border-border/60 bg-background/60 p-3 sm:col-span-1">
              <Coins className="h-4 w-4 shrink-0 bg-transparent text-amber-500" />
              <div className="min-w-0">
                <p className="text-base font-bold tabular-nums text-foreground">
                  {livePoints.toLocaleString()}
                </p>
                <p className="truncate text-[11px] text-muted-foreground">
                  {tf("account.points", "Points")}
                </p>
              </div>
            </div>
          </div>

          {recentOrders.length > 0 ? (
            <div className="divide-y divide-border/50 rounded-2xl border border-border/60 bg-background/60">
              {recentOrders.slice(0, 3).map((order) => (
                <OrderRow key={order._id} order={order} locale={locale} />
              ))}
            </div>
          ) : !hasAttentionOrder ? (
            <p className="text-xs text-muted-foreground">
              {tf("account.noOrdersYet", "No recent orders yet.")}
            </p>
          ) : null}
        </div>
      ),
    },
    {
      key: "points",
      title: tf("account.points", "Points"),
      icon: Coins,
      badge: livePoints > 0 ? livePoints.toLocaleString() : undefined,
      renderContent: () => (
        <div className="space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-border/60 bg-background/60 p-3.5">
            <div>
              <p className="text-xs text-muted-foreground">Available Points</p>
              <p className="text-xl font-bold tabular-nums text-foreground">
                {livePoints.toLocaleString()}
              </p>
            </div>
            <div className="text-right">
              <p className="text-xs text-muted-foreground">Exchange Rate</p>
              <p className="text-xs font-semibold text-foreground">
                1,000 pts = {formatPrice(10)} Real Store Credit
              </p>
            </div>
          </div>

          <div className="space-y-2.5 rounded-2xl border border-border/60 bg-background/60 p-3.5">
            <p className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
              <ArrowRightLeft className="h-3.5 w-3.5 bg-transparent" />
              Exchange Points to Real Store Credit (usable as real money on new orders)
            </p>
            <div className="flex flex-wrap gap-1.5">
              {[1000, 2500, 5000].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setExchangeInput(String(preset))}
                  className={cn(
                    "rounded-full border px-2.5 py-1 text-[11px] font-semibold transition",
                    parsedPoints === preset
                      ? "border-foreground bg-foreground text-background"
                      : "border-border/70 bg-transparent text-foreground hover:bg-muted/50",
                  )}
                >
                  {preset.toLocaleString()} pts → {formatPrice(preset / DEFAULT_POINTS_PER_CREDIT)}
                </button>
              ))}
              {livePoints >= 100 ? (
                <button
                  type="button"
                  onClick={() => setExchangeInput(String(livePoints))}
                  className="rounded-full border border-border/70 bg-transparent px-2.5 py-1 text-[11px] font-semibold text-foreground transition hover:bg-muted/50"
                >
                  All ({livePoints.toLocaleString()})
                </button>
              ) : null}
            </div>

            <div className="flex items-center gap-2">
              <Input
                type="number"
                min={100}
                step={100}
                value={exchangeInput}
                onChange={(e) => setExchangeInput(e.target.value)}
                placeholder="1000"
                className="h-9 flex-1 rounded-xl text-sm tabular-nums"
              />
              <Button
                type="button"
                size="sm"
                disabled={exchanging || parsedPoints <= 0 || parsedPoints > livePoints}
                onClick={() => void handleExchangePoints()}
                className="h-9 gap-1.5 rounded-xl px-4 text-xs font-bold"
              >
                {exchanging ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <ArrowRightLeft className="h-3.5 w-3.5" />
                )}
                <span>Get {formatPrice(previewCredit)}</span>
              </Button>
            </div>
          </div>

          <Link
            href="/account/points"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-foreground hover:underline"
          >
            <span>Open full points history</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      ),
    },
    {
      key: "store-credit",
      title: tf("account.storeCredit", "Store Credits"),
      icon: Wallet,
      badge: creditValue,
      renderContent: () => (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xl font-bold tabular-nums text-foreground">{creditValue}</p>
            <p className="text-xs text-muted-foreground">
              Real store currency ready to spend at checkout.
            </p>
          </div>
          <Link
            href="/account/store-credit"
            className="inline-flex items-center gap-1.5 rounded-full border border-border/70 px-3.5 py-1.5 text-xs font-semibold text-foreground transition hover:bg-muted/50"
          >
            <span>View Wallet</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      ),
    },
    {
      key: "orders",
      title: tf("account.orders", "Orders"),
      icon: Package,
      badge: stats.totalOrders > 0 ? stats.totalOrders : undefined,
      renderContent: () => (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-muted-foreground">
            {stats.totalOrders} {stats.totalOrders === 1 ? "order" : "orders"} placed
          </p>
          <Link
            href="/account/orders"
            className="inline-flex items-center gap-1.5 rounded-full border border-border/70 px-3.5 py-1.5 text-xs font-semibold text-foreground transition hover:bg-muted/50"
          >
            <span>View Orders</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      ),
    },
    {
      key: "inbox",
      title: t.has("account.inbox.title") ? t("account.inbox.title") : "Inbox",
      icon: MessageSquare,
      badge: (stats.inboxUnreadCount ?? 0) > 0 ? stats.inboxUnreadCount : undefined,
      renderContent: () => (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-muted-foreground">
            {(stats.inboxUnreadCount ?? 0) > 0
              ? `${stats.inboxUnreadCount} unread messages`
              : "All caught up"}
          </p>
          <Link
            href="/account/inbox"
            className="inline-flex items-center gap-1.5 rounded-full border border-border/70 px-3.5 py-1.5 text-xs font-semibold text-foreground transition hover:bg-muted/50"
          >
            <span>Open Inbox</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      ),
    },
  ];

  const directRows = [
    { href: "/account/profile", icon: User, label: tf("account.profile", "Profile") },
    { href: "/account/addresses", icon: MapPin, label: tf("account.addresses", "Addresses") },
    { href: "/account/security", icon: Shield, label: tf("account.security", "Security") },
    {
      href: "/account/preferences",
      icon: Settings2,
      label: tf("customerProfile.preferences", "Preferences"),
    },
  ];

  return (
    <div className="mx-auto w-full max-w-4xl space-y-5">
      {/* 3D Lanyard Profile Card — always open on top, never closable */}
      <ProfileLanyardCard
        locale={locale}
        user={user}
        loyaltyTier={stats.loyaltyTier}
        loyaltyPoints={livePoints}
        creditValue={creditValue}
      />

      {/* Footer-Style Single-Open Accordion Rows (one open at a time, transparent icons, Top Selling gradient texture) */}
      <div className="divide-y divide-border/60 rounded-2xl border border-border/60 bg-background/70 px-4 backdrop-blur-sm">
        {accordionSections.map((sec) => {
          const Icon = sec.icon;
          const isOpen = openSection === sec.key;
          return (
            <div key={sec.key} className="py-1">
              <button
                type="button"
                onClick={() => toggleSection(sec.key)}
                aria-expanded={isOpen}
                className="flex w-full items-center justify-between gap-3 py-3.5 text-left transition-opacity hover:opacity-85"
              >
                <span className="flex min-w-0 items-center gap-3">
                  <Icon className="h-5 w-5 shrink-0 bg-transparent text-foreground/80" aria-hidden />
                  <span
                    className={cn(
                      "truncate text-[17px] font-bold tracking-[-0.02em] sm:text-[19px]",
                      GRADIENT_WORD_CLASS,
                    )}
                  >
                    {sec.title}
                  </span>
                </span>
                <span className="flex shrink-0 items-center gap-2.5">
                  {sec.badge !== undefined ? (
                    <span className="text-xs font-semibold tabular-nums text-muted-foreground">
                      {sec.badge}
                    </span>
                  ) : null}
                  <StylishAccordionIcon open={isOpen} />
                </span>
              </button>

              <AnimatePresence initial={false}>
                {isOpen ? (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: "auto", opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                    className="overflow-hidden"
                  >
                    <div className="pb-4 pt-1">{sec.renderContent()}</div>
                  </motion.div>
                ) : null}
              </AnimatePresence>
            </div>
          );
        })}

        {/* Direct Account Rows — transparent icons + Top Selling gradient texture */}
        {directRows.map((row) => {
          const Icon = row.icon;
          return (
            <Link
              key={row.href}
              href={row.href}
              className="flex items-center justify-between gap-3 py-3.5 transition-opacity hover:opacity-85"
            >
              <span className="flex min-w-0 items-center gap-3">
                <Icon className="h-5 w-5 shrink-0 bg-transparent text-foreground/80" aria-hidden />
                <span
                  className={cn(
                    "truncate text-[17px] font-bold tracking-[-0.02em] sm:text-[19px]",
                    GRADIENT_WORD_CLASS,
                  )}
                >
                  {row.label}
                </span>
              </span>
              <ArrowRight className="h-4 w-4 shrink-0 bg-transparent text-muted-foreground" aria-hidden />
            </Link>
          );
        })}

        {/* Sign Out — transparent icon + Top Selling gradient texture */}
        <button
          type="button"
          onClick={() => void handleLogout()}
          className="flex w-full items-center justify-between gap-3 py-3.5 text-left transition-opacity hover:opacity-85"
        >
          <span className="flex min-w-0 items-center gap-3">
            <LogOut className="h-5 w-5 shrink-0 bg-transparent text-destructive" aria-hidden />
            <span
              className={cn(
                "truncate text-[17px] font-bold tracking-[-0.02em] sm:text-[19px]",
                GRADIENT_WORD_CLASS,
              )}
            >
              {tf("common.logout", "Sign out")}
            </span>
          </span>
        </button>
      </div>
    </div>
  );
}
