"use client";

import { motion, AnimatePresence } from "motion/react";
import {
  Clock,
  CreditCard,
  Loader2,
  Mail,
  Package,
  Phone,
  ShieldCheck,
  Truck,
  User,
} from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { ElectronicsSectionHeading } from "@/components/store/sections/themes/electronics-section-heading";
import { cn } from "@/lib/utils";

interface CheckoutStepHeaderProps {
  title: string;
  infoTip?: React.ReactNode;
  nextStepLabel?: string;
  className?: string;
}

/**
 * Consistent v3.4.9 Step Header:
 * [Stylish Heading] [?] ──────────── [NextStepWord]
 * Replaces the legacy multi-segment progress bar with a clean single-line
 * transition cue showing ONLY the current step and the upcoming single-word step.
 */
export function CheckoutStepHeader({
  title,
  infoTip,
  nextStepLabel,
  className,
}: CheckoutStepHeaderProps) {
  return (
    <div className={cn("flex items-center gap-2.5", className)}>
      <div className="flex shrink-0 items-center gap-1.5">
        <ElectronicsSectionHeading
          title={title}
          as="h2"
          className="text-left text-[17px] leading-snug sm:text-[19px]"
        />
        {infoTip}
      </div>

      {nextStepLabel ? (
        <>
          <span
            aria-hidden="true"
            className="h-px min-w-[24px] flex-1 bg-border/70 sm:min-w-[48px]"
          />
          <span className="shrink-0 text-xs font-medium text-muted-foreground sm:text-sm">
            {nextStepLabel}
          </span>
        </>
      ) : null}
    </div>
  );
}

interface CheckoutProfileIntroOverlayProps {
  visible: boolean;
  name?: string | null;
  email?: string | null;
  phone?: string | null;
  image?: string | null;
}

/**
 * Fast, GPU-light profile reveal loading screen (Storify v3.4.9).
 * Uses transform + opacity only for smooth 60/120fps reveal with zero lag.
 */
export function CheckoutProfileIntroOverlay({
  visible,
  name,
  email,
  phone,
  image,
}: CheckoutProfileIntroOverlayProps) {
  const displayName = (name || email || "Welcome").trim();
  const initials = displayName.slice(0, 1).toUpperCase();

  return (
    <AnimatePresence>
      {visible ? (
        <motion.div
          key="checkout-profile-intro"
          initial={{ opacity: 1 }}
          exit={{ opacity: 0, scale: 0.985 }}
          transition={{ duration: 0.28, ease: "easeOut" }}
          className="fixed inset-0 z-[120] flex flex-col items-center justify-center bg-background/95 px-6 text-center"
          style={{ willChange: "opacity, transform" }}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.9, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
            className="relative mb-4"
          >
            <Avatar className="h-24 w-24 ring-2 ring-border/70 shadow-lg">
              <AvatarImage
                src={image || undefined}
                alt={displayName}
                className="object-cover"
              />
              <AvatarFallback className="bg-muted text-2xl font-bold text-foreground">
                {initials}
              </AvatarFallback>
            </Avatar>
          </motion.div>

          <motion.p
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.08, duration: 0.25 }}
            className="text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground"
          >
            Preparing your checkout
          </motion.p>

          <motion.h2
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.14, duration: 0.28 }}
            className="mt-1.5 text-2xl font-bold tracking-tight text-foreground"
          >
            {displayName}
          </motion.h2>

          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2, duration: 0.28 }}
            className="mt-2.5 flex flex-col items-center gap-1 text-sm text-muted-foreground"
          >
            {email ? (
              <span className="inline-flex items-center gap-1.5">
                <Mail className="h-3.5 w-3.5" />
                <span>{email}</span>
              </span>
            ) : null}
            {phone ? (
              <span className="inline-flex items-center gap-1.5">
                <Phone className="h-3.5 w-3.5" />
                <span>{phone}</span>
              </span>
            ) : null}
            {!email && !phone ? (
              <span className="inline-flex items-center gap-1.5">
                <User className="h-3.5 w-3.5" />
                <span>Guest checkout</span>
              </span>
            ) : null}
          </motion.div>

          <div className="mt-6 h-1 w-28 overflow-hidden rounded-full bg-border/60">
            <motion.div
              initial={{ x: "-100%" }}
              animate={{ x: "100%" }}
              transition={{ repeat: Infinity, duration: 0.9, ease: "easeInOut" }}
              className="h-full w-1/2 rounded-full bg-primary/80"
            />
          </div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}

interface CheckoutShippingVisualProps {
  estimatedDaysText?: string | null;
  destinationSummary?: string | null;
}

export function CheckoutShippingVisual({
  estimatedDaysText,
  destinationSummary,
}: CheckoutShippingVisualProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.24, ease: "easeOut" }}
      className="relative overflow-hidden rounded-3xl border border-border/60 bg-background/80 p-5 text-center shadow-sm"
    >
      <div className="mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-2xl border border-border/70 bg-muted/60 text-foreground">
        <motion.div
          animate={{ y: [0, -3, 0] }}
          transition={{ repeat: Infinity, duration: 2.6, ease: "easeInOut" }}
          className="relative flex items-center justify-center"
        >
          <Package className="h-7 w-7" />
          <Truck className="absolute -right-2.5 -bottom-1.5 h-4 w-4 rounded-full bg-background p-0.5 text-foreground shadow-sm" />
        </motion.div>
      </div>

      <h3 className="text-base font-bold tracking-tight text-foreground">
        Shipping & Delivery Timeline
      </h3>

      {destinationSummary ? (
        <p className="mt-1 line-clamp-1 text-xs text-muted-foreground">
          Delivering to {destinationSummary}
        </p>
      ) : null}

      {estimatedDaysText ? (
        <div className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-border/60 bg-muted/40 px-3 py-1 text-xs font-semibold text-foreground">
          <Clock className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
          <span>Estimated arrival: {estimatedDaysText}</span>
        </div>
      ) : null}
    </motion.div>
  );
}

interface CheckoutPaymentHeroProps {
  formattedTotal: string;
  itemCount: number;
}

export function CheckoutPaymentHero({
  formattedTotal,
  itemCount,
}: CheckoutPaymentHeroProps) {
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.97, y: 8 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
      className="flex flex-col items-center rounded-3xl border border-border/60 bg-background/80 px-5 py-5 text-center shadow-sm"
    >
      <div className="mb-3 flex h-16 w-16 items-center justify-center rounded-full border border-border/70 bg-background shadow-md">
        <CreditCard className="h-7 w-7 text-foreground" />
      </div>

      <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
        Secure Payment
      </p>
      <p className="mt-1 text-2xl font-bold tabular-nums tracking-tight text-foreground">
        {formattedTotal}
      </p>
      <p className="mt-0.5 text-xs text-muted-foreground">
        {itemCount} {itemCount === 1 ? "item" : "items"} · Encrypted checkout
      </p>
    </motion.div>
  );
}

interface AnimatedCompleteOrderButtonProps {
  disabled: boolean;
  isSubmitting: boolean;
  children: React.ReactNode;
  className?: string;
}

export function AnimatedCompleteOrderButton({
  disabled,
  isSubmitting,
  children,
  className,
}: AnimatedCompleteOrderButtonProps) {
  return (
    <motion.button
      type="submit"
      disabled={disabled}
      whileHover={disabled ? undefined : { scale: 1.01 }}
      whileTap={disabled ? undefined : { scale: 0.985 }}
      transition={{ type: "spring", stiffness: 420, damping: 28 }}
      className={cn(
        "group relative inline-flex h-12 w-full flex-1 cursor-pointer items-center justify-center gap-2 overflow-hidden rounded-2xl bg-foreground px-5 text-sm font-semibold text-background shadow-md transition-opacity disabled:cursor-not-allowed disabled:opacity-50",
        className,
      )}
    >
      {!disabled && !isSubmitting ? (
        <motion.span
          aria-hidden="true"
          initial={{ x: "-120%" }}
          animate={{ x: "220%" }}
          transition={{
            repeat: Infinity,
            repeatDelay: 2.8,
            duration: 1.4,
            ease: "easeInOut",
          }}
          className="pointer-events-none absolute inset-y-0 left-0 w-1/3 -skew-x-12 bg-gradient-to-r from-transparent via-background/25 to-transparent"
        />
      ) : null}

      <span className="relative z-10 inline-flex items-center justify-center gap-2">
        {isSubmitting ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : (
          <ShieldCheck className="h-4 w-4" />
        )}
        {children}
      </span>
    </motion.button>
  );
}
