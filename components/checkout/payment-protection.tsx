"use client";

import { useState, type ReactElement } from "react";
import { useLocale, useTranslations } from "next-intl";
import {
  Banknote,
  CircleCheck,
  Lock,
  RotateCcw,
  ShieldCheck,
  Wallet,
  Zap,
  type LucideIcon,
} from "lucide-react";
import Link from "@/components/language/link";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  Sheet,
  SheetContent,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { PaymentIconsRow } from "@/components/layout/store-footer/footer-payment-social-ticker";
import { useIsMobile } from "@/hooks/use-mobile";
import { useFallbackTranslator } from "@/hooks/use-fallback-translator";
import { useAppSettings } from "@/providers/app-settings-provider";
import {
  protectionHeadline,
  protectionPoints,
  protectionSummary,
  type PaymentProtectionFacts,
  type ProtectionPointKind,
  type ProtectionSay,
  type ProtectionScope,
} from "@/lib/checkout/payment-protection";
import { cn } from "@/lib/utils";

/**
 * Payment protection on the storefront: the product page's row, the cart's
 * line and the one under the pay button, each opening the same details — a
 * popover on a desktop, a bottom sheet on a phone.
 */

export function usePaymentProtection() {
  const { paymentProtection } = useAppSettings();
  const t = useTranslations();
  const locale = useLocale();
  const say: ProtectionSay = useFallbackTranslator(t);
  return { facts: paymentProtection, say, locale };
}

const POINT_ICONS: Record<
  ProtectionPointKind,
  { Icon: LucideIcon; badgeClass: string }
> = {
  secure_payment: {
    Icon: Lock,
    badgeClass:
      "bg-emerald-500/12 text-emerald-600 ring-1 ring-emerald-500/20 dark:bg-emerald-500/15 dark:text-emerald-400",
  },
  cash_on_delivery: {
    Icon: Banknote,
    badgeClass:
      "bg-amber-500/12 text-amber-600 ring-1 ring-amber-500/20 dark:bg-amber-500/15 dark:text-amber-400",
  },
  refund: {
    Icon: RotateCcw,
    badgeClass:
      "bg-blue-500/12 text-blue-600 ring-1 ring-blue-500/20 dark:bg-blue-500/15 dark:text-blue-400",
  },
  preorder_cancel: {
    Icon: RotateCcw,
    badgeClass:
      "bg-sky-500/12 text-sky-600 ring-1 ring-sky-500/20 dark:bg-sky-500/15 dark:text-sky-400",
  },
  seller_hold: {
    Icon: Wallet,
    badgeClass:
      "bg-violet-500/12 text-violet-600 ring-1 ring-violet-500/20 dark:bg-violet-500/15 dark:text-violet-400",
  },
  instant_access: {
    Icon: Zap,
    badgeClass:
      "bg-cyan-500/12 text-cyan-600 ring-1 ring-cyan-500/20 dark:bg-cyan-500/15 dark:text-cyan-400",
  },
  custom: {
    Icon: CircleCheck,
    badgeClass:
      "bg-emerald-500/12 text-emerald-600 ring-1 ring-emerald-500/20 dark:bg-emerald-500/15 dark:text-emerald-400",
  },
};

/**
 * Shared single-line transparent payment strip (same as Footer).
 * Strictly contained with overflow-hidden so wide tracks never expand
 * CSS Grid parents or cause horizontal screen blanking inside popups.
 */
export function PaymentMarks({
  facts,
  className,
}: {
  facts: PaymentProtectionFacts;
  className?: string;
}) {
  const { say } = usePaymentProtection();
  void facts;
  const label = say("protection.marksLabel", "Accepted payment methods");
  return (
    <div
      role="region"
      aria-label={label}
      className={cn("w-full max-w-full min-w-0 overflow-hidden", className)}
    >
      <PaymentIconsRow size={22} />
    </div>
  );
}

function ProtectionBody({
  facts,
  scope,
  Title,
}: {
  facts: PaymentProtectionFacts;
  scope: ProtectionScope;
  Title: (props: { className?: string; children: string }) => ReactElement;
}) {
  const { say, locale } = usePaymentProtection();
  const points = protectionPoints(facts, scope, say, locale);
  return (
    <div className="flex w-full min-w-0 max-w-full flex-col gap-4 overflow-x-hidden">
      <div className="flex min-w-0 items-center gap-2.5 pr-6">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-[10px] bg-emerald-600/10 text-emerald-600 dark:text-emerald-400">
          <ShieldCheck className="h-5 w-5" aria-hidden />
        </span>
        <Title className="truncate text-base font-semibold">
          {say("protection.title", "Buyer protection")}
        </Title>
      </div>
      <ul className="flex min-w-0 flex-col gap-3">
        {points.map((point) => {
          const { Icon, badgeClass } = POINT_ICONS[point.kind];
          return (
            <li key={point.kind} className="grid min-w-0 grid-cols-[32px_minmax(0,1fr)] items-start gap-3">
              <span
                className={cn(
                  "mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-xl",
                  badgeClass,
                )}
              >
                <Icon className="h-4 w-4" aria-hidden />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-foreground">{point.title}</p>
                {point.text ? (
                  <p className="text-[13px] leading-5 text-muted-foreground">{point.text}</p>
                ) : null}
              </div>
            </li>
          );
        })}
      </ul>
      <div className="w-full min-w-0 max-w-full space-y-2.5 overflow-hidden border-t border-border/50 pt-3">
        <PaymentMarks facts={facts} />
        {facts.policyPage ? (
          <div className="flex justify-end">
            <Link
              href="/returns"
              className="text-[13px] font-medium text-store-link underline-offset-4 hover:underline"
            >
              {say("protection.policy", "Refund policy")}
            </Link>
          </div>
        ) : null}
      </div>
    </div>
  );
}

const PopoverTitle = ({ className, children }: { className?: string; children: string }) => (
  <h3 className={className}>{children}</h3>
);
const SheetHeading = ({ className, children }: { className?: string; children: string }) => (
  <SheetTitle className={className}>{children}</SheetTitle>
);

export function ProtectionDetails({
  facts,
  scope,
  children,
  open: controlledOpen,
  onOpenChange: controlledOnOpenChange,
}: {
  facts: PaymentProtectionFacts;
  scope: ProtectionScope;
  children: ReactElement;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}) {
  const isMobile = useIsMobile();
  const [uncontrolledOpen, setUncontrolledOpen] = useState(false);
  const open = controlledOpen !== undefined ? controlledOpen : uncontrolledOpen;
  const setOpen = (next: boolean) => {
    if (controlledOpen === undefined) setUncontrolledOpen(next);
    controlledOnOpenChange?.(next);
  };
  if (isMobile) {
    return (
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetTrigger asChild>{children}</SheetTrigger>
        <SheetContent
          side="bottom"
          className="max-h-[85dvh] w-full max-w-[100vw] overflow-x-hidden overflow-y-auto overscroll-contain rounded-t-2xl px-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-5"
        >
          <ProtectionBody facts={facts} scope={scope} Title={SheetHeading} />
        </SheetContent>
      </Sheet>
    );
  }
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>{children}</PopoverTrigger>
      <PopoverContent align="start" className="w-[340px] max-w-[calc(100vw-2rem)] overflow-x-hidden rounded-2xl p-[18px]">
        <ProtectionBody facts={facts} scope={scope} Title={PopoverTitle} />
      </PopoverContent>
    </Popover>
  );
}

export function CartProtection({
  allFinalSale,
  compact = false,
  showPaymentMarks = true,
  className,
}: {
  allFinalSale: boolean;
  compact?: boolean;
  showPaymentMarks?: boolean;
  className?: string;
}) {
  const { facts, say } = usePaymentProtection();
  if (!facts?.places.cart) return null;
  if (compact) {
    return showPaymentMarks ? <PaymentMarks facts={facts} className={className} /> : null;
  }
  return (
    <div className={cn("grid w-full min-w-0 justify-items-center gap-2 text-center", className)}>
      <p className="flex flex-wrap items-center justify-center gap-1.5 text-[13px] text-muted-foreground">
        <ShieldCheck className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden />
        {say("protection.cart.secure", "Secure checkout")}
        <span aria-hidden className="opacity-50">·</span>
        <ProtectionDetails facts={facts} scope={{ kind: "store", allFinalSale }}>
          <button
            type="button"
            className="text-foreground underline decoration-border underline-offset-4 hover:decoration-current"
          >
            {say("protection.title", "Buyer protection")}
          </button>
        </ProtectionDetails>
      </p>
      {showPaymentMarks ? <PaymentMarks facts={facts} /> : null}
    </div>
  );
}

export function CheckoutProtectionLine({ allFinalSale }: { allFinalSale: boolean }) {
  const { facts, say, locale } = usePaymentProtection();
  if (!facts?.places.checkout) return null;
  const scope: ProtectionScope = { kind: "store", allFinalSale };
  const points = protectionPoints(facts, scope, say, locale);
  if (points.length === 0) return null;
  const summary = protectionSummary(points);
  return (
    <div className="flex items-start gap-2.5 rounded-xl bg-emerald-600/[0.07] px-3.5 py-3 text-[13px] leading-5 text-muted-foreground">
      <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden />
      <p className="min-w-0">
        <span className="font-semibold text-foreground">
          {say("protection.lead", "Buyer protection.")}
        </span>{" "}
        {summary ?? protectionHeadline(facts, say)}{" "}
        <ProtectionDetails facts={facts} scope={scope}>
          <button
            type="button"
            className="font-medium text-foreground underline decoration-border underline-offset-4 hover:decoration-current"
          >
            {say("protection.details", "Details")}
          </button>
        </ProtectionDetails>
      </p>
    </div>
  );
}
