"use client";

import { useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import type {
  HideableVendorTab,
  VendorTab,
} from "@/components/store/vendor-storefront-tabs";

const VENDOR_TABS = ["home", "products", "about", "shipping", "reviews"] as const;

interface VendorStorefrontTabsClientProps {
  initialTab: VendorTab;
  basePath: string;
  locale: string;
  showHome?: boolean;
  landingTab?: VendorTab;
  hidden?: readonly HideableVendorTab[];
  labels: Record<Exclude<VendorTab, "home">, string> & { home?: string };
  counts?: Partial<Record<VendorTab, number>>;
  panels: {
    home?: ReactNode;
    products?: ReactNode;
    about?: ReactNode;
    shipping?: ReactNode;
    reviews?: ReactNode;
  };
}

/**
 * Zero-Reload React Tab Switcher for Vendor Storefront (Storify v3.4.1):
 * - Switches between Home, Products, About, Shipping & returns, and Reviews
 *   instantly using React state (no full-page reload or scroll jump).
 * - Syncs the browser URL silently via history.replaceState so sharing or
 *   refreshing keeps the active tab.
 * - Uses glassy React pill buttons with clean active contrast (no harsh blue links).
 */
export function VendorStorefrontTabsClient({
  initialTab,
  basePath,
  locale,
  showHome = false,
  landingTab: landingTabProp,
  hidden = [],
  labels,
  counts,
  panels,
}: VendorStorefrontTabsClientProps) {
  const [active, setActive] = useState<VendorTab>(initialTab);

  const tabs = VENDOR_TABS.filter(
    (tab) =>
      (tab !== "home" || showHome) &&
      !hidden.includes(tab as HideableVendorTab),
  );
  const landingTab: VendorTab =
    landingTabProp ?? (showHome ? "home" : "products");

  const handleSelect = (tab: VendorTab) => {
    setActive(tab);
    if (typeof window !== "undefined") {
      try {
        const nextUrl = tab === landingTab ? basePath : `${basePath}?tab=${tab}`;
        window.history.replaceState(window.history.state, "", nextUrl);
      } catch {
        // Ignore history restrictions in embedded previews
      }
    }
  };

  return (
    <>
      <div className="mt-6 sm:mt-8">
        <nav
          aria-label={labels.products}
          role="tablist"
          className="flex items-center gap-2 overflow-x-auto pb-1.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {tabs.map((tab) => {
            const isActive = tab === active;
            const count = counts?.[tab];
            const label =
              tab === "home" ? (labels.home ?? "Home") : labels[tab];

            return (
              <button
                key={tab}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => handleSelect(tab)}
                className={cn(
                  "inline-flex h-10 shrink-0 items-center gap-2 whitespace-nowrap rounded-xl border px-4 text-sm font-semibold backdrop-blur-md transition-all active:scale-[0.96]",
                  isActive
                    ? "border-foreground/20 bg-foreground text-background shadow-sm"
                    : "border-border/50 bg-background/55 text-foreground/80 hover:bg-background/80 hover:text-foreground",
                )}
              >
                <span>{label}</span>
                {typeof count === "number" && count > 0 ? (
                  <span
                    className={cn(
                      "rounded-full px-1.5 py-px text-[11px] font-bold tabular-nums",
                      isActive
                        ? "bg-background/20 text-background"
                        : "bg-foreground/[0.08] text-muted-foreground",
                    )}
                  >
                    {count.toLocaleString(locale)}
                  </span>
                ) : null}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Render active panel instantaneously without server round-trips */}
      {active === "about" && panels.about ? (
        <div className="mt-6 sm:mt-8">{panels.about}</div>
      ) : null}

      {active === "shipping" && panels.shipping ? (
        <div className="mt-6 sm:mt-8">{panels.shipping}</div>
      ) : null}

      {active === "reviews" && panels.reviews ? (
        <div className="mt-6 sm:mt-8">{panels.reviews}</div>
      ) : null}

      {active === "products" && panels.products ? (
        <div className="mt-6 sm:mt-8">{panels.products}</div>
      ) : null}

      {active === "home" && panels.home ? (
        <div className="mt-6 pb-6 sm:mt-8 sm:pb-8">{panels.home}</div>
      ) : null}
    </>
  );
}
