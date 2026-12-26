"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  Check,
  Coins,
  Gift,
  Lock,
  Sparkles,
  X,
  ArrowUpRight,
} from "lucide-react";
import Link from "@/components/language/link";
import { AppImage } from "@/components/ui/app-image";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useCurrency } from "@/providers/currency-provider";
import { useAppSettings } from "@/providers/app-settings-provider";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

interface DailyProduct {
  id: string;
  name: string;
  slug: string;
  price: number;
  comparePrice?: number;
  image: string;
}

interface CalendarDay {
  day: number;
  points: number;
  unlocked: boolean;
  claimed: boolean;
  product: DailyProduct | null;
}

interface CalendarData {
  year: number;
  month: number;
  today: number;
  daysInMonth: number;
  isAuthenticated: boolean;
  days: CalendarDay[];
}

interface ClaimResult {
  day: number;
  points: number;
  pointsCredited: number;
  alreadyClaimed: boolean;
  requiresSignIn: boolean;
  product: DailyProduct | null;
}

const LOCAL_CLAIMED_PREFIX = "storify-advent-claimed-v1:";

const CONFETTI_PARTICLES = [
  { x: -64, y: -52, color: "#f59e0b", rotate: -35, size: 7 },
  { x: -38, y: -74, color: "#ec4899", rotate: 24, size: 6 },
  { x: 0, y: -82, color: "#10b981", rotate: 12, size: 8 },
  { x: 42, y: -72, color: "#3b82f6", rotate: -22, size: 6 },
  { x: 68, y: -48, color: "#a855f7", rotate: 45, size: 7 },
  { x: -56, y: -18, color: "#fbbf24", rotate: 60, size: 5 },
  { x: 58, y: -16, color: "#f43f5e", rotate: -50, size: 5 },
  { x: -20, y: -62, color: "#38bdf8", rotate: 18, size: 5 },
  { x: 24, y: -60, color: "#34d399", rotate: -18, size: 5 },
];

function getMonthLabel(year: number, month: number): string {
  try {
    return new Intl.DateTimeFormat("en-US", {
      month: "long",
      year: "numeric",
    }).format(new Date(Date.UTC(year, month - 1, 1)));
  } catch {
    return `${year}-${month}`;
  }
}

function readLocalClaimedDays(year: number, month: number): number[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(
      `${LOCAL_CLAIMED_PREFIX}${year}-${month}`,
    );
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed)
      ? parsed.filter((n): n is number => typeof n === "number")
      : [];
  } catch {
    return [];
  }
}

function saveLocalClaimedDay(year: number, month: number, day: number): void {
  if (typeof window === "undefined") return;
  try {
    const existing = readLocalClaimedDays(year, month);
    if (!existing.includes(day)) {
      window.localStorage.setItem(
        `${LOCAL_CLAIMED_PREFIX}${year}-${month}`,
        JSON.stringify([...existing, day]),
      );
    }
  } catch {
    // Ignore storage quota errors
  }
}

/**
 * React Bits Advent Gift Box Animation & Daily Reward Modal (Storify v3.3.4)
 *
 * Placed on the product page pinned to the right of the Reviews stars / above
 * the Pricing row. Opening lets shoppers pick any unlocked calendar date to
 * unwrap the animated gift box for a Daily New Product reveal + Daily Free Points.
 */
export function AdventGiftBox({
  locale,
  className,
}: {
  locale: string;
  className?: string;
}) {
  const { formatPrice } = useCurrency();
  const { storeName } = useAppSettings();
  const [open, setOpen] = useState(false);
  const [calendar, setCalendar] = useState<CalendarData | null>(null);
  const [loading, setLoading] = useState(false);
  const [localClaimed, setLocalClaimed] = useState<number[]>([]);
  const [unwrappingDay, setUnwrappingDay] = useState<number | null>(null);
  const [revealed, setRevealed] = useState<ClaimResult | null>(null);
  const [hasUnopenedToday, setHasUnopenedToday] = useState(true);

  const loadCalendar = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/advent/daily-gift", {
        credentials: "same-origin",
      });
      const json = await res.json().catch(() => null);
      if (res.ok && json?.success && json.data) {
        const data = json.data as CalendarData;
        setCalendar(data);
        const local = readLocalClaimedDays(data.year, data.month);
        setLocalClaimed(local);
        const todayEntry = data.days.find((d) => d.day === data.today);
        const openedToday = Boolean(
          todayEntry?.claimed || local.includes(data.today),
        );
        setHasUnopenedToday(!openedToday);
      }
    } catch {
      // Fail quietly so product page stays uninterrupted
    } finally {
      setLoading(false);
    }
  }, []);

  // Check local state on mount so the pulsing dot reflects today's status immediately
  useEffect(() => {
    const now = new Date();
    const local = readLocalClaimedDays(now.getUTCFullYear(), now.getUTCMonth() + 1);
    setLocalClaimed(local);
    if (local.includes(now.getUTCDate())) {
      setHasUnopenedToday(false);
    }
  }, []);

  useEffect(() => {
    if (open && !calendar) {
      void loadCalendar();
    }
  }, [open, calendar, loadCalendar]);

  const handleOpenDay = useCallback(
    async (dayItem: CalendarDay) => {
      if (!calendar) return;
      if (!dayItem.unlocked) {
        toast.info(`Day ${dayItem.day} unlocks on ${getMonthLabel(calendar.year, calendar.month).split(" ")[0]} ${dayItem.day}!`);
        return;
      }

      setRevealed(null);
      setUnwrappingDay(dayItem.day);

      try {
        const [res] = await Promise.all([
          fetch("/api/advent/daily-gift", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            credentials: "same-origin",
            body: JSON.stringify({ day: dayItem.day }),
          }),
          // Allow the box shake + lid-pop animation to play smoothly
          new Promise((resolve) => window.setTimeout(resolve, 750)),
        ]);

        const json = await res.json().catch(() => null);
        if (res.ok && json?.success && json.data) {
          const result = json.data as ClaimResult;
          setRevealed(result);
          saveLocalClaimedDay(calendar.year, calendar.month, dayItem.day);
          setLocalClaimed((prev) =>
            prev.includes(dayItem.day) ? prev : [...prev, dayItem.day],
          );
          if (dayItem.day === calendar.today) {
            setHasUnopenedToday(false);
          }
          setCalendar((prev) =>
            prev
              ? {
                  ...prev,
                  days: prev.days.map((d) =>
                    d.day === dayItem.day ? { ...d, claimed: true } : d,
                  ),
                }
              : prev,
          );

          if (result.pointsCredited > 0) {
            toast.success(`+${result.pointsCredited} free points added to your account!`);
          }
        } else {
          toast.error(json?.error || "Could not open this gift right now.");
        }
      } catch {
        toast.error("Could not open this gift right now.");
      } finally {
        setUnwrappingDay(null);
      }
    },
    [calendar],
  );

  const unlockedCount = useMemo(
    () => calendar?.days.filter((d) => d.unlocked).length ?? 0,
    [calendar],
  );

  return (
    <>
      {/* Pinned React Bits Animated Advent Gift Box Trigger */}
      <motion.button
        type="button"
        onClick={() => setOpen(true)}
        whileHover={{ scale: 1.07 }}
        whileTap={{ scale: 0.94 }}
        aria-label="Open Daily Advent Gift Box"
        className={cn(
          "group relative inline-flex items-center gap-1.5 rounded-full border border-amber-400/40 bg-linear-to-r from-amber-500/15 via-rose-500/15 to-purple-500/15 px-2.5 py-1 text-xs font-semibold text-foreground shadow-sm backdrop-blur-md transition-shadow hover:shadow-[0_0_20px_rgba(245,158,11,0.35)] dark:border-amber-400/30 dark:from-amber-500/20 dark:via-rose-500/20 dark:to-purple-500/20",
          className,
        )}
      >
        {/* Animated 3D-feel Gift Box with wiggling lid */}
        <motion.span
          className="relative inline-flex h-5 w-5 items-center justify-center"
          animate={
            hasUnopenedToday
              ? {
                  rotate: [0, -10, 10, -7, 7, 0],
                  y: [0, -2, 0, -1.5, 0],
                }
              : undefined
          }
          transition={{
            duration: 1.9,
            repeat: Infinity,
            repeatDelay: 2.2,
            ease: "easeInOut",
          }}
        >
          <Gift className="h-4 w-4 text-amber-500 drop-shadow-[0_0_6px_rgba(245,158,11,0.55)] dark:text-amber-400" />
        </motion.span>
        <span className="whitespace-nowrap bg-linear-to-r from-amber-600 via-rose-500 to-purple-600 bg-clip-text font-bold text-transparent dark:from-amber-300 dark:via-rose-300 dark:to-purple-300">
          Daily Gift
        </span>
        {hasUnopenedToday ? (
          <span className="relative flex h-2 w-2">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-amber-400 opacity-80" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-amber-500" />
          </span>
        ) : null}
      </motion.button>

      {/* React Bits Advent Calendar & Gift Unwrap Modal */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[88dvh] max-w-lg overflow-y-auto rounded-3xl border border-border/60 bg-background/95 p-0 shadow-2xl backdrop-blur-2xl dark:border-white/15 dark:bg-[#0d0e12]/95">
          {/* Header */}
          <div className="relative overflow-hidden border-b border-border/50 bg-linear-to-r from-amber-500/10 via-rose-500/10 to-purple-500/10 px-5 pb-4 pt-5">
            <DialogHeader className="text-left">
              <div className="flex items-center gap-2">
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-linear-to-br from-amber-500 to-rose-500 text-white shadow-md">
                  <Gift className="h-4 w-4" />
                </span>
                <div>
                  <DialogTitle className="text-base font-bold tracking-tight text-foreground sm:text-lg">
                    {storeName || "Storify"} Daily Advent Gifts
                  </DialogTitle>
                  <DialogDescription className="text-xs text-muted-foreground">
                    {calendar
                      ? `${getMonthLabel(calendar.year, calendar.month)} · ${unlockedCount} of ${calendar.daysInMonth} gifts unlocked`
                      : "Pick a date to unwrap daily free points & new products"}
                  </DialogDescription>
                </div>
              </div>
            </DialogHeader>
          </div>

          <div className="p-5">
            {/* Active Unwrap Animation Stage or Revealed Reward Card */}
            <AnimatePresence mode="wait">
              {unwrappingDay !== null ? (
                <motion.div
                  key="unwrapping"
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.92 }}
                  className="mb-5 flex flex-col items-center justify-center rounded-2xl border border-amber-400/30 bg-linear-to-b from-amber-500/10 to-purple-500/10 px-4 py-8 text-center"
                >
                  <motion.div
                    animate={{
                      rotate: [0, -14, 14, -12, 12, 0],
                      scale: [1, 1.12, 0.96, 1.18, 1.25],
                    }}
                    transition={{ duration: 0.72, ease: "easeInOut" }}
                    className="relative flex h-16 w-16 items-center justify-center rounded-2xl bg-linear-to-br from-amber-400 via-rose-500 to-purple-600 text-white shadow-[0_0_32px_rgba(245,158,11,0.5)]"
                  >
                    <Gift className="h-8 w-8" />
                  </motion.div>
                  <p className="mt-3 text-sm font-bold text-foreground">
                    Opening Day {unwrappingDay} Gift...
                  </p>
                </motion.div>
              ) : revealed ? (
                <motion.div
                  key={`revealed-${revealed.day}`}
                  initial={{ opacity: 0, y: 14, scale: 0.94 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.95 }}
                  transition={{ type: "spring", stiffness: 320, damping: 24 }}
                  className="relative mb-5 overflow-hidden rounded-2xl border border-amber-400/40 bg-linear-to-br from-amber-500/12 via-card to-purple-500/12 p-4 shadow-lg"
                >
                  {/* Confetti burst particles */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute left-1/2 top-12"
                  >
                    {CONFETTI_PARTICLES.map((particle, idx) => (
                      <motion.span
                        key={idx}
                        initial={{ x: 0, y: 0, opacity: 1, scale: 0.4, rotate: 0 }}
                        animate={{
                          x: particle.x,
                          y: particle.y,
                          opacity: 0,
                          scale: 1.1,
                          rotate: particle.rotate,
                        }}
                        transition={{ duration: 0.85, ease: "easeOut" }}
                        style={{
                          backgroundColor: particle.color,
                          width: particle.size,
                          height: particle.size,
                        }}
                        className="absolute rounded-xs"
                      />
                    ))}
                  </div>

                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-amber-500/20 text-amber-500">
                        <Sparkles className="h-4 w-4" />
                      </span>
                      <div>
                        <p className="text-xs font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">
                          Day {revealed.day} Unlocked
                        </p>
                        <div className="mt-0.5 flex items-center gap-1.5 text-sm font-extrabold text-foreground">
                          <Coins className="h-4 w-4 text-amber-500" />
                          <span>+{revealed.points} Free Points</span>
                          {revealed.pointsCredited > 0 ? (
                            <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-600 dark:text-emerald-400">
                              Credited
                            </span>
                          ) : revealed.alreadyClaimed ? (
                            <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-semibold text-muted-foreground">
                              Claimed
                            </span>
                          ) : null}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setRevealed(null)}
                      aria-label="Close reward preview"
                      className="rounded-full p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>

                  {revealed.requiresSignIn ? (
                    <div className="mt-3 flex items-center justify-between gap-2 rounded-xl border border-border/60 bg-background/80 px-3 py-2 text-xs">
                      <span className="text-muted-foreground">
                        Sign in to claim your +{revealed.points} daily free points
                      </span>
                      <Button asChild size="sm" className="h-7 rounded-full px-3 text-xs">
                        <Link href={`/${locale}/login`}>Sign in</Link>
                      </Button>
                    </div>
                  ) : null}

                  {/* Daily New Product Spotlight */}
                  {revealed.product ? (
                    <div className="mt-3.5 flex items-center gap-3 rounded-xl border border-border/60 bg-background/85 p-2.5">
                      <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-lg bg-muted">
                        {revealed.product.image ? (
                          <AppImage
                            src={revealed.product.image}
                            alt={revealed.product.name}
                            fill
                            sizes="56px"
                            className="object-cover"
                          />
                        ) : (
                          <div className="grid h-full w-full place-items-center text-muted-foreground">
                            <Gift className="h-5 w-5" />
                          </div>
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-[10px] font-bold uppercase tracking-wider text-primary">
                          Daily New Product Pick
                        </p>
                        <p className="truncate text-xs font-semibold text-foreground sm:text-sm">
                          {revealed.product.name}
                        </p>
                        <p className="mt-0.5 text-xs font-bold text-foreground">
                          {formatPrice(revealed.product.price)}
                        </p>
                      </div>
                      <Button
                        asChild
                        size="sm"
                        variant="outline"
                        className="h-8 shrink-0 rounded-full px-3 text-xs"
                      >
                        <Link
                          href={`/products/${revealed.product.slug}`}
                          onClick={() => setOpen(false)}
                        >
                          View
                          <ArrowUpRight className="ml-1 h-3.5 w-3.5" />
                        </Link>
                      </Button>
                    </div>
                  ) : null}
                </motion.div>
              ) : null}
            </AnimatePresence>

            {/* React Bits Date Selection Grid */}
            {loading && !calendar ? (
              <div className="grid grid-cols-5 gap-2 sm:grid-cols-6">
                {Array.from({ length: 18 }).map((_, idx) => (
                  <div
                    key={idx}
                    className="h-16 animate-pulse rounded-2xl bg-muted/60"
                  />
                ))}
              </div>
            ) : calendar ? (
              <div className="grid grid-cols-5 gap-2 sm:grid-cols-6">
                {calendar.days.map((dayItem) => {
                  const isToday = dayItem.day === calendar.today;
                  const isClaimed =
                    dayItem.claimed || localClaimed.includes(dayItem.day);
                  const isSelected = revealed?.day === dayItem.day;

                  return (
                    <motion.button
                      key={dayItem.day}
                      type="button"
                      whileHover={dayItem.unlocked ? { y: -2, scale: 1.03 } : undefined}
                      whileTap={dayItem.unlocked ? { scale: 0.95 } : undefined}
                      onClick={() => void handleOpenDay(dayItem)}
                      className={cn(
                        "relative flex h-16 flex-col items-center justify-center rounded-2xl border text-center transition-all",
                        dayItem.unlocked
                          ? isToday
                            ? "border-amber-400 bg-linear-to-br from-amber-500/20 via-rose-500/15 to-purple-500/20 text-foreground shadow-[0_0_16px_rgba(245,158,11,0.28)]"
                            : isClaimed
                              ? "border-emerald-500/35 bg-emerald-500/10 text-foreground"
                              : "border-border/70 bg-card hover:border-amber-400/60 hover:bg-amber-500/8 text-foreground"
                          : "cursor-not-allowed border-border/40 bg-muted/35 text-muted-foreground/55",
                        isSelected && "ring-2 ring-amber-400 ring-offset-1 ring-offset-background",
                      )}
                    >
                      <span className="text-xs font-bold leading-none tabular-nums">
                        {dayItem.day}
                      </span>
                      <span className="mt-1.5">
                        {!dayItem.unlocked ? (
                          <Lock className="h-3.5 w-3.5 opacity-60" />
                        ) : isClaimed ? (
                          <Check className="h-3.5 w-3.5 text-emerald-500" />
                        ) : (
                          <Gift
                            className={cn(
                              "h-3.5 w-3.5",
                              isToday ? "text-amber-500" : "text-rose-500/80",
                            )}
                          />
                        )}
                      </span>
                      {isToday ? (
                        <span className="absolute -top-1.5 rounded-full bg-amber-500 px-1.5 py-[1px] text-[8px] font-extrabold uppercase tracking-wider text-black">
                          Today
                        </span>
                      ) : null}
                    </motion.button>
                  );
                })}
              </div>
            ) : null}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
