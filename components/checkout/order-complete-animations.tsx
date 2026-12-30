"use client";

import { useEffect, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { Check, CreditCard, Gift, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";

export interface OrderMilestoneRewardConfig {
  enabled: boolean;
  targetOrders: number;
  title: string;
  description: string;
}

/**
 * Animation 1: Radiant Congratulations + Animated Green Checkmark Badge (Storify v3.5.3).
 */
export function OrderConfirmedHeroAnimation({
  storeName,
}: {
  storeName: string;
}) {
  const reducedMotion = Boolean(useReducedMotion());
  const confetti = [
    { x: -64, y: -44, color: "#10b981", delay: 0.12, size: 7 },
    { x: 68, y: -38, color: "#f59e0b", delay: 0.16, size: 6 },
    { x: -52, y: 36, color: "#3b82f6", delay: 0.2, size: 6 },
    { x: 58, y: 32, color: "#ec4899", delay: 0.14, size: 7 },
    { x: 0, y: -68, color: "#14b8a6", delay: 0.1, size: 8 },
    { x: -78, y: 0, color: "#a855f7", delay: 0.22, size: 5 },
    { x: 76, y: -4, color: "#22c55e", delay: 0.18, size: 5 },
  ];

  return (
    <div className="relative flex flex-col items-center justify-center pt-2 pb-1">
      <div className="relative flex h-24 w-24 items-center justify-center">
        {/* Expanding emerald celebration ring */}
        {!reducedMotion ? (
          <motion.span
            aria-hidden="true"
            initial={{ scale: 0.65, opacity: 0.85 }}
            animate={{ scale: 1.55, opacity: 0 }}
            transition={{ duration: 1.15, ease: [0.16, 1, 0.3, 1] }}
            className="pointer-events-none absolute inset-0 rounded-full border-2 border-emerald-500/70"
          />
        ) : null}

        {/* Burst particles */}
        {!reducedMotion
          ? confetti.map((dot, idx) => (
              <motion.span
                key={idx}
                aria-hidden="true"
                initial={{ x: 0, y: 0, scale: 0, opacity: 0 }}
                animate={{
                  x: dot.x,
                  y: dot.y,
                  scale: [0, 1.2, 0],
                  opacity: [0, 1, 0],
                }}
                transition={{
                  duration: 0.95,
                  delay: dot.delay,
                  ease: [0.22, 1, 0.36, 1],
                }}
                style={{
                  width: dot.size,
                  height: dot.size,
                  backgroundColor: dot.color,
                }}
                className="pointer-events-none absolute rounded-full"
              />
            ))
          : null}

        {/* Main green checkmark medallion */}
        <motion.div
          initial={reducedMotion ? false : { scale: 0.4, rotate: -18, opacity: 0 }}
          animate={{ scale: 1, rotate: 0, opacity: 1 }}
          transition={{ type: "spring", stiffness: 320, damping: 18 }}
          className="relative z-10 flex h-20 w-20 items-center justify-center rounded-full bg-gradient-to-br from-emerald-400 via-emerald-500 to-teal-600 text-white shadow-[0_14px_34px_-10px_rgba(16,185,129,0.75)] ring-4 ring-emerald-500/20"
        >
          <svg
            viewBox="0 0 36 36"
            className="h-10 w-10"
            fill="none"
            aria-hidden="true"
          >
            <motion.path
              d="M9 18.5L15.2 24.7L27.5 11.8"
              stroke="currentColor"
              strokeWidth="3.6"
              strokeLinecap="round"
              strokeLinejoin="round"
              initial={reducedMotion ? false : { pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{ duration: 0.55, delay: 0.18, ease: [0.22, 1, 0.36, 1] }}
            />
          </svg>
        </motion.div>
      </div>

      <motion.div
        initial={reducedMotion ? false : { opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.28, duration: 0.35 }}
        className="mt-4 inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.14em] text-emerald-700 dark:text-emerald-300"
      >
        <Sparkles className="h-3.5 w-3.5 shrink-0" />
        <span>Congratulations · {storeName}</span>
      </motion.div>
    </div>
  );
}

/**
 * Animation 2: Cheeky Animated Milestone Checkboxes Card for Repeat Orders (Storify v3.5.3).
 * Encourages shoppers to come back and unlock their reward (e.g. Complete 5 orders to get a
 * free Store Credit Card for online payments), configurable from Admin → Settings → Orders.
 */
export function OrderMilestoneRewardCard({
  config,
  completedOrders,
  storeName,
}: {
  config: OrderMilestoneRewardConfig;
  completedOrders: number;
  storeName: string;
}) {
  const reducedMotion = Boolean(useReducedMotion());
  const target = Math.max(2, Math.min(10, Math.floor(config.targetOrders || 5)));
  const currentCount = Math.max(1, Math.min(target, completedOrders || 1));
  const remaining = Math.max(0, target - currentCount);
  const [revealedCount, setRevealedCount] = useState(reducedMotion ? currentCount : 0);

  useEffect(() => {
    if (reducedMotion) {
      setRevealedCount(currentCount);
      return;
    }
    setRevealedCount(0);
    const timers: number[] = [];
    for (let i = 1; i <= currentCount; i++) {
      timers.push(
        window.setTimeout(() => {
          setRevealedCount(i);
        }, 420 + i * 190),
      );
    }
    return () => {
      for (const id of timers) window.clearTimeout(id);
    };
  }, [currentCount, reducedMotion]);

  if (!config.enabled) return null;

  const formattedDescription = (config.description || "")
    .replace(/\{target\}/gi, String(target))
    .replace(/\{storeName\}/gi, storeName);

  const unlocked = remaining === 0;

  return (
    <motion.div
      initial={reducedMotion ? false : { opacity: 0, y: 14, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ delay: 0.36, duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
      className="relative overflow-hidden rounded-3xl border border-primary/25 bg-gradient-to-br from-background/95 via-primary/[0.04] to-emerald-500/[0.07] p-4 text-left shadow-sm backdrop-blur-md"
    >
      {/* Top Row: Title + Progress Pill */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-primary/12 text-primary ring-1 ring-primary/20">
            {unlocked ? (
              <Gift className="h-5 w-5" />
            ) : (
              <CreditCard className="h-5 w-5" />
            )}
          </div>
          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-primary">
              {config.title || "VIP Order Milestone"}
            </p>
            <p className="mt-0.5 text-sm font-bold leading-snug text-foreground">
              {formattedDescription ||
                `Complete ${target} orders to unlock a free ${storeName} Credit Card for online payments`}
            </p>
          </div>
        </div>
        <span className="shrink-0 rounded-full border border-emerald-500/30 bg-emerald-500/12 px-2.5 py-0.5 text-[11px] font-bold tabular-nums text-emerald-700 dark:text-emerald-300">
          {currentCount} / {target}
        </span>
      </div>

      {/* Animated Cheeky Checkboxes Track */}
      <div className="mt-4 flex items-center justify-between gap-2">
        {Array.from({ length: target }).map((_, idx) => {
          const orderNum = idx + 1;
          const isChecked = orderNum <= revealedCount;
          const isLatest = orderNum === currentCount && isChecked;
          const isFinalGift = orderNum === target;

          return (
            <div key={orderNum} className="flex flex-1 flex-col items-center gap-1.5">
              <motion.div
                initial={false}
                animate={
                  isChecked
                    ? {
                        scale: isLatest && !reducedMotion ? [0.75, 1.18, 0.96, 1] : 1,
                        rotate: isLatest && !reducedMotion ? [-8, 6, 0] : 0,
                      }
                    : { scale: 1, rotate: 0 }
                }
                transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                className={cn(
                  "flex h-10 w-full max-w-[48px] items-center justify-center rounded-2xl border transition-colors duration-300",
                  isChecked
                    ? "border-emerald-500 bg-emerald-500 text-white shadow-[0_6px_16px_-6px_rgba(16,185,129,0.75)]"
                    : isFinalGift
                      ? "border-dashed border-primary/45 bg-primary/8 text-primary"
                      : "border-border/70 bg-muted/40 text-muted-foreground/60",
                )}
              >
                {isChecked ? (
                  <Check className="h-5 w-5" strokeWidth={3} />
                ) : isFinalGift ? (
                  <Gift className="h-4 w-4" />
                ) : (
                  <span className="text-xs font-bold tabular-nums">{orderNum}</span>
                )}
              </motion.div>
              <span className="text-[10px] font-semibold text-muted-foreground">
                {isFinalGift ? "Reward" : `#${orderNum}`}
              </span>
            </div>
          );
        })}
      </div>

      {/* Encouraging return-visit line */}
      <p className="mt-3 text-center text-xs font-medium text-muted-foreground">
        {unlocked
          ? `Reward unlocked! Your ${storeName} milestone reward is ready in your account.`
          : `Only ${remaining} more ${remaining === 1 ? "order" : "orders"} to go — come back soon to claim your reward!`}
      </p>
    </motion.div>
  );
}
