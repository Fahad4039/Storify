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
      "radial-gradient(84% 64% at 14% 12%, color-mix(in srgb, var(--primary) 34%, transparent) 0%, transparent 78%)",
      "radial-gradient(76% 58% at 88% 42%, color-mix(in srgb, var(--primary) 22%, transparent) 0%, transparent 76%)",
    ].join(", ");
  }

  return [
    `radial-gradient(80% 60% at 15% 14%, rgb(${palette.primaryRgb} / 0.38) 0%, transparent 78%)`,
    `radial-gradient(74% 56% at 88% 42%, rgb(${palette.secondaryRgb} / 0.28) 0%, transparent 76%)`,
  ].join(", ");
}

/**
 * Zero-Lag Ambient Backdrop (Storify v3.5.7).
 * - Never runs querySelectorAll / getBoundingClientRect during scroll or pinch-zoom.
 * - Uses a single GPU-isolated fixed layer (contain: strict) so fast scrolling and
 *   pinch-zoom never drop mobile raster tiles or flash blank screens.
 * - Only samples a palette once on idle after route settle, or immediately when
 *   productPalette changes on product pages.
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
    const sampleOnce = () => {
      if (cancelled || productPaletteRef.current) return;
      const main = document.querySelector("main");
      if (!main) return;
      const img = main.querySelector<HTMLImageElement>("img");
      if (!img || !img.complete || img.naturalWidth < 40) return;
      const src = img.currentSrc || img.src;
      if (!src || src.startsWith("data:image/svg")) return;

      const direct = extractPaletteFromImageElement(img);
      if (direct) {
        setViewportPalette(direct);
        return;
      }
      void extractImageAmbientPalette(src).then((next) => {
        if (!cancelled && next) setViewportPalette(next);
      });
    };

    const idleCb = (window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    }).requestIdleCallback;

    let idleId: number | null = null;
    let timerId: number | null = null;
    if (typeof idleCb === "function") {
      idleId = idleCb(sampleOnce, { timeout: 1200 });
    } else {
      timerId = window.setTimeout(sampleOnce, 600);
    }

    return () => {
      cancelled = true;
      if (idleId !== null && typeof window.cancelIdleCallback === "function") {
        window.cancelIdleCallback(idleId);
      }
      if (timerId !== null) window.clearTimeout(timerId);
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
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-background"
    />
  );
}
