"use client";

import { useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Store } from "lucide-react";
import Link from "@/components/language/link";
import { AppImage } from "@/components/ui/app-image";
import { cn } from "@/lib/utils";

interface MobileHeaderLogoOrbProps {
  locale: string;
  brandName: string;
  mainLogoUrl: string;
  mainLogoAlt: string;
  vendorName?: string;
  vendorSlug?: string;
  vendorLogoUrl?: string;
  enableVendorCycle?: boolean;
  cycleIntervalMs?: number;
  sizeClass: string;
  surfaceStyle: CSSProperties;
  surfaceClassName: string;
  glassy: boolean;
  bgOpacity: number;
}

interface LogoSlide {
  key: string;
  href: string;
  label: string;
  logoUrl?: string;
  isVendor?: boolean;
}

/**
 * Box 1 of the 3-box floating mobile header (v3.2.6):
 * - On Home & normal pages: displays the Main Website Logo (links to Home).
 * - On Product Pages (when a vendor/store logo exists): smoothly cycles up/down
 *   between the Main Website Logo and the Vendor/Store Logo (just like Box 3),
 *   with swipe up/down support to toggle immediately.
 */
export function MobileHeaderLogoOrb({
  locale,
  brandName,
  mainLogoUrl,
  mainLogoAlt,
  vendorName,
  vendorSlug,
  vendorLogoUrl,
  enableVendorCycle = false,
  cycleIntervalMs = 5500,
  sizeClass,
  surfaceStyle,
  surfaceClassName,
  glassy,
  bgOpacity,
}: MobileHeaderLogoOrbProps) {
  const reducedMotion = Boolean(useReducedMotion());
  const [activeIndex, setActiveIndex] = useState(0);
  const [direction, setDirection] = useState<1 | -1>(1);
  const pointerStartY = useRef<number | null>(null);
  const didSwipe = useRef(false);

  const slides: LogoSlide[] = useMemo(() => {
    const list: LogoSlide[] = [
      {
        key: "main-logo",
        href: `/${locale}`,
        label: brandName,
        logoUrl: mainLogoUrl || undefined,
      },
    ];
    if (enableVendorCycle && vendorLogoUrl) {
      list.push({
        key: `vendor-${vendorSlug || vendorName || "store"}`,
        href: vendorSlug
          ? `/${locale}/vendors/${encodeURIComponent(vendorSlug)}`
          : `/${locale}`,
        label: vendorName || brandName,
        logoUrl: vendorLogoUrl,
        isVendor: true,
      });
    }
    return list;
  }, [brandName, enableVendorCycle, locale, mainLogoUrl, vendorLogoUrl, vendorName, vendorSlug]);

  const signature = slides.map((s) => s.key).join("|");

  useEffect(() => {
    setActiveIndex(0);
    setDirection(1);
  }, [signature]);

  useEffect(() => {
    if (slides.length <= 1) return;
    const ms = Math.min(15000, Math.max(2800, Math.round(cycleIntervalMs || 5500)));
    const id = window.setInterval(() => {
      if (typeof document !== "undefined" && document.hidden) return;
      setDirection(1);
      setActiveIndex((prev) => (prev + 1) % slides.length);
    }, ms);
    return () => window.clearInterval(id);
  }, [slides.length, cycleIntervalMs, signature]);

  const stepLogo = (dir: 1 | -1) => {
    if (slides.length <= 1) return;
    setDirection(dir);
    setActiveIndex((prev) => (prev + dir + slides.length) % slides.length);
  };

  const handlePointerDown = (e: PointerEvent<HTMLAnchorElement>) => {
    if (slides.length <= 1) return;
    pointerStartY.current = e.clientY;
    didSwipe.current = false;
  };

  const handlePointerMove = (e: PointerEvent<HTMLAnchorElement>) => {
    if (pointerStartY.current === null || didSwipe.current) return;
    const deltaY = e.clientY - pointerStartY.current;
    if (Math.abs(deltaY) >= 16) {
      didSwipe.current = true;
      stepLogo(deltaY < 0 ? 1 : -1);
    }
  };

  const handlePointerUp = () => {
    pointerStartY.current = null;
  };

  const current = slides[activeIndex % slides.length] ?? slides[0];

  return (
    <Link
      href={current.href}
      aria-label={current.label}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onClick={(e) => {
        if (didSwipe.current) {
          e.preventDefault();
          didSwipe.current = false;
        }
      }}
      style={surfaceStyle}
      className={cn(
        "relative isolate inline-flex shrink-0 touch-none select-none items-center justify-center overflow-hidden rounded-full text-foreground active:scale-95 transition-transform",
        sizeClass,
        surfaceClassName,
        (glassy || bgOpacity < 100) && "backdrop-blur-xl",
      )}
    >
      <AnimatePresence mode="wait" initial={false}>
        <motion.span
          key={current.key}
          initial={
            reducedMotion
              ? false
              : { opacity: 0, y: direction > 0 ? 12 : -12, scale: 0.78 }
          }
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={
            reducedMotion
              ? { opacity: 0 }
              : { opacity: 0, y: direction > 0 ? -12 : 12, scale: 0.78 }
          }
          transition={{ type: "spring", stiffness: 440, damping: 30 }}
          className="inline-flex items-center justify-center"
        >
          {current.logoUrl ? (
            <AppImage
              src={current.logoUrl}
              alt={current.isVendor ? current.label : mainLogoAlt || brandName || "Logo"}
              className={cn(
                "h-7 w-7",
                current.isVendor ? "rounded-full object-cover" : "object-contain",
              )}
              width={32}
              height={32}
              priority
              loading="eager"
              fetchPriority="high"
            />
          ) : (
            <Store className="h-5 w-5 text-primary" aria-hidden="true" />
          )}
        </motion.span>
      </AnimatePresence>
    </Link>
  );
}
