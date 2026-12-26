"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Award,
  CalendarDays,
  CheckCircle2,
  Gift,
  Loader2,
  Send,
  Sparkles,
  Ticket,
  Trophy,
} from "lucide-react";
import { toast } from "sonner";
import { useCurrency } from "@/providers/currency-provider";
import { cn } from "@/lib/utils";

interface AccountTokenItem {
  id: string;
  orderNumber: string;
  orderTotal: number;
  productCount: number;
  monthKey: string;
  dateKey: string;
  tierName: string;
  badgeColor: string;
  drawWeight: number;
  tokenCode: string;
  status: "issued" | "submitted" | "winner";
  submittedAt?: string | null;
  wonAt?: string | null;
  createdAt: string;
}

interface AccountClaimItem {
  id: string;
  dateKey: string;
  dayName: string;
  cardId: string;
  cardTitle: string;
  claimedAt: string;
}

interface AccountTierItem {
  id: string;
  name: string;
  minProducts: number;
  minOrderAmount: number;
  drawWeight: number;
  badgeColor: string;
  description: string;
}

interface AccountLuckyDrawData {
  monthKey: string;
  monthlyDrawTitle: string;
  monthlyPrizeSummary: string;
  drawDayOfMonth: number;
  tiers: AccountTierItem[];
  stats: {
    daysClaimedThisMonth: number;
    totalClaimsAllTime: number;
    pendingTokens: number;
    submittedTokensThisMonth: number;
    myDrawWeight: number;
    estimatedWinChancePercent: number;
  };
  tokens: AccountTokenItem[];
  claims: AccountClaimItem[];
}

export function CustomerLuckyDraw() {
  const { formatPrice } = useCurrency();
  const [data, setData] = useState<AccountLuckyDrawData | null>(null);
  const [loading, setLoading] = useState(true);
  const [submittingId, setSubmittingId] = useState<string | null>(null);
  const [manualCode, setManualCode] = useState("");
  const [submittingCode, setSubmittingCode] = useState(false);
  const [activeTab, setActiveTab] = useState<"tokens" | "claims">("tokens");

  const loadData = useCallback(async () => {
    try {
      const res = await fetch("/api/lucky-draw/account", {
        credentials: "same-origin",
        cache: "no-store",
      });
      if (!res.ok) return;
      const json = (await res.json()) as { data?: AccountLuckyDrawData };
      if (json.data) setData(json.data);
    } catch {
      toast.error("Could not load your Lucky Draw history.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleSubmitToken = async (payload: { tokenId?: string; tokenCode?: string }) => {
    if (payload.tokenId) setSubmittingId(payload.tokenId);
    if (payload.tokenCode) setSubmittingCode(true);

    try {
      const res = await fetch("/api/lucky-draw/account", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify(payload),
      });
      const json = (await res.json().catch(() => ({}))) as {
        data?: { message?: string };
        error?: string;
      };
      if (!res.ok) {
        toast.error(json.error || "Could not submit token.");
        return;
      }
      toast.success(json.data?.message || "Token submitted to Monthly Lucky Draw!");
      if (payload.tokenCode) setManualCode("");
      await loadData();
    } catch {
      toast.error("Network error while submitting token.");
    } finally {
      setSubmittingId(null);
      setSubmittingCode(false);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center rounded-3xl border border-border/50 bg-card/60 py-16 text-center">
        <Loader2 className="h-7 w-7 animate-spin text-violet-500" />
        <p className="mt-3 text-sm text-muted-foreground">Loading your gifts &amp; tokens...</p>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="rounded-3xl border border-border/50 bg-card/60 p-8 text-center">
        <Gift className="mx-auto h-9 w-9 text-muted-foreground/60" />
        <p className="mt-2 text-sm text-muted-foreground">
          Unable to load Lucky Draw history right now.
        </p>
      </div>
    );
  }

  const pendingTokens = data.tokens.filter((t) => t.status === "issued");

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="rounded-3xl border border-violet-500/20 bg-linear-to-br from-violet-600/12 via-fuchsia-500/8 to-amber-500/12 p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-violet-600/15 px-3 py-1 text-xs font-bold text-violet-700 dark:text-violet-300">
              <Trophy className="h-3.5 w-3.5" />
              {data.monthlyDrawTitle} ({data.monthKey})
            </span>
            <h1 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
              My Lucky Draw Tokens &amp; Daily Gifts
            </h1>
            <p className="max-w-2xl text-xs leading-relaxed text-muted-foreground sm:text-sm">
              {data.monthlyPrizeSummary}
            </p>
          </div>
          <div className="rounded-2xl border border-border/50 bg-background/80 px-4 py-2.5 text-center backdrop-blur-sm">
            <p className="text-[11px] font-medium text-muted-foreground">Draw Day</p>
            <p className="text-lg font-extrabold text-foreground">
              Day {data.drawDayOfMonth}
            </p>
          </div>
        </div>

        {/* Summary Stats */}
        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-2xl border border-border/50 bg-background/75 p-3.5 backdrop-blur-sm">
            <p className="text-[11px] font-medium text-muted-foreground">Submitted Tokens</p>
            <p className="mt-1 text-xl font-extrabold text-foreground">
              {data.stats.submittedTokensThisMonth}
            </p>
          </div>
          <div className="rounded-2xl border border-border/50 bg-background/75 p-3.5 backdrop-blur-sm">
            <p className="text-[11px] font-medium text-muted-foreground">Ready to Submit</p>
            <p className="mt-1 text-xl font-extrabold text-amber-600 dark:text-amber-400">
              {data.stats.pendingTokens}
            </p>
          </div>
          <div className="rounded-2xl border border-border/50 bg-background/75 p-3.5 backdrop-blur-sm">
            <p className="text-[11px] font-medium text-muted-foreground">Winning Power</p>
            <p className="mt-1 text-xl font-extrabold text-violet-600 dark:text-violet-400">
              {data.stats.myDrawWeight}x
              {data.stats.estimatedWinChancePercent > 0
                ? ` (${data.stats.estimatedWinChancePercent}%)`
                : ""}
            </p>
          </div>
          <div className="rounded-2xl border border-border/50 bg-background/75 p-3.5 backdrop-blur-sm">
            <p className="text-[11px] font-medium text-muted-foreground">Days Claimed</p>
            <p className="mt-1 text-xl font-extrabold text-emerald-600 dark:text-emerald-400">
              {data.stats.daysClaimedThisMonth}
            </p>
          </div>
        </div>
      </div>

      {/* Submit Token Box (Manual Code + Pending Checkout Tokens) */}
      <div className="rounded-3xl border border-border/50 bg-card/75 p-5 shadow-xs backdrop-blur-sm">
        <div className="flex items-center gap-2">
          <Ticket className="h-5 w-5 text-amber-500" />
          <h2 className="text-base font-bold text-foreground">
            Submit Post-Checkout Token to Monthly Draw
          </h2>
        </div>
        <p className="mt-1 text-xs text-muted-foreground">
          Each qualifying checkout awards 1 unique Token. Submit your tokens below — the more tokens you submit, the higher your chance to win!
        </p>

        {/* Manual token submission input */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!manualCode.trim()) return;
            void handleSubmitToken({ tokenCode: manualCode.trim() });
          }}
          className="mt-4 flex flex-col gap-2 sm:flex-row"
        >
          <input
            type="text"
            value={manualCode}
            onChange={(e) => setManualCode(e.target.value.toUpperCase())}
            placeholder="Enter token code (e.g. STR-GLD-A1B2C3)"
            className="h-11 flex-1 rounded-2xl border border-border bg-background px-4 text-sm font-mono uppercase text-foreground placeholder:font-sans placeholder:normal-case placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-violet-500"
          />
          <button
            type="submit"
            disabled={submittingCode || !manualCode.trim()}
            className="inline-flex h-11 items-center justify-center gap-2 rounded-2xl bg-linear-to-r from-violet-600 to-fuchsia-600 px-5 text-sm font-bold text-white shadow-sm transition-opacity hover:opacity-95 disabled:opacity-50"
          >
            {submittingCode ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Send className="h-4 w-4" />
            )}
            Submit Token
          </button>
        </form>

        {/* One-Click Pending Tokens */}
        {pendingTokens.length > 0 ? (
          <div className="mt-4 space-y-2.5">
            <p className="text-xs font-semibold text-foreground">
              Tokens Waiting for Your Submission ({pendingTokens.length}):
            </p>
            {pendingTokens.map((t) => (
              <div
                key={t.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-500/30 bg-amber-500/8 p-3.5"
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className="rounded-full px-2.5 py-0.5 text-[11px] font-bold text-white"
                      style={{ backgroundColor: t.badgeColor }}
                    >
                      {t.tierName}
                    </span>
                    <span className="font-mono text-sm font-bold text-foreground">
                      {t.tokenCode}
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Order #{t.orderNumber} · {t.productCount} products · {formatPrice(t.orderTotal)} · {t.drawWeight}x weight
                  </p>
                </div>
                <button
                  type="button"
                  disabled={submittingId === t.id}
                  onClick={() => void handleSubmitToken({ tokenId: t.id })}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-foreground px-4 py-2 text-xs font-bold text-background transition-opacity hover:opacity-90 disabled:opacity-50"
                >
                  {submittingId === t.id ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="h-3.5 w-3.5" />
                  )}
                  Submit Now
                </button>
              </div>
            ))}
          </div>
        ) : null}
      </div>

      {/* Active Token Tiers Guide */}
      {data.tiers.length > 0 ? (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {data.tiers.map((tier) => (
            <div
              key={tier.id}
              className="rounded-2xl border border-border/50 bg-card/70 p-4 backdrop-blur-sm"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-sm font-bold text-foreground">
                  <Award className="h-4 w-4" style={{ color: tier.badgeColor }} />
                  {tier.name}
                </span>
                <span
                  className="rounded-full px-2 py-0.5 text-[10px] font-bold text-white"
                  style={{ backgroundColor: tier.badgeColor }}
                >
                  {tier.drawWeight}x
                </span>
              </div>
              <p className="mt-1.5 text-xs font-semibold text-foreground/85">
                {tier.minProducts}+ Products · {formatPrice(tier.minOrderAmount)}+ Order
              </p>
              <p className="mt-1 text-xs text-muted-foreground">{tier.description}</p>
            </div>
          ))}
        </div>
      ) : null}

      {/* History Tabs */}
      <div className="rounded-3xl border border-border/50 bg-card/75 p-4 shadow-xs backdrop-blur-sm sm:p-5">
        <div className="mb-4 flex gap-2 border-b border-border/50 pb-3">
          <button
            type="button"
            onClick={() => setActiveTab("tokens")}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-bold transition-colors",
              activeTab === "tokens"
                ? "bg-foreground text-background"
                : "bg-muted/60 text-muted-foreground hover:text-foreground",
            )}
          >
            <Ticket className="h-3.5 w-3.5" />
            My Tokens ({data.tokens.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("claims")}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-bold transition-colors",
              activeTab === "claims"
                ? "bg-foreground text-background"
                : "bg-muted/60 text-muted-foreground hover:text-foreground",
            )}
          >
            <CalendarDays className="h-3.5 w-3.5" />
            Daily Claims ({data.claims.length})
          </button>
        </div>

        {activeTab === "tokens" ? (
          data.tokens.length === 0 ? (
            <p className="py-8 text-center text-xs text-muted-foreground">
              No Lucky Draw tokens earned yet. Complete a qualifying checkout to unlock your first token!
            </p>
          ) : (
            <div className="space-y-2.5">
              {data.tokens.map((t) => (
                <div
                  key={t.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-border/50 bg-background/70 p-3.5"
                >
                  <div className="space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className="rounded-full px-2 py-0.5 text-[10px] font-bold text-white"
                        style={{ backgroundColor: t.badgeColor }}
                      >
                        {t.tierName}
                      </span>
                      <span className="font-mono text-xs font-bold text-foreground sm:text-sm">
                        {t.tokenCode}
                      </span>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Order #{t.orderNumber} · {t.dateKey} · {t.productCount} products · {formatPrice(t.orderTotal)}
                    </p>
                  </div>
                  <span
                    className={cn(
                      "inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-bold",
                      t.status === "winner" &&
                        "bg-amber-500/20 text-amber-700 dark:text-amber-300",
                      t.status === "submitted" &&
                        "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
                      t.status === "issued" &&
                        "bg-violet-500/15 text-violet-700 dark:text-violet-300",
                    )}
                  >
                    {t.status === "winner" ? (
                      <>
                        <Trophy className="h-3 w-3" /> Winner!
                      </>
                    ) : t.status === "submitted" ? (
                      <>
                        <CheckCircle2 className="h-3 w-3" /> Submitted ({t.drawWeight}x)
                      </>
                    ) : (
                      "Ready to Submit"
                    )}
                  </span>
                </div>
              ))}
            </div>
          )
        ) : data.claims.length === 0 ? (
          <p className="py-8 text-center text-xs text-muted-foreground">
            No daily calendar claims yet. Tap the floating Gift icon to reveal today&apos;s card!
          </p>
        ) : (
          <div className="space-y-2.5">
            {data.claims.map((c) => (
              <div
                key={c.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-border/50 bg-background/70 p-3.5"
              >
                <div>
                  <p className="text-xs font-bold text-foreground sm:text-sm">
                    {c.cardTitle}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {c.dayName}, {c.dateKey}
                  </p>
                </div>
                <span className="rounded-full bg-muted px-2.5 py-1 text-[11px] font-medium text-muted-foreground">
                  {new Date(c.claimedAt).toLocaleTimeString([], {
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
