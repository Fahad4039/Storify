"use client";

import NextLink from "next/link";
import { useRouter } from "next/navigation";
import { useRef, type ComponentProps } from "react";
import { useLocaleHref, useRememberLocale } from "@/hooks/use-locale-navigation";
import { startNavigationProgress } from "@/components/layout/navigation-progress";

type NextLinkProps = ComponentProps<typeof NextLink>;

const INSTANT_PREFETCH_PATHS = new Set([
  "/",
  "/cart",
  "/checkout",
  "/account",
  "/products",
  "/search",
  "/categories",
]);

function normalizeBarePath(href: NextLinkProps["href"]): string {
  const raw = typeof href === "string" ? href : href?.pathname ?? "";
  if (!raw) return "";
  const noQuery = raw.split(/[?#]/)[0] ?? "";
  const stripped = noQuery.replace(/^\/[a-z]{2}(?:-[A-Z]{2})?(?=\/|$)/, "") || "/";
  return stripped;
}

/**
 * Storify v10.0.0 Instant Link:
 * - Auto-prefetches core storefront routes (/cart, /account, /products, /search, /categories, /checkout)
 *   so tapping them opens in ~0.1s like Amazon on any hosting.
 * - Prefetches product/category links via router.prefetch() on pointer/hover WITHOUT calling setState
 *   on touchStart (eliminating React re-renders during mobile scrolling).
 */
export default function Link({
  href,
  prefetch,
  onClick,
  onMouseEnter,
  onTouchStart,
  onFocus,
  onNavigate,
  ...props
}: NextLinkProps) {
  const router = useRouter();
  const localeHref = useLocaleHref();
  const rememberLocaleOf = useRememberLocale();
  const prefetchedRef = useRef(false);

  const resolved: NextLinkProps["href"] =
    typeof href === "string"
      ? localeHref(href)
      : href?.pathname
        ? { ...href, pathname: localeHref(href.pathname) }
        : href;

  const isCoreRoute = INSTANT_PREFETCH_PATHS.has(normalizeBarePath(href));
  const effectivePrefetch =
    prefetch !== undefined ? prefetch : isCoreRoute ? true : false;

  const warmRoute = () => {
    if (prefetchedRef.current || isCoreRoute) return;
    const target = internalPath(resolved);
    if (!target || target.startsWith("#")) return;
    prefetchedRef.current = true;
    try {
      router.prefetch(target);
    } catch {
      // Ignore prefetch errors on external/invalid URLs
    }
  };

  const navigateWithProgress: NextLinkProps["onNavigate"] = (event) => {
    let cancelled = false;
    onNavigate?.({
      preventDefault: () => {
        cancelled = true;
        event.preventDefault();
      },
    });
    if (!cancelled && !isCurrentPage(resolved)) startNavigationProgress();
  };

  return (
    <NextLink
      href={resolved}
      prefetch={effectivePrefetch}
      onClick={(event) => {
        onClick?.(event);
        if (event.defaultPrevented) return;
        const path = internalPath(resolved);
        if (path) rememberLocaleOf(path);
      }}
      onMouseEnter={(event) => {
        onMouseEnter?.(event);
        warmRoute();
      }}
      onTouchStart={(event) => {
        onTouchStart?.(event);
        warmRoute();
      }}
      onFocus={(event) => {
        onFocus?.(event);
        warmRoute();
      }}
      onNavigate={navigateWithProgress}
      {...props}
    />
  );
}

function isCurrentPage(href: NextLinkProps["href"]): boolean {
  if (typeof href === "string" && href.startsWith("#")) return true;
  const path = internalPath(href);
  if (!path) return false;
  const target = new URL(path, window.location.href);
  return (
    target.pathname === window.location.pathname &&
    target.search === window.location.search
  );
}

function internalPath(href: NextLinkProps["href"]): string | null {
  if (typeof href === "string") {
    return href.startsWith("/") && !href.startsWith("//") ? href : null;
  }
  const pathname = href?.pathname;
  if (!pathname || !pathname.startsWith("/") || pathname.startsWith("//")) {
    return null;
  }
  return pathname;
}
