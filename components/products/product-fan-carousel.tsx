"use client";

import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type RefObject } from "react";
import { AnimatePresence, animate, motion, useMotionValue, useReducedMotion, useTransform, type PanInfo } from "motion/react";
import { ArrowUpRight, Heart, Star } from "lucide-react";
import { useWishlist } from "@/hooks/use-wishlist";
import { useActiveVisibility } from "@/hooks/use-active-visibility";
import { BadgeIcon } from "@/lib/products/badge-icons";
import { toast } from "@/components/ui/toast-notification";
import { cn } from "@/lib/utils";
import {
  GalleryMediaFrame,
  getMediaKind,
  type GalleryMedia,
} from "@/components/products/product-gallery-media";

interface ProductFanCarouselProps {
  media: GalleryMedia[];
  productName: string;
  selectedIndex: number;
  onSelect: (index: number) => void;
  discountPercentage?: number;
  fitFor: (item: GalleryMedia) => "contain" | "cover";
  imagePadding?: number;
  onOpenFullscreen: () => void;
  /** Admin-controllable auto-play (default true). */
  autoPlay?: boolean;
  /** Admin-controllable auto-play interval in seconds (10–15s, default 13s). */
  autoPlaySeconds?: number;
  /** Pause auto-play while fullscreen blur viewer is open. */
  paused?: boolean;
  /** Rating & review count shown as a half-in/half-out floating pill on the front card. */
  rating?: number;
  reviewCount?: number;
  ratingColor?: string;
  /** Cycling hanging ribbon badges (discount, Featured, Pre-Order, custom badges). */
  ribbonBadges?: Array<{ label: string; icon?: string; color?: string; textColor?: string }>;
  /** Public live preview URL for digital products (cycles with Reviews pill every 10s). */
  livePreviewUrl?: string;
  /** Shows an Out of Stock badge directly on the carousel gallery when false. */
  inStock?: boolean;
  /** Product ID for double-tap wishlist inside the carousel gallery box only. */
  productId?: string;
}

/**
 * Hanging Cord ("Doori") Discount Tag with crisp typing-reveal effect on top-left of front card.
 */
function HangingDiscountTag({
  badges,
  reducedMotion,
  boundsRef,
}: {
  badges: Array<{ label: string; icon?: string; color?: string; textColor?: string }>;
  active: boolean;
  reducedMotion: boolean;
  boundsRef: RefObject<HTMLDivElement | null>;
}) {
  const visibleBadges = badges.slice(0, 3);
  const [expanded, setExpanded] = useState(false);
  const didDragRef = useRef(false);

  if (visibleBadges.length === 0) return null;

  const primary = visibleBadges[0];
  const extras = visibleBadges.slice(1);

  return (
    <motion.div
      drag={reducedMotion ? false : true}
      dragConstraints={boundsRef}
      dragElastic={0.12}
      dragMomentum={false}
      onPointerDown={(e) => {
        e.stopPropagation();
        didDragRef.current = false;
      }}
      onDragStart={() => {
        didDragRef.current = true;
      }}
      onDragEnd={(_, info) => {
        if (info.offset.y > 18) {
          setExpanded(true);
        } else if (info.offset.y < -18) {
          setExpanded(false);
        }
        window.setTimeout(() => {
          didDragRef.current = false;
        }, 60);
      }}
      onClick={(e) => {
        e.stopPropagation();
        if (didDragRef.current) return;
        setExpanded((prev) => !prev);
      }}
      style={{ touchAction: "none" }}
      className="absolute left-3.5 top-0 z-30 flex cursor-grab select-none flex-col items-start active:cursor-grabbing"
    >
      {/* Upper attached hanging ribbon strap coming from top of Carousel Gallery */}
      <div
        className="mx-auto h-2.5 w-1.5 rounded-b-sm bg-foreground/25 dark:bg-white/30"
        aria-hidden="true"
      />
      <div
        style={{
          ...(primary.color ? { backgroundColor: primary.color } : {}),
          ...(primary.textColor ? { color: primary.textColor } : {}),
        }}
        className="relative flex flex-col items-center rounded-b-xl rounded-t-sm bg-store-sale px-2.5 pb-2 pt-1.5 text-store-on-sale shadow-[0_6px_16px_rgba(0,0,0,0.24)]"
      >
        <span className="inline-flex items-center gap-1 whitespace-nowrap text-[11px] font-extrabold tracking-tight tabular-nums">
          {primary.icon ? <BadgeIcon name={primary.icon} className="h-3 w-3 shrink-0" /> : null}
          <span>{primary.label}</span>
        </span>

        {/* Pull / press to open extra attached ribbon badges strictly inside the gallery */}
        <AnimatePresence initial={false}>
          {expanded && extras.length > 0 ? (
            <motion.div
              key="ribbon-extras"
              initial={reducedMotion ? { opacity: 0 } : { opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={reducedMotion ? { opacity: 0 } : { opacity: 0, height: 0 }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
              className="mt-1.5 flex flex-col items-center gap-1 overflow-hidden border-t border-white/25 pt-1.5"
            >
              {extras.map((badge, idx) => (
                <span
                  key={`${badge.label}-${idx}`}
                  style={{
                    ...(badge.color ? { backgroundColor: badge.color } : {}),
                    ...(badge.textColor ? { color: badge.textColor } : {}),
                  }}
                  className="inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-black/15 px-2 py-0.5 text-[10px] font-bold tracking-tight tabular-nums"
                >
                  {badge.icon ? <BadgeIcon name={badge.icon} className="h-2.5 w-2.5 shrink-0" /> : null}
                  <span>{badge.label}</span>
                </span>
              ))}
            </motion.div>
          ) : null}
        </AnimatePresence>

        {/* Ribbon pull indicator bar */}
        <span
          aria-hidden="true"
          className="mt-1 h-0.5 w-5 rounded-full bg-current opacity-45"
        />
      </div>
    </motion.div>
  );
}

/**
 * 3D Fanned Card Stack Carousel for Product Pages (Storify v3.3.4).
 *
 * - Zero scroll lag / zero white compositor box: removed redundant backdrop-blur from fanned cards.
 * - Viewport-aware: pauses auto-play & micro-animations automatically when scrolled out of view.
 * - 13-second default Auto-Play (clamped 10–15s), pauses on touch and resumes cleanly.
 * - Top-Left: Hanging ("doori") discount tag with typing effect (`-19% OFF`).
 * - Bottom-Right (half-in / half-out): Floating rounded Rating pill with 5 animated stars,
 *   average rating, total reviewers count (or classy "New" placeholder), clicking jumps to `#reviews`.
 */
export function ProductFanCarousel({
  media,
  productName,
  selectedIndex,
  onSelect,
  discountPercentage = 0,
  fitFor,
  imagePadding = -1,
  onOpenFullscreen,
  autoPlay = false,
  autoPlaySeconds = 10,
  paused = false,
  rating = 0,
  reviewCount = 0,
  ratingColor,
  ribbonBadges,
  livePreviewUrl,
  inStock = true,
  productId,
}: ProductFanCarouselProps) {
  const reducedMotion = Boolean(useReducedMotion());
  const containerRef = useRef<HTMLDivElement | null>(null);
  const frontCardRef = useRef<HTMLDivElement | null>(null);
  const { isInWishlist, addToWishlist, removeFromWishlist } = useWishlist();
  const [heartBurst, setHeartBurst] = useState(false);
  const lastTapRef = useRef<number>(0);
  const clickTimerRef = useRef<number | null>(null);

  const triggerDoubleTapHeart = useCallback(async () => {
    if (!productId) return;
    setHeartBurst(true);
    window.setTimeout(() => setHeartBurst(false), 750);
    const already = isInWishlist(productId);
    const ok = already
      ? await removeFromWishlist(productId)
      : await addToWishlist(productId);
    if (ok) {
      toast.success(already ? "Removed from wishlist" : "Added to wishlist");
    } else if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("storify:open-auth-sheet"));
    }
  }, [productId, isInWishlist, addToWishlist, removeFromWishlist]);
  const isScreenActive = useActiveVisibility(containerRef);
  const [inView, setInView] = useState(true);
  const effectiveInView = inView && isScreenActive;
  const [isDragging, setIsDragging] = useState(false);
  const [touchPaused, setTouchPaused] = useState(false);
  const resumeTimerRef = useRef<number | null>(null);
  const badgeDraggedRef = useRef(false);
  const [isDraggingRatingPill, setIsDraggingRatingPill] = useState(false);
  const [showLivePreviewPill, setShowLivePreviewPill] = useState(false);

  const hasLivePreview = Boolean(livePreviewUrl && livePreviewUrl.trim().length > 0);
  // v1.0.0: Automatic nextments disabled on touch ribbon / reviews pill (manual interaction only)
  useEffect(() => {
    if (!hasLivePreview) {
      setShowLivePreviewPill(false);
    }
  }, [hasLivePreview]);

  const baseRibbonBadges =
    ribbonBadges && ribbonBadges.length > 0
      ? ribbonBadges
      : discountPercentage > 0
        ? [{ label: `-${discountPercentage}% OFF` }]
        : [];
  const resolvedRibbonBadges =
    inStock === false
      ? [
          { label: "Out of Stock", color: "#111111", textColor: "#FFFFFF" },
          ...baseRibbonBadges.filter(
            (b) => b.label.trim().toLowerCase() !== "out of stock",
          ),
        ]
      : baseRibbonBadges.slice(0, 3);
  const [ratiosById, setRatiosById] = useState<Record<string, number>>({});

  const count = media.length;
  const safeIndex = count > 0 ? ((selectedIndex % count) + count) % count : 0;

  // Eagerly preload adjacent gallery images so swiping between photos feels instant
  useEffect(() => {
    if (typeof window === "undefined" || media.length <= 1) return;
    const total = media.length;
    const indices = [
      safeIndex,
      (safeIndex + 1) % total,
      (safeIndex - 1 + total) % total,
      (safeIndex + 2) % total,
    ];
    for (const idx of indices) {
      const m = media[idx];
      if (m && m.type === "image" && m.url) {
        const img = new window.Image();
        img.decoding = "async";
        img.src = m.url;
      }
    }
  }, [safeIndex, media]);

  // Pause horizontal auto-play & badge animations automatically when scrolled out of viewport
  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      (entries) => {
        setInView(Boolean(entries[0]?.isIntersecting));
      },
      { threshold: 0.2 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const clampedMs = Math.min(
    15000,
    Math.max(10000, Math.round((autoPlaySeconds || 13) * 1000)),
  );

  const pauseOnInteraction = useCallback(() => {
    setTouchPaused(true);
    if (resumeTimerRef.current !== null) {
      window.clearTimeout(resumeTimerRef.current);
    }
    resumeTimerRef.current = window.setTimeout(() => {
      setTouchPaused(false);
    }, clampedMs);
  }, [clampedMs]);

  useEffect(() => {
    return () => {
      if (resumeTimerRef.current !== null) {
        window.clearTimeout(resumeTimerRef.current);
      }
    };
  }, []);

  const goTo = useCallback(
    (next: number) => {
      if (count <= 1) return;
      onSelect(((next % count) + count) % count);
    },
    [count, onSelect],
  );

  // Auto-advance every 10–15s ONLY while visible in viewport and idle
  useEffect(() => {
    if (
      !autoPlay ||
      !inView ||
      paused ||
      touchPaused ||
      isDragging ||
      count <= 1 ||
      reducedMotion
    ) {
      return;
    }
    const id = window.setInterval(() => {
      onSelect((safeIndex + 1) % count);
    }, clampedMs);
    return () => window.clearInterval(id);
  }, [
    autoPlay,
    inView,
    clampedMs,
    paused,
    touchPaused,
    isDragging,
    count,
    reducedMotion,
    safeIndex,
    onSelect,
  ]);

  const handleDragEnd = (
    _: MouseEvent | TouchEvent | PointerEvent,
    info: PanInfo,
  ) => {
    pauseOnInteraction();
    window.setTimeout(() => setIsDragging(false), 60);
    if (count <= 1) return;
    const offset = info.offset.x;
    const velocity = info.velocity.x;
    if (offset < -22 || velocity < -140) {
      goTo(safeIndex + 1);
    } else if (offset > 22 || velocity > 140) {
      goTo(safeIndex - 1);
    }
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "ArrowRight") {
      e.preventDefault();
      pauseOnInteraction();
      goTo(safeIndex + 1);
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      pauseOnInteraction();
      goTo(safeIndex - 1);
    }
  };

  if (count === 0) return null;

  const getRelativeOffset = (index: number): number => {
    if (count <= 1) return 0;
    let diff = index - safeIndex;
    const half = count / 2;
    if (diff > half) diff -= count;
    if (diff < -half) diff += count;
    return diff;
  };

  const safeRating = typeof rating === "number" && Number.isFinite(rating) ? rating : 0;
  const safeReviews = typeof reviewCount === "number" && Number.isFinite(reviewCount) ? reviewCount : 0;
  const hasRealRating = safeRating > 0 || safeReviews > 0;
  const filledStars = hasRealRating ? Math.round(safeRating) : 5;
  const frontItem = media[safeIndex];
  const frontRatio = frontItem ? ratiosById[frontItem.id] : undefined;
  const frontShape: "landscape" | "portrait" | "balanced" =
    typeof frontRatio === "number"
      ? frontRatio > 1.12
        ? "landscape"
        : frontRatio < 0.88
          ? "portrait"
          : "balanced"
      : "balanced";

  return (
    <div
      ref={containerRef}
      tabIndex={0}
      onKeyDown={handleKeyDown}
      onPointerDown={pauseOnInteraction}
      className={cn("relative mx-auto flex w-full max-w-full flex-col items-center px-3 pb-1 select-none focus-visible:outline-none", isDraggingRatingPill ? "z-[9999] overflow-visible" : "overflow-visible")}
    >
      {/* Balanced 3D Fanned Card Stage — subtle adaptive height for wide vs tall products */}
      <div
        style={{ transform: "translate3d(0,0,0)" }}
        className={cn(
          "relative flex w-full items-start justify-center pt-0.5 transition-[height] duration-300 ease-out",
          isDraggingRatingPill ? "z-[9999] overflow-visible" : "overflow-x-clip",
          frontShape === "landscape"
            ? "h-[282px] sm:h-[346px] lg:h-[392px]"
            : frontShape === "portrait"
              ? "h-[320px] sm:h-[394px] lg:h-[444px]"
              : "h-[310px] sm:h-[382px] lg:h-[430px]",
        )}
      >
        {media.map((item, index) => {
          const offset = getRelativeOffset(index);
          const absOffset = Math.abs(offset);
          const isFront = offset === 0;
          const isVisible = absOffset <= 2;

          if (!isVisible) return null;

          const kind = getMediaKind(item);
          const translateX =
            offset === 0
              ? "0%"
              : offset === 1
                ? "11%"
                : offset === -1
                  ? "-11%"
                  : offset > 1
                    ? "18%"
                    : "-18%";
          const translateY = absOffset === 0 ? 0 : absOffset === 1 ? 10 : 18;
          const rotateDeg =
            offset === 0
              ? 0
              : offset === 1
                ? 5.5
                : offset === -1
                  ? -5.5
                  : offset > 1
                    ? 9.5
                    : -9.5;
          const scale = absOffset === 0 ? 1 : absOffset === 1 ? 0.89 : 0.8;
          const opacity = absOffset === 0 ? 1 : absOffset === 1 ? 0.9 : 0.6;
          const zIndex = isDraggingRatingPill && isFront ? 9999 : 30 - absOffset * 10;

          return (
            <motion.div
              key={item.id}
              style={{ zIndex }}
              initial={false}
              animate={{
                x: translateX,
                y: translateY,
                rotate: rotateDeg,
                scale,
                opacity,
              }}
              transition={
                reducedMotion
                  ? { duration: 0.18 }
                  : {
                      type: "spring",
                      stiffness: 320,
                      damping: 30,
                      mass: 0.6,
                    }
              }
              drag={isFront && count > 1 ? "x" : false}
              dragDirectionLock
              dragMomentum={false}
              dragConstraints={{ left: 0, right: 0 }}
              dragElastic={0.42}
              onDragStart={() => {
                pauseOnInteraction();
                setIsDragging(true);
              }}
              onDragEnd={isFront ? handleDragEnd : undefined}
              whileDrag={
                reducedMotion ? undefined : { scale: 0.98, cursor: "grabbing" }
              }
              ref={isFront ? frontCardRef : undefined}
              onClick={() => {
                if (isDragging) return;
                pauseOnInteraction();
                if (!isFront) {
                  goTo(index);
                  return;
                }
                const now = Date.now();
                if (productId && now - lastTapRef.current < 300) {
                  lastTapRef.current = 0;
                  if (clickTimerRef.current !== null) {
                    window.clearTimeout(clickTimerRef.current);
                    clickTimerRef.current = null;
                  }
                  void triggerDoubleTapHeart();
                  return;
                }
                lastTapRef.current = now;
                if (clickTimerRef.current !== null) {
                  window.clearTimeout(clickTimerRef.current);
                }
                clickTimerRef.current = window.setTimeout(() => {
                  clickTimerRef.current = null;
                  onOpenFullscreen();
                }, productId ? 280 : 0);
              }}
              className={cn(
                "absolute overflow-visible rounded-[26px] border-0 bg-card shadow-[0_12px_28px_-6px_rgba(0,0,0,0.16)] dark:shadow-[0_10px_26px_-6px_rgba(0,0,0,0.45)]",
                (ratiosById[item.id] ?? frontRatio ?? 1) > 1.12
                  ? "h-[256px] w-[86%] max-w-[348px] sm:h-[318px] sm:max-w-[408px] lg:h-[360px] lg:max-w-[456px]"
                  : (ratiosById[item.id] ?? frontRatio ?? 1) < 0.88
                    ? "h-[294px] w-[71%] max-w-[282px] sm:h-[364px] sm:max-w-[332px] lg:h-[410px] lg:max-w-[370px]"
                    : "h-[286px] w-[78%] max-w-[312px] sm:h-[354px] sm:max-w-[366px] lg:h-[398px] lg:max-w-[408px]",
                isFront
                  ? "cursor-grab touch-pan-y active:cursor-grabbing"
                  : "cursor-pointer hover:opacity-95",
              )}
            >
              <div
                onLoadCapture={(event) => {
                  const target = event.target as HTMLImageElement | null;
                  if (
                    target &&
                    target.tagName === "IMG" &&
                    target.naturalWidth > 0 &&
                    target.naturalHeight > 0
                  ) {
                    const ratio = Math.round((target.naturalWidth / target.naturalHeight) * 100) / 100;
                    setRatiosById((prev) =>
                      prev[item.id] === ratio ? prev : { ...prev, [item.id]: ratio },
                    );
                  }
                }}
                className="relative h-full w-full overflow-hidden rounded-[26px]"
              >
                <GalleryMediaFrame
                  item={item}
                  kind={kind}
                  productName={productName}
                  priority={index === 0 || isFront || Math.abs(offset) <= 1}
                  fit={fitFor(item)}
                  padding={imagePadding >= 0 ? imagePadding : 4}
                  hoverZoom={false}
                />

                {isFront && heartBurst ? (
                  <motion.div
                    initial={{ scale: 0.4, opacity: 0 }}
                    animate={{ scale: [0.4, 1.25, 1], opacity: [0, 1, 0] }}
                    transition={{ duration: 0.7, ease: "easeOut" }}
                    className="pointer-events-none absolute inset-0 z-40 flex items-center justify-center"
                  >
                    <Heart className="h-16 w-16 fill-rose-500 text-rose-500 drop-shadow-[0_8px_20px_rgba(244,63,94,0.45)]" />
                  </motion.div>
                ) : null}
              </div>

              {/* TOP-LEFT: Hanging ("Doori") Badge strictly inside front card bounds */}
              {isFront && resolvedRibbonBadges.length > 0 ? (
                <HangingDiscountTag
                  badges={resolvedRibbonBadges}
                  active={inView}
                  reducedMotion={reducedMotion}
                  boundsRef={frontCardRef}
                />
              ) : null}



              {/* BOTTOM-RIGHT: Floating Rounded Rating Pill strictly constrained inside front card bounds (no auto-jump; tap opens reviews reliably) */}
              {isFront ? (
                <motion.button
                  type="button"
                  aria-label="Open reviews"
                  drag={!reducedMotion}
                  dragConstraints={frontCardRef}
                  dragSnapToOrigin
                  dragElastic={0.05}
                  dragMomentum={false}
                  dragTransition={{ bounceStiffness: 460, bounceDamping: 22 }}
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    badgeDraggedRef.current = false;
                  }}
                  onDragStart={() => {
                    setIsDraggingRatingPill(true);
                  }}
                  onDrag={(_, info) => {
                    if (Math.hypot(info.offset.x, info.offset.y) > 8) {
                      badgeDraggedRef.current = true;
                    }
                  }}
                  onDragEnd={(_, info) => {
                    if (Math.hypot(info.offset.x, info.offset.y) > 8) {
                      badgeDraggedRef.current = true;
                    }
                    setIsDraggingRatingPill(false);
                    window.setTimeout(() => {
                      badgeDraggedRef.current = false;
                    }, 120);
                  }}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (badgeDraggedRef.current) return;
                    if (hasLivePreview && showLivePreviewPill && livePreviewUrl) {
                      window.open(livePreviewUrl, "_blank", "noopener,noreferrer");
                      return;
                    }
                    window.dispatchEvent(
                      new CustomEvent("storify:select-product-tab", {
                        detail: { tab: "reviews" },
                      }),
                    );
                    try {
                      if (window.location.hash !== "#reviews") {
                        window.history.replaceState(null, "", "#reviews");
                      }
                      window.dispatchEvent(new HashChangeEvent("hashchange"));
                    } catch {
                      // Fallback below handles scrolling
                    }
                    window.setTimeout(() => {
                      const el =
                        document.getElementById("reviews") ??
                        document.querySelector('[data-section-tab="reviews"]');
                      if (el) {
                        el.scrollIntoView({ behavior: "smooth", block: "start" });
                      }
                    }, 90);
                  }}
                  style={{ willChange: "transform", touchAction: "none" }}
                  className={cn(
                    "absolute -bottom-4 right-2.5 inline-flex cursor-grab select-none items-center gap-1.5 rounded-full border-0 bg-background/95 px-2.5 py-1.5 text-[11px] font-bold text-foreground shadow-[0_8px_22px_rgba(0,0,0,0.18)] active:cursor-grabbing dark:bg-zinc-900/95 dark:shadow-[0_8px_24px_rgba(0,0,0,0.55)]",
                    isDraggingRatingPill ? "z-[9999]" : "z-50",
                  )}
                >
                  {hasLivePreview && showLivePreviewPill ? (
                    <span className="inline-flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400">
                      <span className="relative flex h-2 w-2 shrink-0 items-center justify-center">
                        <span className="storify-live-dot-ring absolute inset-0 rounded-full bg-emerald-400" />
                        <span className="storify-live-dot-core relative h-1.5 w-1.5 rounded-full bg-emerald-500" />
                      </span>
                      <span className="whitespace-nowrap text-[11px] font-bold">Live Preview</span>
                      <ArrowUpRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    </span>
                  ) : (
                    <>
                  <span className="inline-flex items-center gap-0.5" aria-hidden="true">
                    {Array.from({ length: 5 }).map((_, starIdx) => {
                      const isFilled = hasRealRating && starIdx < filledStars;
                      return (
                        <span
                          key={`fan-star-${starIdx}`}
                          className="inline-flex"
                        >
                          <Star
                            className={cn(
                              "h-3 w-3 shrink-0",
                              isFilled
                                ? "fill-amber-400 text-amber-500"
                                : hasRealRating
                                  ? "fill-muted-foreground/20 text-muted-foreground/40"
                                  : "fill-amber-400/20 text-amber-500/75",
                            )}
                            style={
                              isFilled && ratingColor
                                ? { color: ratingColor, fill: ratingColor }
                                : undefined
                            }
                          />
                        </span>
                      );
                    })}
                  </span>

                  {hasRealRating ? (
                    <>
                      <span className="tabular-nums text-foreground">
                        {safeRating.toFixed(1)}
                      </span>
                      <span className="text-[10.5px] font-semibold text-muted-foreground tabular-nums">
                        ({safeReviews})
                      </span>
                    </>
                  ) : (
                    <span className="text-[10.5px] font-semibold text-muted-foreground">
                      New · (0)
                    </span>
                  )}
                    </>
                  )}
                </motion.button>
              ) : null}
            </motion.div>
          );
        })}


      </div>

      <div className="relative mt-1 flex min-h-[24px] w-full items-center justify-center">
        {count >= 1 ? (
          <div className="inline-flex items-center gap-1.5 rounded-full border-0 bg-background/80 px-3 py-1 dark:bg-zinc-900/80">
            {count <= 8 ? (
              media.map((m, idx) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    pauseOnInteraction();
                    goTo(idx);
                  }}
                  aria-label={`View image ${idx + 1}`}
                  className={cn(
                    "h-1.5 rounded-full transition-all duration-300",
                    idx === safeIndex
                      ? "w-5 bg-foreground"
                      : "w-1.5 bg-foreground/25 hover:bg-foreground/45",
                  )}
                />
              ))
            ) : (
              <span className="text-[11px] font-semibold tabular-nums text-foreground/80">
                {safeIndex + 1} / {count}
              </span>
            )}
          </div>
        ) : null}

      </div>
    </div>
  );
}
