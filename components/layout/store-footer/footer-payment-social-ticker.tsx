"use client";

import {
  useMemo,
  useRef,
  useState,
  type ComponentType,
  type PointerEvent as ReactPointerEvent,
  type TouchEvent as ReactTouchEvent,
  type WheelEvent as ReactWheelEvent,
} from "react";
import { AnimatePresence, motion } from "motion/react";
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

// User's exact 23 requested payment icons + 2 popular extras = 25 total
const PRIORITY_PAYMENT_SLUGS: string[] = [
  "amazonpay",
  "applepay",
  "bkash",
  "discover",
  "easypaisa",
  "ebay",
  "googlepay",
  "mastercard",
  "payoneer",
  "paypal",
  "samsungpay",
  "shoppay",
  "shopify",
  "stripe",
  "tether",
  "unionpay",
  "visa",
  "upi",
  "paytm",
  "phonepe",
  "jazzcash",
  "razorpay",
  "paystack",
  // +2 to make 25
  "americanexpress",
  "amex",
  "klarna",
];

// Fallback popular icons from @tabler/payments-react if any regional slug is absent from the installed package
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

const TARGET_PAYMENT_COUNT = 25;

function normalizeSlug(value: string): string {
  return value
    .replace(/^Payment/, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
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
    const exact = bySlug.get(targetSlug);
    if (exact && !seenKeys.has(exact.key)) {
      seenKeys.add(exact.key);
      picked.push(exact);
      return;
    }
    const partial = allEntries.find(
      (e) =>
        !seenKeys.has(e.key) &&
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
    if (!seenKeys.has(entry.key)) {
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
 * Reusable single-line transparent 25-icon payment strip using @tabler/payments-react.
 * Shared by Footer, Cart Drawer popup, and Buyer Protection popup.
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

export function FooterPaymentSocialTicker({
  socialItems,
}: {
  socialItems: FooterSocialTickerItem[];
}) {
  const [mode, setMode] = useState<"payments" | "social">("payments");
  const pointerStartRef = useRef<{ x: number; y: number } | null>(null);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const lastToggleAtRef = useRef(0);

  // Repeat social list so the continuous horizontal loop has no visual gaps
  const repeatedSocial = useMemo(() => {
    if (socialItems.length === 0) return [];
    const repeats = Math.max(2, Math.ceil(12 / socialItems.length));
    const list: FooterSocialTickerItem[] = [];
    for (let i = 0; i < repeats; i++) {
      list.push(...socialItems);
    }
    return list;
  }, [socialItems]);

  const toggleMode = () => {
    const now = Date.now();
    if (now - lastToggleAtRef.current < 260) return;
    lastToggleAtRef.current = now;
    setMode((prev) => (prev === "payments" ? "social" : "payments"));
  };

  const handlePointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.pointerType === "touch") return;
    pointerStartRef.current = { x: e.clientX, y: e.clientY };
  };

  const handlePointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.pointerType === "touch" || !pointerStartRef.current) return;
    const dx = e.clientX - pointerStartRef.current.x;
    const dy = e.clientY - pointerStartRef.current.y;
    pointerStartRef.current = null;
    if (Math.abs(dy) >= 16 && Math.abs(dy) > Math.abs(dx)) {
      toggleMode();
    }
  };

  const handleTouchStart = (e: ReactTouchEvent<HTMLDivElement>) => {
    const touch = e.touches[0];
    if (!touch) return;
    touchStartRef.current = { x: touch.clientX, y: touch.clientY };
  };

  const handleTouchEnd = (e: ReactTouchEvent<HTMLDivElement>) => {
    const touch = e.changedTouches[0];
    if (!touch || !touchStartRef.current) return;
    const dx = touch.clientX - touchStartRef.current.x;
    const dy = touch.clientY - touchStartRef.current.y;
    touchStartRef.current = null;
    if (Math.abs(dy) >= 18 && Math.abs(dy) > Math.abs(dx) * 1.15) {
      toggleMode();
    }
  };

  const handleWheel = (e: ReactWheelEvent<HTMLDivElement>) => {
    if (Math.abs(e.deltaY) < 18 || Math.abs(e.deltaY) <= Math.abs(e.deltaX)) {
      return;
    }
    const now = Date.now();
    if (now - lastToggleAtRef.current < 320) return;
    lastToggleAtRef.current = now;
    setMode(e.deltaY > 0 ? "social" : "payments");
  };

  return (
    <div
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerUp}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      onWheel={handleWheel}
      className="relative select-none bg-transparent"
      aria-label="Payment methods and social links"
    >
      <div className="relative min-h-[36px] overflow-hidden bg-transparent">
        <AnimatePresence mode="wait" initial={false}>
          {mode === "payments" ? (
            <motion.div
              key="footer-payments-ticker"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.22, ease: "easeOut" }}
              className="py-0.5"
            >
              <PaymentIconsRow size={26} />
            </motion.div>
          ) : (
            <motion.div
              key="footer-social-ticker"
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 8 }}
              transition={{ duration: 0.22, ease: "easeOut" }}
              className="overflow-hidden py-0.5 [mask-image:linear-gradient(to_right,transparent,black_6%,black_94%,transparent)]"
            >
              <div className="storify-footer-ticker-social flex w-max items-center gap-4">
                {[...repeatedSocial, ...repeatedSocial].map((social, idx) => {
                  const accent = socialAccentColor(social.label);
                  const isRealHref = social.href.startsWith("http");
                  return (
                    <a
                      key={`${social.label}-${idx}`}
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
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
