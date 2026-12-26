"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Award,
  CalendarDays,
  CheckCircle2,
  Gift,
  Loader2,
  Plus,
  Save,
  Sparkles,
  Ticket,
  Trash2,
  Trophy,
} from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

type CardId = "guide" | "lucky_draw" | "affiliate" | "none";

interface AdminCardConfig {
  id: CardId;
  title: string;
  subtitle: string;
  badge: string;
  details: string;
  ctaLabel: string;
  ctaHref: string;
  chancePercent: number;
  enabled: boolean;
}

interface AdminTierConfig {
  id: string;
  name: string;
  minProducts: number;
  minOrderAmount: number;
  tokenPrefix: string;
  drawWeight: number;
  badgeColor: string;
  description: string;
  enabled: boolean;
}

interface AdminLuckyDrawConfig {
  enabled: boolean;
  monthlyDrawTitle: string;
  monthlyPrizeSummary: string;
  drawDayOfMonth: number;
  giftBoxTotalBillDiscountEnabled: boolean;
  giftBoxDiscountPercent: number;
  requirePreCheckoutClaim: boolean;
  cards: AdminCardConfig[];
  tiers: AdminTierConfig[];
}

interface AdminClaimRow {
  id: string;
  userName: string;
  userEmail: string;
  dateKey: string;
  dayName: string;
  cardId: string;
  cardTitle: string;
  claimedAt: string;
}

interface AdminTokenRow {
  id: string;
  userName: string;
  userEmail: string;
  orderNumber: string;
  orderTotal: number;
  productCount: number;
  tierName: string;
  badgeColor: string;
  drawWeight: number;
  tokenCode: string;
  status: "issued" | "submitted" | "winner";
  dateKey: string;
  submittedAt?: string | null;
  wonAt?: string | null;
}

interface AdminLuckyDrawPayload {
  monthKey: string;
  config: AdminLuckyDrawConfig;
  stats: {
    claimsThisMonth: number;
    tokensIssuedThisMonth: number;
    tokensSubmittedThisMonth: number;
    winner: {
      tokenCode: string;
      tierName: string;
      userName: string;
      orderNumber: string;
      wonAt?: string;
    } | null;
  };
  recentClaims: AdminClaimRow[];
  recentTokens: AdminTokenRow[];
}

const CARD_ROLE_LABELS: Record<CardId, string> = {
  guide: "Card 1 — Platform Guide (What is Store)",
  lucky_draw: "Card 2 — Lucky Draw System",
  affiliate: "Card 3 — Join Affiliate Program",
  none: "Card 4 — Better Luck Next Time (No Reward)",
};

export function LuckyDrawAdminClient() {
  const [payload, setPayload] = useState<AdminLuckyDrawPayload | null>(null);
  const [config, setConfig] = useState<AdminLuckyDrawConfig | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [pickingWinner, setPickingWinner] = useState(false);
  const [tab, setTab] = useState<"settings" | "cards" | "tiers" | "history">("settings");

  const loadAdminData = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/lucky-draw", {
        credentials: "same-origin",
        cache: "no-store",
      });
      if (!res.ok) return;
      const json = (await res.json()) as { data?: AdminLuckyDrawPayload };
      if (json.data) {
        setPayload(json.data);
        setConfig(json.data.config);
      }
    } catch {
      toast.error("Failed to load Lucky Draw settings.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAdminData();
  }, [loadAdminData]);

  const totalChance = useMemo(() => {
    if (!config) return 0;
    return Number(
      config.cards
        .filter((c) => c.enabled)
        .reduce((sum, c) => sum + (Number(c.chancePercent) || 0), 0)
        .toFixed(2),
    );
  }, [config]);

  const highestChanceCard = useMemo(() => {
    if (!config) return null;
    const enabled = config.cards.filter((c) => c.enabled);
    if (enabled.length === 0) return null;
    return enabled.reduce((best, cur) =>
      cur.chancePercent > best.chancePercent ? cur : best,
    );
  }, [config]);

  const handleSave = async () => {
    if (!config || saving) return;
    setSaving(true);
    try {
      const res = await fetch("/api/admin/lucky-draw", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify(config),
      });
      const json = (await res.json().catch(() => ({}))) as {
        data?: { message?: string; config?: AdminLuckyDrawConfig };
        error?: string;
      };
      if (!res.ok) {
        toast.error(json.error || "Could not save settings.");
        return;
      }
      if (json.data?.config) setConfig(json.data.config);
      toast.success(json.data?.message || "Lucky Draw settings saved!");
      void loadAdminData();
    } catch {
      toast.error("Network error while saving settings.");
    } finally {
      setSaving(false);
    }
  };

  const handlePickWinner = async () => {
    if (pickingWinner) return;
    setPickingWinner(true);
    try {
      const res = await fetch("/api/admin/lucky-draw", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ action: "pick_winner" }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        data?: { message?: string };
        error?: string;
      };
      if (!res.ok) {
        toast.error(json.error || "Could not pick a winner.");
        return;
      }
      toast.success(json.data?.message || "Monthly winner picked!");
      await loadAdminData();
    } catch {
      toast.error("Network error while picking winner.");
    } finally {
      setPickingWinner(false);
    }
  };

  const updateCard = (idx: number, patch: Partial<AdminCardConfig>) => {
    setConfig((prev) => {
      if (!prev) return prev;
      const next = [...prev.cards];
      next[idx] = { ...next[idx], ...patch };
      return { ...prev, cards: next };
    });
  };

  const updateTier = (idx: number, patch: Partial<AdminTierConfig>) => {
    setConfig((prev) => {
      if (!prev) return prev;
      const next = [...prev.tiers];
      next[idx] = { ...next[idx], ...patch };
      return { ...prev, tiers: next };
    });
  };

  const addTier = () => {
    setConfig((prev) => {
      if (!prev) return prev;
      const num = prev.tiers.length + 1;
      return {
        ...prev,
        tiers: [
          ...prev.tiers,
          {
            id: `tier-custom-${Date.now()}`,
            name: `Diamond Elite ${num}`,
            minProducts: 12,
            minOrderAmount: 75000,
            tokenPrefix: "DMD",
            drawWeight: 8,
            badgeColor: "#8b5cf6",
            description:
              "Shop 12+ products totaling 75,000+ to unlock this custom Lucky Draw Token.",
            enabled: true,
          },
        ],
      };
    });
  };

  const removeTier = (idx: number) => {
    setConfig((prev) => {
      if (!prev || prev.tiers.length <= 1) return prev;
      return {
        ...prev,
        tiers: prev.tiers.filter((_, i) => i !== idx),
      };
    });
  };

  if (loading || !config || !payload) {
    return (
      <div className="flex min-h-[320px] items-center justify-center">
        <Loader2 className="h-7 w-7 animate-spin text-violet-500" />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-4 sm:p-6">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-border/60 bg-card/80 p-5 shadow-xs">
        <div className="flex items-center gap-3">
          <div className="grid h-11 w-11 place-items-center rounded-2xl bg-linear-to-br from-violet-600 to-fuchsia-600 text-white shadow-md">
            <Gift className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
              Gifts &amp; Monthly Lucky Draw
            </h1>
            <p className="text-xs text-muted-foreground sm:text-sm">
              Control daily calendar cards, win chances, custom token tiers, and monthly draw entries.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => void handleSave()}
          disabled={saving}
          className="inline-flex h-10 items-center gap-2 rounded-2xl bg-foreground px-5 text-sm font-bold text-background shadow-sm transition-opacity hover:opacity-90 disabled:opacity-50"
        >
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          Save Changes
        </button>
      </div>

      {/* Live Stats Row */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-2xl border border-border/60 bg-card p-4">
          <p className="text-xs text-muted-foreground">Claims ({payload.monthKey})</p>
          <p className="mt-1 text-2xl font-extrabold text-foreground">
            {payload.stats.claimsThisMonth}
          </p>
        </div>
        <div className="rounded-2xl border border-border/60 bg-card p-4">
          <p className="text-xs text-muted-foreground">Tokens Issued</p>
          <p className="mt-1 text-2xl font-extrabold text-amber-600 dark:text-amber-400">
            {payload.stats.tokensIssuedThisMonth}
          </p>
        </div>
        <div className="rounded-2xl border border-border/60 bg-card p-4">
          <p className="text-xs text-muted-foreground">Submitted in Draw</p>
          <p className="mt-1 text-2xl font-extrabold text-emerald-600 dark:text-emerald-400">
            {payload.stats.tokensSubmittedThisMonth}
          </p>
        </div>
        <div className="rounded-2xl border border-border/60 bg-card p-4">
          <p className="text-xs text-muted-foreground">Highest Chance Card</p>
          <p className="mt-1 truncate text-sm font-bold text-violet-600 dark:text-violet-400">
            {highestChanceCard
              ? `${highestChanceCard.badge || highestChanceCard.id} (${highestChanceCard.chancePercent}%)`
              : "None"}
          </p>
        </div>
      </div>

      {/* Simple Section Tabs */}
      <div className="flex flex-wrap gap-2">
        {[
          { id: "settings", label: "Main Settings", icon: Gift },
          { id: "cards", label: "4 Cards & Chances", icon: Sparkles },
          { id: "tiers", label: "Token Tiers & Rules", icon: Award },
          { id: "history", label: "History & Draw Winner", icon: Trophy },
        ].map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id as typeof tab)}
              className={cn(
                "inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-bold transition-colors sm:text-sm",
                active
                  ? "bg-foreground text-background"
                  : "border border-border/60 bg-card text-muted-foreground hover:text-foreground",
              )}
            >
              <Icon className="h-4 w-4" />
              {item.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: MAIN SETTINGS */}
      {tab === "settings" ? (
        <div className="space-y-4 rounded-3xl border border-border/60 bg-card p-5">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border/50 bg-muted/30 p-4">
            <div>
              <p className="text-sm font-bold text-foreground">
                Enable Floating Gift &amp; Monthly Lucky Draw
              </p>
              <p className="text-xs text-muted-foreground">
                Turn ON to show the glowing Gift icon above the bottom bar on all storefront pages.
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={config.enabled}
              onClick={() => setConfig({ ...config, enabled: !config.enabled })}
              className={cn(
                "relative inline-flex h-7 w-13 shrink-0 cursor-pointer items-center rounded-full transition-colors",
                config.enabled ? "bg-emerald-500" : "bg-muted-foreground/30",
              )}
            >
              <span
                className={cn(
                  "inline-block h-5 w-5 transform rounded-full bg-white shadow-sm transition-transform",
                  config.enabled ? "translate-x-7" : "translate-x-1",
                )}
              />
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <label className="space-y-1.5">
              <span className="text-xs font-semibold text-foreground">Monthly Draw Title</span>
              <input
                type="text"
                value={config.monthlyDrawTitle}
                onChange={(e) =>
                  setConfig({ ...config, monthlyDrawTitle: e.target.value })
                }
                className="h-10 w-full rounded-xl border border-border bg-background px-3 text-sm text-foreground"
              />
            </label>

            <label className="space-y-1.5">
              <span className="text-xs font-semibold text-foreground">
                Monthly Draw Day (1 – 31)
              </span>
              <input
                type="number"
                min={1}
                max={31}
                value={config.drawDayOfMonth}
                onChange={(e) =>
                  setConfig({
                    ...config,
                    drawDayOfMonth: Math.max(1, Math.min(31, Number(e.target.value) || 28)),
                  })
                }
                className="h-10 w-full rounded-xl border border-border bg-background px-3 text-sm text-foreground"
              />
            </label>

            <label className="space-y-1.5 sm:col-span-2">
              <span className="text-xs font-semibold text-foreground">
                Monthly Prize &amp; Instructions Summary
              </span>
              <textarea
                rows={3}
                value={config.monthlyPrizeSummary}
                onChange={(e) =>
                  setConfig({ ...config, monthlyPrizeSummary: e.target.value })
                }
                className="w-full rounded-xl border border-border bg-background p-3 text-sm text-foreground"
              />
            </label>
          </div>

          {/* Gift Box Total-Bill Discount Toggle */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border/50 bg-muted/30 p-4">
            <div>
              <p className="text-sm font-bold text-foreground">
                Gift Box Discount on Total Bill
              </p>
              <p className="text-xs text-muted-foreground">
                Keep OFF by default (only Lucky Draw tokens active). Turn ON to also show a total-bill discount % banner.
              </p>
            </div>
            <div className="flex items-center gap-3">
              {config.giftBoxTotalBillDiscountEnabled ? (
                <input
                  type="number"
                  min={0}
                  max={90}
                  value={config.giftBoxDiscountPercent}
                  onChange={(e) =>
                    setConfig({
                      ...config,
                      giftBoxDiscountPercent: Math.max(0, Math.min(90, Number(e.target.value) || 0)),
                    })
                  }
                  className="h-9 w-20 rounded-xl border border-border bg-background px-2.5 text-center text-sm font-bold"
                  aria-label="Discount percent"
                />
              ) : null}
              <button
                type="button"
                role="switch"
                aria-checked={config.giftBoxTotalBillDiscountEnabled}
                onClick={() =>
                  setConfig({
                    ...config,
                    giftBoxTotalBillDiscountEnabled: !config.giftBoxTotalBillDiscountEnabled,
                  })
                }
                className={cn(
                  "relative inline-flex h-7 w-13 shrink-0 cursor-pointer items-center rounded-full transition-colors",
                  config.giftBoxTotalBillDiscountEnabled
                    ? "bg-emerald-500"
                    : "bg-muted-foreground/30",
                )}
              >
                <span
                  className={cn(
                    "inline-block h-5 w-5 transform rounded-full bg-white shadow-sm transition-transform",
                    config.giftBoxTotalBillDiscountEnabled ? "translate-x-7" : "translate-x-1",
                  )}
                />
              </button>
            </div>
          </div>

          {/* Require Pre-Checkout Claim Toggle */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border/50 bg-muted/30 p-4">
            <div>
              <p className="text-sm font-bold text-foreground">
                Require Lucky Draw Card Claim Before Checkout
              </p>
              <p className="text-xs text-muted-foreground">
                When ON (default), a post-checkout token is only issued if the user claimed the Lucky Draw card in the Daily Gift popup before placing the order.
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={config.requirePreCheckoutClaim !== false}
              onClick={() =>
                setConfig({
                  ...config,
                  requirePreCheckoutClaim: !(config.requirePreCheckoutClaim !== false),
                })
              }
              className={cn(
                "relative inline-flex h-7 w-13 shrink-0 cursor-pointer items-center rounded-full transition-colors",
                config.requirePreCheckoutClaim !== false
                  ? "bg-emerald-500"
                  : "bg-muted-foreground/30",
              )}
            >
              <span
                className={cn(
                  "inline-block h-5 w-5 transform rounded-full bg-white shadow-sm transition-transform",
                  config.requirePreCheckoutClaim !== false ? "translate-x-7" : "translate-x-1",
                )}
              />
            </button>
          </div>
        </div>
      ) : null}

      {/* TAB 2: 4 CARDS & WIN CHANCES */}
      {tab === "cards" ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-violet-500/25 bg-violet-500/8 px-4 py-3 text-xs">
            <span className="font-semibold text-foreground">
              Total Active Card Chances:{" "}
              <strong
                className={cn(
                  Math.abs(totalChance - 100) < 0.05
                    ? "text-emerald-600 dark:text-emerald-400"
                    : "text-amber-600 dark:text-amber-400",
                )}
              >
                {totalChance}%
              </strong>{" "}
              (Recommended: 100%)
            </span>
            {highestChanceCard ? (
              <span className="font-semibold text-violet-700 dark:text-violet-300">
                Most Likely Card: {highestChanceCard.title} ({highestChanceCard.chancePercent}%)
              </span>
            ) : null}
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {config.cards.map((card, idx) => (
              <div
                key={card.id}
                className="space-y-3 rounded-3xl border border-border/60 bg-card p-5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-violet-600 dark:text-violet-400">
                    {CARD_ROLE_LABELS[card.id] || card.id}
                  </span>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={card.enabled}
                    onClick={() => updateCard(idx, { enabled: !card.enabled })}
                    className={cn(
                      "relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors",
                      card.enabled ? "bg-emerald-500" : "bg-muted-foreground/30",
                    )}
                  >
                    <span
                      className={cn(
                        "inline-block h-4 w-4 transform rounded-full bg-white shadow-sm transition-transform",
                        card.enabled ? "translate-x-6" : "translate-x-1",
                      )}
                    />
                  </button>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <label className="space-y-1 sm:col-span-2">
                    <span className="text-[11px] font-semibold text-muted-foreground">Card Title</span>
                    <input
                      type="text"
                      value={card.title}
                      onChange={(e) => updateCard(idx, { title: e.target.value })}
                      className="h-9 w-full rounded-xl border border-border bg-background px-3 text-sm"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-[11px] font-semibold text-muted-foreground">Chance (%)</span>
                    <input
                      type="number"
                      step="0.1"
                      min={0}
                      max={100}
                      value={card.chancePercent}
                      onChange={(e) =>
                        updateCard(idx, {
                          chancePercent: Math.max(0, Math.min(100, Number(e.target.value) || 0)),
                        })
                      }
                      className="h-9 w-full rounded-xl border border-border bg-background px-3 text-sm font-bold"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <label className="space-y-1">
                    <span className="text-[11px] font-semibold text-muted-foreground">Badge Label</span>
                    <input
                      type="text"
                      value={card.badge}
                      onChange={(e) => updateCard(idx, { badge: e.target.value })}
                      className="h-9 w-full rounded-xl border border-border bg-background px-3 text-xs"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-[11px] font-semibold text-muted-foreground">Button Link</span>
                    <input
                      type="text"
                      value={card.ctaHref}
                      onChange={(e) => updateCard(idx, { ctaHref: e.target.value })}
                      className="h-9 w-full rounded-xl border border-border bg-background px-3 text-xs"
                    />
                  </label>
                </div>

                <label className="block space-y-1">
                  <span className="text-[11px] font-semibold text-muted-foreground">Subtitle</span>
                  <input
                    type="text"
                    value={card.subtitle}
                    onChange={(e) => updateCard(idx, { subtitle: e.target.value })}
                    className="h-9 w-full rounded-xl border border-border bg-background px-3 text-xs"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-[11px] font-semibold text-muted-foreground">
                    Popup Details Text
                  </span>
                  <textarea
                    rows={3}
                    value={card.details}
                    onChange={(e) => updateCard(idx, { details: e.target.value })}
                    className="w-full rounded-xl border border-border bg-background p-2.5 text-xs"
                  />
                </label>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {/* TAB 3: TOKEN TIERS & CHECKOUT REQUIREMENTS */}
      {tab === "tiers" ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-muted-foreground sm:text-sm">
              Customize token names, minimum products, minimum order amount, and winning weight — or add new token tiers!
            </p>
            <button
              type="button"
              onClick={addTier}
              className="inline-flex items-center gap-1.5 rounded-2xl bg-violet-600 px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-violet-700"
            >
              <Plus className="h-4 w-4" />
              Add Token Tier
            </button>
          </div>

          <div className="space-y-3">
            {config.tiers.map((tier, idx) => (
              <div
                key={tier.id}
                className="space-y-3 rounded-3xl border border-border/60 bg-card p-5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      className="h-3.5 w-3.5 rounded-full"
                      style={{ backgroundColor: tier.badgeColor }}
                    />
                    <span className="text-sm font-bold text-foreground">{tier.name}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      role="switch"
                      aria-checked={tier.enabled}
                      onClick={() => updateTier(idx, { enabled: !tier.enabled })}
                      className={cn(
                        "relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors",
                        tier.enabled ? "bg-emerald-500" : "bg-muted-foreground/30",
                      )}
                    >
                      <span
                        className={cn(
                          "inline-block h-4 w-4 transform rounded-full bg-white shadow-sm transition-transform",
                          tier.enabled ? "translate-x-6" : "translate-x-1",
                        )}
                      />
                    </button>
                    {config.tiers.length > 1 ? (
                      <button
                        type="button"
                        onClick={() => removeTier(idx)}
                        className="grid h-8 w-8 place-items-center rounded-xl border border-rose-500/30 text-rose-600 hover:bg-rose-500/10"
                        aria-label="Remove tier"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    ) : null}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
                  <label className="space-y-1 col-span-2 sm:col-span-1">
                    <span className="text-[11px] font-semibold text-muted-foreground">Token Name</span>
                    <input
                      type="text"
                      value={tier.name}
                      onChange={(e) => updateTier(idx, { name: e.target.value })}
                      className="h-9 w-full rounded-xl border border-border bg-background px-2.5 text-xs font-semibold"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-[11px] font-semibold text-muted-foreground">Min Products</span>
                    <input
                      type="number"
                      min={1}
                      value={tier.minProducts}
                      onChange={(e) =>
                        updateTier(idx, {
                          minProducts: Math.max(1, Number(e.target.value) || 1),
                        })
                      }
                      className="h-9 w-full rounded-xl border border-border bg-background px-2.5 text-xs font-bold"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-[11px] font-semibold text-muted-foreground">Min Order Total</span>
                    <input
                      type="number"
                      min={0}
                      value={tier.minOrderAmount}
                      onChange={(e) =>
                        updateTier(idx, {
                          minOrderAmount: Math.max(0, Number(e.target.value) || 0),
                        })
                      }
                      className="h-9 w-full rounded-xl border border-border bg-background px-2.5 text-xs font-bold"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-[11px] font-semibold text-muted-foreground">Code Prefix</span>
                    <input
                      type="text"
                      maxLength={6}
                      value={tier.tokenPrefix}
                      onChange={(e) =>
                        updateTier(idx, { tokenPrefix: e.target.value.toUpperCase() })
                      }
                      className="h-9 w-full rounded-xl border border-border bg-background px-2.5 font-mono text-xs uppercase"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-[11px] font-semibold text-muted-foreground">Win Weight (x)</span>
                    <input
                      type="number"
                      min={1}
                      max={100}
                      value={tier.drawWeight}
                      onChange={(e) =>
                        updateTier(idx, {
                          drawWeight: Math.max(1, Number(e.target.value) || 1),
                        })
                      }
                      className="h-9 w-full rounded-xl border border-border bg-background px-2.5 text-xs font-bold"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-[120px_1fr]">
                  <label className="space-y-1">
                    <span className="text-[11px] font-semibold text-muted-foreground">Badge Color</span>
                    <input
                      type="color"
                      value={tier.badgeColor}
                      onChange={(e) => updateTier(idx, { badgeColor: e.target.value })}
                      className="h-9 w-full cursor-pointer rounded-xl border border-border bg-background p-1"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-[11px] font-semibold text-muted-foreground">Description</span>
                    <input
                      type="text"
                      value={tier.description}
                      onChange={(e) => updateTier(idx, { description: e.target.value })}
                      className="h-9 w-full rounded-xl border border-border bg-background px-3 text-xs"
                    />
                  </label>
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {/* TAB 4: LIVE HISTORY & PICK MONTHLY WINNER */}
      {tab === "history" ? (
        <div className="space-y-5">
          {/* Monthly Winner Box */}
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-amber-500/30 bg-linear-to-r from-amber-500/12 via-orange-500/8 to-violet-500/10 p-5">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-sm font-bold text-foreground">
                <Trophy className="h-5 w-5 text-amber-500" />
                Monthly Draw Winner ({payload.monthKey})
              </div>
              {payload.stats.winner ? (
                <p className="text-xs font-medium text-foreground">
                  Winner: <strong>{payload.stats.winner.userName}</strong> · Token{" "}
                  <span className="font-mono font-bold">{payload.stats.winner.tokenCode}</span> (
                  {payload.stats.winner.tierName}, Order #{payload.stats.winner.orderNumber})
                </p>
              ) : (
                <p className="text-xs text-muted-foreground">
                  {payload.stats.tokensSubmittedThisMonth} submitted token(s) currently in this month&apos;s weighted draw pool.
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => void handlePickWinner()}
              disabled={
                pickingWinner ||
                Boolean(payload.stats.winner) ||
                payload.stats.tokensSubmittedThisMonth === 0
              }
              className="inline-flex items-center gap-2 rounded-2xl bg-amber-500 px-4 py-2.5 text-xs font-bold text-black shadow-sm transition-opacity hover:bg-amber-400 disabled:opacity-50"
            >
              {pickingWinner ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Trophy className="h-4 w-4" />
              )}
              {payload.stats.winner ? "Winner Already Selected" : "Pick Monthly Winner"}
            </button>
          </div>

          {/* Recent Tokens */}
          <div className="rounded-3xl border border-border/60 bg-card p-5">
            <div className="mb-3 flex items-center gap-2">
              <Ticket className="h-4 w-4 text-amber-500" />
              <h2 className="text-sm font-bold text-foreground">
                Recent Checkout Tokens ({payload.recentTokens.length})
              </h2>
            </div>
            {payload.recentTokens.length === 0 ? (
              <p className="py-6 text-center text-xs text-muted-foreground">
                No checkout tokens issued yet.
              </p>
            ) : (
              <div className="space-y-2">
                {payload.recentTokens.map((t) => (
                  <div
                    key={t.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-border/50 bg-background/70 p-3 text-xs"
                  >
                    <div>
                      <span
                        className="mr-2 rounded-full px-2 py-0.5 text-[10px] font-bold text-white"
                        style={{ backgroundColor: t.badgeColor }}
                      >
                        {t.tierName}
                      </span>
                      <span className="font-mono font-bold text-foreground">{t.tokenCode}</span>
                      <p className="mt-0.5 text-muted-foreground">
                        {t.userName} · Order #{t.orderNumber} · {t.productCount} products · Total {t.orderTotal} · {t.dateKey}
                      </p>
                    </div>
                    <span
                      className={cn(
                        "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold",
                        t.status === "winner"
                          ? "bg-amber-500/20 text-amber-700 dark:text-amber-300"
                          : t.status === "submitted"
                            ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                            : "bg-muted text-muted-foreground",
                      )}
                    >
                      {t.status === "submitted" ? <CheckCircle2 className="h-3 w-3" /> : null}
                      {t.status}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Recent Daily Claims */}
          <div className="rounded-3xl border border-border/60 bg-card p-5">
            <div className="mb-3 flex items-center gap-2">
              <CalendarDays className="h-4 w-4 text-violet-500" />
              <h2 className="text-sm font-bold text-foreground">
                Recent Daily Calendar Claims ({payload.recentClaims.length})
              </h2>
            </div>
            {payload.recentClaims.length === 0 ? (
              <p className="py-6 text-center text-xs text-muted-foreground">
                No daily claims recorded yet.
              </p>
            ) : (
              <div className="space-y-2">
                {payload.recentClaims.map((c) => (
                  <div
                    key={c.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-border/50 bg-background/70 p-3 text-xs"
                  >
                    <div>
                      <p className="font-bold text-foreground">{c.cardTitle}</p>
                      <p className="text-muted-foreground">
                        {c.userName} · {c.dayName}, {c.dateKey}
                      </p>
                    </div>
                    <span className="rounded-full bg-muted px-2.5 py-0.5 text-[11px] font-medium text-muted-foreground">
                      {c.cardId}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}
