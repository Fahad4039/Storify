"use client";

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ComponentType,
  type PointerEvent as ReactPointerEvent,
  type WheelEvent as ReactWheelEvent,
} from "react";
import { AnimatePresence, motion } from "motion/react";
import * as TablerPayments from "@tabler/payments-react";
import { useTheme } from "@/providers/theme-provider";

export interface FooterSocialTickerItem {
  label: string;
  href: string;
  icon: ComponentType<{ className?: string }>;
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
  title: string;
  Component: ComponentType<TablerPaymentIconProps>;
};

function formatProviderTitle(exportName: string): string {
  return exportName
    .replace(/^Payment/, "")
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .trim();
}

function getAllTablerPaymentIcons(): TablerPaymentEntry[] {
  const entries: TablerPaymentEntry[] = [];
  for (const [key, value] of Object.entries(TablerPayments)) {
    if (!key.startsWith("Payment") || key === "Payment") continue;
    const isComponent =
      typeof value === "function" ||
      (typeof value === "object" && value !== null && "$$typeof" in value);
    if (!isComponent) continue;
    entries.push({
      key,
      title: formatProviderTitle(key) || key,
      Component: value as ComponentType<TablerPaymentIconProps>,
    });
  }
  return entries;
}

function socialBrandColor(label: string) {
  const k = label.toLowerCase();
  if (k.includes("facebook")) return { bg: "#1877F2", fg: "#FFFFFF" };
  if (k.includes("instagram")) {
    return {
      bg: "linear-gradient(135deg,#f09433,#e6683c,#dc2743,#cc2366,#bc1888)",
      fg: "#FFFFFF",
    };
  }
  if (k.includes("youtube")) return { bg: "#FF0000", fg: "#FFFFFF" };
  if (k.includes("linkedin")) return { bg: "#0A66C2", fg: "#FFFFFF" };
  if (k.includes("whatsapp")) return { bg: "#25D366", fg: "#FFFFFF" };
  if (k.includes("tiktok")) return { bg: "#111111", fg: "#FFFFFF" };
  if (k.includes("twitter") || k.includes("x")) return { bg: "#0F1419", fg: "#FFFFFF" };
  return { bg: "var(--primary)", fg: "#FFFFFF" };
}

export function FooterPaymentSocialTicker({
  socialItems,
}: {
  socialItems: FooterSocialTickerItem[];
}) {
  const { theme } = useTheme();
  const [mode, setMode] = useState<"social" | "payments">("social");
  const containerRef = useRef<HTMLDivElement | null>(null);
  const inViewRef = useRef(false);
  const lastScrollYRef = useRef(0);
  const pointerStartYRef = useRef<number | null>(null);
  const lastToggleAtRef = useRef(0);

  const allPaymentIcons = useMemo(() => getAllTablerPaymentIcons(), []);
  const [paymentRowA, paymentRowB] = useMemo(() => {
    const mid = Math.ceil(allPaymentIcons.length / 2);
    return [allPaymentIcons.slice(0, mid), allPaymentIcons.slice(mid)];
  }, [allPaymentIcons]);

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

  // Observe whether the footer ticker is visible in the viewport
  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      (entries) => {
        inViewRef.current = Boolean(entries[0]?.isIntersecting);
      },
      { threshold: 0.05 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Alternate smoothly between Social Media and Payments when scrolling up & down
  useEffect(() => {
    lastScrollYRef.current = window.scrollY;
    const onScroll = () => {
      const currentY = window.scrollY;
      const delta = currentY - lastScrollYRef.current;
      if (Math.abs(delta) < 36) return;
      lastScrollYRef.current = currentY;
      if (!inViewRef.current) return;
      const now = Date.now();
      if (now - lastToggleAtRef.current < 320) return;
      lastToggleAtRef.current = now;
      if (delta > 0) {
        // Scrolling down -> show Payments
        setMode("payments");
      } else {
        // Scrolling up -> show Social Media
        setMode("social");
      }
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const handlePointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    pointerStartYRef.current = e.clientY;
  };

  const handlePointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (pointerStartYRef.current === null) return;
    const dy = e.clientY - pointerStartYRef.current;
    pointerStartYRef.current = null;
    if (Math.abs(dy) >= 18) {
      setMode((prev) => (prev === "payments" ? "social" : "payments"));
    }
  };

  const handleWheel = (e: ReactWheelEvent<HTMLDivElement>) => {
    if (Math.abs(e.deltaY) < 16) return;
    const now = Date.now();
    if (now - lastToggleAtRef.current < 360) return;
    lastToggleAtRef.current = now;
    setMode(e.deltaY > 0 ? "payments" : "social");
  };

  const iconVariant: "light" | "dark" = theme === "dark" ? "dark" : "light";

  return (
    <div
      ref={containerRef}
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerUp}
      onWheel={handleWheel}
      className="relative select-none"
    >
      <div className="mb-1.5 flex items-center justify-center">
        <button
          type="button"
          onClick={() => setMode((prev) => (prev === "social" ? "payments" : "social"))}
          className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[10px] font-medium tracking-wide text-muted-foreground/80 transition-colors hover:text-foreground"
          aria-label={
            mode === "social"
              ? "Switch to payment methods"
              : "Switch to social media"
          }
        >
          <span className="h-1.5 w-1.5 rounded-full bg-primary/70" />
          <span>
            {mode === "social"
              ? "Follow Us"
              : `Payment Methods (${allPaymentIcons.length}+)`}
          </span>
        </button>
      </div>

      <div className="relative min-h-[46px] overflow-hidden [mask-image:linear-gradient(to_right,transparent,black_7%,black_93%,transparent)]">
        <AnimatePresence mode="wait" initial={false}>
          {mode === "social" ? (
            <motion.div
              key="footer-social-ticker"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.28, ease: "easeOut" }}
              className="py-1"
            >
              <div className="storify-footer-ticker-social flex w-max items-center gap-3.5">
                {[...repeatedSocial, ...repeatedSocial].map((social, idx) => {
                  const brand = socialBrandColor(social.label);
                  const isRealHref = social.href.startsWith("http");
                  return (
                    <a
                      key={`${social.label}-${idx}`}
                      href={social.href}
                      target={isRealHref ? "_blank" : undefined}
                      rel={isRealHref ? "noopener noreferrer" : undefined}
                      onClick={isRealHref ? undefined : (e) => e.preventDefault()}
                      aria-label={social.label}
                      className="inline-flex h-9 shrink-0 items-center gap-2 rounded-full px-4 text-xs font-semibold shadow-xs transition-transform active:scale-95 hover:scale-[1.03]"
                      style={{ background: brand.bg, color: brand.fg }}
                    >
                      <social.icon className="h-3.5 w-3.5 shrink-0" />
                      <span className="whitespace-nowrap">{social.label}</span>
                    </a>
                  );
                })}
              </div>
            </motion.div>
          ) : (
            <motion.div
              key="footer-payments-ticker"
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 10 }}
              transition={{ duration: 0.28, ease: "easeOut" }}
              className="space-y-2 py-1"
            >
              {/* Row 1 of all 160+ Tabler Payments icons */}
              <div className="storify-footer-ticker-payments flex w-max items-center gap-2.5">
                {[...paymentRowA, ...paymentRowA].map((entry, idx) => {
                  const Icon = entry.Component;
                  return (
                    <span
                      key={`${entry.key}-a-${idx}`}
                      title={entry.title}
                      className="inline-flex shrink-0 items-center justify-center rounded-md transition-transform hover:scale-105"
                    >
                      <Icon
                        variant={iconVariant}
                        size={26}
                        title={entry.title}
                        className="block shrink-0"
                      />
                    </span>
                  );
                })}
              </div>

              {/* Row 2 of all 160+ Tabler Payments icons (gentle reverse glide) */}
              {paymentRowB.length > 0 ? (
                <div className="storify-footer-ticker-payments-reverse flex w-max items-center gap-2.5">
                  {[...paymentRowB, ...paymentRowB].map((entry, idx) => {
                    const Icon = entry.Component;
                    return (
                      <span
                        key={`${entry.key}-b-${idx}`}
                        title={entry.title}
                        className="inline-flex shrink-0 items-center justify-center rounded-md transition-transform hover:scale-105"
                      >
                        <Icon
                          variant={iconVariant}
                          size={26}
                          title={entry.title}
                          className="block shrink-0"
                        />
                      </span>
                    );
                  })}
                </div>
              ) : null}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
