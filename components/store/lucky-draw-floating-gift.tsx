"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  AlertCircle,
  ArrowRight,
  Award,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  Gift,
  Handshake,
  Lock,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Ticket,
  Trophy,
  X,
} from "lucide-react";
import Link from "@/components/language/link";
import { AppImage } from "@/components/ui/app-image";
import { useAppSettings } from "@/providers/app-settings-provider";
import { useCurrency } from "@/providers/currency-provider";
import { useTheme } from "@/providers/theme-provider";
import { cn } from "@/lib/utils";
import type { Locale } from "@/config/i18n.config";

type CardId = "guide" | "lucky_draw" | "affiliate" | "none";

interface CalendarDay {
  day: number;
  dateKey: string;
  dayName: string;
  status: "missed" | "claimed" | "today" | "locked";
  claim: {
    cardId: CardId;
    cardTitle: string;
    claimedAt: string;
  } | null;
}

interface CardConfig {
  id: CardId;
  title: string;
  subtitle: string;
  badge: string;
  details: string;
  ctaLabel: string;
  ctaHref: string;
  enabled: boolean;
}

interface TierConfig {
  id: string;
  name: string;
  minProducts: number;
  minOrderAmount: number;
  tokenPrefix: string;
  drawWeight: number;
  badgeColor: string;
  description: string;
}

interface DailyProduct {
  id: string;
  name: string;
  slug: string;
  price: number;
  comparePrice?: number;
  image: string;
}

interface LuckyDrawSnapshot {
  enabled: boolean;
  monthlyDrawTitle: string;
  monthlyPrizeSummary: string;
  drawDayOfMonth: number;
  giftBoxTotalBillDiscountEnabled: boolean;
  giftBoxDiscountPercent: number;
  calendar: {
    year: number;
    month: number;
    today: number;
    daysInMonth: number;
    monthKey: string;
    dateKey: string;
    dayName: string;
    serverTimeIso: string;
    days: CalendarDay[];
  };
  isAuthenticated: boolean;
  claimedToday: boolean;
  todayClaim: {
    cardId: CardId;
    cardTitle: string;
    claimedAt: string;
  } | null;
  cards: CardConfig[];
  tiers: TierConfig[];
  dailyProducts: DailyProduct[];
  tokenSummary: {
    totalThisMonth: number;
    pendingSubmission: number;
    submitted: number;
  };
}

const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

type PopupStep = "calendar" | "cards" | "detail";

export function LuckyDrawFloatingGift({ locale }: { locale: Locale }) {
  const { storeName } = useAppSettings();
  const { formatPrice } = useCurrency();
  const { resolvedTheme } = useTheme();
  const brandName = storeName?.trim() || "Storify";
  const isDark = resolvedTheme === "dark";

  const [data, setData] = useState<LuckyDrawSnapshot | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState<PopupStep>("calendar");
  const [missedNotice, setMissedNotice] = useState<string | null>(null);
  const [claiming, setClaiming] = useState(false);
  const [flippedIndex, setFlippedIndex] = useState<number | null>(null);
  const [revealedCard, setRevealedCard] = useState<CardConfig | null>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [activeTierId, setActiveTierId] = useState<string>("");
  const [imgFailed, setImgFailed] = useState(false);

  const fetchSnapshot = useCallback(async () => {
    try {
      const res = await fetch("/api/lucky-draw", {
        credentials: "same-origin",
        cache: "no-store",
      });
      if (!res.ok) return;
      const json = (await res.json()) as { data?: LuckyDrawSnapshot };
      if (json.data) {
        setData(json.data);
        if (json.data.tiers.length > 0) {
          setActiveTierId((prev) => prev || json.data!.tiers[0].id);
        }
      }
    } catch {
      // Ignore transient network errors
    } finally {
      setLoaded(true);
    }
  }, []);

  useEffect(() => {
    void fetchSnapshot();
  }, [fetchSnapshot]);

  // Refresh when popup opens
  useEffect(() => {
    if (open) {
      void fetchSnapshot();
    }
  }, [open, fetchSnapshot]);

  // Lock body scroll while popup is open
  useEffect(() => {
    if (!open || typeof document === "undefined") return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);

  const activeTier = useMemo(() => {
    if (!data || data.tiers.length === 0) return null;
    return data.tiers.find((t) => t.id === activeTierId) ?? data.tiers[0];
  }, [data, activeTierId]);

  const tierProducts = useMemo(() => {
    if (!data || !activeTier) return [];
    const count = Math.max(1, activeTier.minProducts);
    return data.dailyProducts.slice(0, Math.min(count, data.dailyProducts.length));
  }, [data, activeTier]);

  const handleOpen = () => {
    setMissedNotice(null);
    setSavedNotice(null);
    setStep("calendar");
    setFlippedIndex(null);
    setOpen(true);
  };

  const handleDayTap = (dayObj: CalendarDay) => {
    setMissedNotice(null);
    setSavedNotice(null);

    if (dayObj.status === "missed") {
      const timeLabel = new Date().toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      });
      const monthName =
        MONTH_NAMES[(data?.calendar.month ?? 1) - 1] ?? "";
      setMissedNotice(
        `You lost this day — ${dayObj.dayName}, ${monthName} ${dayObj.day}, ${data?.calendar.year} (${timeLabel}). Past dates are closed.`,
      );
      return;
    }

    if (dayObj.status === "locked") {
      setMissedNotice(
        `${dayObj.dayName} (Day ${dayObj.day}) is locked until that date arrives.`,
      );
      return;
    }

    if (dayObj.status === "claimed" && dayObj.claim) {
      const matched =
        data?.cards.find((c) => c.id === dayObj.claim?.cardId) ??
        data?.cards[0] ??
        null;
      if (matched) {
        setRevealedCard(matched);
        setStep("detail");
      }
      return;
    }

    // Today's unclaimed date -> open 4 Mystery Cards reveal!
    setFlippedIndex(null);
    setRevealedCard(null);
    setStep("cards");
  };

  const handlePickMysteryCard = async (cardIdx: number) => {
    if (claiming || flippedIndex !== null || !data) return;
    setClaiming(true);
    setFlippedIndex(cardIdx);
    setMissedNotice(null);

    try {
      const res = await fetch("/api/lucky-draw", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ day: data.calendar.today }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        data?: {
          card?: CardConfig;
          alreadyClaimed?: boolean;
          requiresSignIn?: boolean;
          savedToAccount?: boolean;
          missed?: boolean;
          message?: string;
        };
        error?: string;
      };

      if (!res.ok || !json.data?.card) {
        setMissedNotice(json.error || "Unable to open card right now. Please try again.");
        setFlippedIndex(null);
        return;
      }

      const won = json.data.card;
      setRevealedCard(won);
      if (json.data.requiresSignIn) {
        setSavedNotice("Sign in to save your daily claim history and collect post-checkout Lucky Draw tokens.");
      } else if (json.data.alreadyClaimed) {
        setSavedNotice("You already claimed today's card — showing your saved result.");
      } else {
        setSavedNotice("Saved to your account history with today's date!");
      }

      // Brief flip animation pause before transitioning to full card details
      window.setTimeout(() => {
        setStep("detail");
        void fetchSnapshot();
      }, 650);
    } catch {
      setMissedNotice("Network error while opening your card. Please try again.");
      setFlippedIndex(null);
    } finally {
      setClaiming(false);
    }
  };

  // Hide completely if admin disabled Lucky Draw
  if (loaded && data && !data.enabled) {
    return null;
  }

  const monthTitle = data
    ? `${MONTH_NAMES[data.calendar.month - 1] ?? ""} ${data.calendar.year}`
    : "Monthly Lucky Draw";

  const posterSrc = `/assets/advent/gift-${isDark ? "dark" : "light"}.webp`;

  return (
    <>
      {/* Floating Glowing Gift Box — Right side directly above Bottom Navigation Bar on all pages */}
      <div
        className={cn(
          "fixed right-3 z-40 transition-[bottom,transform] duration-300 ease-out sm:right-5",
          "bottom-[calc(var(--storify-bottom-nav-offset,0px)+0.85rem)] xl:bottom-6",
        )}
      >
        <button
          type="button"
          onClick={handleOpen}
          aria-label={`Open ${brandName} Monthly Lucky Draw & Daily Gift`}
          className="group relative flex h-14 w-14 cursor-pointer items-center justify-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 sm:h-16 sm:w-16"
        >
          {/* Multi-layer ambient glow behind the gift box */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -inset-2 rounded-full bg-linear-to-tr from-violet-500/55 via-fuchsia-500/45 to-amber-400/55 opacity-85 blur-xl transition-all duration-300 group-hover:scale-115 group-hover:opacity-100 animate-pulse"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -inset-0.5 rounded-full bg-linear-to-tr from-violet-500/40 via-pink-500/35 to-amber-300/45 blur-md"
          />

          {/* Main floating orb + 3D gift visual */}
          <span className="relative flex h-full w-full items-center justify-center overflow-hidden rounded-full border border-white/30 bg-background/85 shadow-[0_10px_28px_-6px_rgba(139,92,246,0.65)] backdrop-blur-md transition-transform duration-200 group-hover:scale-105 group-active:scale-95 dark:border-white/20 dark:bg-zinc-900/90">
            {!imgFailed ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={posterSrc}
                alt="Daily Gift"
                onError={() => setImgFailed(true)}
                className="h-12 w-12 object-contain drop-shadow-[0_4px_10px_rgba(139,92,246,0.45)] transition-transform duration-300 group-hover:rotate-6 sm:h-14 sm:w-14"
                draggable={false}
              />
            ) : (
              <Gift className="h-7 w-7 text-violet-500 dark:text-violet-400" />
            )}
          </span>

          {/* Unclaimed today badge dot */}
          {data && !data.claimedToday ? (
            <span className="absolute -right-0.5 -top-0.5 flex h-4 w-4 items-center justify-center">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-amber-400 opacity-75" />
              <span className="relative inline-flex h-3 w-3 rounded-full border-2 border-background bg-amber-500" />
            </span>
          ) : null}
        </button>
      </div>

      {/* Mobile-Friendly Monthly Lucky Draw & Daily Gift Popup */}
      <AnimatePresence>
        {open ? (
          <motion.div
            key="lucky-draw-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-0 backdrop-blur-sm sm:items-center sm:p-4"
            onClick={() => setOpen(false)}
          >
            <motion.div
              key="lucky-draw-sheet"
              initial={{ opacity: 0, y: 36, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 28, scale: 0.97 }}
              transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
              onClick={(e) => e.stopPropagation()}
              className="relative flex max-h-[92dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl border border-border/60 bg-background/95 shadow-2xl backdrop-blur-xl sm:rounded-3xl"
            >
              {/* Top Glow Header */}
              <div className="relative flex items-center justify-between gap-3 border-b border-border/50 bg-linear-to-r from-violet-600/15 via-fuchsia-500/10 to-amber-500/15 px-4 py-3.5 sm:px-5">
                <div className="flex min-w-0 items-center gap-2.5">
                  {step !== "calendar" ? (
                    <button
                      type="button"
                      onClick={() => setStep("calendar")}
                      className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-border/60 bg-background/80 text-foreground transition-colors hover:bg-muted"
                      aria-label="Back to calendar"
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </button>
                  ) : (
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-2xl bg-linear-to-br from-violet-600 to-fuchsia-600 text-white shadow-md">
                      <Gift className="h-5 w-5" />
                    </span>
                  )}
                  <div className="min-w-0">
                    <h2 className="truncate text-base font-bold tracking-tight text-foreground sm:text-lg">
                      {data?.monthlyDrawTitle || "Monthly Mega Lucky Draw"}
                    </h2>
                    <p className="truncate text-xs text-muted-foreground">
                      {monthTitle} · {data?.calendar.dayName || "Daily Rewards"}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Close popup"
                  className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-border/60 bg-background/80 text-muted-foreground transition-colors hover:text-foreground"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {/* Scrollable Body */}
              <div className="flex-1 overflow-y-auto px-4 py-4 sm:px-5">
                {!data ? (
                  <div className="flex flex-col items-center justify-center py-12 text-center">
                    <Sparkles className="h-8 w-8 animate-spin text-violet-500" />
                    <p className="mt-3 text-sm text-muted-foreground">
                      Loading monthly calendar...
                    </p>
                  </div>
                ) : step === "calendar" ? (
                  /* ================= STEP 1: MONTHLY CALENDAR ================= */
                  <div className="space-y-4">
                    {/* Monthly Draw Info Pill */}
                    <div className="rounded-2xl border border-violet-500/20 bg-linear-to-br from-violet-500/10 via-fuchsia-500/5 to-amber-500/10 p-3.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="space-y-1">
                          <span className="inline-flex items-center gap-1 rounded-full bg-violet-600/15 px-2.5 py-0.5 text-[11px] font-semibold text-violet-700 dark:text-violet-300">
                            <Trophy className="h-3 w-3" />
                            Draw on Day {data.drawDayOfMonth} of Every Month
                          </span>
                          <p className="text-xs leading-relaxed text-muted-foreground">
                            {data.monthlyPrizeSummary}
                          </p>
                        </div>
                      </div>
                    </div>

                    {/* Missed Day Alert Banner */}
                    {missedNotice ? (
                      <div className="flex items-start gap-2.5 rounded-2xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs font-medium text-rose-700 dark:text-rose-300">
                        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                        <span>{missedNotice}</span>
                      </div>
                    ) : null}

                    {/* Calendar Grid */}
                    <div>
                      <div className="mb-2.5 flex items-center justify-between">
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-foreground">
                          <CalendarDays className="h-3.5 w-3.5 text-violet-500" />
                          Tap Today (Day {data.calendar.today}) to Reveal Your Card
                        </span>
                        <span className="text-[11px] text-muted-foreground">
                          1 Claim / Day
                        </span>
                      </div>

                      <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
                        {data.calendar.days.map((d) => {
                          const isToday = d.status === "today";
                          const isClaimed = d.status === "claimed";
                          const isMissed = d.status === "missed";
                          const isLocked = d.status === "locked";

                          return (
                            <button
                              key={d.dateKey}
                              type="button"
                              onClick={() => handleDayTap(d)}
                              className={cn(
                                "relative flex aspect-square flex-col items-center justify-center rounded-xl border text-xs font-bold transition-all active:scale-95",
                                isToday &&
                                  "border-violet-500 bg-linear-to-br from-violet-600 to-fuchsia-600 text-white shadow-[0_6px_18px_-4px_rgba(139,92,246,0.75)] ring-2 ring-violet-400/50",
                                isClaimed &&
                                  "border-emerald-500/40 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
                                isMissed &&
                                  "border-border/40 bg-muted/40 text-muted-foreground/55 line-through opacity-75 hover:opacity-100",
                                isLocked &&
                                  "border-border/35 bg-card/50 text-muted-foreground/60",
                              )}
                            >
                              <span>{d.day}</span>
                              {isClaimed ? (
                                <CheckCircle2 className="mt-0.5 h-3 w-3 text-emerald-500" />
                              ) : isLocked ? (
                                <Lock className="mt-0.5 h-2.5 w-2.5 opacity-55" />
                              ) : isToday ? (
                                <Sparkles className="mt-0.5 h-3 w-3 animate-pulse" />
                              ) : null}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Quick CTA for Today */}
                    {!data.claimedToday ? (
                      <button
                        type="button"
                        onClick={() => {
                          const todayObj = data.calendar.days.find(
                            (x) => x.day === data.calendar.today,
                          );
                          if (todayObj) handleDayTap(todayObj);
                        }}
                        className="flex w-full items-center justify-center gap-2 rounded-2xl bg-linear-to-r from-violet-600 via-fuchsia-600 to-amber-500 px-4 py-3 text-sm font-bold text-white shadow-lg transition-transform hover:brightness-105 active:scale-[0.99]"
                      >
                        <Sparkles className="h-4 w-4" />
                        Open Today&apos;s Gift Cards ({data.calendar.dayName})
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          const todayObj = data.calendar.days.find(
                            (x) => x.day === data.calendar.today,
                          );
                          if (todayObj) handleDayTap(todayObj);
                        }}
                        className="flex w-full items-center justify-center gap-2 rounded-2xl border border-emerald-500/35 bg-emerald-500/12 px-4 py-2.5 text-sm font-semibold text-emerald-700 dark:text-emerald-300"
                      >
                        <CheckCircle2 className="h-4 w-4" />
                        Today Claimed — View My Revealed Card
                      </button>
                    )}

                    {/* Account Tokens & History Shortcut */}
                    <Link
                      href="/account/lucky-draw"
                      onClick={() => setOpen(false)}
                      className="flex items-center justify-between rounded-2xl border border-border/60 bg-card/70 px-4 py-3 text-xs font-semibold text-foreground transition-colors hover:bg-muted/60"
                    >
                      <span className="flex items-center gap-2">
                        <Ticket className="h-4 w-4 text-amber-500" />
                        <span>
                          My Tokens &amp; Claim History
                          {data.tokenSummary.pendingSubmission > 0
                            ? ` (${data.tokenSummary.pendingSubmission} ready to submit!)`
                            : ""}
                        </span>
                      </span>
                      <ArrowRight className="h-4 w-4 text-muted-foreground" />
                    </Link>
                  </div>
                ) : step === "cards" ? (
                  /* ================= STEP 2: 4 MYSTERY CARDS (CARD FLIP EFFECT) ================= */
                  <div className="space-y-4">
                    <div className="text-center">
                      <span className="inline-flex items-center gap-1 rounded-full bg-violet-500/15 px-3 py-1 text-xs font-semibold text-violet-700 dark:text-violet-300">
                        <Sparkles className="h-3.5 w-3.5" />
                        Pick 1 of the 4 Mystery Cards
                      </span>
                      <p className="mt-1.5 text-xs text-muted-foreground">
                        Tap any card below to flip &amp; reveal today&apos;s reward. You get 1 pick per day!
                      </p>
                    </div>

                    {missedNotice ? (
                      <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-700 dark:text-rose-300">
                        {missedNotice}
                      </div>
                    ) : null}

                    <div className="grid grid-cols-2 gap-3">
                      {[0, 1, 2, 3].map((idx) => {
                        const isPicked = flippedIndex === idx;
                        const gradients = [
                          "from-violet-600 via-purple-600 to-indigo-700",
                          "from-fuchsia-600 via-pink-600 to-rose-600",
                          "from-amber-500 via-orange-500 to-rose-500",
                          "from-emerald-500 via-teal-600 to-cyan-600",
                        ];
                        return (
                          <motion.button
                            key={idx}
                            type="button"
                            disabled={claiming}
                            onClick={() => void handlePickMysteryCard(idx)}
                            animate={
                              isPicked
                                ? { rotateY: 180, scale: 1.03 }
                                : { rotateY: 0, scale: 1 }
                            }
                            transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
                            className={cn(
                              "relative flex aspect-[4/5] flex-col items-center justify-center overflow-hidden rounded-2xl border border-white/20 bg-linear-to-br p-4 text-center text-white shadow-lg transition-transform hover:scale-[1.02] active:scale-95",
                              gradients[idx],
                              flippedIndex !== null && !isPicked && "opacity-45",
                            )}
                          >
                            <span
                              aria-hidden="true"
                              className="pointer-events-none absolute -right-6 -top-6 h-20 w-20 rounded-full bg-white/15 blur-xl"
                            />
                            <div className="grid h-12 w-12 place-items-center rounded-2xl bg-white/15 backdrop-blur-sm">
                              <Gift className="h-6 w-6" />
                            </div>
                            <span className="mt-3 text-sm font-bold tracking-tight">
                              Mystery Card #{idx + 1}
                            </span>
                            <span className="mt-1 text-[11px] text-white/80">
                              {isPicked ? "Revealing..." : "Tap to Flip"}
                            </span>
                          </motion.button>
                        );
                      })}
                    </div>
                  </div>
                ) : (
                  /* ================= STEP 3: FULL CARD DETAILS POPUP ================= */
                  <div className="space-y-4">
                    {savedNotice ? (
                      <div className="flex items-start gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-2.5 text-xs font-medium text-emerald-700 dark:text-emerald-300">
                        <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                        <span>{savedNotice}</span>
                      </div>
                    ) : null}

                    {revealedCard ? (
                      <>
                        {/* Card Hero Header */}
                        <div className="rounded-2xl border border-border/60 bg-linear-to-br from-violet-500/12 via-fuchsia-500/8 to-amber-500/12 p-4">
                          <div className="flex items-center gap-2">
                            <span className="inline-flex items-center gap-1 rounded-full bg-background/80 px-2.5 py-0.5 text-[11px] font-bold text-foreground shadow-xs">
                              {revealedCard.id === "guide" ? (
                                <BookOpen className="h-3 w-3 text-blue-500" />
                              ) : revealedCard.id === "lucky_draw" ? (
                                <Trophy className="h-3 w-3 text-amber-500" />
                              ) : revealedCard.id === "affiliate" ? (
                                <Handshake className="h-3 w-3 text-emerald-500" />
                              ) : (
                                <Sparkles className="h-3 w-3 text-muted-foreground" />
                              )}
                              {revealedCard.badge || "Daily Reveal"}
                            </span>
                          </div>
                          <h3 className="mt-2 text-lg font-bold tracking-tight text-foreground">
                            {revealedCard.title}
                          </h3>
                          {revealedCard.subtitle ? (
                            <p className="mt-0.5 text-xs font-medium text-muted-foreground">
                              {revealedCard.subtitle}
                            </p>
                          ) : null}
                          <p className="mt-2.5 text-xs leading-relaxed text-foreground/85 sm:text-sm">
                            {revealedCard.details}
                          </p>
                        </div>

                        {/* CARD 1: PLATFORM GUIDE FULL DETAILS */}
                        {revealedCard.id === "guide" ? (
                          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                            <div className="rounded-2xl border border-border/50 bg-card/70 p-3">
                              <div className="flex items-center gap-2 text-xs font-bold text-foreground">
                                <ShoppingBag className="h-4 w-4 text-violet-500" />
                                Multi-Vendor Marketplace
                              </div>
                              <p className="mt-1 text-xs text-muted-foreground">
                                Shop thousands of verified products directly from trusted independent stores in one cart.
                              </p>
                            </div>
                            <div className="rounded-2xl border border-border/50 bg-card/70 p-3">
                              <div className="flex items-center gap-2 text-xs font-bold text-foreground">
                                <ShieldCheck className="h-4 w-4 text-emerald-500" />
                                Buyer Protection &amp; Easy Returns
                              </div>
                              <p className="mt-1 text-xs text-muted-foreground">
                                Every checkout is protected with order tracking, verified store badges, and simple support.
                              </p>
                            </div>
                            <div className="rounded-2xl border border-border/50 bg-card/70 p-3 sm:col-span-2">
                              <div className="flex items-center gap-2 text-xs font-bold text-foreground">
                                <Award className="h-4 w-4 text-amber-500" />
                                Daily Gifts, Tokens &amp; Affiliate Earnings
                              </div>
                              <p className="mt-1 text-xs text-muted-foreground">
                                Check in daily to unlock Lucky Draw shopping tiers, earn tokens on qualifying checkouts, or join our Affiliate Program to earn commissions.
                              </p>
                            </div>
                          </div>
                        ) : null}

                        {/* CARD 2: LUCKY DRAW SYSTEM — 3 TIER OPTIONS + DAILY RANDOM PRODUCTS */}
                        {revealedCard.id === "lucky_draw" ? (
                          <div className="space-y-3.5">
                            {data.giftBoxTotalBillDiscountEnabled &&
                            data.giftBoxDiscountPercent > 0 ? (
                              <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs font-semibold text-amber-700 dark:text-amber-300">
                                Bonus: {data.giftBoxDiscountPercent}% Gift Box offer active on qualifying bills!
                              </div>
                            ) : null}

                            {/* Tier Selector Tabs (10k / 20k / 50k or custom admin tiers) */}
                            <div>
                              <p className="mb-2 text-xs font-semibold text-foreground">
                                Choose a Shopping Tier (1 Token per Qualifying Checkout):
                              </p>
                              <div className="flex flex-wrap gap-2">
                                {data.tiers.map((tier) => {
                                  const selected = activeTier?.id === tier.id;
                                  return (
                                    <button
                                      key={tier.id}
                                      type="button"
                                      onClick={() => setActiveTierId(tier.id)}
                                      className={cn(
                                        "flex-1 min-w-[96px] rounded-2xl border px-3 py-2 text-left transition-all",
                                        selected
                                          ? "border-violet-500 bg-violet-500/12 shadow-xs"
                                          : "border-border/50 bg-card/60 hover:bg-muted/60",
                                      )}
                                    >
                                      <div className="flex items-center gap-1.5">
                                        <span
                                          className="h-2.5 w-2.5 shrink-0 rounded-full"
                                          style={{ backgroundColor: tier.badgeColor }}
                                        />
                                        <span className="truncate text-xs font-bold text-foreground">
                                          {tier.name}
                                        </span>
                                      </div>
                                      <p className="mt-0.5 text-[11px] font-medium text-muted-foreground">
                                        {tier.minProducts}+ items · {formatPrice(tier.minOrderAmount)}
                                      </p>
                                    </button>
                                  );
                                })}
                              </div>
                            </div>

                            {activeTier ? (
                              <div className="rounded-2xl border border-border/50 bg-card/70 p-3">
                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-xs font-bold text-foreground">
                                    {activeTier.name} Requirements
                                  </span>
                                  <span
                                    className="rounded-full px-2 py-0.5 text-[10px] font-bold text-white"
                                    style={{ backgroundColor: activeTier.badgeColor }}
                                  >
                                    {activeTier.drawWeight}x Draw Power
                                  </span>
                                </div>
                                <p className="mt-1 text-xs text-muted-foreground">
                                  {activeTier.description}
                                </p>

                                {/* Daily Random Featured Products */}
                                {tierProducts.length > 0 ? (
                                  <div className="mt-3">
                                    <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                                      Today&apos;s Daily Random Picks ({tierProducts.length} products)
                                    </p>
                                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                                      {tierProducts.map((prod) => (
                                        <Link
                                          key={prod.id}
                                          href={`/${locale}/products/${prod.slug}`}
                                          onClick={() => setOpen(false)}
                                          className="group flex flex-col overflow-hidden rounded-xl border border-border/50 bg-background/80 p-1.5 transition-all hover:border-violet-500/50 hover:shadow-sm"
                                        >
                                          <div className="relative aspect-square w-full overflow-hidden rounded-lg bg-muted">
                                            {prod.image ? (
                                              <AppImage
                                                src={prod.image}
                                                alt={prod.name}
                                                fill
                                                sizes="120px"
                                                className="object-cover transition-transform duration-300 group-hover:scale-105"
                                              />
                                            ) : (
                                              <div className="grid h-full w-full place-items-center">
                                                <ShoppingBag className="h-5 w-5 text-muted-foreground/40" />
                                              </div>
                                            )}
                                          </div>
                                          <span className="mt-1.5 line-clamp-1 text-[11px] font-semibold text-foreground">
                                            {prod.name}
                                          </span>
                                          <span className="text-[11px] font-bold text-violet-600 dark:text-violet-400">
                                            {formatPrice(prod.price)}
                                          </span>
                                        </Link>
                                      ))}
                                    </div>
                                  </div>
                                ) : null}
                              </div>
                            ) : null}

                            <div className="rounded-xl border border-border/50 bg-muted/40 p-3 text-xs text-muted-foreground">
                              <strong className="text-foreground">How to enter:</strong>{" "}
                              Complete a qualifying checkout to earn 1 Token automatically. Then open{" "}
                              <strong className="text-foreground">Account → Lucky Draw</strong> to submit your token into this month&apos;s draw. More submitted tokens = higher winning chances!
                            </div>
                          </div>
                        ) : null}

                        {/* CARD 3: JOIN AFFILIATE PROGRAM FULL DETAILS */}
                        {revealedCard.id === "affiliate" ? (
                          <div className="space-y-2.5">
                            <div className="rounded-2xl border border-emerald-500/25 bg-emerald-500/8 p-3.5 text-xs space-y-2">
                              <p className="font-bold text-emerald-700 dark:text-emerald-300">
                                Why Join the {brandName} Affiliate Program?
                              </p>
                              <ul className="space-y-1.5 text-muted-foreground">
                                <li className="flex items-center gap-2">
                                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-500" />
                                  Free to join with instant referral links for any product
                                </li>
                                <li className="flex items-center gap-2">
                                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-500" />
                                  Real-time clicks, conversions &amp; commission dashboard
                                </li>
                                <li className="flex items-center gap-2">
                                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-500" />
                                  Direct payouts straight to your preferred payment method
                                </li>
                              </ul>
                            </div>
                          </div>
                        ) : null}

                        {/* Bottom Action CTA */}
                        <div className="flex flex-col gap-2 pt-1 sm:flex-row">
                          {revealedCard.ctaHref ? (
                            <Link
                              href={revealedCard.ctaHref}
                              onClick={() => setOpen(false)}
                              className="flex flex-1 items-center justify-center gap-2 rounded-2xl bg-foreground px-4 py-2.5 text-xs font-bold text-background transition-opacity hover:opacity-90 sm:text-sm"
                            >
                              <span>{revealedCard.ctaLabel || "Explore Now"}</span>
                              <ArrowRight className="h-4 w-4" />
                            </Link>
                          ) : null}
                          <button
                            type="button"
                            onClick={() => setStep("calendar")}
                            className="rounded-2xl border border-border/60 bg-card px-4 py-2.5 text-xs font-semibold text-foreground hover:bg-muted sm:text-sm"
                          >
                            Back to Calendar
                          </button>
                        </div>
                      </>
                    ) : null}
                  </div>
                )}
              </div>
            </motion.div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </>
  );
}
