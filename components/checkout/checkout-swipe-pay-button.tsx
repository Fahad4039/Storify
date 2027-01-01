"use client";

import { useCallback, useEffect, useRef, useState, type PointerEvent } from "react";
import { motion, useReducedMotion } from "motion/react";
import { Check, ChevronsRight, Loader2, ShieldCheck } from "lucide-react";
import { cn } from "@/lib/utils";

interface CheckoutSwipePayButtonProps {
  label: string;
  submittingLabel?: string;
  leadingIcon?: React.ReactNode;
  disabled?: boolean;
  isSubmitting?: boolean;
  onConfirm: () => void;
  className?: string;
}

const THUMB_SIZE = 44;
const TRACK_PADDING = 4;

/**
 * Tactile Swipe-to-Complete-Order control for the final Payment step (Storify v3.5.3).
 * - Displays the selected payment method name (e.g. "Swipe to Continue with PayPal").
 * - Realistic metallic/glassy swipe thumb with animated chevrons & shimmer trail.
 * - Supports pointer drag, touch swipe, and keyboard Enter/Space for accessibility.
 */
export function CheckoutSwipePayButton({
  label,
  submittingLabel = "Processing order...",
  leadingIcon,
  disabled = false,
  isSubmitting = false,
  onConfirm,
  className,
}: CheckoutSwipePayButtonProps) {
  const reducedMotion = Boolean(useReducedMotion());
  const trackRef = useRef<HTMLDivElement | null>(null);
  const draggingRef = useRef(false);
  const startXRef = useRef(0);
  const maxTravelRef = useRef(1);
  const committedRef = useRef(false);

  const [dragX, setDragX] = useState(0);
  const [progress, setProgress] = useState(0);
  const [pressed, setPressed] = useState(false);
  const [confirmed, setConfirmed] = useState(false);

  // Reset confirmed state if submission finishes without redirecting (e.g. validation error)
  useEffect(() => {
    if (!isSubmitting) {
      committedRef.current = false;
      setConfirmed(false);
      setDragX(0);
      setProgress(0);
    }
  }, [isSubmitting]);

  const computeMaxTravel = useCallback(() => {
    const el = trackRef.current;
    if (!el) return 1;
    return Math.max(1, el.clientWidth - THUMB_SIZE - TRACK_PADDING * 2);
  }, []);

  const triggerConfirm = useCallback(() => {
    if (disabled || isSubmitting || committedRef.current) return;
    committedRef.current = true;
    const travel = computeMaxTravel();
    setDragX(travel);
    setProgress(1);
    setConfirmed(true);
    setPressed(false);
    onConfirm();
  }, [computeMaxTravel, disabled, isSubmitting, onConfirm]);

  const handlePointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (disabled || isSubmitting || committedRef.current) return;
    draggingRef.current = true;
    setPressed(true);
    startXRef.current = e.clientX - dragX;
    maxTravelRef.current = computeMaxTravel();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore synthetic pointer capture failures
    }
  };

  const handlePointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current || disabled || isSubmitting || committedRef.current) return;
    const maxTravel = maxTravelRef.current;
    const nextX = Math.max(0, Math.min(maxTravel, e.clientX - startXRef.current));
    const nextProgress = maxTravel > 0 ? nextX / maxTravel : 0;
    setDragX(nextX);
    setProgress(nextProgress);
    if (nextProgress >= 0.84) {
      draggingRef.current = false;
      triggerConfirm();
    }
  };

  const finishDrag = () => {
    if (!draggingRef.current) return;
    draggingRef.current = false;
    setPressed(false);
    if (progress >= 0.78) {
      triggerConfirm();
    } else {
      setDragX(0);
      setProgress(0);
    }
  };

  const isBusy = isSubmitting || confirmed;

  return (
    <div
      ref={trackRef}
      role="slider"
      tabIndex={disabled || isBusy ? -1 : 0}
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(progress * 100)}
      aria-disabled={disabled || isBusy}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={finishDrag}
      onPointerCancel={finishDrag}
      onKeyDown={(e) => {
        if ((e.key === "Enter" || e.key === " ") && !disabled && !isBusy) {
          e.preventDefault();
          triggerConfirm();
        }
      }}
      className={cn(
        "relative flex h-[54px] w-full select-none items-center overflow-hidden rounded-full border border-black/25 bg-black/10 p-1 shadow-md transition-all touch-none dark:border-white/25 dark:bg-white/10",
        pressed && "ring-2 ring-black/30 dark:ring-white/30",
        disabled ? "cursor-not-allowed opacity-50" : isBusy ? "cursor-wait" : "cursor-grab active:cursor-grabbing",
        className,
      )}
    >
      {/* Dynamic progress fill */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 left-0 rounded-full bg-black transition-[width] duration-75 dark:bg-white"
        style={{
          width: isBusy
            ? "100%"
            : `calc(${THUMB_SIZE + TRACK_PADDING * 2}px + ${dragX}px)`,
          opacity: isBusy ? 1 : 0.16 + progress * 0.78,
        }}
      />

      {/* Subtle idle sheen sweep */}
      {!isBusy && !disabled && !reducedMotion ? (
        <motion.span
          aria-hidden="true"
          animate={{ x: ["-120%", "220%"] }}
          transition={{ duration: 2.6, repeat: Infinity, repeatDelay: 1.4, ease: "easeInOut" }}
          className="pointer-events-none absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-black/15 to-transparent skew-x-[-18deg] dark:via-white/20"
        />
      ) : null}

      {/* Centered Label */}
      <div
        className={cn(
          "pointer-events-none relative z-10 flex w-full items-center justify-center gap-2 px-14 text-center text-sm font-bold tracking-tight transition-opacity",
          isBusy ? "text-white dark:text-black" : "text-foreground",
        )}
        style={{ opacity: isBusy ? 1 : Math.max(0.2, 1 - progress * 1.15) }}
      >
        {isBusy ? (
          <>
            {isSubmitting ? (
              <Loader2 className="h-4 w-4 shrink-0 animate-spin" />
            ) : (
              <Check className="h-4 w-4 shrink-0" strokeWidth={3} />
            )}
            <span className="truncate">{submittingLabel}</span>
          </>
        ) : (
          <>
            {leadingIcon ? <span className="shrink-0">{leadingIcon}</span> : null}
            <span className="truncate">{label}</span>
          </>
        )}
      </div>

      {/* Realistic Tactile Swipe Thumb */}
      {!isBusy ? (
        <motion.div
          aria-hidden="true"
          animate={{ x: dragX, scale: pressed ? 1.04 : 1 }}
          transition={
            pressed
              ? { type: "tween", duration: 0.02 }
              : { type: "spring", stiffness: 420, damping: 30 }
          }
          className="absolute left-1 top-1 z-20 flex h-[44px] w-[44px] items-center justify-center rounded-full bg-black text-white shadow-[0_6px_16px_-4px_rgba(0,0,0,0.35),inset_0_1px_0_rgba(255,255,255,0.25)] dark:bg-white dark:text-black"
        >
          <motion.span
            animate={
              reducedMotion || pressed
                ? undefined
                : { x: [0, 2.5, 0] }
            }
            transition={{ duration: 1.35, repeat: Infinity, ease: "easeInOut" }}
            className="inline-flex items-center justify-center"
          >
            <ChevronsRight className="h-5 w-5" strokeWidth={2.4} />
          </motion.span>
        </motion.div>
      ) : null}

      {/* Right subtle lock/shield destination cue */}
      {!isBusy ? (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute right-3.5 z-10 text-black/60 dark:text-white/60"
          style={{ opacity: Math.max(0.25, 1 - progress) }}
        >
          <ShieldCheck className="h-4 w-4" />
        </span>
      ) : null}
    </div>
  );
}
