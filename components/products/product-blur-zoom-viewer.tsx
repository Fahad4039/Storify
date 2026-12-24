"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";
import { cn } from "@/lib/utils";
import { AutoMarqueeLine } from "@/components/products/auto-marquee-line";
import {
  GalleryMediaFrame,
  getMediaKind,
  type GalleryMedia,
} from "@/components/products/product-gallery-media";

interface ProductBlurZoomViewerProps {
  open: boolean;
  onClose: () => void;
  media: GalleryMedia[];
  productName: string;
  selectedIndex: number;
  onSelect: (index: number) => void;
  /** Admin-controllable: enables Auto Tour mode. Default: true. */
  autoZoomEnabled?: boolean;
}

/**
 * WhatsApp-Style Fullscreen Product Image Viewer (Storify v3.3.11):
 * - Transparent controls (no primary color), clear "Close" text button.
 * - Auto-scrolling top title marquee so long titles never clip.
 * - Clean mid-right `>` (and mid-left `<`) arrows on the sides; zero cluttered bottom +/- buttons.
 * - Auto-hides all UI overlays after 5 seconds (or while hand-zooming); tap anywhere to show/hide UI.
 * - Full 2-finger pinch-to-zoom, 1-finger pan, and double-tap zoom across the entire image.
 * - Enhanced "Auto" mode: zooms deeper and pans smoothly across the full image, advancing image by image.
 * - Bulletproof Back/Close cleanup: handles Android hardware Back (`popstate`) and ALWAYS restores
 *   body scroll & touch interaction so the product page never freezes.
 */
export function ProductBlurZoomViewer({
  open,
  onClose,
  media,
  productName,
  selectedIndex,
  onSelect,
  autoZoomEnabled = true,
}: ProductBlurZoomViewerProps) {
  const [scale, setScale] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [controlsVisible, setControlsVisible] = useState(true);
  const [autoMode, setAutoMode] = useState(false);

  const hideUiTimerRef = useRef<number | null>(null);
  const autoRafRef = useRef<number | null>(null);
  const pushedHistoryRef = useRef(false);
  const closingViaPopRef = useRef(false);

  // Touch gesture refs
  const pinchStartDistRef = useRef<number | null>(null);
  const pinchStartScaleRef = useRef(1);
  const dragStartRef = useRef<{ x: number; y: number; ox: number; oy: number } | null>(null);
  const swipeStartXRef = useRef<number | null>(null);
  const lastTapRef = useRef(0);
  const movedRef = useRef(false);

  const count = media.length;
  const safeIndex = count > 0 ? ((selectedIndex % count) + count) % count : 0;
  const activeItem = media[safeIndex];

  const clearHideTimer = useCallback(() => {
    if (hideUiTimerRef.current !== null) {
      window.clearTimeout(hideUiTimerRef.current);
      hideUiTimerRef.current = null;
    }
  }, []);

  const scheduleHideUi = useCallback(() => {
    clearHideTimer();
    hideUiTimerRef.current = window.setTimeout(() => {
      setControlsVisible(false);
    }, 5000);
  }, [clearHideTimer]);

  const stopAutoRaf = useCallback(() => {
    if (autoRafRef.current !== null) {
      window.cancelAnimationFrame(autoRafRef.current);
      autoRafRef.current = null;
    }
  }, []);

  const handleClose = useCallback(() => {
    stopAutoRaf();
    clearHideTimer();
    setAutoMode(false);
    setScale(1);
    setOffset({ x: 0, y: 0 });
    document.body.style.overflow = "";
    document.body.style.touchAction = "";

    if (pushedHistoryRef.current && !closingViaPopRef.current) {
      pushedHistoryRef.current = false;
      window.history.back();
    }
    onClose();
  }, [clearHideTimer, onClose, stopAutoRaf]);

  // Lock body scroll & wire Android hardware Back cleanly — ALWAYS restore on close/unmount
  useEffect(() => {
    if (!open) {
      stopAutoRaf();
      clearHideTimer();
      setAutoMode(false);
      setScale(1);
      setOffset({ x: 0, y: 0 });
      document.body.style.overflow = "";
      document.body.style.touchAction = "";
      return;
    }

    setScale(1);
    setOffset({ x: 0, y: 0 });
    setAutoMode(false);
    setControlsVisible(true);
    scheduleHideUi();

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    // Push a lightweight history entry so hardware Back closes the viewer cleanly
    try {
      window.history.pushState({ storifyZoomOpen: true }, "");
      pushedHistoryRef.current = true;
    } catch {
      pushedHistoryRef.current = false;
    }

    const onPopState = () => {
      if (pushedHistoryRef.current) {
        pushedHistoryRef.current = false;
        closingViaPopRef.current = true;
        handleClose();
        closingViaPopRef.current = false;
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") handleClose();
      if (e.key === "ArrowRight" && count > 1) {
        setAutoMode(false);
        setScale(1);
        setOffset({ x: 0, y: 0 });
        onSelect((safeIndex + 1) % count);
      }
      if (e.key === "ArrowLeft" && count > 1) {
        setAutoMode(false);
        setScale(1);
        setOffset({ x: 0, y: 0 });
        onSelect((safeIndex - 1 + count) % count);
      }
    };

    window.addEventListener("popstate", onPopState);
    window.addEventListener("keydown", onKeyDown);

    return () => {
      stopAutoRaf();
      clearHideTimer();
      document.body.style.overflow = prevOverflow || "";
      document.body.style.touchAction = "";
      window.removeEventListener("popstate", onPopState);
      window.removeEventListener("keydown", onKeyDown);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // Reset zoom/pan when image index changes manually
  useEffect(() => {
    if (!autoMode) {
      setScale(1);
      setOffset({ x: 0, y: 0 });
    }
  }, [safeIndex, autoMode]);

  // Enhanced Auto Tour: deeply zooms & sweeps full image, then moves to next image one by one
  useEffect(() => {
    stopAutoRaf();
    if (!open || !autoMode || !activeItem) return;

    const CYCLE_MS = 7200;
    const startTs = performance.now();

    const step = (now: number) => {
      const elapsed = now - startTs;
      const t = Math.min(1, elapsed / CYCLE_MS);

      // Smooth full-coverage Ken Burns path:
      // 0..0.22 zoom in to 2.15x, 0.22..0.78 sweep across corners covering whole image, 0.78..1.0 ease back to 1.0x
      let nextScale = 1;
      let nextX = 0;
      let nextY = 0;

      if (t < 0.2) {
        const p = t / 0.2;
        const ease = 1 - Math.pow(1 - p, 3);
        nextScale = 1 + ease * 1.15;
        nextX = -ease * 70;
        nextY = -ease * 48;
      } else if (t < 0.5) {
        const p = (t - 0.2) / 0.3;
        const ease = 0.5 - 0.5 * Math.cos(Math.PI * p);
        nextScale = 2.15 + Math.sin(p * Math.PI) * 0.15;
        nextX = -70 + ease * 140;
        nextY = -48 + ease * 34;
      } else if (t < 0.8) {
        const p = (t - 0.5) / 0.3;
        const ease = 0.5 - 0.5 * Math.cos(Math.PI * p);
        nextScale = 2.15;
        nextX = 70 - ease * 115;
        nextY = -14 + ease * 70;
      } else {
        const p = (t - 0.8) / 0.2;
        const ease = 1 - Math.pow(1 - p, 3);
        nextScale = 2.15 - ease * 1.15;
        nextX = -45 * (1 - ease);
        nextY = 56 * (1 - ease);
      }

      setScale(nextScale);
      setOffset({ x: nextX, y: nextY });

      if (elapsed >= CYCLE_MS) {
        if (count > 1) {
          onSelect((safeIndex + 1) % count);
        } else {
          // Restart tour on single image
          autoRafRef.current = window.requestAnimationFrame(step);
        }
        return;
      }
      autoRafRef.current = window.requestAnimationFrame(step);
    };

    autoRafRef.current = window.requestAnimationFrame(step);
    return () => stopAutoRaf();
  }, [open, autoMode, safeIndex, count, activeItem, onSelect, stopAutoRaf]);

  if (!open || !activeItem) return null;

  const getTouchDist = (t1: React.Touch, t2: React.Touch) =>
    Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);

  const clampOffset = (x: number, y: number, s: number) => {
    const maxX = Math.max(0, (s - 1) * 165);
    const maxY = Math.max(0, (s - 1) * 220);
    return {
      x: Math.max(-maxX, Math.min(maxX, x)),
      y: Math.max(-maxY, Math.min(maxY, y)),
    };
  };

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (autoMode) {
      setAutoMode(false);
    }
    movedRef.current = false;

    if (e.touches.length === 2) {
      pinchStartDistRef.current = getTouchDist(e.touches[0], e.touches[1]);
      pinchStartScaleRef.current = scale;
      dragStartRef.current = null;
      swipeStartXRef.current = null;
      setControlsVisible(false);
    } else if (e.touches.length === 1) {
      pinchStartDistRef.current = null;
      const touch = e.touches[0];
      if (scale > 1.05) {
        dragStartRef.current = {
          x: touch.clientX,
          y: touch.clientY,
          ox: offset.x,
          oy: offset.y,
        };
        swipeStartXRef.current = null;
      } else {
        swipeStartXRef.current = touch.clientX;
        dragStartRef.current = null;
      }
    }
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length === 2 && pinchStartDistRef.current !== null) {
      movedRef.current = true;
      const dist = getTouchDist(e.touches[0], e.touches[1]);
      const nextScale = Math.max(
        1,
        Math.min(4, pinchStartScaleRef.current * (dist / pinchStartDistRef.current)),
      );
      setScale(nextScale);
      if (nextScale <= 1.02) {
        setOffset({ x: 0, y: 0 });
      } else {
        setOffset((prev) => clampOffset(prev.x, prev.y, nextScale));
      }
      setControlsVisible(false);
    } else if (e.touches.length === 1 && dragStartRef.current && scale > 1.05) {
      movedRef.current = true;
      const touch = e.touches[0];
      const dx = touch.clientX - dragStartRef.current.x;
      const dy = touch.clientY - dragStartRef.current.y;
      setOffset(
        clampOffset(dragStartRef.current.ox + dx, dragStartRef.current.oy + dy, scale),
      );
    } else if (e.touches.length === 1 && swipeStartXRef.current !== null) {
      if (Math.abs(e.touches[0].clientX - swipeStartXRef.current) > 12) {
        movedRef.current = true;
      }
    }
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length < 2) {
      pinchStartDistRef.current = null;
    }
    if (
      e.touches.length === 0 &&
      swipeStartXRef.current !== null &&
      scale <= 1.05 &&
      count > 1 &&
      e.changedTouches.length > 0
    ) {
      const dx = e.changedTouches[0].clientX - swipeStartXRef.current;
      if (dx < -45) {
        onSelect((safeIndex + 1) % count);
      } else if (dx > 45) {
        onSelect((safeIndex - 1 + count) % count);
      }
    }
    swipeStartXRef.current = null;
    dragStartRef.current = null;
  };

  const handleStageClick = () => {
    if (movedRef.current) {
      movedRef.current = false;
      return;
    }
    const now = Date.now();
    if (now - lastTapRef.current < 280) {
      // Double tap -> toggle 2.4x zoom (WhatsApp style)
      lastTapRef.current = 0;
      setAutoMode(false);
      if (scale > 1.1) {
        setScale(1);
        setOffset({ x: 0, y: 0 });
        setControlsVisible(true);
        scheduleHideUi();
      } else {
        setScale(2.4);
        setOffset({ x: 0, y: 0 });
        setControlsVisible(false);
        clearHideTimer();
      }
      return;
    }
    lastTapRef.current = now;

    // Single tap -> toggle overlay controls (WhatsApp style)
    setControlsVisible((prev) => {
      const next = !prev;
      if (next) {
        scheduleHideUi();
      } else {
        clearHideTimer();
      }
      return next;
    });
  };

  const uiShown = controlsVisible && scale <= 1.05;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={productName}
      className="fixed inset-0 z-[95] flex flex-col items-center justify-center overflow-hidden bg-black/92 touch-none select-none"
    >
      {/* TOP BAR: Transparent title marquee + clear transparent "Close" button */}
      <div
        onClick={(e) => e.stopPropagation()}
        className={cn(
          "absolute inset-x-0 top-0 z-30 flex items-center justify-between gap-3 px-4 pb-3 pt-[calc(0.9rem+env(safe-area-inset-top))] transition-opacity duration-300",
          uiShown ? "opacity-100" : "pointer-events-none opacity-0",
        )}
      >
        <div className="flex min-w-0 flex-1 items-center gap-2 rounded-full bg-white/10 px-3.5 py-1.5 text-xs text-white backdrop-blur-sm">
          <span className="shrink-0 font-bold tabular-nums text-white/90">
            {safeIndex + 1}/{count}
          </span>
          <span className="h-3 w-px shrink-0 bg-white/25" aria-hidden="true" />
          <AutoMarqueeLine
            pauseSeconds={4}
            speedPxPerSec={32}
            className="min-w-0 flex-1 text-xs font-medium text-white/95"
          >
            {productName}
          </AutoMarqueeLine>
        </div>

        <button
          type="button"
          onClick={handleClose}
          className="shrink-0 rounded-full bg-white/12 px-4 py-1.5 text-xs font-semibold text-white backdrop-blur-sm transition hover:bg-white/20 active:scale-95"
        >
          Close
        </button>
      </div>

      {/* FULLSCREEN IMAGE STAGE (Pinch-to-zoom, pan, double-tap, swipe) */}
      <div
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onClick={handleStageClick}
        className="relative flex h-full w-full items-center justify-center overflow-hidden"
      >
        <div
          className="relative flex h-[78vh] w-[96vw] max-w-4xl items-center justify-center will-change-transform"
          style={{
            transform: `translate3d(${offset.x}px, ${offset.y}px, 0) scale(${scale})`,
            transition:
              autoMode || pinchStartDistRef.current !== null || dragStartRef.current !== null
                ? "none"
                : "transform 240ms cubic-bezier(0.22, 1, 0.36, 1)",
          }}
        >
          <GalleryMediaFrame
            item={activeItem}
            kind={getMediaKind(activeItem)}
            productName={productName}
            priority
            fit="contain"
            padding={4}
            hoverZoom={false}
          />
        </div>
      </div>

      {/* MID-LEFT & MID-RIGHT TRANSPARENT ARROWS (Auto-hide after 5s) */}
      {count > 1 ? (
        <>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setAutoMode(false);
              setScale(1);
              setOffset({ x: 0, y: 0 });
              onSelect((safeIndex - 1 + count) % count);
              scheduleHideUi();
            }}
            aria-label="Previous image"
            className={cn(
              "absolute left-3 top-1/2 z-30 inline-flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-white/10 text-white backdrop-blur-sm transition-all duration-300 hover:bg-white/20 active:scale-90",
              uiShown ? "opacity-100" : "pointer-events-none opacity-0",
            )}
          >
            <ChevronLeft className="h-5 w-5" />
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setAutoMode(false);
              setScale(1);
              setOffset({ x: 0, y: 0 });
              onSelect((safeIndex + 1) % count);
              scheduleHideUi();
            }}
            aria-label="Next image"
            className={cn(
              "absolute right-3 top-1/2 z-30 inline-flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-white/10 text-white backdrop-blur-sm transition-all duration-300 hover:bg-white/20 active:scale-90",
              uiShown ? "opacity-100" : "pointer-events-none opacity-0",
            )}
          >
            <ChevronRight className="h-5 w-5" />
          </button>
        </>
      ) : null}

      {/* BOTTOM: Minimal Transparent Auto Tour Control + Subtle Dots (Auto-hide after 5s) */}
      <div
        onClick={(e) => e.stopPropagation()}
        className={cn(
          "absolute inset-x-0 bottom-0 z-30 flex flex-col items-center gap-2.5 px-4 pb-[calc(1.2rem+env(safe-area-inset-bottom))] pt-2 transition-opacity duration-300",
          uiShown || autoMode ? "opacity-100" : "pointer-events-none opacity-0",
        )}
      >
        {count > 1 && uiShown ? (
          <div className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 backdrop-blur-sm">
            {media.slice(0, 10).map((m, idx) => (
              <button
                key={m.id}
                type="button"
                onClick={() => {
                  setAutoMode(false);
                  setScale(1);
                  setOffset({ x: 0, y: 0 });
                  onSelect(idx);
                  scheduleHideUi();
                }}
                aria-label={`View image ${idx + 1}`}
                className={cn(
                  "h-1.5 rounded-full transition-all duration-300",
                  idx === safeIndex ? "w-5 bg-white" : "w-1.5 bg-white/35",
                )}
              />
            ))}
          </div>
        ) : null}

        {autoZoomEnabled ? (
          <button
            type="button"
            onClick={() => {
              setAutoMode((prev) => {
                const next = !prev;
                if (!next) {
                  setScale(1);
                  setOffset({ x: 0, y: 0 });
                  setControlsVisible(true);
                  scheduleHideUi();
                } else {
                  setControlsVisible(false);
                  clearHideTimer();
                }
                return next;
              });
            }}
            className="inline-flex items-center gap-2 rounded-full bg-white/12 px-4 py-2 text-xs font-semibold text-white backdrop-blur-sm transition hover:bg-white/20 active:scale-95"
          >
            {autoMode ? (
              <>
                <Pause className="h-3.5 w-3.5" />
                <span>Stop Auto</span>
              </>
            ) : (
              <>
                <Play className="h-3.5 w-3.5" />
                <span>Hold to Auto</span>
              </>
            )}
          </button>
        ) : null}
      </div>
    </div>
  );
}
