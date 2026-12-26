"use client";

import { useMemo } from "react";
import { motion } from "motion/react";
import { Check, ShieldAlert, ShieldCheck, ShieldHalf } from "lucide-react";
import { cn } from "@/lib/utils";

export interface PasswordStrengthResult {
  score: 0 | 1 | 2 | 3 | 4;
  label: string;
  hint: string;
  barColor: string;
  textColor: string;
  percent: number;
  checks: {
    length: boolean;
    upperLower: boolean;
    number: boolean;
    symbol: boolean;
  };
}

export function evaluatePasswordStrength(password: string): PasswordStrengthResult {
  const length = password.length >= 8;
  const upperLower = /[a-z]/.test(password) && /[A-Z]/.test(password);
  const number = /\d/.test(password);
  const symbol = /[^A-Za-z0-9]/.test(password);

  if (!password) {
    return {
      score: 0,
      label: "",
      hint: "Use 8+ characters with letters, numbers & symbols",
      barColor: "bg-muted",
      textColor: "text-muted-foreground",
      percent: 0,
      checks: { length, upperLower, number, symbol },
    };
  }

  let points = 0;
  if (length) points += 1;
  if (upperLower) points += 1;
  if (number) points += 1;
  if (symbol) points += 1;
  if (password.length >= 12) points += 1;

  if (password.length < 6 || points <= 1) {
    return {
      score: 1,
      label: "Low — More needed",
      hint: "Add uppercase, numbers or symbols to make it stronger",
      barColor: "bg-red-500",
      textColor: "text-red-500 dark:text-red-400",
      percent: 25,
      checks: { length, upperLower, number, symbol },
    };
  }
  if (points === 2) {
    return {
      score: 2,
      label: "Fair — Almost there",
      hint: "Add a number or special character for better security",
      barColor: "bg-amber-500",
      textColor: "text-amber-600 dark:text-amber-400",
      percent: 55,
      checks: { length, upperLower, number, symbol },
    };
  }
  if (points === 3) {
    return {
      score: 3,
      label: "Good password",
      hint: "Looking solid — add a symbol or extra length for Strong",
      barColor: "bg-sky-500",
      textColor: "text-sky-600 dark:text-sky-400",
      percent: 80,
      checks: { length, upperLower, number, symbol },
    };
  }
  return {
    score: 4,
    label: "Strong password",
    hint: "Great! Your password is well protected",
    barColor: "bg-emerald-500",
    textColor: "text-emerald-600 dark:text-emerald-400",
    percent: 100,
    checks: { length, upperLower, number, symbol },
  };
}

export function PasswordStrengthMeter({
  password,
  className,
}: {
  password: string;
  className?: string;
}) {
  const result = useMemo(() => evaluatePasswordStrength(password), [password]);

  if (!password) return null;

  const Icon =
    result.score >= 4
      ? ShieldCheck
      : result.score >= 2
        ? ShieldHalf
        : ShieldAlert;

  return (
    <motion.div
      initial={{ opacity: 0, y: -4 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
      className={cn("space-y-2 pt-1", className)}
    >
      {/* Animated segmented bar */}
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-foreground/10">
        <motion.div
          initial={{ width: 0 }}
          animate={{ width: `${result.percent}%` }}
          transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
          className={cn("h-full rounded-full transition-colors duration-300", result.barColor)}
        />
      </div>

      {/* Status label + hint */}
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className={cn("inline-flex items-center gap-1 font-semibold", result.textColor)}>
          <Icon className="h-3.5 w-3.5 shrink-0" />
          <span>{result.label}</span>
        </span>
      </div>

      {/* Compact live requirement pills */}
      <div className="flex flex-wrap gap-1.5 text-[11px]">
        {[
          { ok: result.checks.length, text: "8+ chars" },
          { ok: result.checks.upperLower, text: "Aa" },
          { ok: result.checks.number, text: "123" },
          { ok: result.checks.symbol, text: "!@#" },
        ].map((item) => (
          <span
            key={item.text}
            className={cn(
              "inline-flex items-center gap-1 rounded-full px-2 py-0.5 transition-colors duration-200",
              item.ok
                ? "bg-emerald-500/12 font-medium text-emerald-600 dark:text-emerald-400"
                : "bg-foreground/[0.06] text-muted-foreground",
            )}
          >
            {item.ok ? <Check className="h-2.5 w-2.5" /> : null}
            <span>{item.text}</span>
          </span>
        ))}
      </div>
    </motion.div>
  );
}
