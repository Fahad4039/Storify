"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { ArrowRightLeft, Coins, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import Link from "@/components/language/link";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { useFallbackTranslator } from "@/hooks/use-fallback-translator";
import { useSuspenseResource } from "@/hooks/use-suspense-resource";
import { formatCurrency } from "@/lib/intl/money";
import { resolveCurrency } from "@/lib/intl/currencies";
import { LOYALTY_CLASSES } from "@/lib/theme-colors/status";
import { pointsToAmount } from "@/lib/loyalty/redeem";
import type { CustomerLoyaltyView } from "@/lib/loyalty/summary";

type HistoryRow = CustomerLoyaltyView["history"][number] & { createdAt: string };
/** An order whose points are waiting; over the wire its date is text. */
type WaitingOrder = Omit<CustomerLoyaltyView["waitingOrders"]["orders"][number], "releasesOn"> & {
  releasesOn?: string;
};

/** An expiry within this many days is worth a warning colour, not just a line. */
const SOON_DAYS = 30;
const DAY_MS = 24 * 60 * 60 * 1000;

/** How far along the way to the next level a customer is, from 0 to 1. */
function progressToNext(tier: CustomerLoyaltyView["tier"]): number {
  if (!tier.next) return 1;
  const floor = tier.tier === "bronze" ? 0 : tier.thresholds[tier.tier];
  const ceiling = tier.thresholds[tier.next.tier as "silver" | "gold" | "platinum"];
  if (ceiling <= floor) return 1;
  return Math.min(1, Math.max(0, (tier.points - floor) / (ceiling - floor)));
}

function money(amount: number, currencyCode: string) {
  const currency = resolveCurrency(String(currencyCode || "").toUpperCase() || "USD");
  return formatCurrency(Number(amount || 0), currency.code, currency.locale);
}

/**
 * The shopper's loyalty points: what they can spend, what is waiting to be
 * released, what the store lets points pay for, and one quiet list of what
 * added to them or took from them. The same figures the checkout works from.
 *
 * Suspends until the first answer — render it inside `<ClientSuspense>`. A
 * failed read shows the empty state.
 */
export function CustomerPoints() {
  const t = useTranslations();
  const tr = useFallbackTranslator(t);
  const locale = useLocale();
  const { data } = useSuspenseResource<CustomerLoyaltyView>("/api/user/loyalty");
  const [exchangePoints, setExchangePoints] = useState("1000");
  const [exchanging, setExchanging] = useState(false);
  const [pointsOffset, setPointsOffset] = useState(0);

  const count = (value: number) => Math.abs(value).toLocaleString(locale);
  const date = (value: string | Date) =>
    new Date(value).toLocaleDateString(locale, {
      day: "numeric",
      month: "short",
      year: "numeric",
    });

  if (!data?.enabled) {
    return (
      <Card>
        <CardContent className="py-8 text-center text-sm text-muted-foreground">
          {tr("account.pointsOff", "Points aren't available right now.")}
        </CardContent>
      </Card>
    );
  }

  const { balances, rules, currency, tier, expiry } = data;
  const history = data.history as HistoryRow[];
  const waiting = data.waitingOrders ?? { orders: [], more: 0 };
  const waitingOrders = waiting.orders as WaitingOrder[];
  const onePoint = money(pointsToAmount(1, rules, currency), currency);
  const tierName = (name: string) =>
    t.has(`customerProfile.${name}`) ? t(`customerProfile.${name}` as never) : name;
  const nextExpiry = expiry.upcoming[0];
  // The server's "now" is the render's: a lot ending within a month is flagged.
  const expiresSoon =
    nextExpiry !== undefined &&
    new Date(nextExpiry.expiresAt).getTime() - new Date().getTime() < SOON_DAYS * DAY_MS;

  /** Why an order's points are still waiting, and until when. */
  const waitingReason = (order: WaitingOrder) => {
    switch (order.state) {
      case "delivery":
        return tr("account.pointsWaitingDelivery", "Waiting for delivery");
      case "window":
        return tr("account.pointsWaitingWindow", "Ready to spend from {date}", {
          date: order.releasesOn ? date(order.releasesOn) : "",
        });
      case "payment":
        return tr("account.pointsWaitingPayment", "Waiting for the payment to clear");
      default:
        return tr("account.pointsWaitingSoon", "Being released now");
    }
  };

  const describe = (row: HistoryRow) => {
    switch (row.kind) {
      case "order_pending":
        return tr(
          "account.pointsEarnedPending",
          "Earned on an order, yours to spend after delivery and the return window",
        );
      case "order_release":
        return tr("account.pointsReleased", "Ready to spend");
      case "order_reverse":
        return tr("account.pointsTakenBack", "Taken back for a refund");
      case "referral":
        return tr("account.pointsReferral", "Referral reward");
      case "redemption":
        return tr("account.pointsSpent", "Spent on an order");
      case "redemption_release":
        return tr("account.pointsGivenBack", "Given back: the order wasn't paid");
      case "redemption_restore":
        return tr("account.pointsRestored", "Given back with a refund");
      case "opening":
        return tr("account.pointsOpening", "Your balance, carried over");
      case "expiry":
        return tr("account.pointsExpired", "Expired: not used in time");
      default:
        return tr("account.pointsAdjusted", "Adjusted by the store");
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2">
        <Card>
          <CardContent className="space-y-1">
            <p className="text-sm text-muted-foreground">
              {tr("account.pointsAvailable", "Available to spend")}
            </p>
            <p className="text-2xl font-semibold">{count(Math.max(0, balances.available - pointsOffset))}</p>
            {rules.enabled ? (
              <p className="text-sm text-muted-foreground">
                {tr("account.pointsWorth", "Each point takes {amount} off an order.", {
                  amount: onePoint,
                })}
              </p>
            ) : null}
          </CardContent>
        </Card>
        {balances.pending > 0 ? (
          <Card>
            <CardContent className="space-y-1">
              <p className="text-sm text-muted-foreground">
                {tr("account.pointsWaiting", "Waiting to be released")}
              </p>
              <p className="text-2xl font-semibold">{count(balances.pending)}</p>
              <p className="text-sm text-muted-foreground">
                {tr(
                  "account.pointsWaitingHint",
                  "They're yours to spend after delivery and the return window.",
                )}
              </p>
              {waitingOrders.length > 0 ? (
                <ul className="!mt-3 divide-y divide-border/60 text-sm">
                  {waitingOrders.map((order) => (
                    <li key={order.orderId} className="flex items-center justify-between gap-3 py-2">
                      <div className="min-w-0">
                        <Link
                          href={`/account/orders/${order.orderId}`}
                          className="font-medium hover:underline"
                        >
                          {tr("account.pointsWaitingOrder", "Order #{number}", {
                            number: order.orderNumber,
                          })}
                        </Link>
                        <p className="text-muted-foreground">{waitingReason(order)}</p>
                      </div>
                      <span className="shrink-0 tabular-nums">+{count(order.points)}</span>
                    </li>
                  ))}
                  {waiting.more > 0 ? (
                    <li className="py-2 text-muted-foreground">
                      {tr("account.pointsWaitingMore", "and {count} more orders", {
                        count: waiting.more,
                      })}
                    </li>
                  ) : null}
                </ul>
              ) : null}
            </CardContent>
          </Card>
        ) : null}
      </div>

      {/* Exchange Loyalty Points into Real Store Credit (Default: 1,000 points = 10 Real Store Credit) */}
      {(() => {
        const currentAvailable = Math.max(0, balances.available - pointsOffset);
        const ratePerUnit = 100; // 1,000 points = 10 Real Store Credit
        const requested = Math.max(0, Math.floor(Number(exchangePoints) || 0));
        const creditPreview = Math.round((requested / ratePerUnit) * 100) / 100;

        const handleConvert = async () => {
          if (exchanging) return;
          if (requested <= 0) {
            toast.error("Enter how many points you want to exchange.");
            return;
          }
          if (requested > currentAvailable) {
            toast.error("Not enough available points.");
            return;
          }
          setExchanging(true);
          try {
            const res = await fetch("/api/account/loyalty/convert-to-credit", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ points: requested }),
            });
            const json = await res.json().catch(() => null);
            if (!res.ok || !json?.success) {
              toast.error(json?.message || "Could not exchange points right now.");
              return;
            }
            const added = Number(json?.data?.creditAdded ?? creditPreview);
            setPointsOffset((prev) => prev + requested);
            toast.success(
              `Converted ${requested.toLocaleString(locale)} points into ${money(added, currency)} Real Store Credit!`,
            );
          } catch {
            toast.error("Could not exchange points right now.");
          } finally {
            setExchanging(false);
          }
        };

        return (
          <Card>
            <CardContent className="space-y-3.5 pt-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Coins className="h-5 w-5 bg-transparent text-amber-500" />
                  <h3 className="bg-gradient-to-r from-foreground to-foreground/35 bg-clip-text text-base font-bold text-transparent">
                    Exchange Points to Real Store Credit
                  </h3>
                </div>
                <span className="text-xs font-semibold text-muted-foreground">
                  1,000 pts = {money(10, currency)}
                </span>
              </div>
              <p className="text-xs text-muted-foreground">
                Convert your points into real store currency usable on new orders at checkout.
              </p>
              <div className="flex flex-wrap gap-1.5">
                {[1000, 2500, 5000].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setExchangePoints(String(preset))}
                    className="rounded-full border border-border/70 px-3 py-1 text-xs font-semibold text-foreground transition hover:bg-muted/50"
                  >
                    {preset.toLocaleString(locale)} pts → {money(preset / ratePerUnit, currency)}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-2">
                <Input
                  type="number"
                  min={100}
                  step={100}
                  value={exchangePoints}
                  onChange={(e) => setExchangePoints(e.target.value)}
                  className="h-9 flex-1 rounded-xl tabular-nums"
                />
                <Button
                  type="button"
                  size="sm"
                  disabled={exchanging || requested <= 0 || requested > currentAvailable}
                  onClick={() => void handleConvert()}
                  className="h-9 gap-1.5 rounded-xl px-4 text-xs font-bold"
                >
                  {exchanging ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <ArrowRightLeft className="h-3.5 w-3.5" />
                  )}
                  <span>Convert to {money(creditPreview, currency)}</span>
                </Button>
              </div>
            </CardContent>
          </Card>
        );
      })()}

      {balances.debt > 0 ? (
        <p className="rounded-md border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-200">
          {tr(
            "account.pointsOwed",
            "You owe {points} points. A refund took back points you had already spent. Your next points pay that off first, and you can't spend points until then.",
            { points: count(balances.debt) },
          )}
        </p>
      ) : null}

      {nextExpiry ? (
        <div
          className={`space-y-1 rounded-md border px-4 py-3 text-sm ${
            expiresSoon
              ? "border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-200"
              : "bg-muted/40 text-muted-foreground"
          }`}
        >
          <p>
            {tr("account.pointsExpiring", "{points} points expire on {date}.", {
              points: count(nextExpiry.points),
              date: date(nextExpiry.expiresAt),
            })}
          </p>
          {expiry.upcoming.slice(1).map((later) => (
            <p key={String(later.expiresAt)}>
              {tr("account.pointsExpiringMore", "Then {points} on {date}.", {
                points: count(later.points),
                date: date(later.expiresAt),
              })}
            </p>
          ))}
        </div>
      ) : null}

      <Card>
        <CardContent className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <p className="text-sm text-muted-foreground">
                {tr("account.pointsTierTitle", "Your level")}
              </p>
              <Badge variant="outline" className={LOYALTY_CLASSES[tier.tier]}>
                {tierName(tier.tier)}
              </Badge>
            </div>
            <p className="text-sm text-muted-foreground">
              {tier.next
                ? tr("account.pointsTierNext", "{points} more points to reach {tier}.", {
                    points: count(tier.next.pointsNeeded),
                    tier: tierName(tier.next.tier),
                  })
                : tr("account.pointsTierTop", "You're at the top level.")}
            </p>
          </div>
          <div
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(progressToNext(tier) * 100)}
            className="h-2 overflow-hidden rounded-full bg-muted"
          >
            <div
              className="h-full rounded-full bg-primary"
              style={{ width: `${Math.round(progressToNext(tier) * 100)}%` }}
            />
          </div>
          <p className="text-xs text-muted-foreground">
            {tr(
              "account.pointsTierWindow",
              "Counted from the points you earned in the last {months} months.",
              { months: tier.windowMonths },
            )}
            {tier.bonusPercent > 0
              ? ` ${tr("account.pointsTierBonus", "Your level earns {percent}% more points on every order.", {
                  percent: tier.bonusPercent,
                })}`
              : ""}
          </p>
        </CardContent>
      </Card>

      <div className="space-y-1 text-sm text-muted-foreground">
        <p>
          {tr("account.pointsEarnRule", "You earn 1 point for every {amount} you spend.", {
            amount: money(rules.spendPerPoint, currency),
          })}
        </p>
        {rules.enabled ? (
          <p>
            {tr(
              "account.pointsSpendRule",
              "At checkout, points can pay for up to {percent}% of an order's items.",
              { percent: rules.maxPercent },
            )}
            {rules.minPoints > 0
              ? ` ${tr("account.pointsMinimum", "You need at least {points} points to use them.", {
                  points: rules.minPoints.toLocaleString(locale),
                })}`
              : ""}
          </p>
        ) : null}
        {expiry.enabled ? (
          <p>
            {tr("account.pointsExpiryRule", "Points expire {days} days after you earn them.", {
              days: expiry.days,
            })}
          </p>
        ) : null}
      </div>

      {history.length > 0 ? (
        <Card className="gap-0 overflow-hidden py-0">
          <CardContent className="divide-y p-0">
            {history.map((row) => {
              const incoming = row.points >= 0;
              return (
                <div
                  key={row.id}
                  className="flex items-center justify-between gap-3 px-4 py-3 text-sm"
                >
                  <div className="min-w-0">
                    <p className="truncate">{describe(row)}</p>
                    <p className="truncate text-xs text-muted-foreground">
                      {date(row.createdAt)}
                      {row.orderNumber
                        ? ` · ${tr("account.pointsOrder", "Order {number}", {
                            number: row.orderNumber,
                          })}`
                        : ""}
                    </p>
                  </div>
                  <span
                    className={`shrink-0 font-medium ${
                      incoming && row.state === "available"
                        ? "text-emerald-600 dark:text-emerald-400"
                        : "text-muted-foreground"
                    }`}
                  >
                    {incoming ? "+" : "−"}
                    {count(row.points)}
                  </span>
                </div>
              );
            })}
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
