"use client";

import { useMemo, type ComponentType } from "react";
import * as TablerPayments from "@tabler/payments-react";
import { useTheme } from "@/providers/theme-provider";
import { cn } from "@/lib/utils";

export interface FooterSocialTickerItem {
  label: string;
  href: string;
  icon: ComponentType<{ className?: string; style?: React.CSSProperties }>;
}

type TablerPaymentIconProps = {
  variant?: "light" | "dark";
  size?: number;
  width?: number;
  title?: string;
  className?: string;
};

type TablerPaymentEntry = {
  key: string;
  slug: string;
  title: string;
  Component: ComponentType<TablerPaymentIconProps>;
};

// Explicitly excluded payment providers (v3.4.5: Shopify, Amex, Klarna, eBay removed)
const EXCLUDED_PAYMENT_SLUGS = new Set([
  "shopify",
  "shoppay",
  "amex",
  "americanexpress",
  "klarna",
  "ebay",
]);

// Priority payment icons (Stripe included; Shopify, Amex, Klarna, eBay removed)
const PRIORITY_PAYMENT_SLUGS: string[] = [
  "stripe",
  "visa",
  "mastercard",
  "applepay",
  "googlepay",
  "paypal",
  "amazonpay",
  "samsungpay",
  "payoneer",
  "discover",
  "unionpay",
  "tether",
  "easypaisa",
  "jazzcash",
  "bkash",
  "upi",
  "paytm",
  "phonepe",
  "razorpay",
  "paystack",
];

// Fallback popular icons from @tabler/payments-react if any regional slug is absent
const FALLBACK_PAYMENT_SLUGS: string[] = [
  "jcb",
  "dinersclub",
  "diners",
  "alipay",
  "wechatpay",
  "wechat",
  "bitcoin",
  "ethereum",
  "maestro",
  "revolut",
  "wise",
  "venmo",
  "cashapp",
  "afterpay",
  "affirm",
  "ideal",
  "bancontact",
  "sofort",
  "sepa",
  "giropay",
  "skrill",
  "neteller",
  "bitpay",
  "coinbase",
  "grabpay",
  "blik",
  "interac",
  "elo",
  "hipercard",
  "verve",
];

const TARGET_PAYMENT_COUNT = 21;

function normalizeSlug(value: string): string {
  return value
    .replace(/^Payment/, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
}

function isExcludedSlug(slug: string): boolean {
  if (EXCLUDED_PAYMENT_SLUGS.has(slug)) return true;
  for (const blocked of EXCLUDED_PAYMENT_SLUGS) {
    if (slug.includes(blocked)) return true;
  }
  return false;
}

function formatProviderTitle(exportName: string): string {
  return exportName
    .replace(/^Payment/, "")
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .trim();
}

let cachedSelectedPaymentIcons: TablerPaymentEntry[] | null = null;

export function getSelectedTablerPaymentIcons(): TablerPaymentEntry[] {
  if (cachedSelectedPaymentIcons) return cachedSelectedPaymentIcons;

  const allEntries: TablerPaymentEntry[] = [];
  const bySlug = new Map<string, TablerPaymentEntry>();

  for (const [key, value] of Object.entries(TablerPayments)) {
    if (!key.startsWith("Payment") || key === "Payment") continue;
    const isComponent =
      typeof value === "function" ||
      (typeof value === "object" && value !== null && "$$typeof" in value);
    if (!isComponent) continue;
    const slug = normalizeSlug(key);
    if (isExcludedSlug(slug)) continue;
    const entry: TablerPaymentEntry = {
      key,
      slug,
      title: formatProviderTitle(key) || key,
      Component: value as ComponentType<TablerPaymentIconProps>,
    };
    allEntries.push(entry);
    if (!bySlug.has(slug)) {
      bySlug.set(slug, entry);
    }
  }

  const picked: TablerPaymentEntry[] = [];
  const seenKeys = new Set<string>();

  const tryPickBySlug = (targetSlug: string) => {
    if (picked.length >= TARGET_PAYMENT_COUNT) return;
    if (isExcludedSlug(targetSlug)) return;
    const exact = bySlug.get(targetSlug);
    if (exact && !seenKeys.has(exact.key)) {
      seenKeys.add(exact.key);
      picked.push(exact);
      return;
    }
    const partial = allEntries.find(
      (e) =>
        !seenKeys.has(e.key) &&
        !isExcludedSlug(e.slug) &&
        (e.slug === targetSlug ||
          e.slug.startsWith(targetSlug) ||
          targetSlug.startsWith(e.slug)),
    );
    if (partial) {
      seenKeys.add(partial.key);
      picked.push(partial);
    }
  };

  for (const slug of PRIORITY_PAYMENT_SLUGS) {
    tryPickBySlug(slug);
  }
  for (const slug of FALLBACK_PAYMENT_SLUGS) {
    if (picked.length >= TARGET_PAYMENT_COUNT) break;
    tryPickBySlug(slug);
  }
  for (const entry of allEntries) {
    if (picked.length >= TARGET_PAYMENT_COUNT) break;
    if (!seenKeys.has(entry.key) && !isExcludedSlug(entry.slug)) {
      seenKeys.add(entry.key);
      picked.push(entry);
    }
  }

  cachedSelectedPaymentIcons = picked;
  return picked;
}

function socialAccentColor(label: string): string {
  const k = label.toLowerCase();
  if (k.includes("facebook")) return "#1877F2";
  if (k.includes("instagram")) return "#E1306C";
  if (k.includes("youtube")) return "#FF0000";
  if (k.includes("linkedin")) return "#0A66C2";
  if (k.includes("whatsapp")) return "#25D366";
  if (k.includes("tiktok")) return "currentColor";
  if (k.includes("twitter") || k.includes("x")) return "currentColor";
  return "currentColor";
}

/**
 * Reusable single-line transparent payment strip using @tabler/payments-react.
 * Shared by Cart Drawer popup and Buyer Protection popup.
 */
export function PaymentIconsRow({
  size = 26,
  className,
}: {
  size?: number;
  className?: string;
}) {
  const { theme } = useTheme();
  const paymentIcons = useMemo(() => getSelectedTablerPaymentIcons(), []);
  const iconVariant: "light" | "dark" = theme === "dark" ? "dark" : "light";

  if (paymentIcons.length === 0) return null;

  return (
    <div
      className={cn(
        "relative overflow-hidden bg-transparent [mask-image:linear-gradient(to_right,transparent,black_6%,black_94%,transparent)]",
        className,
      )}
    >
      <div className="storify-footer-ticker-payments flex w-max items-center gap-3 py-0.5">
        {[...paymentIcons, ...paymentIcons].map((entry, idx) => {
          const Icon = entry.Component;
          return (
            <span
              key={`${entry.key}-${idx}`}
              title={entry.title}
              className="storify-payment-transparent inline-flex shrink-0 items-center justify-center bg-transparent transition-transform hover:scale-105"
            >
              <Icon
                variant={iconVariant}
                size={size}
                title={entry.title}
                className="block shrink-0"
              />
            </span>
          );
        })}
      </div>
    </div>
  );
}

/**
 * Storify v3.4.5: Continuous automatic horizontal marquee.
 * Plays the complete payment icons sequence first, then seamlessly transitions
 * into the Social Media icons sequence, then loops back to payment icons forever —
 * 100% GPU-composited (`translate3d`) with zero JS timer or React re-renders.
 */
export function FooterPaymentSocialTicker({
  socialItems,
  size = 26,
  className,
}: {
  socialItems: FooterSocialTickerItem[];
  size?: number;
  className?: string;
}) {
  const { theme } = useTheme();
  const paymentIcons = useMemo(() => getSelectedTablerPaymentIcons(), []);
  const iconVariant: "light" | "dark" = theme === "dark" ? "dark" : "light";

  const renderSequence = (copyIndex: number) => (
    <div
      key={`seq-${copyIndex}`}
      className="flex shrink-0 items-center gap-3 pr-6"
    >
      {/* 1. Complete Payment Icons Line */}
      {paymentIcons.map((entry) => {
        const Icon = entry.Component;
        return (
          <span
            key={`pay-${copyIndex}-${entry.key}`}
            title={entry.title}
            className="storify-payment-transparent inline-flex shrink-0 items-center justify-center bg-transparent transition-transform hover:scale-105"
          >
            <Icon
              variant={iconVariant}
              size={size}
              title={entry.title}
              className="block shrink-0"
            />
          </span>
        );
      })}

      {/* Visual separator between Payments and Social Media */}
      {paymentIcons.length > 0 && socialItems.length > 0 ? (
        <span
          aria-hidden="true"
          className="mx-2 inline-block h-3.5 w-px shrink-0 bg-foreground/15"
        />
      ) : null}

      {/* 2. Automatic Social Media Icons Line right after Payments complete */}
      {socialItems.map((social, idx) => {
        const accent = socialAccentColor(social.label);
        const isRealHref = social.href.startsWith("http");
        return (
          <a
            key={`soc-${copyIndex}-${social.label}-${idx}`}
            href={social.href}
            target={isRealHref ? "_blank" : undefined}
            rel={isRealHref ? "noopener noreferrer" : undefined}
            onClick={isRealHref ? undefined : (e) => e.preventDefault()}
            aria-label={social.label}
            className="inline-flex h-8 shrink-0 items-center gap-1.5 bg-transparent px-1.5 text-xs font-semibold text-foreground/85 transition-transform active:scale-95 hover:scale-[1.03] hover:text-foreground"
          >
            <social.icon
              className="h-4 w-4 shrink-0"
              style={{ color: accent }}
            />
            <span className="whitespace-nowrap">{social.label}</span>
          </a>
        );
      })}
    </div>
  );

  if (paymentIcons.length === 0 && socialItems.length === 0) return null;

  return (
    <div
      className={cn(
        "relative select-none overflow-hidden bg-transparent py-0.5 [mask-image:linear-gradient(to_right,transparent,black_6%,black_94%,transparent)]",
        className,
      )}
      aria-label="Payment methods and social links"
    >
      <div className="storify-footer-ticker-combined flex w-max items-center">
        {renderSequence(0)}
        {renderSequence(1)}
      </div>
    </div>
  );
}
