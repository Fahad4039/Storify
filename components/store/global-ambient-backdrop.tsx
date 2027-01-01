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
      "radial-gradient(84% 64% at 14% 12%, color-mix(in srgb, var(--foreground) 8%, transparent) 0%, transparent 78%)",
      "radial-gradient(76% 58% at 88% 42%, color-mix(in srgb, var(--foreground) 5%, transparent) 0%, transparent 76%)",
    ].join(", ");
  }

  return [
    `radial-gradient(84% 64% at 15% 12%, rgb(${palette.primaryRgb} / 0.36) 0%, transparent 78%)`,
    `radial-gradient(76% 58% at 88% 42%, rgb(${palette.secondaryRgb} / 0.26) 0%, transparent 76%)`,
  ].join(", ");
}

/**
 * Adaptive Ambient Backdrop (Storify v1.0.1):
 * - Works on Home, Category, Seller, Blog, and Product pages alike.
 * - Samples the primary hero/featured image in <main> once loaded (with safe retry if still streaming).
 * - GPU-isolated fixed layer so scrolling and pinch-zoom remain completely lag-free.
 */
export function GlobalAmbientBackdrop() {
  const pathname = usePathname();
  const isCheckoutRoute = Boolean(pathname && /\/checkout(?:\/|$)/.test(pathname));
  const productPalette = useHeaderAmbientColor();
  const productPaletteRef = useRef<AmbientColorPalette | null>(productPalette);
  productPaletteRef.current = productPalette;

  const [viewportPalette, setViewportPalette] =
    useState<AmbientColorPalette | null>(null);

  useEffect(() => {
    if (typeof window === "undefined" || isCheckoutRoute) return;
    if (productPaletteRef.current) return;

    let cancelled = false;
    let attempts = 0;
    let retryTimer: number | null = null;

    const findBestImage = (): HTMLImageElement | null => {
      const main = document.querySelector("main") ?? document.body;
      const imgs = Array.from(main.querySelectorAll<HTMLImageElement>("img"));
      let best: HTMLImageElement | null = null;
      let bestArea = 0;
      for (const img of imgs) {
        const src = img.currentSrc || img.src;
        if (!src || src.startsWith("data:image/svg")) continue;
        if (!img.complete || img.naturalWidth < 80 || img.naturalHeight < 80) continue;
        const rect = img.getBoundingClientRect();
        if (rect.width < 80 || rect.height < 80) continue;
        const area = rect.width * rect.height;
        if (area > bestArea) {
          bestArea = area;
          best = img;
        }
      }
      return best;
    };

    const sampleHero = () => {
      if (cancelled || productPaletteRef.current) return;
      const best = findBestImage();
      if (!best) {
        if (attempts < 6) {
          attempts += 1;
          retryTimer = window.setTimeout(sampleHero, 450);
        }
        return;
      }
      const src = best.currentSrc || best.src;
      const direct = extractPaletteFromImageElement(best);
      if (direct) {
        setViewportPalette(direct);
        return;
      }
      void extractImageAmbientPalette(src).then((next) => {
        if (!cancelled && next) {
          setViewportPalette(next);
        }
      });
    };

    const startTimer = window.setTimeout(sampleHero, 220);

    return () => {
      cancelled = true;
      window.clearTimeout(startTimer);
      if (retryTimer !== null) window.clearTimeout(retryTimer);
    };
  }, [pathname, isCheckoutRoute]);

  if (isCheckoutRoute) return null;

  const activePalette = productPalette ?? viewportPalette;

  return (
    <div
      aria-hidden="true"
      style={{
        contain: "strict",
        transform: "translate3d(0, 0, 0)",
        backgroundImage: buildBackdropBackground(activePalette),
      }}
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-background transition-[background-image] duration-700"
    />
  );
}
