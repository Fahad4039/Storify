"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";
import { AutoMarqueeLine } from "./auto-marquee-line";
import { cn } from "@/lib/utils";
import {
  GalleryMediaFrame,
  getMediaKind,
  type GalleryMedia,
} from "@/components/products/product-gallery-media";

interface ProductBlurZoomViewerProps {
  open: boolean;
  onClose: () => void;
  media: GalleryMedia[];
  selectedIndex: number;
  onSelect: (index: number) => void;
  productName: string;
  /** Admin-controllable Auto Tour toggle (default true). */
  autoZoomEnabled?: boolean;
}

const HOLD_TO_AUTO_MS = 2200;

/**
 * Fullscreen WhatsApp-style Interactive Image Viewer (Storify v3.4.3):
 * - Single tap on empty backdrop space closes the viewer immediately
 * - Smooth directional slide/fade animation on swipe or prev/next
 * - Hold "Hold to Auto" for ~2.2 seconds to start smooth single-image auto-zoom
 *   (no reaction on quick tap; stays on current image without auto-advancing)
 * - Pinch-to-zoom, pan, double-tap 2.4x zoom, and auto-hiding controls preserved
 */
export function ProductBlurZoomViewer({
  open,
  onClose,
  media,
  selectedIndex,
  onSelect,
  productName,
  autoZoomEnabled = true,
}: ProductBlurZoomViewerProps) {
  const [scale, setScale] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [controlsVisible, setControlsVisible] = useState(true);
  const [autoMode, setAutoMode] = useState(false);
  const [slideDir, setSlideDir] = useState<1 | -1>(1);
  const [holdProgress, setHoldProgress] = useState(0);

  const mediaBoxRef = useRef<HTMLDivElement | null>(null);
  const liveScaleRef = useRef(1);
  const liveOffsetRef = useRef({ x: 0, y: 0 });

  const applyGpuTransform = useCallback((x: number, y: number, s: number, immediate: boolean) => {
    liveScaleRef.current = s;
    liveOffsetRef.current = { x, y };
    const el = mediaBoxRef.current;
    if (!el) return;
    el.style.transition = immediate ? "none" : "transform 220ms cubic-bezier(0.22, 1, 0.36, 1)";
    el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) scale(${s.toFixed(3)})`;
  }, []);
  const hideTimerRef = useRef<number | null>(null);
  const autoRafRef = useRef<number | null>(null);
  const holdRafRef = useRef<number | null>(null);
  const holdStartRef = useRef<number | null>(null);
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
    if (hideTimerRef.current !== null) {
      window.clearTimeout(hideTimerRef.current);
      hideTimerRef.current = null;
    }
  }, []);

  const scheduleHideUi = useCallback(() => {
    clearHideTimer();
    hideTimerRef.current = window.setTimeout(() => {
      setControlsVisible(false);
    }, 5000);
  }, [clearHideTimer]);

  const stopAutoRaf = useCallback(() => {
    if (autoRafRef.current !== null) {
      window.cancelAnimationFrame(autoRafRef.current);
      autoRafRef.current = null;
    }
  }, []);

  const cancelHoldAuto = useCallback(() => {
    if (holdRafRef.current !== null) {
      window.cancelAnimationFrame(holdRafRef.current);
      holdRafRef.current = null;
    }
    holdStartRef.current = null;
    setHoldProgress(0);
  }, []);

  const handleClose = useCallback(() => {
    stopAutoRaf();
    cancelHoldAuto();
    clearHideTimer();
    setAutoMode(false);
    applyGpuTransform(0, 0, 1, false);
    setScale(1);
    setOffset({ x: 0, y: 0 });
    onClose();
  }, [onClose, stopAutoRaf, cancelHoldAuto, clearHideTimer]);

  const navigateBy = useCallback(
    (dir: 1 | -1) => {
      if (count <= 1) return;
      setSlideDir(dir);
      setAutoMode(false);
      setScale(1);
      setOffset({ x: 0, y: 0 });
      onSelect((safeIndex + dir + count) % count);
      scheduleHideUi();
    },
    [count, onSelect, safeIndex, scheduleHideUi],
  );

  // Reset state & start 5s auto-hide timer when viewer opens
  useEffect(() => {
    if (!open) return;
    applyGpuTransform(0, 0, 1, false);
    setScale(1);
    setOffset({ x: 0, y: 0 });
    setAutoMode(false);
    setHoldProgress(0);
    setControlsVisible(true);
    scheduleHideUi();

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevOverflow;
      clearHideTimer();
      stopAutoRaf();
      cancelHoldAuto();
    };
  }, [open, scheduleHideUi, clearHideTimer, stopAutoRaf, cancelHoldAuto]);

  // Keyboard navigation
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        handleClose();
      } else if (e.key === "ArrowRight" && count > 1) {
        navigateBy(1);
      } else if (e.key === "ArrowLeft" && count > 1) {
        navigateBy(-1);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, count, handleClose, navigateBy]);

  // Reset manual zoom when image changes
  useEffect(() => {
    if (!autoMode) {
      setScale(1);
      setOffset({ x: 0, y: 0 });
    }
  }, [safeIndex, autoMode]);

  // Smooth Single-Image Auto Zoom loop (never auto-advances to other images)
  useEffect(() => {
    stopAutoRaf();
    if (!open || !autoMode || !activeItem) return;

    const CYCLE_MS = 9000;
    const startTs = performance.now();

    const step = (now: number) => {
      const elapsed = (now - startTs) % CYCLE_MS;
      const t = elapsed / CYCLE_MS;

      // Continuous, seamless Ken Burns glide on this single image
      const zoomWave = 0.5 - 0.5 * Math.cos(t * Math.PI * 2); // 0 -> 1 -> 0
      const nextScale = 1 + zoomWave * 1.15;
      const panAngle = t * Math.PI * 2;
      const panAmpX = 56 * zoomWave;
      const panAmpY = 38 * zoomWave;
      const nextX = Math.sin(panAngle) * panAmpX;
      const nextY = Math.sin(panAngle * 2) * panAmpY * 0.65;

      applyGpuTransform(nextX, nextY, nextScale, true);

      autoRafRef.current = window.requestAnimationFrame(step);
    };

    autoRafRef.current = window.requestAnimationFrame(step);
    return () => stopAutoRaf();
  }, [open, autoMode, activeItem, stopAutoRaf]);

  const startHoldAuto = useCallback(() => {
    if (autoMode) return;
    cancelHoldAuto();
    holdStartRef.current = performance.now();

    const tick = (now: number) => {
      if (holdStartRef.current === null) return;
      const elapsed = now - holdStartRef.current;
      const progress = Math.min(1, elapsed / HOLD_TO_AUTO_MS);
      setHoldProgress(progress);

      if (progress >= 1) {
        cancelHoldAuto();
        setAutoMode(true);
        setControlsVisible(false);
        clearHideTimer();
        return;
      }
      holdRafRef.current = window.requestAnimationFrame(tick);
    };

    holdRafRef.current = window.requestAnimationFrame(tick);
  }, [autoMode, cancelHoldAuto, clearHideTimer]);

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
      pinchStartScaleRef.current = liveScaleRef.current;
      dragStartRef.current = null;
      swipeStartXRef.current = null;
      if (controlsVisible) setControlsVisible(false);
    } else if (e.touches.length === 1) {
      pinchStartDistRef.current = null;
      const touch = e.touches[0];
      if (liveScaleRef.current > 1.05) {
        dragStartRef.current = {
          x: touch.clientX,
          y: touch.clientY,
          ox: liveOffsetRef.current.x,
          oy: liveOffsetRef.current.y,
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
      const nextOff =
        nextScale <= 1.02
          ? { x: 0, y: 0 }
          : clampOffset(liveOffsetRef.current.x, liveOffsetRef.current.y, nextScale);
      applyGpuTransform(nextOff.x, nextOff.y, nextScale, true);
    } else if (e.touches.length === 1 && dragStartRef.current && liveScaleRef.current > 1.05) {
      movedRef.current = true;
      const touch = e.touches[0];
      const dx = touch.clientX - dragStartRef.current.x;
      const dy = touch.clientY - dragStartRef.current.y;
      const nextOff = clampOffset(
        dragStartRef.current.ox + dx,
        dragStartRef.current.oy + dy,
        liveScaleRef.current,
      );
      applyGpuTransform(nextOff.x, nextOff.y, liveScaleRef.current, true);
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
    if (e.touches.length === 0) {
      // Commit final GPU pinch/pan state to React once gesture completes (0 re-renders during motion)
      const finalScale = liveScaleRef.current <= 1.03 ? 1 : liveScaleRef.current;
      const finalOff = finalScale === 1 ? { x: 0, y: 0 } : liveOffsetRef.current;
      if (finalScale === 1) applyGpuTransform(0, 0, 1, false);
      setScale(finalScale);
      setOffset(finalOff);
    }
    if (
      e.touches.length === 0 &&
      swipeStartXRef.current !== null &&
      liveScaleRef.current <= 1.05 &&
      count > 1 &&
      e.changedTouches.length > 0
    ) {
      const dx = e.changedTouches[0].clientX - swipeStartXRef.current;
      if (dx < -40) {
        navigateBy(1);
      } else if (dx > 40) {
        navigateBy(-1);
      }
    }
    swipeStartXRef.current = null;
    dragStartRef.current = null;
  };

  const handleStageClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (movedRef.current) {
      movedRef.current = false;
      return;
    }

    // Single tap on empty space outside the image closes the viewer immediately
    const clickedInsideImage =
      mediaBoxRef.current !== null &&
      e.target instanceof Node &&
      mediaBoxRef.current.contains(e.target) &&
      e.target !== mediaBoxRef.current;

    if (!clickedInsideImage) {
      handleClose();
      return;
    }

    const now = Date.now();
    if (now - lastTapRef.current < 280) {
      // Double tap -> toggle 2.4x zoom
      lastTapRef.current = 0;
      setAutoMode(false);
      if (scale > 1.1) {
        setScale(1);
        setOffset({ x: 0, y: 0 });
        setControlsVisible(true);
        scheduleHideUi();
      } else {
        applyGpuTransform(0, 0, 2.4, false);
        setScale(2.4);
        setOffset({ x: 0, y: 0 });
        setControlsVisible(false);
        clearHideTimer();
      }
      return;
    }
    lastTapRef.current = now;

    // Single tap on image -> toggle overlay controls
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
        <div className="flex min-w-0 flex-1 items-center gap-2 rounded-full bg-zinc-900/75 border border-white/15 px-3.5 py-1.5 text-xs text-white ">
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
          className="shrink-0 rounded-full bg-zinc-900/80 border border-white/15 px-4 py-1.5 text-xs font-semibold text-white  transition hover:bg-white/20 active:scale-95"
        >
          Close
        </button>
      </div>

      {/* FULLSCREEN IMAGE STAGE (Pinch-to-zoom, pan, double-tap, smooth animated swipe, tap empty space to close) */}
      <div
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onClick={handleStageClick}
        className="relative flex h-full w-full items-center justify-center overflow-hidden"
      >
        <AnimatePresence mode="popLayout" custom={slideDir} initial={false}>
          <motion.div
            key={activeItem.id}
            custom={slideDir}
            initial={{ opacity: 0, x: slideDir * 68, scale: 0.96 }}
            animate={{ opacity: 1, x: 0, scale: 1 }}
            exit={{ opacity: 0, x: -slideDir * 68, scale: 0.96 }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            className="flex h-full w-full items-center justify-center"
          >
            <div
              ref={mediaBoxRef}
              className="relative flex h-[68vh] w-[92vw] max-w-4xl items-center justify-center will-change-transform"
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
          </motion.div>
        </AnimatePresence>
      </div>

      {/* MID-LEFT & MID-RIGHT TRANSPARENT ARROWS (Auto-hide after 5s) */}
      {count > 1 ? (
        <>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              navigateBy(-1);
            }}
            aria-label="Previous image"
            className={cn(
              "absolute left-3 top-1/2 z-30 inline-flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-zinc-900/75 border border-white/15 text-white  transition-all duration-300 hover:bg-white/20 active:scale-90",
              uiShown ? "opacity-100" : "pointer-events-none opacity-0",
            )}
          >
            <ChevronLeft className="h-5 w-5" />
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              navigateBy(1);
            }}
            aria-label="Next image"
            className={cn(
              "absolute right-3 top-1/2 z-30 inline-flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-zinc-900/75 border border-white/15 text-white  transition-all duration-300 hover:bg-white/20 active:scale-90",
              uiShown ? "opacity-100" : "pointer-events-none opacity-0",
            )}
          >
            <ChevronRight className="h-5 w-5" />
          </button>
        </>
      ) : null}

      {/* BOTTOM: Hold-to-Auto Control (requires 2.2s hold; no reaction on quick click) + Dots */}
      <div
        onClick={(e) => e.stopPropagation()}
        className={cn(
          "absolute inset-x-0 bottom-0 z-30 flex flex-col items-center gap-2.5 px-4 pb-[calc(1.2rem+env(safe-area-inset-bottom))] pt-2 transition-opacity duration-300",
          uiShown || autoMode ? "opacity-100" : "pointer-events-none opacity-0",
        )}
      >
        {count > 1 && uiShown ? (
          <div className="inline-flex items-center gap-1.5 rounded-full bg-zinc-900/75 border border-white/15 px-3 py-1.5 ">
            {media.slice(0, 10).map((m, idx) => (
              <button
                key={m.id}
                type="button"
                onClick={() => {
                  setSlideDir(idx >= safeIndex ? 1 : -1);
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
            onPointerDown={(e) => {
              e.stopPropagation();
              if (!autoMode) {
                startHoldAuto();
              }
            }}
            onPointerUp={(e) => {
              e.stopPropagation();
              cancelHoldAuto();
            }}
            onPointerLeave={cancelHoldAuto}
            onPointerCancel={cancelHoldAuto}
            onClick={(e) => {
              e.stopPropagation();
              // Quick tap ONLY stops active autoMode; never starts it on click
              if (autoMode) {
                setAutoMode(false);
                setScale(1);
                setOffset({ x: 0, y: 0 });
                setControlsVisible(true);
                scheduleHideUi();
              }
            }}
            className="relative inline-flex items-center gap-2 overflow-hidden rounded-full bg-zinc-900/80 border border-white/15 px-4 py-2 text-xs font-semibold text-white  transition hover:bg-white/20 active:scale-95"
          >
            {holdProgress > 0 && !autoMode ? (
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-0 left-0 bg-white/25"
                style={{ width: `${Math.round(holdProgress * 100)}%` }}
              />
            ) : null}
            <span className="relative z-10 inline-flex items-center gap-2">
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
            </span>
          </button>
        ) : null}
      </div>
    </div>
  );
}
