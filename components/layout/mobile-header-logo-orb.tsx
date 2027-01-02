"use client";

import { useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Store } from "lucide-react";
import Link from "@/components/language/link";
import { AppImage } from "@/components/ui/app-image";
import { cn } from "@/lib/utils";
import { useActiveVisibility } from "@/hooks/use-active-visibility";

interface MobileHeaderLogoOrbProps {
  locale: string;
  brandName: string;
  mainLogoUrl: string;
  mainLogoAlt: string;
  websiteIconUrl?: string;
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
  kind: "site-logo" | "vendor-logo" | "site-icon";
}

const SLIDE_VARIANTS = {
  enter: (dir: number) => ({
    opacity: 0,
    y: dir > 0 ? 15 : -15,
    scale: 0.82,
  }),
  center: {
    opacity: 1,
    y: 0,
    scale: 1,
  },
  exit: (dir: number) => ({
    opacity: 0,
    y: dir > 0 ? -15 : 15,
    scale: 0.82,
  }),
};

/**
 * Box 1 of the 3-box floating mobile header (v1.0.0):
 * - Cycles through Genuine Website Logo -> Vendor/Store Logo -> Website Icon
 *   on its own independent 10-second no-touch timer.
 * - Touching or swiping Box 1 resets ONLY Box 1's timer (never affects Box 2 or Box 3).
 * - True directional up/down animation remembers exit/enter direction cleanly.
 */
export function MobileHeaderLogoOrb({
  locale,
  brandName,
  mainLogoUrl,
  mainLogoAlt,
  websiteIconUrl,
  vendorName,
  vendorSlug,
  vendorLogoUrl,
  enableVendorCycle = false,
  cycleIntervalMs = 10_000,
  sizeClass,
  surfaceStyle,
  surfaceClassName,
  glassy,
  bgOpacity,
}: MobileHeaderLogoOrbProps) {
  const reducedMotion = Boolean(useReducedMotion());
  const orbRef = useRef<HTMLAnchorElement | null>(null);
  const isScreenActive = useActiveVisibility(orbRef);
  const [activeIndex, setActiveIndex] = useState(0);
  const [direction, setDirection] = useState<1 | -1>(1);
  const [timerResetTick, setTimerResetTick] = useState(0);
  const pointerStart = useRef<{ x: number; y: number } | null>(null);
  const didSwipe = useRef(false);

  const slides: LogoSlide[] = useMemo(() => {
    const list: LogoSlide[] = [
      {
        key: "site-logo",
        href: `/${locale}`,
        label: brandName,
        logoUrl: mainLogoUrl || websiteIconUrl || undefined,
        kind: "site-logo",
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
        kind: "vendor-logo",
      });
    }
    if (websiteIconUrl && websiteIconUrl !== mainLogoUrl) {
      list.push({
        key: "site-icon",
        href: `/${locale}`,
        label: brandName,
        logoUrl: websiteIconUrl,
        kind: "site-icon",
      });
    }
    return list;
  }, [brandName, enableVendorCycle, locale, mainLogoUrl, websiteIconUrl, vendorLogoUrl, vendorName, vendorSlug]);

  const signature = slides.map((s) => s.key).join("|");

  useEffect(() => {
    setActiveIndex(0);
    setDirection(1);
  }, [signature]);

  // Independent 10-second no-touch timer for Box 1 only
  useEffect(() => {
    if (!isScreenActive || slides.length <= 1) return;
    const ms = Math.max(10_000, Math.round(cycleIntervalMs || 10_000));
    const id = window.setTimeout(() => {
      setDirection(1);
      setActiveIndex((prev) => (prev + 1) % slides.length);
    }, ms);
    return () => window.clearTimeout(id);
  }, [isScreenActive, slides.length, cycleIntervalMs, activeIndex, timerResetTick, signature]);

  const stepLogo = (dir: 1 | -1) => {
    if (slides.length <= 1) return;
    setDirection(dir);
    setActiveIndex((prev) => (prev + dir + slides.length) % slides.length);
    setTimerResetTick((t) => t + 1);
  };

  const handlePointerDown = (e: PointerEvent<HTMLAnchorElement>) => {
    setTimerResetTick((t) => t + 1);
    if (slides.length <= 1) return;
    pointerStart.current = { x: e.clientX, y: e.clientY };
    didSwipe.current = false;
  };

  const handlePointerMove = (e: PointerEvent<HTMLAnchorElement>) => {
    if (!pointerStart.current || didSwipe.current) return;
    const dx = e.clientX - pointerStart.current.x;
    const dy = e.clientY - pointerStart.current.y;
    if (Math.abs(dy) >= 16 && Math.abs(dy) >= Math.abs(dx)) {
      didSwipe.current = true;
      stepLogo(dy < 0 ? 1 : -1);
    } else if (Math.abs(dx) >= 18 && Math.abs(dx) > Math.abs(dy)) {
      didSwipe.current = true;
      stepLogo(dx < 0 ? 1 : -1);
    }
  };

  const handlePointerUp = () => {
    pointerStart.current = null;
  };

  const current = slides[activeIndex % slides.length] ?? slides[0];

  return (
    <Link
      ref={orbRef}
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
        (glassy || bgOpacity < 100) && "backdrop-blur-2xl backdrop-saturate-150",
      )}
    >
      <AnimatePresence mode="wait" initial={false} custom={direction}>
        <motion.span
          key={current.key}
          custom={direction}
          variants={reducedMotion ? undefined : SLIDE_VARIANTS}
          initial={reducedMotion ? false : "enter"}
          animate="center"
          exit={reducedMotion ? { opacity: 0 } : "exit"}
          transition={{ type: "spring", stiffness: 440, damping: 30 }}
          className="inline-flex items-center justify-center"
        >
          {current.logoUrl ? (
            <AppImage
              src={current.logoUrl}
              alt={current.kind === "vendor-logo" ? current.label : mainLogoAlt || brandName || "Logo"}
              className={cn(
                current.kind === "vendor-logo"
                  ? "h-8 w-8 rounded-full object-cover"
                  : current.kind === "site-icon"
                    ? "h-7 w-7 rounded-full object-contain"
                    : "h-7 w-7 object-contain",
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
