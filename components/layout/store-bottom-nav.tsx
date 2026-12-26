"use client";

import { useEffect, useMemo, useState } from "react";
import { usePathname, useRouter } from "@/hooks/use-locale-navigation";
import { useTranslations } from "next-intl";
import { User } from "lucide-react";

import { cn } from "@/lib/utils";
import { useAuth } from "@/hooks/use-auth";
import { useCart } from "@/hooks/use-cart";
import { useWishlist } from "@/hooks/use-wishlist";
import { useLiveResource } from "@/hooks/use-live-resource";
import { buildLoginUrl } from "@/lib/auth/return-path";
import { getRoleDashboardPath } from "@/lib/access/role-dashboard";
import { AccountDrawer } from "@/components/layout/account-drawer";
import type {
  DemoCredential,
  OAuthEnabled,
} from "@/components/auth/login-form";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { useMobileMenu } from "@/stores/mobile-menu";
import { useHydrated } from "@/hooks/use-client-value";
import { type Locale } from "@/config/i18n.config";
import { TabBar, type TabItem } from "@/components/tab-bar";
import { isProductDetailPath, useScrollReveal } from "@/hooks/use-scroll-reveal";
import { setHeaderOverlayTitle } from "@/components/store/header-breadcrumb-bridge";
import {
  getDefaultBottomBarSettings,
  normalizeBottomBarSettings,
  type BottomBarSettings,
  type BottomBarTabConfig,
} from "@/lib/site-config/bottom-bar-config";

interface StoreBottomNavProps {
  locale: Locale;
  oauthEnabled: OAuthEnabled;
  demoCredentials: DemoCredential[];
  emailVerificationRequired: boolean;
  bottomBarSettings?: BottomBarSettings;
}

function getInitials(name: string) {
  return name
    .split(" ")
    .map((part) => part[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);
}

function withLocalePrefix(locale: Locale, href: string): string {
  if (/^https?:\/\//i.test(href)) return href;
  const clean = href.startsWith("/") ? href : `/${href}`;
  if (clean === "/") return `/${locale}`;
  if (clean === `/${locale}` || clean.startsWith(`/${locale}/`)) return clean;
  return `/${locale}${clean}`;
}

/**
 * Mobile bottom navigation powered by Motion Brew's animated TabBar,
 * configured from Online Store -> Navigation -> Bottom Bar.
 */
export function StoreBottomNav({
  locale,
  oauthEnabled,
  demoCredentials,
  emailVerificationRequired,
  bottomBarSettings,
}: StoreBottomNavProps) {
  const t = useTranslations();
  const pathname = usePathname();
  const router = useRouter();
  const { isAuthenticated, isLoading: sessionLoading, user } = useAuth();
  const mounted = useHydrated();
  const isLoading = sessionLoading || !mounted;

  const isMenuOpen = useMobileMenu((state) => state.isOpen);
  const setMenuOpen = useMobileMenu((state) => state.setOpen);
  const [isAccountOpen, setIsAccountOpen] = useState(false);
  const [optimisticTabId, setOptimisticTabId] = useState<string | null>(null);
  const [footerVisible, setFooterVisible] = useState(false);

  const { totalItems: cartCount } = useCart();
  const { items: wishlistItems, fetchWishlist, isSynced } = useWishlist();

  const config = useMemo(
    () =>
      bottomBarSettings
        ? normalizeBottomBarSettings(bottomBarSettings)
        : getDefaultBottomBarSettings(),
    [bottomBarSettings],
  );

  const dashboardHref = getRoleDashboardPath(locale, user?.role);
  const isProductPage = isProductDetailPath(pathname);
  const { visible: scrollVisible } = useScrollReveal({
    enabled: !isMenuOpen && !isAccountOpen,
    topOffset: 24,
    hideThreshold: 6,
    showThreshold: 14,
    idleHideMs: config.idleAutoHide ? config.idleHideSeconds * 1000 : 0,
    showDelayMs: 0,
    hideDelayMs: 0,
  });

  useEffect(() => {
    if (!isLoading && isAuthenticated && !isSynced && !dashboardHref) {
      fetchWishlist();
    }
  }, [isLoading, isAuthenticated, isSynced, fetchWishlist, dashboardHref]);

  const notificationsEnabled = !isLoading && isAuthenticated && !dashboardHref;
  const { data: notificationSnapshot, refresh: refreshNotifications } =
    useLiveResource<{ counts?: { unread: number } }>(
      notificationsEnabled ? "/api/notifications?tab=unread&limit=1" : null,
    );
  const unreadNotifications = notificationsEnabled
    ? (notificationSnapshot?.counts?.unread ?? 0)
    : 0;

  useEffect(() => {
    if (!notificationsEnabled) return;
    const onStatsChanged = () => void refreshNotifications();
    window.addEventListener("account:stats-changed", onStatsChanged);
    return () =>
      window.removeEventListener("account:stats-changed", onStatsChanged);
  }, [notificationsEnabled, refreshNotifications]);

  const home = `/${locale}`;
  const wishlistPath = `/${locale}/account/wishlist`;
  const notificationsPath = `/${locale}/account/notifications`;
  const accountPath = `/${locale}/account`;

  const resolveDestination = (tab: BottomBarTabConfig): string => {
    switch (tab.action) {
      case "home":
        return home;
      case "products":
        return `/${locale}/products`;
      case "search":
        return `/${locale}/products?focus=search`;
      case "categories":
        return `/${locale}/categories`;
      case "cart":
        return `/${locale}/cart`;
      case "wishlist":
        return isAuthenticated
          ? wishlistPath
          : buildLoginUrl(locale, wishlistPath);
      case "notifications":
        return isAuthenticated
          ? notificationsPath
          : buildLoginUrl(locale, notificationsPath);
      case "account":
        return dashboardHref || accountPath;
      case "custom":
        return withLocalePrefix(locale, tab.href || "/");
      case "menu":
      default:
        return home;
    }
  };

  const enabledTabs = useMemo(() => {
    return config.tabs
      .filter((tab) => tab.enabled)
      .filter((tab) => {
        if (dashboardHref && (tab.action === "wishlist" || tab.action === "notifications")) {
          return false;
        }
        return true;
      });
  }, [config.tabs, dashboardHref]);

  const tabItems: TabItem[] = useMemo(() => {
    return enabledTabs.map((tab) => {
      let badge = 0;
      if (config.showBadges && mounted) {
        if (tab.action === "cart" && cartCount > 0) badge = cartCount;
        else if (tab.action === "wishlist" && wishlistItems.length > 0) badge = wishlistItems.length;
        else if (tab.action === "notifications" && unreadNotifications > 0) badge = unreadNotifications;
      }

      const isAccountAvatar =
        tab.action === "account" && !isLoading && !dashboardHref && isAuthenticated && Boolean(user);

      const label =
        tab.action === "account" && !isLoading && dashboardHref
          ? t.has("common.dashboard")
            ? t("common.dashboard")
            : "Dashboard"
          : tab.label;

      const icon =
        tab.action === "account" && !isLoading && dashboardHref
          ? "dashboard"
          : tab.icon;

      return {
        id: tab.id,
        label,
        icon,
        badge: badge > 0 ? badge : undefined,
        customIcon: isAccountAvatar && user ? (
          <Avatar className="size-[22px] ring-1 ring-current/25">
            <AvatarImage
              src={user.image || undefined}
              alt=""
              referrerPolicy="no-referrer"
            />
            <AvatarFallback className="text-[9px] font-semibold">
              {user.name ? (
                getInitials(user.name)
              ) : (
                <User className="size-3" aria-hidden="true" />
              )}
            </AvatarFallback>
          </Avatar>
        ) : undefined,
      };
    });
  }, [
    enabledTabs,
    config.showBadges,
    mounted,
    cartCount,
    wishlistItems.length,
    unreadNotifications,
    isLoading,
    dashboardHref,
    isAuthenticated,
    user,
    t,
  ]);

  const within = (path: string) =>
    pathname === path || pathname.startsWith(`${path}/`);

  const matchedTabId = useMemo(() => {
    if (isMenuOpen) {
      const menuTab = enabledTabs.find((tab) => tab.action === "menu");
      if (menuTab) return menuTab.id;
    }
    if (isAccountOpen) {
      const accountTab = enabledTabs.find((tab) => tab.action === "account");
      if (accountTab) return accountTab.id;
    }

    for (const tab of enabledTabs) {
      if (tab.action === "home" && (pathname === home || pathname === `${home}/`)) {
        return tab.id;
      }
      if (tab.action === "wishlist" && within(wishlistPath)) return tab.id;
      if (tab.action === "notifications" && within(notificationsPath)) return tab.id;
      if (
        tab.action === "account" &&
        ((dashboardHref && within(dashboardHref)) ||
          (within(accountPath) && !within(wishlistPath) && !within(notificationsPath)))
      ) {
        return tab.id;
      }
      if (tab.action === "cart" && within(`/${locale}/cart`)) return tab.id;
      if (tab.action === "categories" && within(`/${locale}/categories`)) return tab.id;
      if ((tab.action === "products" || tab.action === "search") && within(`/${locale}/products`)) {
        return tab.id;
      }
      if (tab.action === "custom") {
        const dest = withLocalePrefix(locale, tab.href || "/").split("?")[0];
        if (dest !== home && within(dest)) return tab.id;
      }
    }

    return null;
  }, [
    enabledTabs,
    isMenuOpen,
    isAccountOpen,
    pathname,
    home,
    wishlistPath,
    notificationsPath,
    accountPath,
    dashboardHref,
    locale,
  ]);

  // Sync Account drawer popup title into header Box 2 while open
  useEffect(() => {
    if (isAccountOpen) {
      setHeaderOverlayTitle(t.has("common.account") ? t("common.account") : "Account");
      return () => setHeaderOverlayTitle(null);
    }
    return undefined;
  }, [isAccountOpen, t]);

  // Reset optimistic highlight once the new route commits
  useEffect(() => {
    setOptimisticTabId(null);
    setFooterVisible(false);
  }, [pathname]);

  // Hide bottom navigation bar immediately as soon as the footer starts entering the viewport on any page
  useEffect(() => {
    if (typeof window === "undefined") return;

    let io: IntersectionObserver | null = null;
    let observedFooter: Element | null = null;

    const checkFooterInView = () => {
      const footer = document.querySelector("footer");
      if (!footer) {
        setFooterVisible(false);
        return;
      }
      const rect = footer.getBoundingClientRect();
      // Hide as soon as the top of the footer enters the viewport
      setFooterVisible(rect.top < window.innerHeight - 4 && rect.bottom > 0);
    };

    const attachObserver = () => {
      const footer = document.querySelector("footer");
      if (!footer || footer === observedFooter) return;
      io?.disconnect();
      observedFooter = footer;
      if (typeof IntersectionObserver !== "undefined") {
        io = new IntersectionObserver(
          (entries) => {
            const entry = entries[0];
            if (entry) {
              setFooterVisible(entry.isIntersecting);
            }
          },
          { threshold: 0, rootMargin: "0px 0px 0px 0px" },
        );
        io.observe(footer);
      }
      checkFooterInView();
    };

    attachObserver();

    // Watch for dynamically mounted footers (Suspense / route transitions)
    const mo =
      typeof MutationObserver !== "undefined"
        ? new MutationObserver(() => attachObserver())
        : null;
    mo?.observe(document.body, { childList: true, subtree: true });

    window.addEventListener("scroll", checkFooterInView, { passive: true });
    window.addEventListener("resize", checkFooterInView, { passive: true });

    return () => {
      io?.disconnect();
      mo?.disconnect();
      window.removeEventListener("scroll", checkFooterInView);
      window.removeEventListener("resize", checkFooterInView);
    };
  }, [pathname]);

  // Prefetch all enabled internal tab routes so tapping opens pages dramatically faster
  useEffect(() => {
    if (!mounted || isProductPage || !config.enabled) return;
    for (const tab of enabledTabs) {
      if (tab.action === "menu") continue;
      if (tab.action === "account" && !isAuthenticated && !dashboardHref) continue;
      const dest = resolveDestination(tab);
      if (dest && !/^https?:\/\//i.test(dest) && dest !== pathname) {
        try {
          router.prefetch(dest);
        } catch {
          // Ignore prefetch errors
        }
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mounted, isProductPage, config.enabled, enabledTabs, isAuthenticated, dashboardHref, locale]);

  const activeTabId = matchedTabId ?? enabledTabs[0]?.id ?? "";

  // Show Bottom Navigation ONLY on pages that belong to the Bottom Navigation tabs
  // (hide on product details, privacy policy, terms, checkout, legal/info pages, etc.)
  const isBottomNavVisible = Boolean(
    config.enabled && tabItems.length > 0 && !isProductPage && matchedTabId,
  );

  const isBarActivelyShown = isBottomNavVisible && scrollVisible && !footerVisible;

  useEffect(() => {
    if (typeof document === "undefined") return;
    const root = document.documentElement;
    const applyOffset = () => {
      const isDesktop = window.innerWidth >= 1280;
      const offset =
        !isDesktop && isBarActivelyShown
          ? "calc(4.75rem + env(safe-area-inset-bottom, 0px))"
          : "0px";
      root.style.setProperty("--storify-bottom-nav-offset", offset);
      root.style.setProperty("--storify-bottom-nav-visible", !isDesktop && isBarActivelyShown ? "1" : "0");
    };
    applyOffset();
    window.addEventListener("resize", applyOffset, { passive: true });
    return () => {
      window.removeEventListener("resize", applyOffset);
      root.style.setProperty("--storify-bottom-nav-offset", "0px");
      root.style.setProperty("--storify-bottom-nav-visible", "0");
    };
  }, [isBarActivelyShown]);

  if (!isBottomNavVisible) {
    return null;
  }

  const handleSelect = (id: string) => {
    const selected = enabledTabs.find((tab) => tab.id === id);
    if (!selected) return;

    if (selected.action === "menu") {
      setMenuOpen(!isMenuOpen);
      return;
    }
    if (selected.action === "account" && !isLoading && !isAuthenticated && !dashboardHref) {
      setIsAccountOpen(!isAccountOpen);
      return;
    }

    const destination = resolveDestination(selected);
    if (/^https?:\/\//i.test(destination)) {
      window.location.assign(destination);
      return;
    }
    if (destination !== pathname) {
      // Animate active tab pill & icon immediately at 0ms while Next.js navigates
      setOptimisticTabId(id);
      router.push(destination);
    }
  };

  const handleActionPress = () => {
    const destination = withLocalePrefix(locale, config.actionHref || "/products");
    if (/^https?:\/\//i.test(destination)) {
      window.location.assign(destination);
      return;
    }
    router.push(destination);
  };

  // Expose bottom nav height as a CSS var so footer & page bottoms lift cleanly
  // above the bar on mobile when present, and stay flush when hidden/desktop.


  const navLabel = t.has("common.navigation")
    ? t("common.navigation")
    : "Main navigation";

  return (
    <>
      <div
        className={cn(
          "pointer-events-none fixed inset-x-0 bottom-0 z-40 flex justify-center px-3",
          "pb-[calc(0.65rem+env(safe-area-inset-bottom))] xl:hidden",
        )}
      >
        <TabBar
          tabs={tabItems}
          variant={config.variant}
          size={config.size}
          colorMode={config.colorMode}
          glassy={config.glassy}
          bgOpacity={config.bgOpacity}
          hidden={!scrollVisible || footerVisible}
          value={optimisticTabId ?? activeTabId}
          onChange={handleSelect}
          actionLabel={config.actionLabel}
          actionIcon={config.actionIcon}
          onAction={handleActionPress}
          ariaLabel={navLabel}
          className="pointer-events-auto"
        />
      </div>

      {!isAuthenticated && (
        <AccountDrawer
          locale={locale}
          isOpen={isAccountOpen}
          setIsOpen={setIsAccountOpen}
          oauthEnabled={oauthEnabled}
          demoCredentials={demoCredentials}
          emailVerificationRequired={emailVerificationRequired}
        />
      )}
    </>
  );
}
