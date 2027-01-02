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
import { USER_ROLES } from "@/config/app.config";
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

const FLOATING_PILL_STYLE: React.CSSProperties = {
  background:
    "linear-gradient(145deg, rgb(var(--glass-surface-rgb, 255 255 255) / 56%), rgb(var(--glass-surface-rgb, 255 255 255) / 42%))",
  WebkitBackdropFilter: "blur(48px) saturate(210%)",
  backdropFilter: "blur(48px) saturate(210%)",
};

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
  const { totalItems: cartCount } = useCart();
  const { items: wishlistItems, fetchWishlist, isSynced } = useWishlist();
  const [menuOpen, setMenuOpen] = useState(false);
  const avatarRotateRef = useScrollRotateAvatarRef();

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

  return (
    <>
      <nav
        aria-label="Unified navigation"
        data-storify-floating-nav="store"
        className="pointer-events-none fixed inset-x-0 bottom-[calc(0.85rem+env(safe-area-inset-bottom,0px))] z-50 flex justify-center px-3 print:hidden"
      >
        <div
          style={FLOATING_PILL_STYLE}
          className="pointer-events-auto inline-flex items-center gap-2.5 rounded-full border border-border/50 px-3.5 py-1.5 shadow-[0_12px_36px_-10px_rgba(0,0,0,0.28)] dark:border-white/15 dark:shadow-[0_14px_38px_-10px_rgba(0,0,0,0.72)]"
        >
          {/* Left: Three-bar icon + MENU text */}
          <button
            type="button"
            onClick={() => setMenuOpen(true)}
            aria-label="Open Menu"
            aria-expanded={menuOpen}
            className="inline-flex items-center gap-2 rounded-full px-2 py-1 text-xs font-extrabold tracking-wider text-foreground transition-transform active:scale-95"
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
              className="h-9 w-9 rounded-full"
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

      {/* Bottom Sheet Popup for User Menu */}
      <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
        <SheetContent
          side="bottom"
          className="mx-auto max-h-[85dvh] w-full max-w-xl overflow-hidden rounded-t-3xl border-t border-border/60 bg-background/95 p-0 backdrop-blur-2xl"
        >
          <div className="flex max-h-[85dvh] flex-col">
            <SheetHeader className="border-b border-border/50 px-5 pb-3.5 pt-4 text-left">
              <div className="flex items-center justify-between gap-3 pr-8">
                <div className="flex min-w-0 items-center gap-3">
                  <Avatar className="h-10 w-10 ring-1 ring-border">
                    {user?.image ? (
                      <AvatarImage
                        src={user.image}
                        alt={user?.name || "User"}
                        className="object-cover"
                      />
                    ) : null}
                    <AvatarFallback className="bg-foreground text-xs font-bold text-background">
                      {isAuthenticated ? initials : <User className="h-4 w-4" />}
                    </AvatarFallback>
                  </Avatar>
                  <div className="min-w-0">
                    <SheetTitle className="truncate text-base font-bold">
                      {isAuthenticated ? user?.name || "My Account" : "Menu"}
                    </SheetTitle>
                    <SheetDescription className="truncate text-xs text-muted-foreground">
                      {isAuthenticated
                        ? user?.email
                        : "Sign in to manage orders, wishlist & credits"}
                    </SheetDescription>
                  </div>
                </div>
              </div>
            </SheetHeader>

            <div className="flex-1 space-y-5 overflow-y-auto overscroll-contain px-5 py-4">
              {/* Quick Storefront Navigation */}
              <div>
                <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                  Explore
                </p>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {exploreLinks.map((item) => {
                    const Icon = item.icon;
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        onClick={() => setMenuOpen(false)}
                        className="flex items-center justify-between gap-2 rounded-xl border border-border/60 bg-foreground/[0.02] px-3 py-2.5 text-xs font-semibold text-foreground transition-colors hover:bg-foreground/[0.06]"
                      >
                        <span className="flex items-center gap-2 truncate">
                          <Icon className="h-4 w-4 shrink-0 text-muted-foreground" />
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

              {/* Admin/Seller/Staff quick jump if signed in with dashboard role */}
              {dashboardHref ? (
                <Link
                  href={dashboardHref}
                  onClick={() => setMenuOpen(false)}
                  className="flex items-center justify-between rounded-xl bg-foreground px-4 py-3 text-sm font-bold text-background transition-opacity hover:opacity-90"
                >
                  <span className="flex items-center gap-2.5">
                    <LayoutDashboard className="h-4 w-4" />
                    <span>Open Dashboard</span>
                  </span>
                </Link>
              ) : null}

              {/* Auth buttons when guest */}
              {!isAuthenticated ? (
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => openAuthSheet("signin")}
                    className="flex items-center justify-center gap-2 rounded-xl bg-foreground px-4 py-3 text-sm font-semibold text-background transition-opacity hover:opacity-90"
                  >
                    <LogIn className="h-4 w-4" />
                    <span>Log in</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => openAuthSheet("signup")}
                    className="flex items-center justify-center gap-2 rounded-xl border border-border px-4 py-3 text-sm font-semibold text-foreground transition-colors hover:bg-muted"
                  >
                    <UserPlus className="h-4 w-4" />
                    <span>Create account</span>
                  </button>
                </div>
              ) : null}

              {/* Account Links */}
              {isAuthenticated && !dashboardHref ? (
                <>
                  <div>
                    <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                      Account
                    </p>
                    <div className="grid grid-cols-2 gap-2">
                      {accountLinks.map((item) => {
                        const Icon = item.icon;
                        return (
                          <Link
                            key={item.href}
                            href={item.href}
                            onClick={() => setMenuOpen(false)}
                            className="flex items-center justify-between gap-2 rounded-xl border border-border/60 bg-foreground/[0.02] px-3 py-2.5 text-xs font-semibold text-foreground transition-colors hover:bg-foreground/[0.06]"
                          >
                            <span className="flex items-center gap-2 truncate">
                              <Icon className="h-4 w-4 shrink-0 text-muted-foreground" />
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

                  {/* Settings Links */}
                  <div>
                    <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                      Settings
                    </p>
                    <div className="grid grid-cols-2 gap-2">
                      {settingsLinks.map((item) => {
                        const Icon = item.icon;
                        return (
                          <Link
                            key={item.href}
                            href={item.href}
                            onClick={() => setMenuOpen(false)}
                            className="flex items-center gap-2 rounded-xl border border-border/60 bg-foreground/[0.02] px-3 py-2.5 text-xs font-semibold text-foreground transition-colors hover:bg-foreground/[0.06]"
                          >
                            <Icon className="h-4 w-4 shrink-0 text-muted-foreground" />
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
                <div className="border-t border-border/50 pt-3">
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      void signOutAndReload(locale);
                    }}
                    className="flex w-full items-center justify-center gap-2 rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-2.5 text-xs font-bold text-destructive transition-colors hover:bg-destructive/15"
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
      {/* Hidden PreferencesDrawer listener so sidebar preferences action continues to work */}
      <PreferencesDrawer locale={locale} showTrigger={false} />

      <nav
        aria-label="Dashboard floating navigation"
        data-storify-floating-nav={mode}
        className="pointer-events-none fixed inset-x-0 bottom-[calc(0.85rem+env(safe-area-inset-bottom,0px))] z-50 flex justify-center px-3 print:hidden"
      >
        <div
          style={FLOATING_PILL_STYLE}
          className="pointer-events-auto inline-flex max-w-full items-center gap-1.5 rounded-full border border-border/50 px-3 py-1.5 shadow-[0_12px_36px_-10px_rgba(0,0,0,0.28)] dark:border-white/15 dark:shadow-[0_14px_38px_-10px_rgba(0,0,0,0.72)] sm:gap-2"
        >
          {/* Left: Three-bar icon + MENU text -> toggles existing Admin/Seller/Staff Sidebar Popup */}
          <button
            type="button"
            onClick={() => toggleSidebar()}
            aria-label="Open Dashboard Menu"
            className="inline-flex shrink-0 items-center gap-1.5 rounded-full px-2 py-1 text-xs font-extrabold tracking-wider text-foreground transition-transform active:scale-95"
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
              className="h-9 w-9 rounded-full"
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
