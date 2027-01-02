"use client";

import * as React from "react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import {
  Bell,
  Coins,
  FileText,
  Gift,
  Globe,
  Heart,
  Home,
  LayoutDashboard,
  LogIn,
  LogOut,
  MapPin,
  Menu,
  MessageSquare,
  Package,
  Settings,
  Settings2,
  Shield,
  ShoppingBag,
  ShoppingCart,
  Store,
  Truck,
  User,
  UserPlus,
  Users,
  Wallet,
} from "lucide-react";
import Link from "@/components/language/link";
import { usePathname, useRouter } from "@/hooks/use-locale-navigation";
import { useAuth } from "@/hooks/use-auth";
import { useCart } from "@/hooks/use-cart";
import { useWishlist } from "@/hooks/use-wishlist";
import { useLiveResource } from "@/hooks/use-live-resource";
import { useHydrated } from "@/hooks/use-client-value";
import { useAppSettings } from "@/providers/app-settings-provider";
import { signOutAndReload } from "@/lib/auth/auth-client";
import { getRoleDashboardPath } from "@/lib/access/role-dashboard";
import { isProductDetailPath } from "@/hooks/use-scroll-reveal";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { useSidebar } from "@/components/ui/sidebar";
import { SearchModal } from "@/components/admin/search-modal";
import { NotificationDrawer } from "@/components/admin/notification-drawer";
import { PreferencesDrawer } from "@/components/layout/preferences-drawer";
import { ElectronicsSectionHeading } from "@/components/store/sections/themes/electronics-section-heading";
import { USER_ROLES } from "@/config/app.config";
import { DEFAULT_STORE_NAME } from "@/config/branding.config";
import { type Locale } from "@/config/i18n.config";
import { cn } from "@/lib/utils";

function getInitials(name?: string | null, email?: string | null): string {
  const src = (name || email || "U").trim();
  const parts = src.split(/\s+/);
  if (parts.length >= 2) {
    return `${parts[0][0] ?? ""}${parts[1][0] ?? ""}`.toUpperCase();
  }
  return src.slice(0, 2).toUpperCase();
}

/**
 * Scroll-linked rotating profile avatar hook (Storify 1.0.3).
 * Uses direct DOM transform inside requestAnimationFrame for 120fps zero-re-render rotation.
 */
function useScrollRotateAvatarRef() {
  const avatarRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    let rafId = 0;

    const updateRotation = () => {
      rafId = 0;
      const el = avatarRef.current;
      if (!el) return;
      const scrollY = window.scrollY || document.documentElement.scrollTop || 0;
      const angle = (scrollY * 0.45) % 360;
      el.style.transform = `rotate(${angle.toFixed(1)}deg)`;
    };

    const onScroll = () => {
      if (!rafId) {
        rafId = window.requestAnimationFrame(updateRotation);
      }
    };

    updateRotation();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

  return avatarRef;
}

/**
 * Realistic bottom fade/glow cover behind the floating pill:
 * White fade-out in Light mode, Black fade-out in Dark mode (no harsh line under the pill).
 */
function BottomFadeGlowBackdrop() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-x-0 bottom-0 z-40 h-28 bg-gradient-to-t from-white via-white/85 to-transparent dark:from-black dark:via-black/85 dark:to-transparent print:hidden"
    />
  );
}

/* ============================================================================
 * 1. STOREFRONT / USER FLOATING PILL NAV (All-in-One)
 * ============================================================================ */

interface StoreFloatingNavProps {
  locale: Locale;
}

export function StoreFloatingNav({ locale }: StoreFloatingNavProps) {
  const t = useTranslations();
  const pathname = usePathname();
  const router = useRouter();
  const mounted = useHydrated();
  const { isAuthenticated, isLoading: sessionLoading, user } = useAuth();
  const { storeName } = useAppSettings();
  const { totalItems: cartCount } = useCart();
  const { items: wishlistItems, fetchWishlist, isSynced } = useWishlist();
  const [menuOpen, setMenuOpen] = useState(false);
  const avatarRotateRef = useScrollRotateAvatarRef();

  const resolvedStoreName =
    typeof storeName === "string" && storeName.trim()
      ? storeName.trim()
      : DEFAULT_STORE_NAME;

  const isLoading = sessionLoading || !mounted;
  const dashboardHref = getRoleDashboardPath(locale, user?.role);
  const isProductPage = isProductDetailPath(pathname);
  const isCheckoutPage =
    pathname === `/${locale}/checkout` ||
    pathname?.startsWith(`/${locale}/checkout/`);

  // Hide on checkout (to avoid covering Swipe-to-Pay) and product detail pages (ProductMobileBottomBar)
  const isVisible = mounted && !isCheckoutPage && !isProductPage;

  useEffect(() => {
    if (!isLoading && isAuthenticated && !isSynced && !dashboardHref) {
      fetchWishlist();
    }
  }, [isLoading, isAuthenticated, isSynced, fetchWishlist, dashboardHref]);

  const notificationsEnabled = !isLoading && isAuthenticated && !dashboardHref;
  const { data: notificationSnapshot } = useLiveResource<{
    counts?: { unread: number };
  }>(notificationsEnabled ? "/api/notifications?tab=unread&limit=1" : null);
  const unreadNotifications = notificationsEnabled
    ? (notificationSnapshot?.counts?.unread ?? 0)
    : 0;

  // Keep footer spacing clean above the floating pill
  useEffect(() => {
    if (typeof document === "undefined") return;
    const root = document.documentElement;
    root.style.setProperty(
      "--storify-bottom-nav-offset",
      isVisible ? "calc(4.75rem + env(safe-area-inset-bottom, 0px))" : "0px",
    );
    return () => {
      root.style.setProperty("--storify-bottom-nav-offset", "0px");
    };
  }, [isVisible]);

  // Close menu sheet on route change
  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  const openAuthSheet = (tab: "signin" | "signup") => {
    setMenuOpen(false);
    window.dispatchEvent(
      new CustomEvent("storify:open-auth-sheet", {
        detail: { tab, callbackUrl: pathname || `/${locale}` },
      }),
    );
  };

  const handleProfileClick = () => {
    if (!isAuthenticated) {
      openAuthSheet("signin");
      return;
    }
    if (dashboardHref) {
      router.push(dashboardHref);
      return;
    }
    router.push(`/${locale}/account/profile`);
  };

  const accountLinks = useMemo(
    () => [
      { label: "Overview", href: "/account", icon: LayoutDashboard },
      { label: "My Orders", href: "/account/orders", icon: Package },
      {
        label: "Notifications",
        href: "/account/notifications",
        icon: Bell,
        badge: unreadNotifications > 0 ? unreadNotifications : undefined,
      },
      { label: "Inbox", href: "/account/inbox", icon: MessageSquare },
      { label: "Quotes", href: "/account/quotes", icon: FileText },
      {
        label: "Wishlist",
        href: "/account/wishlist",
        icon: Heart,
        badge: wishlistItems.length > 0 ? wishlistItems.length : undefined,
      },
      { label: "Store credit", href: "/account/store-credit", icon: Wallet },
      { label: "Points", href: "/account/points", icon: Coins },
      { label: "Refer a friend", href: "/account/refer", icon: Gift },
      { label: "Affiliate", href: "/affiliate", icon: Users },
      { label: "Track Order", href: "/track-order", icon: Truck },
    ],
    [unreadNotifications, wishlistItems.length],
  );

  const settingsLinks = useMemo(
    () => [
      { label: "Profile", href: "/account/profile", icon: User },
      { label: "Preferences", href: "/account/preferences", icon: Settings2 },
      { label: "Addresses", href: "/account/addresses", icon: MapPin },
      { label: "Security", href: "/account/security", icon: Shield },
    ],
    [],
  );

  const exploreLinks = useMemo(
    () => [
      { label: "Home", href: "/", icon: Home },
      { label: "Shop All", href: "/products", icon: ShoppingBag },
      { label: "Sellers", href: "/sellers", icon: Store },
      {
        label: "Cart",
        href: "/cart",
        icon: ShoppingCart,
        badge: cartCount > 0 ? cartCount : undefined,
      },
    ],
    [cartCount],
  );

  if (!isVisible) return null;

  const initials = getInitials(user?.name, user?.email);

  const isActiveHref = (href: string) => {
    const localized = href === "/" ? `/${locale}` : `/${locale}${href}`;
    return pathname === localized || (href !== "/" && pathname?.startsWith(`${localized}/`));
  };

  return (
    <>
      <BottomFadeGlowBackdrop />

      <nav
        aria-label="Unified navigation"
        data-storify-floating-nav="store"
        className="pointer-events-none fixed inset-x-0 bottom-[calc(0.9rem+env(safe-area-inset-bottom,0px))] z-50 flex items-center justify-center px-3 print:hidden"
      >
        <div className="pointer-events-auto inline-flex items-center justify-center gap-2.5 rounded-full border-0 bg-background/95 px-3.5 py-1.5 shadow-[0_10px_30px_-8px_rgba(0,0,0,0.22)] ring-1 ring-border/40 dark:bg-neutral-950/95 dark:shadow-[0_12px_34px_-8px_rgba(0,0,0,0.8)] dark:ring-white/15">
          {/* Left: Three-bar icon + MENU text */}
          <button
            type="button"
            onClick={() => setMenuOpen(true)}
            aria-label="Open Menu"
            aria-expanded={menuOpen}
            className="inline-flex items-center justify-center gap-2 rounded-full px-2 py-1 text-xs font-extrabold tracking-wider text-foreground transition-transform active:scale-95"
          >
            <Menu className="h-4.5 w-4.5 shrink-0" aria-hidden />
            <span>MENU</span>
          </button>

          {/* Center vertical divider line | */}
          <span
            aria-hidden="true"
            className="h-6 w-px shrink-0 bg-foreground/20"
          />

          {/* Right: Circular User Profile Photo that rotates on page scroll */}
          <button
            type="button"
            onClick={handleProfileClick}
            aria-label={isAuthenticated ? "Account profile" : "Sign in"}
            className="relative inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition-transform active:scale-95"
          >
            <div
              ref={avatarRotateRef}
              style={{ willChange: "transform" }}
              className="flex h-9 w-9 items-center justify-center rounded-full"
            >
              <Avatar className="h-9 w-9 ring-2 ring-foreground/15">
                {user?.image ? (
                  <AvatarImage
                    src={user.image}
                    alt={user?.name || "Profile"}
                    className="object-cover"
                  />
                ) : null}
                <AvatarFallback className="bg-foreground text-[11px] font-bold text-background">
                  {isAuthenticated ? initials : <User className="h-4 w-4" />}
                </AvatarFallback>
              </Avatar>
            </div>
            {unreadNotifications > 0 ? (
              <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full bg-destructive ring-2 ring-background" />
            ) : null}
          </button>
        </div>
      </nav>

      {/* Admin-Panel-Style Vertical One-by-One User Menu Popup */}
      <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
        <SheetContent
          side="bottom"
          className="mx-auto max-h-[86dvh] w-full max-w-md overflow-hidden rounded-t-3xl border-0 bg-background p-0 shadow-2xl"
        >
          <div className="flex max-h-[86dvh] flex-col">
            {/* Centered Website Name Header inside Popup (exact Admin sidebar style) */}
            <SheetHeader className="border-b-0 px-5 pb-2 pt-5 text-center">
              <SheetTitle className="flex justify-center text-center">
                <ElectronicsSectionHeading
                  title={resolvedStoreName}
                  as="span"
                  className="text-center text-xl sm:text-2xl"
                />
              </SheetTitle>
              <SheetDescription className="text-center text-xs text-muted-foreground">
                {isAuthenticated
                  ? user?.name || user?.email
                  : "Browse store or sign in to your account"}
              </SheetDescription>
            </SheetHeader>

            {/* One-by-one vertical sidebar list (matches Admin DashboardSidebar) */}
            <div className="flex-1 space-y-4 overflow-y-auto overscroll-contain px-3 pb-6 pt-2">
              {/* Admin/Seller/Staff quick jump if signed in with dashboard role */}
              {dashboardHref ? (
                <div className="px-1">
                  <Link
                    href={dashboardHref}
                    onClick={() => setMenuOpen(false)}
                    className="flex items-center justify-center gap-2.5 rounded-xl bg-foreground px-4 py-2.5 text-sm font-bold text-background transition-opacity hover:opacity-90"
                  >
                    <LayoutDashboard className="h-4 w-4" />
                    <span>Open Dashboard</span>
                  </Link>
                </div>
              ) : null}

              {/* Auth buttons when guest */}
              {!isAuthenticated ? (
                <div className="grid grid-cols-2 gap-2 px-1">
                  <button
                    type="button"
                    onClick={() => openAuthSheet("signin")}
                    className="flex items-center justify-center gap-2 rounded-xl bg-foreground px-4 py-2.5 text-xs font-semibold text-background transition-opacity hover:opacity-90"
                  >
                    <LogIn className="h-4 w-4" />
                    <span>Log in</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => openAuthSheet("signup")}
                    className="flex items-center justify-center gap-2 rounded-xl border border-border px-4 py-2.5 text-xs font-semibold text-foreground transition-colors hover:bg-muted"
                  >
                    <UserPlus className="h-4 w-4" />
                    <span>Create account</span>
                  </button>
                </div>
              ) : null}

              {/* Group 1: Explore (one by one vertical list) */}
              <div>
                <p className="mb-1 px-3 text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground/70">
                  Explore
                </p>
                <div className="flex flex-col gap-0.5">
                  {exploreLinks.map((item) => {
                    const Icon = item.icon;
                    const active = isActiveHref(item.href);
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        onClick={() => setMenuOpen(false)}
                        className={cn(
                          "flex h-9 w-full items-center justify-between rounded-lg px-3 text-[13px] font-semibold transition-colors",
                          active
                            ? "bg-foreground/10 text-foreground"
                            : "text-foreground/75 hover:bg-muted/60 hover:text-foreground",
                        )}
                      >
                        <span className="flex items-center gap-3 truncate">
                          <Icon className="h-4 w-4 shrink-0" />
                          <span className="truncate">{item.label}</span>
                        </span>
                        {item.badge ? (
                          <span className="rounded-full bg-foreground px-1.5 py-0.5 text-[10px] font-bold text-background">
                            {item.badge}
                          </span>
                        ) : null}
                      </Link>
                    );
                  })}
                </div>
              </div>

              {/* Group 2: Account (one by one vertical list) */}
              {isAuthenticated && !dashboardHref ? (
                <>
                  <div>
                    <p className="mb-1 px-3 text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground/70">
                      Account
                    </p>
                    <div className="flex flex-col gap-0.5">
                      {accountLinks.map((item) => {
                        const Icon = item.icon;
                        const active = isActiveHref(item.href);
                        return (
                          <Link
                            key={item.href}
                            href={item.href}
                            onClick={() => setMenuOpen(false)}
                            className={cn(
                              "flex h-9 w-full items-center justify-between rounded-lg px-3 text-[13px] font-semibold transition-colors",
                              active
                                ? "bg-foreground/10 text-foreground"
                                : "text-foreground/75 hover:bg-muted/60 hover:text-foreground",
                            )}
                          >
                            <span className="flex items-center gap-3 truncate">
                              <Icon className="h-4 w-4 shrink-0" />
                              <span className="truncate">{item.label}</span>
                            </span>
                            {item.badge ? (
                              <span className="rounded-full bg-foreground px-1.5 py-0.5 text-[10px] font-bold text-background">
                                {item.badge}
                              </span>
                            ) : null}
                          </Link>
                        );
                      })}
                    </div>
                  </div>

                  {/* Group 3: Settings (one by one vertical list) */}
                  <div>
                    <p className="mb-1 px-3 text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground/70">
                      Settings
                    </p>
                    <div className="flex flex-col gap-0.5">
                      {settingsLinks.map((item) => {
                        const Icon = item.icon;
                        const active = isActiveHref(item.href);
                        return (
                          <Link
                            key={item.href}
                            href={item.href}
                            onClick={() => setMenuOpen(false)}
                            className={cn(
                              "flex h-9 w-full items-center gap-3 rounded-lg px-3 text-[13px] font-semibold transition-colors",
                              active
                                ? "bg-foreground/10 text-foreground"
                                : "text-foreground/75 hover:bg-muted/60 hover:text-foreground",
                            )}
                          >
                            <Icon className="h-4 w-4 shrink-0" />
                            <span className="truncate">{item.label}</span>
                          </Link>
                        );
                      })}
                    </div>
                  </div>
                </>
              ) : null}

              {/* Sign Out */}
              {isAuthenticated ? (
                <div className="pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      void signOutAndReload(locale);
                    }}
                    className="flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-destructive/10 px-4 text-xs font-bold text-destructive transition-colors hover:bg-destructive/15"
                  >
                    <LogOut className="h-4 w-4" />
                    <span>{t("auth.signOut")}</span>
                  </button>
                </div>
              ) : null}
            </div>
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
}

/* ============================================================================
 * 2. ADMIN / SELLER / STAFF FLOATING PILL NAV (Replaces AdminHeader & VendorHeader)
 * ============================================================================ */

interface DashboardFloatingNavProps {
  mode: "admin" | "vendor" | "staff";
  locale: Locale;
  user: {
    name: string;
    email: string;
    image?: string;
  };
  role?: string;
  posEnabled?: boolean;
  canOpenSettings?: boolean;
}

export function DashboardFloatingNav({
  mode,
  locale,
  user,
  role,
  posEnabled = false,
  canOpenSettings = false,
}: DashboardFloatingNavProps) {
  const router = useRouter();
  const { toggleSidebar } = useSidebar();
  const avatarRotateRef = useScrollRotateAvatarRef();

  const isAdmin = mode === "admin" && role === USER_ROLES.ADMIN;
  const posHref =
    mode === "admin"
      ? `/${locale}/admin/pos`
      : mode === "vendor"
        ? `/${locale}/vendor/pos`
        : `/${locale}/staff/pos`;
  const settingsHref =
    mode === "admin"
      ? "/admin/settings/general"
      : mode === "vendor"
        ? "/vendor/settings"
        : null;
  const profileHref =
    mode === "admin"
      ? `/${locale}/admin/settings/general`
      : mode === "vendor"
        ? `/${locale}/vendor/settings?tab=account`
        : `/${locale}/staff/dashboard`;

  const initials = getInitials(user.name, user.email);

  return (
    <>
      <PreferencesDrawer locale={locale} showTrigger={false} />
      <BottomFadeGlowBackdrop />

      <nav
        aria-label="Dashboard floating navigation"
        data-storify-floating-nav={mode}
        className="pointer-events-none fixed inset-x-0 bottom-[calc(0.9rem+env(safe-area-inset-bottom,0px))] z-50 flex items-center justify-center px-3 print:hidden"
      >
        <div className="pointer-events-auto inline-flex max-w-full items-center justify-center gap-1.5 rounded-full border-0 bg-background/95 px-3 py-1.5 shadow-[0_10px_30px_-8px_rgba(0,0,0,0.22)] ring-1 ring-border/40 dark:bg-neutral-950/95 dark:shadow-[0_12px_34px_-8px_rgba(0,0,0,0.8)] dark:ring-white/15 sm:gap-2">
          {/* Left: Three-bar icon + MENU text -> toggles existing Admin/Seller/Staff Sidebar Popup */}
          <button
            type="button"
            onClick={() => toggleSidebar()}
            aria-label="Open Dashboard Menu"
            className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-full px-2 py-1 text-xs font-extrabold tracking-wider text-foreground transition-transform active:scale-95"
          >
            <Menu className="h-4.5 w-4.5 shrink-0" aria-hidden />
            <span>MENU</span>
          </button>

          {/* Compact Header Icons moved from Admin/Seller Header into the pill */}
          <div className="flex items-center gap-0.5">
            {mode === "admin" ? (
              <SearchModal triggerClassName="h-8 w-8 rounded-full p-0 justify-center [&_span]:hidden [&_kbd]:hidden" />
            ) : null}

            {posEnabled ? (
              <Link
                href={posHref}
                aria-label="POS"
                title="POS"
                className="inline-flex h-8 w-8 items-center justify-center rounded-full text-foreground/80 transition-colors hover:bg-foreground/10 hover:text-foreground"
              >
                <ShoppingCart className="h-4 w-4" aria-hidden />
              </Link>
            ) : null}

            <Link
              href={`/${locale}`}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Browse Website"
              title="Browse Website"
              className="inline-flex h-8 w-8 items-center justify-center rounded-full text-foreground/80 transition-colors hover:bg-foreground/10 hover:text-foreground"
            >
              <Globe className="h-4 w-4" aria-hidden />
            </Link>

            <NotificationDrawer locale={locale} />

            {(isAdmin || (mode === "vendor" && canOpenSettings)) && settingsHref ? (
              <Link
                href={settingsHref}
                aria-label="Settings"
                title="Settings"
                className="inline-flex h-8 w-8 items-center justify-center rounded-full text-foreground/80 transition-colors hover:bg-foreground/10 hover:text-foreground"
              >
                <Settings className="h-4 w-4" aria-hidden />
              </Link>
            ) : null}
          </div>

          {/* Center vertical divider line | */}
          <span
            aria-hidden="true"
            className="h-6 w-px shrink-0 bg-foreground/20"
          />

          {/* Right: Circular Profile Photo that rotates on page scroll */}
          <button
            type="button"
            onClick={() => router.push(profileHref)}
            aria-label={user.name || "Profile"}
            title={user.name || "Profile"}
            className="relative inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition-transform active:scale-95"
          >
            <div
              ref={avatarRotateRef}
              style={{ willChange: "transform" }}
              className="flex h-9 w-9 items-center justify-center rounded-full"
            >
              <Avatar className="h-9 w-9 ring-2 ring-foreground/15">
                {user.image ? (
                  <AvatarImage
                    src={user.image}
                    alt={user.name || "Profile"}
                    className="object-cover"
                  />
                ) : null}
                <AvatarFallback className="bg-foreground text-[11px] font-bold text-background">
                  {initials}
                </AvatarFallback>
              </Avatar>
            </div>
          </button>
        </div>
      </nav>
    </>
  );
}
