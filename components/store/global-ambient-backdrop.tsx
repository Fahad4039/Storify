"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { useHeaderAmbientColor } from "@/components/store/header-breadcrumb-bridge";
import {
  extractImageAmbientPalette,
  extractPaletteFromImageElement,
  type AmbientColorPalette,
} from "@/lib/theme/image-ambient-color";

function buildBackdropBackground(palette: AmbientColorPalette | null): string {
  if (!palette) {
    return [
      "radial-gradient(84% 64% at 14% 12%, color-mix(in srgb, var(--primary) 44%, transparent) 0%, color-mix(in srgb, var(--primary) 18%, transparent) 52%, transparent 82%)",
      "radial-gradient(78% 60% at 88% 38%, color-mix(in srgb, var(--primary) 34%, transparent) 0%, color-mix(in srgb, var(--primary) 12%, transparent) 52%, transparent 80%)",
      "radial-gradient(82% 56% at 48% 92%, color-mix(in srgb, var(--primary) 30%, transparent) 0%, transparent 80%)",
      "linear-gradient(165deg, color-mix(in srgb, var(--primary) 16%, transparent) 0%, color-mix(in srgb, var(--primary) 5%, transparent) 52%, color-mix(in srgb, var(--primary) 14%, transparent) 100%)",
    ].join(", ");
  }

  return [
    `radial-gradient(80% 60% at 15% 14%, rgb(${palette.primaryRgb} / 0.48) 0%, rgb(${palette.primaryRgb} / 0.20) 50%, transparent 82%)`,
    `radial-gradient(74% 56% at 88% 42%, rgb(${palette.secondaryRgb} / 0.40) 0%, rgb(${palette.accentRgb} / 0.16) 52%, transparent 80%)`,
    `radial-gradient(78% 52% at 46% 90%, rgb(${palette.accentRgb} / 0.34) 0%, transparent 78%)`,
    `linear-gradient(165deg, rgb(${palette.primaryRgb} / 0.16) 0%, rgb(${palette.secondaryRgb} / 0.10) 52%, rgb(${palette.accentRgb} / 0.14) 100%)`,
  ].join(", ");
}

function paletteKey(p: AmbientColorPalette | null): string {
  return p ? `${p.primaryRgb}|${p.secondaryRgb}|${p.accentRgb}` : "primary";
}

/**
 * Ultra-Smooth 60fps Dual-Layer Crossfading Ambient Backdrop (Storify v3.3.2).
 *
 * - Keeps the smooth 1.6s GPU dual-layer crossfade without blur lag or sudden color snaps.
 * - Keeps `productPalette` in a ref so automatic carousel image changes on Product Pages
 *   IMMEDIATELY crossfade the entire background WITHOUT waiting for user scroll!
 */
export function GlobalAmbientBackdrop() {
  const pathname = usePathname();
  const productPalette = useHeaderAmbientColor();
  const productPaletteRef = useRef<AmbientColorPalette | null>(productPalette);
  productPaletteRef.current = productPalette;

  const [viewportPalette, setViewportPalette] =
    useState<AmbientColorPalette | null>(null);
  const [scrolledPastHero, setScrolledPastHero] = useState(false);

  const [layers, setLayers] = useState<{
    a: AmbientColorPalette | null;
    b: AmbientColorPalette | null;
    active: "a" | "b";
  }>({ a: null, b: null, active: "a" });

  const lastScannedSrcRef = useRef<string | null>(null);
  const lastScrollYRef = useRef<number>(0);

  useEffect(() => {
    if (typeof window === "undefined") return;

    let cancelled = false;
    let timerId: number | null = null;

    const pickVisibleImage = (): HTMLImageElement | null => {
      const main = document.querySelector("main") ?? document.body;
      if (!main) return null;
      const imgs = main.querySelectorAll<HTMLImageElement>("img");
      if (imgs.length === 0) return null;

      const vh = window.innerHeight || 800;
      const vw = window.innerWidth || 400;
      const targetY = vh * 0.42;

      let bestImg: HTMLImageElement | null = null;
      let bestScore = 0;

      for (let i = 0; i < imgs.length; i++) {
        const img = imgs[i];
        if (!img.complete || img.naturalWidth < 40 || img.naturalHeight < 40) {
          continue;
        }
        const rect = img.getBoundingClientRect();
        if (rect.width < 80 || rect.height < 80) continue;
        if (rect.bottom < 40 || rect.top > vh - 40) continue;
        if (rect.right < 0 || rect.left > vw) continue;

        const visibleHeight =
          Math.min(rect.bottom, vh) - Math.max(rect.top, 0);
        const visibleWidth =
          Math.min(rect.right, vw) - Math.max(rect.left, 0);
        const visibleArea = Math.max(0, visibleHeight) * Math.max(0, visibleWidth);
        if (visibleArea < 6400) continue;

        const centerY = rect.top + rect.height / 2;
        const distRatio = Math.abs(centerY - targetY) / vh;
        const score = visibleArea / (1 + distRatio * 2.4);

        const src = img.currentSrc || img.src;
        if (!src || src.startsWith("data:image/svg")) continue;

        if (score > bestScore) {
          bestScore = score;
          bestImg = img;
        }
      }

      return bestImg;
    };

    const runScan = () => {
      if (cancelled) return;
      // On product pages where ProductAmbientBackdrop drives the live palette,
      // skip heavy DOM image scanning & main-thread canvas reads during scroll so scrolling stays 60/120fps!
      if (productPaletteRef.current) {
        setScrolledPastHero(false);
        return;
      }
      const y = window.scrollY || 0;
      const pastHero = y > 440;
      setScrolledPastHero(pastHero);

      const img = pickVisibleImage();
      if (!img) {
        lastScannedSrcRef.current = null;
        setViewportPalette(null);
        return;
      }

      const src = img.currentSrc || img.src;
      if (!src || src === lastScannedSrcRef.current) return;
      lastScannedSrcRef.current = src;

      const direct = extractPaletteFromImageElement(img);
      if (direct) {
        setViewportPalette(direct);
        return;
      }

      void extractImageAmbientPalette(src).then((next) => {
        if (cancelled) return;
        if (next) setViewportPalette(next);
      });
    };

    const scheduleScan = (delay = 360) => {
      if (timerId !== null) window.clearTimeout(timerId);
      timerId = window.setTimeout(runScan, delay);
    };

    lastScannedSrcRef.current = null;
    lastScrollYRef.current = window.scrollY || 0;
    setViewportPalette(null);
    setScrolledPastHero((window.scrollY || 0) > 440);
    scheduleScan(240);
    const secondPassId = window.setTimeout(runScan, 1100);

    const onScroll = () => {
      if (productPaletteRef.current) return;
      const currentY = window.scrollY || 0;
      if (Math.abs(currentY - lastScrollYRef.current) < 80) return;
      lastScrollYRef.current = currentY;
      scheduleScan(500);
    };
    const onResize = () => scheduleScan(400);

    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onResize, { passive: true });

    return () => {
      cancelled = true;
      if (timerId !== null) window.clearTimeout(timerId);
      window.clearTimeout(secondPassId);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onResize);
    };
  }, [pathname]);

  const targetPalette =
    productPalette && !scrolledPastHero
      ? productPalette
      : viewportPalette ?? productPalette;

  const targetKey = paletteKey(targetPalette);

  useEffect(() => {
    setLayers((prev) => {
      const currentPalette = prev.active === "a" ? prev.a : prev.b;
      if (paletteKey(currentPalette) === targetKey) return prev;
      if (prev.active === "a") {
        return { a: prev.a, b: targetPalette, active: "b" };
      }
      return { a: targetPalette, b: prev.b, active: "a" };
    });
  }, [targetKey, targetPalette]);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-x-0 -top-16 -bottom-28 min-h-[120lvh] -z-10 overflow-hidden bg-background"
      style={{ contain: "strict", transform: "translate3d(0,0,0)" }}
    >
      <div
        className="absolute inset-0 transition-opacity duration-[1600ms] ease-[cubic-bezier(0.22,1,0.36,1)]"
        style={{
          opacity: layers.active === "a" ? 1 : 0,
          backgroundImage: buildBackdropBackground(layers.a),
          willChange: "opacity",
          transform: "translate3d(0,0,0)",
        }}
      />
      <div
        className="absolute inset-0 transition-opacity duration-[1600ms] ease-[cubic-bezier(0.22,1,0.36,1)]"
        style={{
          opacity: layers.active === "b" ? 1 : 0,
          backgroundImage: buildBackdropBackground(layers.b),
          willChange: "opacity",
          transform: "translate3d(0,0,0)",
        }}
      />
    </div>
  );
}
