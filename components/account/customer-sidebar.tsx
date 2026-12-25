"use client";

import * as React from "react";
import Link from "@/components/language/link";
import { usePathname } from "@/hooks/use-locale-navigation";
import { useTranslations } from "next-intl";
import { Handshake, LogOut } from "lucide-react";
import { cn } from "@/lib/utils";
import { signOutAndReload } from "@/lib/auth/auth-client";
import { useAppSettings } from "@/providers/app-settings-provider";
import {
  dashboardLinks,
  settingsLinks,
  type AccountNavLink,
  type AccountStats,
} from "./account-nav-links";

const AFFILIATE_NAV_LINK: AccountNavLink = {
  labelKey: "affiliate.nav.title",
  labelFallback: "Affiliate",
  href: "/account/affiliate",
  icon: Handshake,
};

interface CustomerSidebarProps {
  locale: string;
  stats?: AccountStats;
  showAffiliateLink?: boolean;
}

const rowClassName =
  "flex min-h-11 items-center gap-3 rounded-xl px-3 py-2.5 transition-colors";

/**
 * Transparent Account Navigation (Storify v3.4.4):
 * - Mobile (< lg): compact single-line transparent horizontal pill strip so the user
 *   immediately sees their Welcome / Balance / Overview at the top and can switch
 *   to any real Account subpage in 1 tap (with Bottom Navigation Bar staying visible).
 * - Desktop (>= lg): clean borderless transparent sidebar.
 */
export function CustomerSidebar({
  locale,
  stats = {},
  showAffiliateLink = false,
}: CustomerSidebarProps) {
  const t = useTranslations();
  const pathname = usePathname();
  const { loyaltyEnabled } = useAppSettings();
  const [liveStats, setLiveStats] = React.useState(stats);

  React.useEffect(() => {
    let isActive = true;

    const onStatsChanged = async () => {
      try {
        const res = await fetch("/api/user/account-stats");
        const json = await res.json().catch(() => null);
        if (!isActive || !res.ok || !json?.success) return;
        const nextStats = json?.data?.stats;
        if (nextStats) setLiveStats(nextStats);
      } catch {}
    };

    window.addEventListener("account:stats-changed", onStatsChanged);
    return () => {
      isActive = false;
      window.removeEventListener("account:stats-changed", onStatsChanged);
    };
  }, []);

  const label = (link: AccountNavLink) =>
    link.labelFallback && !t.has(link.labelKey)
      ? link.labelFallback
      : t(link.labelKey);

  const isItemActive = (href: string) => {
    const fullPath = `/${locale}${href}`;
    if (href === "/account") return pathname === fullPath;
    return pathname === fullPath || pathname.startsWith(`${fullPath}/`);
  };

  const dashboardGroup = (
    showAffiliateLink ? [...dashboardLinks, AFFILIATE_NAV_LINK] : dashboardLinks
  ).filter((link) => !link.hideInSidebar && (loyaltyEnabled || !link.requiresLoyalty));
  const settingsGroup = settingsLinks.filter((link) => !link.hideInSidebar);
  const allMobileLinks = [...dashboardGroup, ...settingsGroup];

  const renderDesktopLink = (link: AccountNavLink) => {
    const Icon = link.icon;
    const active = isItemActive(link.href);
    const rawCount = link.countKey ? liveStats[link.countKey] : undefined;
    const count = typeof rawCount === "number" ? rawCount : 0;

    return (
      <Link
        key={link.href}
        prefetch={false}
        href={`/${locale}${link.href}`}
        data-active={active || undefined}
        className={cn(
          rowClassName,
          active
            ? "bg-primary/12 text-primary font-semibold"
            : "text-foreground/85 hover:bg-foreground/[0.05] hover:text-foreground",
        )}
      >
        <span
          className={cn(
            "flex size-7 shrink-0 items-center justify-center rounded-lg",
            active
              ? "bg-primary/15 text-primary"
              : "bg-foreground/[0.06] text-muted-foreground",
          )}
        >
          <Icon className="size-4" aria-hidden />
        </span>
        <span className="min-w-0 flex-1 truncate text-sm font-medium">
          {label(link)}
        </span>
        {count > 0 && (
          <span className="shrink-0 rounded-full bg-primary/12 px-2 py-0.5 text-[10px] font-bold tabular-nums text-primary">
            {count > 99 ? "99+" : count}
          </span>
        )}
      </Link>
    );
  };

  return (
    <>
      {/* Mobile: Single-line transparent horizontal quick-nav strip */}
      <nav
        aria-label="Account sections"
        className="w-full overflow-x-auto pb-1 lg:hidden [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        <div className="flex w-max items-center gap-1.5">
          {allMobileLinks.map((link) => {
            const Icon = link.icon;
            const active = isItemActive(link.href);
            const rawCount = link.countKey ? liveStats[link.countKey] : undefined;
            const count = typeof rawCount === "number" ? rawCount : 0;
            return (
              <Link
                key={link.href}
                prefetch={false}
                href={`/${locale}${link.href}`}
                data-active={active || undefined}
                className={cn(
                  "inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full px-3 text-xs font-medium transition-colors active:scale-95",
                  active
                    ? "bg-primary text-primary-foreground shadow-xs"
                    : "bg-foreground/[0.05] text-foreground/85 hover:bg-foreground/[0.09]",
                )}
              >
                <Icon className="size-3.5 shrink-0" aria-hidden />
                <span className="whitespace-nowrap">{label(link)}</span>
                {count > 0 && (
                  <span
                    className={cn(
                      "rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none tabular-nums",
                      active
                        ? "bg-white/20 text-primary-foreground"
                        : "bg-primary/15 text-primary",
                    )}
                  >
                    {count > 99 ? "99+" : count}
                  </span>
                )}
              </Link>
            );
          })}
        </div>
      </nav>

      {/* Desktop: Clean transparent borderless sidebar */}
      <aside className="hidden w-64 shrink-0 space-y-5 lg:block">
        <div className="space-y-0.5 bg-transparent">
          {dashboardGroup.map(renderDesktopLink)}
        </div>

        <div>
          <p className="mb-1.5 px-3 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
            {t("admin.settings.title")}
          </p>
          <div className="space-y-0.5 bg-transparent">
            {settingsGroup.map(renderDesktopLink)}
          </div>
        </div>

        <div className="pt-1">
          <button
            type="button"
            onClick={() => signOutAndReload(locale)}
            className={cn(
              rowClassName,
              "w-full text-left text-destructive hover:bg-destructive/10",
            )}
          >
            <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-destructive/10 text-destructive">
              <LogOut className="size-4" aria-hidden />
            </span>
            <span className="min-w-0 flex-1 truncate text-sm font-medium">
              {t("auth.signOut")}
            </span>
          </button>
        </div>
      </aside>
    </>
  );
}
