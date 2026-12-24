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

interface MobileHeaderBreadcrumbProps {
  items: HeaderBreadcrumbItem[];
  isProductPage?: boolean;
  productContext?: HeaderProductContext | null;
  enableProductContext?: boolean;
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
  cycleIntervalMs = 4500,
  className,
}: MobileHeaderBreadcrumbProps) {
  const reducedMotion = Boolean(useReducedMotion());
  const [activeIndex, setActiveIndex] = useState(0);
  const [direction, setDirection] = useState<1 | -1>(1);
  const pointerStartY = useRef<number | null>(null);
  const didSwipe = useRef(false);

  const slides: HeaderCenterSlide[] = useMemo(() => {
    // Product Page: Category first -> Brand (Admin logo) second, NEVER product title
    if (isProductPage && enableProductContext && productContext) {
      const list: HeaderCenterSlide[] = [];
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
        list.push({
          key: `brand-${productContext.brandSlug || productContext.brandName || "logo"}`,
          label: productContext.brandName || "",
          href: productContext.brandSlug
            ? `/brands/${encodeURIComponent(productContext.brandSlug)}`
            : undefined,
          logoUrl: productContext.brandLogo || undefined,
          // When Admin Panel uploaded a real brand logo (e.g. Apple), show the crisp logo!
          logoOnly: Boolean(productContext.brandLogo),
        });
      }
      if (list.length > 0) return list;
    }

    // All other pages: strip "Home" completely; if product page without brand/category, skip product title fallback gracefully
    const filtered = items.filter((item) => !isHomeCrumb(item));
    const finalItems =
      isProductPage && filtered.length > 1
        ? filtered.slice(0, -1)
        : filtered;

    return finalItems.map((item, idx) => ({
      key: `crumb-${idx}-${item.label}`,
      label: item.label,
      href: item.href,
      logoUrl: item.logoUrl,
      logoOnly: false,
    }));
  }, [enableProductContext, isProductPage, items, productContext]);

  const slidesSignature = slides.map((s) => s.key).join("|");

  // Reset to first slide cleanly whenever the page or product changes
  useEffect(() => {
    setActiveIndex(0);
    setDirection(1);
  }, [slidesSignature]);

  // Smooth vertical one-by-one cycle when 2+ items exist (Category -> Brand or Page -> Subpage)
  useEffect(() => {
    if (slides.length <= 1) return;
    const ms = Math.min(12000, Math.max(2600, Math.round(cycleIntervalMs || 4500)));
    const id = window.setInterval(() => {
      setDirection(1);
      setActiveIndex((prev) => (prev + 1) % slides.length);
    }, ms);
    return () => window.clearInterval(id);
  }, [slides.length, cycleIntervalMs, slidesSignature]);

  const stepSlide = (dir: 1 | -1) => {
    if (slides.length <= 1) return;
    setDirection(dir);
    setActiveIndex((prev) => (prev + dir + slides.length) % slides.length);
  };

  const handlePointerDown = (e: PointerEvent<HTMLDivElement>) => {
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
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      className={cn(
        "relative flex h-full min-w-0 flex-1 touch-pan-x select-none items-center justify-center overflow-hidden",
        className,
      )}
    >
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={current.key}
          initial={
            reducedMotion
              ? false
              : { opacity: 0, y: direction > 0 ? 14 : -14, scale: 0.94 }
          }
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={
            reducedMotion
              ? { opacity: 0 }
              : { opacity: 0, y: direction > 0 ? -14 : 14, scale: 0.94 }
          }
          transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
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
