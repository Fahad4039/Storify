"use client";

import { useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Moon, ShoppingCart, Sun } from "lucide-react";
import { SpotlightShareIcon } from "@/components/ui/spotlight-share-icon";
import { CART_FLY_EVENT } from "@/components/layout/cart-fly-animator";
import { useCart } from "@/hooks/use-cart";
import { useWishlist } from "@/hooks/use-wishlist";
import { useActiveVisibility } from "@/hooks/use-active-visibility";
import { IconLibraryGlyph } from "@/lib/site-config/icon-library";
import type { HeaderSettings } from "@/lib/site-config/header-config";
import { cn } from "@/lib/utils";
import { AppImage } from "@/components/ui/app-image";

export type MobileHeaderOrbAction = HeaderSettings["mobile"]["actions"][number];

type EffectiveAction =
  | MobileHeaderOrbAction
  | { id: "__share__"; type: "share"; icon: "share"; label: string; enabled: true };

interface MobileHeaderActionOrbProps {
  actions: MobileHeaderOrbAction[];
  isDark: boolean;
  isProductPage: boolean;
  isVendorPage?: boolean;
  headerVisible?: boolean;
  showShareButton: boolean;
  size: "compact" | "normal" | "large";
  glassy: boolean;
  bgOpacity: number;
  cycleIntervalMs: number;
  surfaceStyle: CSSProperties;
  surfaceClassName: string;
  onToggleTheme: () => void;
  onOpenCart: () => void;
  onOpenMenu: () => void;
  onOpenSearch: () => void;
  onShare: () => void;
  onNavigate: (href: string) => void;
  onOpenNotifications?: () => void;
  onOpenWishlist?: () => void;
  websiteLogoUrl?: string;
  websiteLogoAlt?: string;
  locale: string;
}

const ORB_SIZE_CLASS: Record<"compact" | "normal" | "large", string> = {
  compact: "h-[52px] w-[52px]",
  normal: "h-14 w-14",
  large: "h-16 w-16",
};

const ORB_ICON_CLASS: Record<"compact" | "normal" | "large", string> = {
  compact: "h-[20px] w-[20px]",
  normal: "h-[22px] w-[22px]",
  large: "h-[24px] w-[24px]",
};

function formatOrbCount(count: number): string {
  if (count > 999) return "999+";
  return String(count);
}

/**
 * Box 3 of the 3-box floating mobile header.
 * - Clean circle with ZERO dots/hints inside.
 * - Includes Notifications & Favourites icons alongside Cart, Search, Theme, and Menu.
 * - Lively micro-animations on Bell (ring), Heart (pulse), Cart (tilt), and Theme (rotate).
 * - Count badge (1..999+) stays visible for as long as its matching icon is on screen,
 *   and smoothly animates away when the orb switches to another icon.
 */
export function MobileHeaderActionOrb({
  actions,
  isDark,
  isProductPage,
  isVendorPage = false,
  headerVisible = true,
  showShareButton,
  size,
  glassy,
  bgOpacity,
  cycleIntervalMs,
  surfaceStyle,
  surfaceClassName,
  onToggleTheme,
  onOpenCart,
  onOpenMenu,
  onOpenSearch,
  onShare,
  onNavigate,
  onOpenNotifications,
  onOpenWishlist,
  websiteLogoUrl,
  websiteLogoAlt = "Logo",
  locale,
}: MobileHeaderActionOrbProps) {
  const reducedMotion = Boolean(useReducedMotion());
  const { totalItems } = useCart();
  const { items: wishlistItems } = useWishlist();

  const cartCount = typeof totalItems === "number" && totalItems > 0 ? totalItems : 0;
  const wishlistCount = Array.isArray(wishlistItems) ? wishlistItems.length : 0;
  const [notifCount, setNotifCount] = useState(0);

  const [activeIndex, setActiveIndex] = useState(0);
  const [direction, setDirection] = useState<1 | -1>(1);
  const [forcedCartUntil, setForcedCartUntil] = useState(false);
  const [cartBounceKey, setCartBounceKey] = useState(0);

  const orbRef = useRef<HTMLButtonElement | null>(null);
  const isScreenActive = useActiveVisibility(orbRef, headerVisible);
  const pointerStartY = useRef<number | null>(null);
  const didSwipe = useRef(false);
  const timerResetKey = useRef(0);
  const [cycleTick, setCycleTick] = useState(0);

  // Lightweight unread notifications count (guests receive 401 -> stays 0 silently)
  useEffect(() => {
    let cancelled = false;
    const controller = new AbortController();
    fetch("/api/notifications?limit=1", {
      credentials: "same-origin",
      signal: controller.signal,
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((payload) => {
        if (cancelled || !payload) return;
        const unread = Number(payload?.data?.unreadCount ?? payload?.counts?.unread ?? 0);
        if (Number.isFinite(unread) && unread > 0) {
          setNotifCount(Math.floor(unread));
        } else {
          setNotifCount(0);
        }
      })
      .catch(() => {
        // Ignore network/abort/guest errors silently
      });
    return () => {
      cancelled = true;
      controller.abort();
    };
  }, []);

  const effectiveActions: EffectiveAction[] = useMemo(() => {
    const hasNotifConfig = actions.some((a) => a.type === "notifications");
    const hasWishlistConfig = actions.some((a) => a.type === "wishlist");

    const merged: MobileHeaderOrbAction[] = [];
    for (const act of actions) {
      // Remove legacy menu, home-hold, and old share entries from Header Box 3.
      if (
        !act.enabled ||
        act.type === "menu" ||
        act.type === "share" ||
        act.icon === "home" ||
        act.id === "home"
      ) {
        continue;
      }
      merged.push(act);
    }

    const extras: MobileHeaderOrbAction[] = [];
    if (!hasNotifConfig) {
      extras.push({
        id: "notifications",
        type: "notifications",
        icon: "bell",
        label: "Notifications",
        enabled: true,
      });
    }
    if (!hasWishlistConfig) {
      extras.push({
        id: "wishlist",
        type: "wishlist",
        icon: "heart",
        label: "Favourites",
        enabled: true,
      });
    }

    if (extras.length > 0) {
      const cartIdx = merged.findIndex((a) => a.type === "cart");
      if (cartIdx >= 0) {
        merged.splice(cartIdx + 1, 0, ...extras);
      } else {
        merged.unshift(...extras);
      }
    }

    const ordered: EffectiveAction[] = [...merged];
    if (showShareButton) {
      ordered.push({
        id: "__share__",
        type: "share",
        icon: "share",
        label: "Share",
        enabled: true,
      });
    }
    // Always ensure Cart is the default starting icon (index 0) and never held statically
    const cartIndex = ordered.findIndex((a) => a.type === "cart");
    if (cartIndex > 0) {
      const [cartItem] = ordered.splice(cartIndex, 1);
      ordered.unshift(cartItem);
    } else if (cartIndex === -1) {
      ordered.unshift({
        id: "cart",
        type: "cart",
        icon: "cart",
        label: "Cart",
        enabled: true,
      });
    }
    return ordered;
  }, [actions, isProductPage, isVendorPage, showShareButton]);

  const safeIndex =
    effectiveActions.length > 0
      ? ((activeIndex % effectiveActions.length) + effectiveActions.length) %
        effectiveActions.length
      : 0;
  const activeAction: EffectiveAction | undefined = forcedCartUntil
    ? { id: "__cart_fly__", type: "cart", icon: "cart", label: "Cart", enabled: true }
    : effectiveActions[safeIndex];

  // Count belongs ONLY to the icon currently visible on screen — stays visible until this icon cycles out!
  const activeCount = useMemo(() => {
    if (!activeAction) return 0;
    if (forcedCartUntil || activeAction.type === "cart") return cartCount;
    if (activeAction.type === "notifications") return notifCount;
    if (activeAction.type === "wishlist") return wishlistCount;
    return 0;
  }, [activeAction, forcedCartUntil, cartCount, notifCount, wishlistCount]);

  const activeActionKey = activeAction ? `${activeAction.id}-${activeAction.type}` : "none";

  // Listen for fly-to-cart events: switch Box 3 immediately to Cart with spring bounce & badge
  useEffect(() => {
    if (typeof window === "undefined") return;
    let restoreTimer: number | null = null;
    const onCartFly = () => {
      const cartIdx = effectiveActions.findIndex((a) => a.type === "cart");
      if (cartIdx >= 0) {
        setDirection(1);
        setActiveIndex(cartIdx);
        timerResetKey.current += 1;
        setCycleTick(timerResetKey.current);
      } else {
        setForcedCartUntil(true);
      }
      setCartBounceKey((k) => k + 1);
      if (restoreTimer !== null) window.clearTimeout(restoreTimer);
      restoreTimer = window.setTimeout(() => {
        setForcedCartUntil(false);
      }, 2800);
    };
    window.addEventListener(CART_FLY_EVENT, onCartFly);
    return () => {
      window.removeEventListener(CART_FLY_EVENT, onCartFly);
      if (restoreTimer !== null) window.clearTimeout(restoreTimer);
    };
  }, [effectiveActions]);

  // Smooth 10-second auto-cycle while header & tab are visible; resets to 0 on click or swipe
  useEffect(() => {
    if (!headerVisible || !isScreenActive || effectiveActions.length <= 1) return;
    const requestedMs = Math.round(cycleIntervalMs || 10_000);
    const ms = Math.max(3000, requestedMs);
    const id = window.setInterval(() => {
      setDirection(1);
      setActiveIndex((prev) => (prev + 1) % effectiveActions.length);
    }, ms);
    return () => window.clearInterval(id);
  }, [headerVisible, isScreenActive, effectiveActions.length, cycleIntervalMs, cycleTick]);

  const stepIcon = (dir: 1 | -1) => {
    if (effectiveActions.length <= 1) return;
    setDirection(dir);
    setActiveIndex((prev) => (prev + dir + effectiveActions.length) % effectiveActions.length);
    timerResetKey.current += 1;
    setCycleTick(timerResetKey.current);
  };

  const pointerStartX = useRef<number | null>(null);

  const handlePointerDown = (e: PointerEvent<HTMLButtonElement>) => {
    pointerStartX.current = e.clientX;
    pointerStartY.current = e.clientY;
    didSwipe.current = false;
    // Reset ONLY Box 3's independent 10s timer on touch
    timerResetKey.current += 1;
    setCycleTick(timerResetKey.current);
  };

  const handlePointerMove = (e: PointerEvent<HTMLButtonElement>) => {
    if (pointerStartY.current === null || pointerStartX.current === null || didSwipe.current) return;
    const deltaX = e.clientX - pointerStartX.current;
    const deltaY = e.clientY - pointerStartY.current;
    if (Math.abs(deltaY) >= 16 && Math.abs(deltaY) >= Math.abs(deltaX)) {
      didSwipe.current = true;
      stepIcon(deltaY < 0 ? 1 : -1);
    } else if (Math.abs(deltaX) >= 16 && Math.abs(deltaX) > Math.abs(deltaY)) {
      didSwipe.current = true;
      stepIcon(deltaX < 0 ? 1 : -1);
    }
  };

  const handlePointerUp = () => {
    pointerStartX.current = null;
    pointerStartY.current = null;
  };

  const runAction = (act: EffectiveAction) => {
    if (act.type === "share") {
      onShare();
      return;
    }
    if (act.type === "theme") {
      onToggleTheme();
      return;
    }
    if (act.type === "cart") {
      onOpenCart();
      return;
    }
    if (act.type === "menu") {
      onOpenMenu();
      return;
    }
    if (act.type === "search") {
      onOpenSearch();
      return;
    }
    if (act.type === "notifications" && onOpenNotifications) {
      onOpenNotifications();
      return;
    }
    if (act.type === "wishlist" && onOpenWishlist) {
      onOpenWishlist();
      return;
    }
    if (act.type === "logo") {
      onNavigate(`/${locale}`);
      return;
    }
    const dest =
      act.type === "notifications"
        ? `/${locale}/account/notifications`
        : act.type === "wishlist"
          ? `/${locale}/account/wishlist`
          : act.type === "account"
            ? `/${locale}/account`
            : act.href
              ? /^https?:\/\//i.test(act.href)
                ? act.href
                : `/${locale}${act.href.startsWith("/") ? act.href : `/${act.href}`}`
              : `/${locale}`;
    onNavigate(dest);
  };

  const handleClick = () => {
    if (didSwipe.current) {
      didSwipe.current = false;
      return;
    }
    if (!activeAction) {
      return;
    }
    timerResetKey.current += 1;
    setCycleTick(timerResetKey.current);
    runAction(activeAction);
  };

  const renderAnimatedGlyph = (act: EffectiveAction, iconClass: string) => {
    const glyph =
      act.id === "__cart_fly__" ? (
        <ShoppingCart className={iconClass} aria-hidden="true" />
      ) : act.type === "logo" && websiteLogoUrl ? (
        <AppImage
          src={websiteLogoUrl}
          alt={websiteLogoAlt}
          width={24}
          height={24}
          className="h-5 w-5 rounded-full object-contain"
        />
      ) : act.type === "share" ? (
        <SpotlightShareIcon className={iconClass} />
      ) : act.type === "theme" ? (
        isDark ? (
          <Sun className={iconClass} aria-hidden="true" />
        ) : (
          <Moon className={iconClass} aria-hidden="true" />
        )
      ) : (
        <IconLibraryGlyph name={act.icon} className={iconClass} />
      );

    if (reducedMotion) return glyph;

    if (act.type === "notifications") {
      if (notifCount <= 0) return glyph;
      return (
        <motion.span
          className="inline-flex origin-top items-center justify-center"
          animate={{ rotate: [0, -14, 12, -8, 6, 0] }}
          transition={{ duration: 0.9, repeat: Infinity, repeatDelay: 2.2, ease: "easeInOut" }}
        >
          {glyph}
        </motion.span>
      );
    }

    if (act.type === "wishlist") {
      if (wishlistCount <= 0) return glyph;
      return (
        <motion.span
          className="inline-flex items-center justify-center"
          animate={{ scale: [1, 1.18, 0.96, 1.12, 1] }}
          transition={{ duration: 0.95, repeat: Infinity, repeatDelay: 2.0, ease: "easeInOut" }}
        >
          {glyph}
        </motion.span>
      );
    }

    if (act.type === "cart" || act.id === "__cart_fly__") {
      if (cartCount <= 0) return glyph;
      return (
        <motion.span
          className="inline-flex items-center justify-center"
          animate={{ x: [0, 2, -1.5, 1, 0], rotate: [0, -6, 4, 0] }}
          transition={{ duration: 0.8, repeat: Infinity, repeatDelay: 2.6, ease: "easeInOut" }}
        >
          {glyph}
        </motion.span>
      );
    }

    if (act.type === "theme") {
      return (
        <motion.span
          className="inline-flex items-center justify-center"
          initial={{ rotate: -45, scale: 0.8 }}
          animate={{ rotate: 0, scale: 1 }}
          transition={{ type: "spring", stiffness: 360, damping: 22 }}
        >
          {glyph}
        </motion.span>
      );
    }

    return glyph;
  };

  const badgeAriaLabel =
    activeAction?.type === "notifications"
      ? `${activeCount} unread notifications`
      : activeAction?.type === "wishlist"
        ? `${activeCount} favourites`
        : `${activeCount} items in cart`;

  return (
    <motion.button
      ref={orbRef}
      type="button"
      data-header-cart-orb=""
      animate={
        cartBounceKey > 0 && !reducedMotion
          ? { scale: [1, 1.16, 0.95, 1] }
          : undefined
      }
      transition={{ duration: 0.36, ease: [0.22, 1, 0.36, 1] }}
      whileTap={reducedMotion ? undefined : { scale: 0.9 }}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onClick={handleClick}
      aria-label={activeAction ? activeAction.label : "Menu"}
      style={surfaceStyle}
      className={cn(
        "relative isolate inline-flex shrink-0 touch-none select-none items-center justify-center rounded-full text-foreground",
        ORB_SIZE_CLASS[size],
        surfaceClassName,
        (glassy || bgOpacity < 100) && "backdrop-blur-2xl backdrop-saturate-150",
      )}
    >
      <AnimatePresence mode="wait" initial={false} custom={direction}>
        {activeAction ? (
          <motion.span
            key={`${activeAction.id}-${activeAction.type === "theme" ? (isDark ? "d" : "l") : "i"}`}
            custom={direction}
            variants={
              reducedMotion
                ? undefined
                : {
                    enter: (dir: number) => ({
                      opacity: 0,
                      y: dir > 0 ? 15 : -15,
                      scale: 0.8,
                    }),
                    center: {
                      opacity: 1,
                      y: 0,
                      scale: 1,
                    },
                    exit: (dir: number) => ({
                      opacity: 0,
                      y: dir > 0 ? -15 : 15,
                      scale: 0.8,
                    }),
                  }
            }
            initial={reducedMotion ? false : "enter"}
            animate="center"
            exit={reducedMotion ? { opacity: 0 } : "exit"}
            transition={{ type: "spring", stiffness: 460, damping: 30 }}
            className="inline-flex items-center justify-center"
          >
            {renderAnimatedGlyph(activeAction, ORB_ICON_CLASS[size])}
          </motion.span>
        ) : null}
      </AnimatePresence>

      {/* Persistent-while-active Count Badge (stays visible until this icon switches out) */}
      <AnimatePresence mode="wait">
        {activeCount > 0 ? (
          <motion.span
            key={`badge-${activeActionKey}`}
            aria-label={badgeAriaLabel}
            initial={
              reducedMotion
                ? { opacity: 0 }
                : { opacity: 0, scale: 0.6, y: 4 }
            }
            animate={
              reducedMotion
                ? { opacity: 1 }
                : { opacity: 1, scale: 1, y: 0 }
            }
            exit={
              reducedMotion
                ? { opacity: 0 }
                : { opacity: 0, scale: 0.65, y: -3 }
            }
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className="pointer-events-none absolute -right-1 -top-1 inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-foreground px-1 text-[10px] font-semibold leading-none text-background shadow-sm ring-2 ring-background/90"
          >
            {formatOrbCount(activeCount)}
          </motion.span>
        ) : null}
      </AnimatePresence>
    </motion.button>
  );
}
