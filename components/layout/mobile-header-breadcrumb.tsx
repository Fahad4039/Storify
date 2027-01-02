"use client";

import { useEffect, useMemo, useRef, useState, type PointerEvent } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import Link from "@/components/language/link";
import { AppImage } from "@/components/ui/app-image";
import type {
  HeaderBreadcrumbItem,
  HeaderProductContext,
} from "@/components/store/header-breadcrumb-bridge";
import { cn } from "@/lib/utils";
import { AutoMarqueeLine } from "@/components/products/auto-marquee-line";
import { useActiveVisibility } from "@/hooks/use-active-visibility";

interface MobileHeaderBreadcrumbProps {
  items: HeaderBreadcrumbItem[];
  isProductPage?: boolean;
  productContext?: HeaderProductContext | null;
  enableProductContext?: boolean;
  websiteLogoUrl?: string;
  websiteLogoAlt?: string;
  omitWebsiteLogo?: boolean;
  headerVisible?: boolean;
  cycleIntervalMs?: number;
  className?: string;
}

interface HeaderCenterSlide {
  key: string;
  label: string;
  href?: string;
  logoUrl?: string;
  logoOnly?: boolean;
}

function isHomeCrumb(item: HeaderBreadcrumbItem): boolean {
  const href = (item.href || "").replace(/\/+$/, "");
  const label = item.label.trim().toLowerCase();
  if (label === "home") return true;
  if (href === "" || href === "/") return false;
  return /^\/[a-z]{2}(?:-[a-z]{2})?$/i.test(href);
}

/**
 * Box 2 center display for all non-Home pages (v3.2.6):
 * - Zero Back Arrow icon, zero Home icon, zero "Home" word anywhere.
 * - On Product Pages: NEVER shows the product title; smoothly cycles vertically
 *   (like Box 3) between Category (with Admin Category logo + name) and Brand
 *   (with Admin Brand logo, falling back to Brand name).
 * - On Sub-pages: shows the exact centered page name; for nested page-into-page
 *   routes (e.g. Account -> Orders), animates each level one by one vertically.
 * - Supports finger swipe UP / DOWN to switch slides immediately.
 */
export function MobileHeaderBreadcrumb({
  items,
  isProductPage = false,
  productContext = null,
  enableProductContext = true,
  websiteLogoUrl,
  websiteLogoAlt = "Logo",
  omitWebsiteLogo = false,
  headerVisible = true,
  cycleIntervalMs = 10_000,
  className,
}: MobileHeaderBreadcrumbProps) {
  const reducedMotion = Boolean(useReducedMotion());
  const boxRef = useRef<HTMLDivElement | null>(null);
  const isScreenActive = useActiveVisibility(boxRef, headerVisible);
  const [activeIndex, setActiveIndex] = useState(0);
  const [direction, setDirection] = useState<1 | -1>(1);
  const [timerResetTick, setTimerResetTick] = useState(0);
  const pointerStartY = useRef<number | null>(null);
  const didSwipe = useRef(false);

  const slides: HeaderCenterSlide[] = useMemo(() => {
    const logoSlide: HeaderCenterSlide | null = !omitWebsiteLogo && websiteLogoUrl
      ? {
          key: "site-logo-first",
          label: websiteLogoAlt,
          href: "/",
          logoUrl: websiteLogoUrl,
          logoOnly: true,
        }
      : null;

    // Product Page: Website Logo first -> Category -> Brand (Admin logo), NEVER product title
    if (isProductPage && enableProductContext && productContext) {
      const list: HeaderCenterSlide[] = logoSlide ? [logoSlide] : [];
      if (productContext.categoryName) {
        list.push({
          key: `cat-${productContext.categorySlug || productContext.categoryName}`,
          label: productContext.categoryName,
          href: productContext.categorySlug
            ? `/categories/${encodeURIComponent(productContext.categorySlug)}`
            : undefined,
          logoUrl: productContext.categoryLogo || undefined,
          logoOnly: false,
        });
      }
      if (productContext.brandName || productContext.brandLogo) {
        const brandSlide: HeaderCenterSlide = {
          key: `brand-${productContext.brandSlug || productContext.brandName || "logo"}`,
          label: productContext.brandName || "",
          href: productContext.brandSlug
            ? `/brands/${encodeURIComponent(productContext.brandSlug)}`
            : undefined,
          logoUrl: productContext.brandLogo || undefined,
          logoOnly: omitWebsiteLogo ? false : Boolean(productContext.brandLogo),
        };
        if (omitWebsiteLogo) {
          list.unshift(brandSlide);
        } else {
          list.push(brandSlide);
        }
      }
      if (list.length > 0) return list;
    }

    // All other pages: Website Logo first -> strip "Home" -> page breadcrumbs
    const filtered = items.filter((item) => !isHomeCrumb(item));
    const finalItems =
      isProductPage && filtered.length > 1
        ? filtered.slice(0, -1)
        : filtered;

    const crumbSlides: HeaderCenterSlide[] = finalItems.map((item, idx) => ({
      key: `crumb-${idx}-${item.label}`,
      label: item.label,
      href: item.href,
      logoUrl: item.logoUrl,
      logoOnly: false,
    }));
    return logoSlide ? [logoSlide, ...crumbSlides] : crumbSlides;
  }, [enableProductContext, isProductPage, items, omitWebsiteLogo, productContext, websiteLogoAlt, websiteLogoUrl]);

  const slidesSignature = slides.map((s) => s.key).join("|");

  // Reset to first slide cleanly whenever the page or product changes
  useEffect(() => {
    setActiveIndex(0);
    setDirection(1);
  }, [slidesSignature]);

  // Smooth vertical one-by-one cycle: pauses when header is hidden off-screen,
  // and gives long marquee lines enough time to finish scrolling completely before advancing!
  useEffect(() => {
    if (!headerVisible || !isScreenActive || slides.length <= 1) return;
    const delay = Math.max(10_000, cycleIntervalMs);
    const id = window.setTimeout(() => {
      setDirection(1);
      setActiveIndex((prev) => (prev + 1) % slides.length);
    }, delay);
    return () => window.clearTimeout(id);
  }, [headerVisible, isScreenActive, slides.length, cycleIntervalMs, activeIndex, timerResetTick]);

  const stepSlide = (dir: 1 | -1) => {
    if (slides.length <= 1) return;
    setDirection(dir);
    setActiveIndex((prev) => (prev + dir + slides.length) % slides.length);
  };

  const handlePointerDown = (e: PointerEvent<HTMLDivElement>) => {
    setTimerResetTick((t) => t + 1);
    if (slides.length <= 1) return;
    pointerStartY.current = e.clientY;
    didSwipe.current = false;
  };

  const handlePointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (pointerStartY.current === null || didSwipe.current) return;
    const deltaY = e.clientY - pointerStartY.current;
    if (Math.abs(deltaY) >= 16) {
      didSwipe.current = true;
      stepSlide(deltaY < 0 ? 1 : -1);
    }
  };

  const handlePointerUp = () => {
    pointerStartY.current = null;
  };

  const safeIndex =
    slides.length > 0
      ? ((activeIndex % slides.length) + slides.length) % slides.length
      : 0;
  const current = slides[safeIndex];

  if (!current) return null;

  const content = (
    <span className="inline-flex w-full max-w-full min-w-0 items-center justify-center gap-2">
      {current.logoUrl ? (
        current.logoOnly ? (
          <AppImage
            src={current.logoUrl}
            alt={current.label || "Brand"}
            width={164}
            height={42}
            className="h-9 w-auto max-w-[148px] rounded-md object-contain"
          />
        ) : (
          <span className="relative flex h-7 w-7 shrink-0 items-center justify-center overflow-hidden rounded-md">
            <AppImage
              src={current.logoUrl}
              alt=""
              width={28}
              height={28}
              className="h-7 w-7 object-contain"
            />
          </span>
        )
      ) : null}
      {!current.logoOnly && current.label ? (
        <AutoMarqueeLine
          pauseSeconds={2.4}
          speedPxPerSec={32}
          centerWhenFits
          className="min-w-0 flex-1"
          innerClassName="text-[13.5px] font-bold tracking-tight text-foreground"
        >
          {current.label}
        </AutoMarqueeLine>
      ) : null}
    </span>
  );

  return (
    <div
      ref={boxRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      className={cn(
        "relative flex h-full min-w-0 flex-1 touch-pan-x select-none items-center justify-center overflow-hidden",
        className,
      )}
    >
      <AnimatePresence mode="wait" initial={false} custom={direction}>
        <motion.div
          key={current.key}
          custom={direction}
          variants={
            reducedMotion
              ? undefined
              : {
                  enter: (dir: number) => ({
                    opacity: 0,
                    y: dir > 0 ? 16 : -16,
                    scale: 0.94,
                  }),
                  center: {
                    opacity: 1,
                    y: 0,
                    scale: 1,
                  },
                  exit: (dir: number) => ({
                    opacity: 0,
                    y: dir > 0 ? -16 : 16,
                    scale: 0.94,
                  }),
                }
          }
          initial={reducedMotion ? false : "enter"}
          animate="center"
          exit={reducedMotion ? { opacity: 0 } : "exit"}
          transition={{ duration: 0.36, ease: [0.22, 1, 0.36, 1] }}
          className="flex max-w-full items-center justify-center"
        >
          {current.href ? (
            <Link
              href={current.href}
              onClick={(e) => {
                if (didSwipe.current) {
                  e.preventDefault();
                  didSwipe.current = false;
                }
              }}
              className="inline-flex max-w-full items-center justify-center transition-opacity hover:opacity-80"
            >
              {content}
            </Link>
          ) : (
            content
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
