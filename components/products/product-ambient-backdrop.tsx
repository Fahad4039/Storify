"use client";

import { useEffect } from "react";
import { setHeaderAmbientColor } from "@/components/store/header-breadcrumb-bridge";
import {
  extractImageAmbientPalette,
  extractPaletteFromImageElement,
} from "@/lib/theme/image-ambient-color";

interface ProductAmbientBackdropProps {
  /** Currently active/selected product image URL (updates live on auto-play, swipe, thumb click, or variant change). */
  imageUrl?: string | null;
}

/**
 * Headless Product Page ambient color publisher (Storify v3.3.2).
 *
 * Immediately extracts dominant/secondary/accent colors from the active product photo
 * (via instant DOM fast-path first, then proxy fallback) so even automatic carousel
 * transitions smoothly crossfade the entire page background without requiring any scroll.
 */
export function ProductAmbientBackdrop({ imageUrl }: ProductAmbientBackdropProps) {
  useEffect(() => {
    let cancelled = false;
    const url = imageUrl?.trim();
    if (!url) {
      setHeaderAmbientColor(null);
      return;
    }

    let idleId: number | null = null;
    let timerId: number | null = null;

    const runSample = () => {
      if (cancelled) return;
      if (typeof document !== "undefined") {
        const imgs = document.querySelectorAll<HTMLImageElement>("main img");
        for (let i = 0; i < imgs.length; i++) {
          const img = imgs[i];
          const src = img.currentSrc || img.src || "";
          if (
            img.complete &&
            img.naturalWidth >= 40 &&
            (src === url || src.includes(encodeURIComponent(url)) || src.endsWith(url))
          ) {
            const direct = extractPaletteFromImageElement(img);
            if (direct) {
              setHeaderAmbientColor(direct);
              return;
            }
          }
        }
      }

      void extractImageAmbientPalette(url).then((next) => {
        if (cancelled || !next) return;
        setHeaderAmbientColor(next);
      });
    };

    if (typeof window !== "undefined" && "requestIdleCallback" in window) {
      idleId = (
        window as Window & {
          requestIdleCallback: (cb: () => void, opts?: { timeout: number }) => number;
        }
      ).requestIdleCallback(runSample, { timeout: 250 });
    } else if (typeof window !== "undefined") {
      timerId = window.setTimeout(runSample, 80);
    }

    return () => {
      cancelled = true;
      if (idleId !== null && typeof window !== "undefined" && "cancelIdleCallback" in window) {
        (window as Window & { cancelIdleCallback: (id: number) => void }).cancelIdleCallback(idleId);
      }
      if (timerId !== null && typeof window !== "undefined") {
        window.clearTimeout(timerId);
      }
    };
  }, [imageUrl]);

  // Clear product ambient color cleanly when leaving the product page
  useEffect(() => {
    return () => {
      setHeaderAmbientColor(null);
    };
  }, []);

  return null;
}
