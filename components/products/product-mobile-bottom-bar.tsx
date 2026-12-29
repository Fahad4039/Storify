"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent,
} from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  ArrowRight,
  ArrowUp,
  BellRing,
  Check,
  ChevronRight,
  Coins,
  HelpCircle,
  Loader2,
  MessageCircle,
  Minus,
  Plus,
  Send,
  ShieldCheck,
  ShoppingCart,
  Zap,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useSession } from "@/lib/auth/auth-client";
import { toast } from "@/components/ui/toast-notification";
import { cn } from "@/lib/utils";
import { AnimatedCartIcon } from "@/components/products/animated-cart-action";
import { useCart } from "@/hooks/use-cart";
import { useRouter } from "@/hooks/use-locale-navigation";
import { getSwatchColor, isColorOptionName } from "@/lib/products/color-swatch";
import { dispatchCartFlyEvent } from "@/components/layout/cart-fly-animator";
import {
  ProtectionDetails,
  usePaymentProtection,
} from "@/components/checkout/payment-protection";
import { protectionHeadline } from "@/lib/checkout/payment-protection";
import { useFallbackTranslator } from "@/hooks/use-fallback-translator";
import { useLoyaltyEarnRule } from "@/hooks/use-loyalty-earn-rule";
import { estimateEarnedPoints } from "@/lib/loyalty/earn-estimate";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { useProductPurchase } from "./product-purchase";
import { useHeaderAmbientColor } from "@/components/store/header-breadcrumb-bridge";
import { QuoteButton } from "./product-purchase-rows";

/**
 * Clean unclipped Header Glassy Surface (smooth subtle border + natural shadow, no harsh cut-off).
 */
const HEADER_GLASS_CLASS =
  "border border-border/55 shadow-[0_2px_10px_rgba(0,0,0,0.08)] backdrop-blur-xl dark:border-white/15 dark:shadow-[0_4px_16px_rgba(0,0,0,0.45)] transition-[background-color,border-color,box-shadow] duration-500";

const HEADER_GLASS_STYLE: CSSProperties = {
  backgroundColor: "rgb(var(--glass-surface-rgb) / 80%)",
};

type ActionPhase = "idle" | "loading" | "done";
type TransitionPhase = "idle" | "closing-cart" | "closing-buy";

/**
 * VIP "Swipe to Buy Now" / "Swipe to Pre-Order" control (Storify v3.3.9):
 * - Primary-colored Lightning (`Zap`) icon inside the movable swipe thumb circle.
 * - Press-driven motion & tilt: the moment the user presses, the lightning icon
 *   slightly bends/tilts and nudges right, then glides smoothly in a straight line
 *   proportional to swipe input with progressive tilt.
 * - Background text feedback hint: while pressed/tilting/swiping, the "Swipe to Buy Now"
 *   text behind it plays a subtle hint animation (highlight sweep + rightward shift + chevron pulse).
 */
function SwipeToBuyControl({
  label,
  disabled,
  status,
  isPreorder,
  isNotify = false,
  accentColor,
  onInteractionChange,
  onConfirm,
}: {
  label: string;
  disabled: boolean;
  status: ActionPhase;
  isPreorder: boolean;
  isNotify?: boolean;
  accentColor?: string;
  onInteractionChange?: (active: boolean) => void;
  onConfirm: () => void | Promise<void>;
}) {
  const reducedMotion = Boolean(useReducedMotion());
  const trackRef = useRef<HTMLDivElement | null>(null);
  const [progress, setProgress] = useState(0);
  const [pressed, setPressed] = useState(false);
  const [dragging, setDragging] = useState(false);
  const startXRef = useRef(0);
  const maxTravelRef = useRef(1);
  const pointerIdRef = useRef<number | null>(null);

  const busy = status !== "idle";

  const handlePointerDown = (e: PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (disabled || busy) return;
    const track = trackRef.current;
    if (!track) return;
    const rect = track.getBoundingClientRect();
    const thumbSize = 42;
    maxTravelRef.current = Math.max(1, rect.width - thumbSize - 10);
    startXRef.current = e.clientX;
    pointerIdRef.current = e.pointerId;
    try {
      track.setPointerCapture(e.pointerId);
    } catch {
      // Ignore synthetic pointer capture errors
    }
    setPressed(true);
    setDragging(true);
    onInteractionChange?.(true);
  };

  const handlePointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!dragging || pointerIdRef.current !== e.pointerId) return;
    e.stopPropagation();
    const dx = Math.max(0, e.clientX - startXRef.current);
    setProgress(Math.min(1, dx / maxTravelRef.current));
  };

  const finishDrag = (e: PointerEvent<HTMLDivElement>) => {
    if (!dragging || pointerIdRef.current !== e.pointerId) return;
    e.stopPropagation();
    const track = trackRef.current;
    try {
      if (track?.hasPointerCapture(e.pointerId)) {
        track.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore
    }
    pointerIdRef.current = null;
    setDragging(false);
    setPressed(false);

    if (progress >= 0.72) {
      setProgress(0);
      void onConfirm();
    } else {
      setProgress(0);
      onInteractionChange?.(false);
    }
  };

  // Straight-line horizontal motion driven directly by press + swipe input:
  // pressing immediately nudges 6px right, then smoothly follows the user's finger.
  const travelPx = Math.min(
    maxTravelRef.current,
    Math.round(progress * maxTravelRef.current),
  );
  // Hand-driven gradual rotation: gently leans top-right as hand starts moving,
  // rotating smoothly all the way to 360deg as the user finishes the swipe.
  const boltTiltDeg = !reducedMotion
    ? pressed
      ? Math.round(14 + progress * 346)
      : 0
    : 0;
  const boltSkewDeg = 0;

  const thumbStyle: CSSProperties = {
    position: "absolute",
    left: 5,
    transform: `translate3d(${travelPx}px, 0, 0)`,
    transition:
      dragging && progress > 0
        ? "none"
        : "transform 240ms cubic-bezier(0.22,1,0.36,1)",
  };

  if (status !== "idle") {
    return (
      <motion.div
        key="swipe-active-state"
        initial={reducedMotion ? { opacity: 0 } : { opacity: 0.85, scale: 0.98 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
        style={status === "done" ? undefined : HEADER_GLASS_STYLE}
        onClick={(e) => e.stopPropagation()}
        className={cn(
          "relative flex h-[52px] min-w-0 flex-1 items-center justify-center gap-2 overflow-hidden rounded-full px-4 text-[13.5px] font-bold tracking-tight transition-all",
          status === "done"
            ? "border border-emerald-400/50 bg-emerald-500 text-white shadow-[0_6px_22px_rgba(16,185,129,0.35)]"
            : cn(HEADER_GLASS_CLASS, "border border-border/50 text-foreground"),
        )}
      >


        <AnimatePresence mode="wait" initial={false}>
          {status === "loading" ? (
            <motion.span
              key="opening-checkout"
              initial={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: -8 }}
              transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
              className="relative z-10 inline-flex items-center gap-2"
            >
              <motion.span
                animate={
                  reducedMotion
                    ? undefined
                    : { scale: [1, 1.24, 0.96, 1.15, 1], rotate: [0, -10, 8, -4, 0] }
                }
                transition={{ duration: 0.75, repeat: Infinity, ease: "easeInOut" }}
                style={
                  accentColor
                    ? {
                        backgroundColor: `color-mix(in srgb, ${accentColor} 18%, transparent)`,
                        color: accentColor,
                      }
                    : undefined
                }
                className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary/15 text-primary"
              >
                {isNotify ? (
                  <BellRing className="h-3.5 w-3.5" />
                ) : (
                  <Zap className="h-3.5 w-3.5 fill-current" />
                )}
              </motion.span>
              <span className="truncate">
                {isNotify
                  ? "Subscribing..."
                  : isPreorder
                    ? "Opening pre-order..."
                    : "Opening checkout"}
              </span>
            </motion.span>
          ) : (
            <motion.span
              key="checkout-ready"
              initial={reducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
              className="relative z-10 inline-flex items-center gap-2"
            >
              <Check className="h-4 w-4 shrink-0 text-white" strokeWidth={3} />
              <span className="truncate">
                {isNotify
                  ? "You're on the list!"
                  : isPreorder
                    ? "Pre-Order Ready!"
                    : "Opening checkout"}
              </span>
            </motion.span>
          )}
        </AnimatePresence>
      </motion.div>
    );
  }

  return (
    <div
      ref={trackRef}
      role="slider"
      tabIndex={disabled ? -1 : 0}
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(progress * 100)}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={finishDrag}
      onPointerCancel={finishDrag}
      onClick={(e) => {
        e.stopPropagation();
        e.preventDefault();
      }}
      onKeyDown={(e) => {
        if ((e.key === "Enter" || e.key === " ") && !disabled && !busy) {
          e.preventDefault();
          void onConfirm();
        }
      }}
      style={HEADER_GLASS_STYLE}
      className={cn(
        "relative flex h-[52px] min-w-0 flex-1 select-none items-center overflow-hidden rounded-full px-1.5 touch-none",
        HEADER_GLASS_CLASS,
        pressed && "ring-1 ring-foreground/15",
        disabled ? "opacity-50" : "cursor-grab active:cursor-grabbing",
      )}
    >
      {/* Background feedback shimmer sweep when pressed/tilting */}
      {pressed && !reducedMotion ? (
        <span
          aria-hidden="true"
          className="storify-swipe-hint-sweep pointer-events-none absolute inset-y-0 left-0 w-2/3"
        />
      ) : null}

      {/* Centered "Swipe to Buy Now" label with press-driven hint feedback */}
      <div
        className={cn(
          "pointer-events-none relative z-10 flex w-full items-center justify-center gap-1.5 pl-11 pr-3 transition-all duration-200",
          pressed && !reducedMotion && "translate-x-1.5 scale-[1.02]",
        )}
        style={{ opacity: Math.max(0.18, 1 - progress * 1.15) }}
      >
        <span
          style={
            !isPreorder && pressed && accentColor
              ? { color: accentColor }
              : undefined
          }
          className={cn(
            "truncate font-bold tracking-tight transition-colors duration-200",
            isNotify ? "text-[12px]" : "text-[13.5px]",
            isPreorder
              ? "text-blue-600 dark:text-blue-400"
              : pressed
                ? "text-primary"
                : "text-foreground",
          )}
        >
          {label}
        </span>
        <span
          style={
            !isPreorder && accentColor
              ? { color: accentColor }
              : undefined
          }
          className={cn(
            "inline-flex items-center -space-x-1.5 transition-transform duration-200",
            pressed && !reducedMotion && "translate-x-1 scale-110",
            isPreorder ? "text-blue-600/80 dark:text-blue-400/80" : "text-primary",
          )}
        >
          <ChevronRight className="storify-chevron-pulse-1 h-3.5 w-3.5" />
          <ChevronRight className="storify-chevron-pulse-2 h-3.5 w-3.5" />
          <ChevronRight className="storify-chevron-pulse-3 h-3.5 w-3.5" />
        </span>
      </div>

      {/* Physical swipe thumb circle with Screen-Accent Lightning (Zap) or Bell icon + live moving glow */}
      <div
        className={cn(
          "pointer-events-none relative z-20 flex h-[42px] w-[42px] shrink-0 items-center justify-center rounded-full border bg-background/95 shadow-[0_3px_12px_rgba(0,0,0,0.18)] backdrop-blur-md dark:bg-zinc-900/95",
          isPreorder
            ? "border-blue-500/50 text-blue-600 shadow-[0_0_16px_rgba(59,130,246,0.45),0_3px_12px_rgba(0,0,0,0.18)] dark:text-blue-400"
            : !accentColor
              ? "border-primary/45 text-primary"
              : "",
          pressed && (!accentColor && !isPreorder) && "shadow-[0_0_18px_color-mix(in_srgb,var(--primary)_50%,transparent)]",
        )}
        style={{
          ...thumbStyle,
          ...(accentColor && !isPreorder
            ? {
                borderColor: `color-mix(in srgb, ${accentColor} ${pressed ? 80 : 60}%, transparent)`,
                color: accentColor,
                boxShadow: pressed
                  ? `0 0 22px color-mix(in srgb, ${accentColor} 72%, transparent), 0 0 8px color-mix(in srgb, ${accentColor} 50%, transparent), 0 3px 12px rgba(0,0,0,0.18)`
                  : `0 0 14px color-mix(in srgb, ${accentColor} 48%, transparent), 0 3px 10px rgba(0,0,0,0.16)`,
              }
            : {}),
        }}
      >
        {isNotify ? (
          <BellRing
            className="h-[18px] w-[18px] transition-transform duration-150 will-change-transform"
            style={{
              transform: `rotate(${Math.min(24, Math.round(boltTiltDeg * 0.1))}deg) scale(${pressed ? 1.08 : 1})`,
              transition: dragging ? "none" : "transform 420ms cubic-bezier(0.22, 1, 0.36, 1)",
            }}
            strokeWidth={2.2}
          />
        ) : (
          <Zap
            className="h-[19px] w-[19px] fill-current transition-transform duration-150 will-change-transform"
            style={{
              transform: `rotate(${boltTiltDeg}deg) scale(${pressed ? 1.06 : 1})`,
              transition: dragging ? "none" : "transform 420ms cubic-bezier(0.22, 1, 0.36, 1)",
            }}
            strokeWidth={2.2}
          />
        )}
      </div>
    </div>
  );
}

/**
 * Boxless Rotating Info Line (9s cycle).
 */
function RotatingInfoLine({
  amount,
  preorderPurchase,
  floating = false,
}: {
  amount: number;
  preorderPurchase: boolean;
  floating?: boolean;
}) {
  const reducedMotion = Boolean(useReducedMotion());
  const t = useTranslations();
  const tr = useFallbackTranslator(t);
  const rule = useLoyaltyEarnRule();
  const points = estimateEarnedPoints(rule, amount, 0);
  const router = useRouter();
  const { facts: protection, say } = usePaymentProtection();
  const { product, locale, fulfillment, finalSale, selectedVariant } = useProductPurchase();
  const [pointsSheetOpen, setPointsSheetOpen] = useState(false);
  const [protectionSheetOpen, setProtectionSheetOpen] = useState(false);
  const [chatSheetOpen, setChatSheetOpen] = useState(false);
  const [chatDraft, setChatDraft] = useState("");

  const returns = fulfillment?.returns ?? null;
  const isFinalSaleChoice = Boolean(
    finalSale?.product ||
      (selectedVariant && finalSale?.variants?.[selectedVariant._id]),
  );

  const hasPoints = points > 0;
  const hasProtection = Boolean(protection?.places.product);

  const slides = useMemo(() => {
    const items: Array<"points" | "protection" | "chat"> = [];
    if (hasPoints) items.push("points");
    if (hasProtection) items.push("protection");
    items.push("chat");
    return items;
  }, [hasPoints, hasProtection]);

  const [slideIdx, setSlideIdx] = useState(0);
  const [slideDir, setSlideDir] = useState<1 | -1>(1);
  const infoSwipeStartY = useRef<number | null>(null);
  const infoDidSwipe = useRef(false);

  const stepInfoSlide = (dir: 1 | -1) => {
    if (slides.length <= 1) return;
    setSlideDir(dir);
    setSlideIdx((prev) => (prev + dir + slides.length) % slides.length);
  };

  useEffect(() => {
    if (slides.length <= 1 || pointsSheetOpen || protectionSheetOpen || chatSheetOpen) return;
    const id = window.setInterval(() => {
      setSlideIdx((prev) => (prev + 1) % slides.length);
    }, 9000);
    return () => window.clearInterval(id);
  }, [slides.length, pointsSheetOpen, protectionSheetOpen, chatSheetOpen]);

  const openSellerChat = (prefill?: string) => {
    const params = new URLSearchParams();
    if (product?._id) params.set("product", String(product._id));
    const vendorRef = (product as { vendor?: unknown })?.vendor;
    const vendorId =
      typeof vendorRef === "string"
        ? vendorRef
        : vendorRef && typeof vendorRef === "object" && "_id" in vendorRef
          ? String((vendorRef as { _id?: string })._id || "")
          : "";
    if (vendorId) params.set("vendor", vendorId);
    if (selectedVariant?._id) params.set("variant", String(selectedVariant._id));
    if (selectedVariant?.name) params.set("variantName", selectedVariant.name);
    const msg = (prefill ?? chatDraft).trim();
    if (msg) params.set("draft", msg);
    const query = params.toString();
    setChatSheetOpen(false);
    router.push(`/${locale}/account/inbox${query ? `?${query}` : ""}`);
  };

  if (slides.length === 0) return null;

  const active = slides[slideIdx % slides.length];

  const pillClass = floating
    ? "inline-flex min-w-0 max-w-full items-center justify-center gap-1.5 bg-transparent px-1 py-0.5 text-center text-[clamp(11.5px,3.1vw,12.5px)] font-semibold leading-tight text-foreground [text-shadow:0_0_8px_rgba(0,0,0,0.85),0_1px_2px_rgba(0,0,0,0.95)] dark:[text-shadow:0_0_10px_rgba(0,0,0,0.95),0_1px_3px_rgba(0,0,0,1)] transition hover:opacity-90 active:scale-[0.98]"
    : "flex min-w-0 max-w-full items-center justify-center gap-1.5 text-center text-[clamp(11.5px,3.2vw,13px)] font-semibold leading-tight text-foreground drop-shadow-[0_1px_6px_rgba(0,0,0,0.22)] transition hover:opacity-85 active:scale-[0.98]";

  return (
    <>
      <div
        onPointerDown={(e) => {
          if (slides.length <= 1) return;
          infoSwipeStartY.current = e.clientY;
          infoDidSwipe.current = false;
        }}
        onPointerMove={(e) => {
          if (infoSwipeStartY.current === null || infoDidSwipe.current) return;
          const dy = e.clientY - infoSwipeStartY.current;
          if (Math.abs(dy) >= 14) {
            infoDidSwipe.current = true;
            stepInfoSlide(dy < 0 ? 1 : -1);
          }
        }}
        onPointerUp={() => {
          infoSwipeStartY.current = null;
        }}
        onPointerCancel={() => {
          infoSwipeStartY.current = null;
        }}
        onClickCapture={(e) => {
          if (infoDidSwipe.current) {
            e.preventDefault();
            e.stopPropagation();
            infoDidSwipe.current = false;
          }
        }}
        className="relative flex min-h-[28px] w-full touch-pan-x select-none items-center justify-center px-2"
      >
        <AnimatePresence mode="wait" initial={false}>
          {active === "points" ? (
            <motion.div
              key="ticker-points"
              initial={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
              transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
              className="flex w-full min-w-0 items-center justify-center"
            >
              <button
                type="button"
                onClick={() => setPointsSheetOpen(true)}
                className={pillClass}
              >
                <Coins className="h-3.5 w-3.5 shrink-0 text-amber-500" aria-hidden="true" />
                <span className="truncate">
                  {tr(
                    "common.earnPointsItem",
                    "Earn about {points} points with this item",
                    { points },
                  )}
                </span>
                <HelpCircle
                  className="h-3.5 w-3.5 shrink-0 text-foreground/75"
                  aria-hidden="true"
                />
              </button>
            </motion.div>
          ) : active === "protection" && protection ? (
            <motion.div
              key="ticker-protection"
              initial={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
              transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
              className="flex w-full min-w-0 items-center justify-center"
            >
              <button
                type="button"
                onClick={() => setProtectionSheetOpen(true)}
                className={pillClass}
              >
                <ShieldCheck
                  className="h-3.5 w-3.5 shrink-0 text-emerald-500"
                  aria-hidden="true"
                />
                <span className="truncate">
                  {protectionHeadline(protection, say)}
                </span>
                <HelpCircle
                  className="h-3.5 w-3.5 shrink-0 text-foreground/75"
                  aria-hidden="true"
                />
              </button>
            </motion.div>
          ) : (
            <motion.div
              key="ticker-chat"
              initial={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
              transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
              className="flex w-full min-w-0 items-center justify-center"
            >
              <button
                type="button"
                onClick={() => setChatSheetOpen(true)}
                className={pillClass}
              >
                <MessageCircle
                  className="h-3.5 w-3.5 shrink-0 text-emerald-500"
                  aria-hidden="true"
                />
                <span className="truncate">
                  {tr("chat.askAboutProduct", "Ask about this product?")}
                </span>
                <HelpCircle
                  className="h-3.5 w-3.5 shrink-0 text-foreground/75"
                  aria-hidden="true"
                />
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {protection ? (
        <ProtectionDetails
          facts={protection}
          scope={{
            kind: "product",
            returns: returns ? { windowDays: returns.windowDays } : null,
            finalSale: isFinalSaleChoice,
            preorder: preorderPurchase,
            digital: product.productFormat === "digital",
          }}
          open={protectionSheetOpen}
          onOpenChange={setProtectionSheetOpen}
        >
          <span className="sr-only" aria-hidden="true" />
        </ProtectionDetails>
      ) : null}

      <Sheet open={pointsSheetOpen} onOpenChange={setPointsSheetOpen}>
        <SheetContent
          side="bottom"
          showCloseButton={false}
          className="rounded-t-[28px] border-t border-white/25 bg-background/76 px-5 pb-[calc(1.5rem+env(safe-area-inset-bottom))] pt-2 shadow-2xl backdrop-blur-2xl backdrop-saturate-150 dark:border-white/12 dark:bg-background/74"
        >
          <SheetHeader className="p-0 pb-2 text-left">
            <SheetTitle className="flex items-center gap-2 text-base font-bold tracking-tight text-foreground">
              <Coins className="h-5 w-5 text-amber-500" />
              <span>Rewards &amp; Loyalty Points</span>
            </SheetTitle>
          </SheetHeader>
          <div className="space-y-2.5 text-sm leading-relaxed text-muted-foreground">
            <p className="font-semibold text-foreground">
              {tr(
                "common.earnPointsItem",
                "Earn about {points} points with this item",
                { points },
              )}
            </p>
            <p>
              Points are automatically credited to your account once your order is completed and can be redeemed for discounts on future purchases at checkout.
            </p>
          </div>
        </SheetContent>
      </Sheet>

      <Sheet open={chatSheetOpen} onOpenChange={setChatSheetOpen}>
        <SheetContent
          side="bottom"
          className="rounded-t-3xl border-0 px-5 pb-[calc(1.4rem+env(safe-area-inset-bottom))] pt-2"
        >
          <SheetHeader className="pb-2 text-center">
            <SheetTitle className="flex items-center justify-center gap-2 text-base font-bold">
              <MessageCircle className="h-5 w-5 text-primary" />
              <span>Chat with Store Owner</span>
            </SheetTitle>
          </SheetHeader>
          <div className="space-y-3.5 pt-1">
            <p className="text-center text-xs leading-relaxed text-muted-foreground">
              Have a question about <span className="font-semibold text-foreground">{product?.name}</span>? Pick a quick question or type your own message below.
            </p>
            <div className="flex flex-wrap justify-center gap-1.5">
              {[
                "Is this item currently in stock?",
                "How long does delivery take?",
                "Can you share more product details?",
              ].map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => openSellerChat(q)}
                  className="rounded-full bg-foreground/[0.06] px-3 py-1.5 text-xs font-medium text-foreground transition hover:bg-primary/15 hover:text-primary active:scale-95"
                >
                  {q}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={chatDraft}
                onChange={(e) => setChatDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    openSellerChat();
                  }
                }}
                placeholder="Ask the store owner anything..."
                className="h-11 min-w-0 flex-1 rounded-full bg-foreground/[0.06] px-4 text-sm text-foreground outline-none placeholder:text-muted-foreground focus:ring-2 focus:ring-primary/40"
              />
              <button
                type="button"
                onClick={() => openSellerChat()}
                className="inline-flex h-11 shrink-0 items-center justify-center gap-1.5 rounded-full bg-primary px-4 text-xs font-bold text-white shadow-sm transition active:scale-95 dark:text-neutral-950"
              >
                <Send className="h-3.5 w-3.5" />
                <span>Chat</span>
              </button>
            </div>
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
}

type SpecStep =
  | { kind: "option"; index: number; name: string; values: { value: string; colorCode?: string }[] }
  | { kind: "quantity"; name: string };

/**
 * Inline Mobile Glassy Purchase Block (Storify v3.3.9):
 * - Direct keyboard-editable quantity input that stays saved for Add to Cart & Buy Now.
 * - VIP sequential closing-and-opening transition between Add to Cart and Swipe to Buy Now.
 */
export function ProductMobileBottomBar() {
  const reducedMotion = Boolean(useReducedMotion());
  const router = useRouter();
  const locale = useLocale();
  const { data: authSession } = useSession();
  const { items: cartItems } = useCart();
  const {
    product,
    detail,
    quoteOnly,
    preorderPurchase,
    inStock,
    selectedOptions,
    selectOptionValue,
    selectedVariant,
    quantity,
    setQuantity,
    quantityMin,
    quantityStep,
    quantityMax,
    displayedPrice,
    purchaseShut,
    isAddingToCart,
    handleAddToCart,
    handleBuyNow,
    selectedImage,
  } = useProductPurchase();

  const inlineAnchorRef = useRef<HTMLDivElement | null>(null);
  const cartBtnRef = useRef<HTMLButtonElement | null>(null);

  const [stepIndex, setStepIndex] = useState(0);
  const [stepDir, setStepDir] = useState<1 | -1>(1);
  const userTouchedStepsRef = useRef(false);
  const stepResumeTimerRef = useRef<number | null>(null);
  const optionScrollRef = useRef<HTMLDivElement | null>(null);
  const [optionOverflows, setOptionOverflows] = useState(false);

  // Back-in-stock swipe notify state (when product is out of stock)
  const [notifyStatus, setNotifyStatus] = useState<ActionPhase>("idle");
  const [notifySheetOpen, setNotifySheetOpen] = useState(false);
  const [notifyEmail, setNotifyEmail] = useState("");
  const [notifySubmitting, setNotifySubmitting] = useState(false);

  const pauseStepAutoCycle = useCallback(() => {
    userTouchedStepsRef.current = true;
    if (stepResumeTimerRef.current !== null) {
      window.clearTimeout(stepResumeTimerRef.current);
    }
    stepResumeTimerRef.current = window.setTimeout(() => {
      userTouchedStepsRef.current = false;
    }, 5500);
  }, []);

  // Direct keyboard-editable quantity input state (always synced to product purchase state)
  const [qtyDraft, setQtyDraft] = useState(String(quantity));
  const qtyInputFocusedRef = useRef(false);

  useEffect(() => {
    if (!qtyInputFocusedRef.current) {
      setQtyDraft(String(quantity));
    }
  }, [quantity]);

  const commitQuantityValue = useCallback(
    (raw: string) => {
      const digits = raw.replace(/\D/g, "");
      if (!digits) {
        setQuantity(quantityMin);
        setQtyDraft(String(quantityMin));
        return;
      }
      const parsed = Number.parseInt(digits, 10);
      if (!Number.isFinite(parsed) || parsed < quantityMin) {
        setQuantity(quantityMin);
        setQtyDraft(String(quantityMin));
        return;
      }
      const clamped = Math.min(Math.max(parsed, quantityMin), Math.max(quantityMin, quantityMax));
      const stepped =
        quantityStep > 1
          ? Math.min(
              Math.max(quantityMin, quantityMax),
              quantityMin + Math.round((clamped - quantityMin) / quantityStep) * quantityStep,
            )
          : clamped;
      setQuantity(stepped);
      setQtyDraft(String(stepped));
    },
    [quantityMin, quantityMax, quantityStep, setQuantity],
  );

  // Completely independent states for Cart and Buy Now
  const [cartStatus, setCartStatus] = useState<ActionPhase>("idle");
  const [buyStatus, setBuyStatus] = useState<ActionPhase>("idle");

  // VIP Two-Phase Close-Then-Open transition between "cart" and "buy"
  const [spotlight, setSpotlight] = useState<"buy" | "cart">("buy");
  const [transitionPhase, setTransitionPhase] = useState<TransitionPhase>("idle");
  const transitionTimerRef = useRef<number | null>(null);

  const [isInteracting, setIsInteracting] = useState(false);
  const idleResumeTimerRef = useRef<number | null>(null);

  const markInteracting = useCallback((active: boolean) => {
    if (idleResumeTimerRef.current !== null) {
      window.clearTimeout(idleResumeTimerRef.current);
      idleResumeTimerRef.current = null;
    }
    if (active) {
      setIsInteracting(true);
    } else {
      idleResumeTimerRef.current = window.setTimeout(() => {
        setIsInteracting(false);
      }, 6000);
    }
  }, []);

  const switchSpotlight = useCallback(
    (target: "buy" | "cart") => {
      if (target === spotlight && transitionPhase === "idle") return;
      if (transitionTimerRef.current !== null) {
        window.clearTimeout(transitionTimerRef.current);
        transitionTimerRef.current = null;
      }
      if (reducedMotion) {
        setTransitionPhase("idle");
        setSpotlight(target);
        return;
      }
      // Smooth, immediate choreographed swap — zero empty gap between buttons
      setSpotlight(target);
      setTransitionPhase("idle");
    },
    [reducedMotion, spotlight, transitionPhase],
  );

  useEffect(() => {
    return () => {
      if (idleResumeTimerRef.current !== null) {
        window.clearTimeout(idleResumeTimerRef.current);
      }
      if (transitionTimerRef.current !== null) {
        window.clearTimeout(transitionTimerRef.current);
      }
      if (stepResumeTimerRef.current !== null) {
        window.clearTimeout(stepResumeTimerRef.current);
      }
    };
  }, []);

  const inCartQuantity = useMemo(() => {
    return cartItems.reduce((sum, item) => {
      if (String(item.productId) !== String(product._id)) return sum;
      if (selectedVariant?._id && item.variantId) {
        return String(item.variantId) === String(selectedVariant._id)
          ? sum + (item.quantity || 0)
          : sum;
      }
      return sum + (item.quantity || 0);
    }, 0);
  }, [cartItems, product._id, selectedVariant?._id]);

  const isInCart = inCartQuantity > 0;

  const sty = detail.style;
  const canShowBoth =
    !quoteOnly &&
    !preorderPurchase &&
    sty.actions !== "buy" &&
    sty.actions !== "cart";

  useEffect(() => {
    if (
      !canShowBoth ||
      reducedMotion ||
      isInteracting ||
      cartStatus !== "idle" ||
      buyStatus !== "idle" ||
      transitionPhase !== "idle"
    ) {
      return;
    }
    const id = window.setInterval(() => {
      switchSpotlight(spotlight === "buy" ? "cart" : "buy");
    }, 11000);
    return () => window.clearInterval(id);
  }, [
    canShowBoth,
    reducedMotion,
    isInteracting,
    cartStatus,
    buyStatus,
    transitionPhase,
    spotlight,
    switchSpotlight,
  ]);

  const steps: SpecStep[] = useMemo(() => {
    const list: SpecStep[] = [];
    const options = product.options || [];
    options.forEach((opt, idx) => {
      if (opt.values && opt.values.length > 0) {
        list.push({
          kind: "option",
          index: idx,
          name: opt.name,
          values: opt.values.map((v) => ({
            value: v.value,
            colorCode: v.colorCode,
          })),
        });
      }
    });
    if (!quoteOnly && detail.visibility.quantity) {
      list.push({ kind: "quantity", name: "Qty" });
    }
    return list;
  }, [product.options, quoteOnly, detail.visibility.quantity]);

  useEffect(() => {
    const options = product.options || [];
    options.forEach((opt, idx) => {
      if (!selectedOptions[idx] && opt.values?.[0]?.value) {
        selectOptionValue(idx, opt.values[0].value);
      }
    });
  }, [product.options, selectedOptions, selectOptionValue]);

  const safeStepIndex =
    steps.length > 0 ? ((stepIndex % steps.length) + steps.length) % steps.length : 0;
  const activeStep = steps[safeStepIndex];

  const goStep = (dir: 1 | -1) => {
    if (steps.length <= 1) return;
    setStepDir(dir);
    setStepIndex((prev) => (prev + dir + steps.length) % steps.length);
  };

  const triggerCartAction = async () => {
    if (purchaseShut || cartStatus !== "idle") return;
    markInteracting(true);
    const rect = cartBtnRef.current?.getBoundingClientRect();
    setCartStatus("loading");
    try {
      await handleAddToCart();
      setCartStatus("done");
      if (rect) {
        const activeMedia = product.media[selectedImage];
        const imgUrl =
          activeMedia?.type === "image"
            ? activeMedia.url
            : activeMedia?.thumbnailUrl || product.media[0]?.url;
        dispatchCartFlyEvent({
          startX: rect.left + rect.width / 2,
          startY: rect.top + rect.height / 2,
          imageUrl: imgUrl,
        });
      }
      window.setTimeout(() => {
        setCartStatus("idle");
        markInteracting(false);
      }, 1600);
    } catch {
      setCartStatus("idle");
      markInteracting(false);
    }
  };

  const triggerBuyAction = async () => {
    if (purchaseShut || buyStatus !== "idle") return;
    markInteracting(true);
    setBuyStatus("loading");
    try {
      await handleBuyNow();
      setBuyStatus("done");
      window.setTimeout(() => {
        setBuyStatus("idle");
        markInteracting(false);
      }, 1800);
    } catch {
      setBuyStatus("idle");
      markInteracting(false);
    }
  };

  const ambientPalette = useHeaderAmbientColor();
  const selectedColorSwatch = useMemo(() => {
    const opts = product.options ?? [];
    for (let i = 0; i < opts.length; i++) {
      const opt = opts[i];
      if (isColorOptionName(opt.name)) {
        const picked = selectedOptions[i];
        const match = opt.values.find((v) => v.value === picked);
        const swatch = match ? getSwatchColor(match.value, match.colorCode) : null;
        if (swatch) return swatch;
      }
    }
    return null;
  }, [product.options, selectedOptions]);

  // Color-first Buy Now / Cart / Specification accent logic:
  // If the product has a Color option, use the selected Color; otherwise use the screen ambient color.
  const liveAccentColor =
    selectedColorSwatch ||
    (ambientPalette ? `rgb(${ambientPalette.primaryRgb})` : undefined);

  const syncedCtaStyle: CSSProperties = liveAccentColor
    ? {
        ...HEADER_GLASS_STYLE,
        borderColor: `color-mix(in srgb, ${liveAccentColor} 52%, transparent)`,
        boxShadow: `0 0 18px -4px color-mix(in srgb, ${liveAccentColor} 42%, transparent), 0 4px 14px rgba(0,0,0,0.12)`,
      }
    : HEADER_GLASS_STYLE;

  const specRowRef = useRef<HTMLDivElement | null>(null);
  const specSwipeStart = useRef<{ x: number; y: number } | null>(null);
  const specDidSwipe = useRef(false);
  const stepsLenRef = useRef(steps.length);
  stepsLenRef.current = steps.length;
  const goStepRef = useRef(goStep);
  goStepRef.current = goStep;
  const pauseStepRef = useRef(pauseStepAutoCycle);
  pauseStepRef.current = pauseStepAutoCycle;

  useEffect(() => {
    const el = specRowRef.current;
    if (!el) return;

    const onTouchStart = (e: TouchEvent) => {
      pauseStepRef.current();
      const t = e.touches[0];
      if (stepsLenRef.current > 1 && t) {
        specSwipeStart.current = { x: t.clientX, y: t.clientY };
        specDidSwipe.current = false;
      }
    };

    const onTouchMove = (e: TouchEvent) => {
      if (!specSwipeStart.current || stepsLenRef.current <= 1) return;
      const t = e.touches[0];
      if (!t) return;
      const dx = t.clientX - specSwipeStart.current.x;
      const dy = t.clientY - specSwipeStart.current.y;
      if (Math.abs(dy) >= 16 && Math.abs(dy) > Math.abs(dx) * 1.1) {
        if (e.cancelable) e.preventDefault();
        specDidSwipe.current = true;
        // Swipe Up (dy < 0) -> previous/old (-1); Swipe Down (dy > 0) -> next/new (+1)
        goStepRef.current(dy < 0 ? -1 : 1);
        specSwipeStart.current = { x: t.clientX, y: t.clientY };
      }
    };

    const onTouchEnd = () => {
      specSwipeStart.current = null;
    };

    el.addEventListener("touchstart", onTouchStart, { passive: true });
    el.addEventListener("touchmove", onTouchMove, { passive: false });
    el.addEventListener("touchend", onTouchEnd, { passive: true });
    el.addEventListener("touchcancel", onTouchEnd, { passive: true });
    return () => {
      el.removeEventListener("touchstart", onTouchStart);
      el.removeEventListener("touchmove", onTouchMove);
      el.removeEventListener("touchend", onTouchEnd);
      el.removeEventListener("touchcancel", onTouchEnd);
    };
  }, [activeStep?.id]);

  const swipeLabel = preorderPurchase ? "Swipe to Pre-Order" : "Swipe to Buy Now";

  /**
   * VIP Action Row with Complete Close-Then-Open Animation:
   * - Add to Cart closes from right -> round circle while its primary-colored icon glides left once.
   * - Immediately after Add to Cart finishes closing, Swipe to Buy Now opens smoothly.
   */
  // Measure whether current option row overflows horizontally + smooth auto horizontal scroll before advancing step
  useEffect(() => {
    const el = optionScrollRef.current;
    if (!el) {
      setOptionOverflows(false);
      return;
    }
    el.scrollLeft = 0;
    const checkOverflow = () => {
      setOptionOverflows(el.scrollWidth - el.clientWidth > 6);
    };
    checkOverflow();
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(checkOverflow) : null;
    ro?.observe(el);
    return () => ro?.disconnect();
  }, [safeStepIndex, steps.length]);

  // Unified timer: if active option row overflows, smoothly auto-scroll horizontally first; then advance to next step.
  // Pauses cleanly whenever the user clicks/touches, and resets automatically after idle.
  useEffect(() => {
    if (reducedMotion || steps.length === 0) return;

    let rafId: number | null = null;
    let startDelayId: number | null = null;
    let advanceTimerId: number | null = null;
    let cancelled = false;

    const scheduleNextStep = (delayMs: number) => {
      if (steps.length <= 1) return;
      advanceTimerId = window.setTimeout(() => {
        if (cancelled) return;
        if (userTouchedStepsRef.current || qtyInputFocusedRef.current || isInteracting) {
          scheduleNextStep(2500);
          return;
        }
        setStepDir(1);
        setStepIndex((prev) => (prev + 1) % steps.length);
      }, delayMs);
    };

    const el = optionScrollRef.current;
    const maxScroll = el ? Math.max(0, el.scrollWidth - el.clientWidth) : 0;

    if (activeStep?.kind === "option" && el && maxScroll > 8) {
      // Wait 1.4s so user reads the start, then glide smoothly across all options, then advance step
      startDelayId = window.setTimeout(() => {
        if (cancelled || userTouchedStepsRef.current || isInteracting) {
          scheduleNextStep(3800);
          return;
        }
        const duration = Math.min(5200, Math.max(2000, maxScroll * 16));
        const startTime = performance.now();
        const tick = (now: number) => {
          if (cancelled || userTouchedStepsRef.current || isInteracting) {
            scheduleNextStep(3200);
            return;
          }
          const t = Math.min(1, (now - startTime) / duration);
          // Smooth easeInOutSine
          const eased = -(Math.cos(Math.PI * t) - 1) / 2;
          el.scrollLeft = eased * maxScroll;
          if (t < 1) {
            rafId = window.requestAnimationFrame(tick);
          } else {
            scheduleNextStep(1100);
          }
        };
        rafId = window.requestAnimationFrame(tick);
      }, 1400);
    } else {
      scheduleNextStep(3800);
    }

    return () => {
      cancelled = true;
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      if (startDelayId !== null) window.clearTimeout(startDelayId);
      if (advanceTimerId !== null) window.clearTimeout(advanceTimerId);
    };
  }, [reducedMotion, steps.length, safeStepIndex, activeStep?.kind, isInteracting]);

  const submitStockNotify = useCallback(
    async (emailAddress: string) => {
      const cleaned = emailAddress.trim().toLowerCase();
      if (!cleaned || !cleaned.includes("@")) {
        toast.error("Please enter a valid email address.");
        return false;
      }
      setNotifySubmitting(true);
      setNotifyStatus("loading");
      try {
        const res = await fetch(
          `/api/products/${encodeURIComponent(product.slug)}/stock-alert`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              email: cleaned,
              variantId: selectedVariant?._id,
              locale,
            }),
          },
        );
        const json = await res.json().catch(() => null);
        if (!res.ok || !json?.success) {
          throw new Error(json?.message || "Could not subscribe right now.");
        }
        setNotifyStatus("done");
        setNotifySheetOpen(false);
        toast.success("We'll notify you as soon as this item is back in stock!");
        return true;
      } catch (err) {
        setNotifyStatus("idle");
        toast.error(err instanceof Error ? err.message : "Could not subscribe right now.");
        return false;
      } finally {
        setNotifySubmitting(false);
      }
    },
    [locale, product.slug, selectedVariant?._id],
  );

  const handleOutOfStockSwipe = useCallback(async () => {
    const signedInEmail = authSession?.user?.email;
    if (signedInEmail) {
      await submitStockNotify(signedInEmail);
      return;
    }
    setNotifySheetOpen(true);
  }, [authSession?.user?.email, submitStockNotify]);

  const renderActionRow = (attachCartRef: boolean) => {
    if (quoteOnly) {
      return (
        <QuoteButton className="h-[52px] w-full rounded-full text-sm font-bold" />
      );
    }

    if (!inStock && !preorderPurchase) {
      return (
        <div className="w-full overflow-visible px-2.5 py-2">
          <SwipeToBuyControl
            label="Swipe to restock updates"
            disabled={false}
            status={notifyStatus}
            isPreorder={false}
            isNotify
            accentColor={liveAccentColor}
            onInteractionChange={markInteracting}
            onConfirm={handleOutOfStockSwipe}
          />
        </div>
      );
    }

    const showCartSlot = sty.actions !== "buy" && !preorderPurchase;
    const showBuySlot = sty.actions !== "cart" || preorderPurchase;

    // During closing-cart, cart collapses to 52px circle while buy stays 52px circle until cart finishes closing
    const isClosingCart = transitionPhase === "closing-cart";
    const isClosingBuy = transitionPhase === "closing-buy";
    const cartExpanded =
      canShowBoth ? spotlight === "cart" && !isClosingCart : showCartSlot && !showBuySlot;
    const buyExpanded =
      canShowBoth ? spotlight === "buy" && !isClosingBuy : showBuySlot;

    return (
      <div
        className="w-full overflow-visible px-2.5 py-2"
        onPointerDown={() => markInteracting(true)}
        onPointerUp={() => markInteracting(false)}
      >
        <div className="flex w-full items-center justify-between gap-2">
          {/* LEFT SLOT: Add to Cart — closes from right side into a circle as its primary-colored icon moves left */}
          {showCartSlot ? (
            <div
              className={cn(
                "relative flex h-[52px] items-center gap-1.5 overflow-visible transition-[flex-grow,width] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]",
                cartExpanded || !showBuySlot ? "min-w-0 flex-1" : "w-[52px] shrink-0",
              )}
            >
              {cartExpanded && isInCart ? (
                <>
                  <motion.button
                    type="button"
                    whileTap={reducedMotion ? undefined : { scale: 0.97 }}
                    onClick={(e) => {
                      e.stopPropagation();
                      router.push("/cart");
                    }}
                    style={syncedCtaStyle}
                    className={cn(
                      "relative flex h-[52px] min-w-0 flex-1 items-center justify-center gap-1.5 rounded-full px-3.5 text-[13px] font-bold tracking-tight text-foreground transition",
                      HEADER_GLASS_CLASS,
                    )}
                  >
                    <ShoppingCart
                      className="h-4 w-4 shrink-0 text-primary"
                      style={liveAccentColor ? { color: liveAccentColor } : undefined}
                    />
                    <span className="whitespace-nowrap">Go to Cart</span>
                    <ArrowUp className="h-3.5 w-3.5 shrink-0 rotate-[28deg] opacity-85" />
                  </motion.button>

                  <motion.button
                    ref={attachCartRef ? cartBtnRef : undefined}
                    type="button"
                    whileTap={reducedMotion ? undefined : { scale: 0.94 }}
                    onClick={(e) => {
                      e.stopPropagation();
                      void triggerCartAction();
                    }}
                    disabled={purchaseShut || isAddingToCart || cartStatus !== "idle"}
                    style={cartStatus === "done" ? undefined : syncedCtaStyle}
                    className={cn(
                      "relative flex h-[52px] shrink-0 items-center justify-center gap-1 rounded-full px-3 text-xs font-bold tracking-tight transition disabled:opacity-60",
                      cartStatus === "done"
                        ? "border border-emerald-400/50 bg-emerald-500 text-white"
                        : cn(HEADER_GLASS_CLASS, "text-foreground"),
                    )}
                  >
                    {cartStatus === "loading" ? (
                      <Loader2 className="h-4 w-4 animate-spin text-primary" style={liveAccentColor ? { color: liveAccentColor } : undefined} />
                    ) : cartStatus === "done" ? (
                      <Check className="h-4 w-4 text-white" strokeWidth={3} />
                    ) : (
                      <>
                        <Plus className="h-3.5 w-3.5 shrink-0 text-primary" style={liveAccentColor ? { color: liveAccentColor } : undefined} />
                        <span className="whitespace-nowrap">Add More!</span>
                      </>
                    )}
                  </motion.button>
                </>
              ) : (
                <>
                <motion.button
                  ref={attachCartRef ? cartBtnRef : undefined}
                  type="button"
                  whileTap={reducedMotion ? undefined : { scale: 0.94 }}
                  onClick={(e) => {
                    e.stopPropagation();
                    markInteracting(true);
                    if (!cartExpanded && canShowBoth) {
                      switchSpotlight("cart");
                      markInteracting(false);
                    } else {
                      void triggerCartAction();
                    }
                  }}
                  disabled={purchaseShut || isAddingToCart || cartStatus !== "idle"}
                  aria-label={
                    !cartExpanded && canShowBoth
                      ? "Expand Add to Cart"
                      : "Add to Cart"
                  }
                  style={cartStatus === "done" ? undefined : syncedCtaStyle}
                  className={cn(
                    "relative flex h-[52px] w-full items-center justify-center gap-2 overflow-hidden rounded-full text-[13.5px] font-bold tracking-tight transition disabled:opacity-60",
                    cartExpanded || !showBuySlot ? "px-4" : "px-0",
                    cartStatus === "done"
                      ? "border border-emerald-400/50 bg-emerald-500 text-white shadow-[0_6px_22px_rgba(16,185,129,0.35)]"
                      : cn(HEADER_GLASS_CLASS, "text-foreground"),
                  )}
                >
                  <motion.span
                    animate={
                      isClosingCart && !reducedMotion
                        ? { x: [0, -10, 0], scale: [1, 1.12, 1] }
                        : { x: 0, scale: 1 }
                    }
                    transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
                    className="inline-flex shrink-0 items-center justify-center"
                  >
                    <AnimatedCartIcon
                      state={
                        cartStatus === "loading"
                          ? "adding"
                          : cartStatus === "done"
                            ? "added"
                            : "idle"
                      }
                      className={cartStatus === "done" ? "text-white" : "text-primary"}
                      iconClassName="h-[18px] w-[18px]"
                      accentStyle={
                        cartStatus === "done"
                          ? undefined
                          : liveAccentColor
                            ? { color: liveAccentColor }
                            : undefined
                      }
                    />
                  </motion.span>
                  <AnimatePresence initial={false}>
                    {(cartExpanded || !showBuySlot) ? (
                      <motion.span
                        key="add-to-cart-label"
                        initial={reducedMotion ? { opacity: 0 } : { opacity: 0, x: 8 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={reducedMotion ? { opacity: 0 } : { opacity: 0, x: -12 }}
                        transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                        className="truncate whitespace-nowrap"
                      >
                        {cartStatus === "loading"
                          ? "Adding..."
                          : cartStatus === "done"
                            ? "Added!"
                            : "Add to Cart"}
                      </motion.span>
                    ) : null}
                  </AnimatePresence>
                </motion.button>
                  {!cartExpanded && isInCart && cartStatus === "idle" ? (
                    <span style={liveAccentColor ? { backgroundColor: liveAccentColor, color: "#ffffff" } : undefined} className="pointer-events-none absolute -right-1 -top-1 z-20 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1.5 text-[10px] font-bold text-primary-foreground shadow-md tabular-nums">
                      {inCartQuantity > 999 ? "999+" : inCartQuantity}
                    </span>
                  ) : null}
                </>
              )}
            </div>
          ) : null}

          {/* RIGHT SLOT: Swipe to Buy Now — smoothly expands in sync with Add to Cart */}
          {showBuySlot ? (
            <div
              className={cn(
                "relative flex h-[52px] items-center overflow-visible transition-[flex-grow,width] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]",
                buyExpanded ? "min-w-0 flex-1" : "w-[52px] shrink-0",
              )}
            >
              {buyExpanded ? (
                <SwipeToBuyControl
                  label={swipeLabel}
                  disabled={purchaseShut}
                  status={buyStatus}
                  isPreorder={preorderPurchase}
                  accentColor={liveAccentColor}
                  onInteractionChange={markInteracting}
                  onConfirm={triggerBuyAction}
                />
              ) : (
                <motion.button
                  type="button"
                  whileTap={reducedMotion ? undefined : { scale: 0.92 }}
                  onClick={(e) => {
                    e.stopPropagation();
                    markInteracting(true);
                    switchSpotlight("buy");
                    markInteracting(false);
                  }}
                  disabled={purchaseShut || buyStatus !== "idle"}
                  aria-label="Expand Buy Now"
                  style={buyStatus === "done" ? undefined : syncedCtaStyle}
                  className={cn(
                    "relative flex h-[52px] w-[52px] shrink-0 items-center justify-center rounded-full transition disabled:opacity-60",
                    buyStatus === "done"
                      ? "border border-emerald-400/50 bg-emerald-500 text-white"
                      : cn(HEADER_GLASS_CLASS),
                  )}
                >
                  {buyStatus === "loading" ? (
                    <Loader2 className="h-5 w-5 animate-spin text-primary" style={liveAccentColor ? { color: liveAccentColor } : undefined} />
                  ) : buyStatus === "done" ? (
                    <Check className="h-5 w-5 text-white" strokeWidth={3} />
                  ) : (
                    <span style={liveAccentColor ? { borderColor: `color-mix(in srgb, ${liveAccentColor} 60%, transparent)`, color: liveAccentColor, boxShadow: `0 0 14px color-mix(in srgb, ${liveAccentColor} 45%, transparent), 0 3px 10px rgba(0,0,0,0.16)` } : undefined} className="flex h-[42px] w-[42px] items-center justify-center rounded-full border border-primary/40 bg-background/95 text-primary shadow-[0_3px_10px_rgba(0,0,0,0.16)] dark:bg-zinc-900/95">
                      <Zap
                        className="h-[19px] w-[19px] fill-current"
                        strokeWidth={2.2}
                      />
                    </span>
                  )}
                </motion.button>
              )}
            </div>
          ) : null}
        </div>
      </div>
    );
  };

  return (
    <>
      {/* INLINE (Unpinned) Mobile Purchase Block */}
      <div
        ref={inlineAnchorRef}
        className="flex w-full flex-col gap-1 xl:hidden"
      >
        {/* Boxless Border-Free Color / Size / Attributes / Editable Quantity Selector (continuous vertical swipe: Up = previous/old, Down = next/new) */}
        {activeStep ? (
          <div
            ref={specRowRef}
            onPointerDown={(e) => {
              if (e.pointerType === "touch") return;
              pauseStepAutoCycle();
              if (steps.length > 1) {
                specSwipeStart.current = { x: e.clientX, y: e.clientY };
                specDidSwipe.current = false;
              }
            }}
            onPointerMove={(e) => {
              if (e.pointerType === "touch") return;
              if (!specSwipeStart.current || steps.length <= 1) return;
              const dy = e.clientY - specSwipeStart.current.y;
              if (Math.abs(dy) >= 18) {
                specDidSwipe.current = true;
                goStep(dy < 0 ? -1 : 1);
                specSwipeStart.current = { x: e.clientX, y: e.clientY };
              }
            }}
            onPointerUp={() => {
              specSwipeStart.current = null;
            }}
            onPointerCancel={() => {
              specSwipeStart.current = null;
            }}
            style={
              liveAccentColor
                ? {
                    borderColor: `color-mix(in srgb, ${liveAccentColor} 58%, transparent)`,
                    boxShadow: `0 0 14px -4px color-mix(in srgb, ${liveAccentColor} 35%, transparent)`,
                  }
                : undefined
            }
            className="flex min-h-[38px] w-full touch-pan-x select-none items-center gap-1 rounded-2xl border border-border/65 bg-background/70 px-1.5 py-1 backdrop-blur-md transition-[border-color,box-shadow] duration-300"
          >

            <div className="relative flex min-w-0 flex-1 items-center overflow-hidden">
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={`${activeStep.kind}-${activeStep.name}`}
                  initial={
                    reducedMotion
                      ? { opacity: 0 }
                      : { opacity: 0, y: stepDir > 0 ? 10 : -10 }
                  }
                  animate={{ opacity: 1, y: 0 }}
                  exit={
                    reducedMotion
                      ? { opacity: 0 }
                      : { opacity: 0, y: stepDir > 0 ? -10 : 10 }
                  }
                  transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                  className="flex w-full min-w-0 items-center"
                >
                  {activeStep.kind === "option" ? (
                    <div
                      ref={optionScrollRef}
                      onTouchStart={pauseStepAutoCycle}
                      onScroll={pauseStepAutoCycle}
                      className={cn(
                        "flex min-w-0 flex-1 flex-nowrap items-center overflow-x-auto px-2 py-0.5 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden",
                        optionOverflows &&
                          "[mask-image:linear-gradient(to_right,transparent,black_5%,black_95%,transparent)]",
                      )}
                    >
                      <div className="mx-auto flex w-max items-center gap-1.5">
                        <span className="shrink-0 pr-0.5 text-xs font-semibold text-muted-foreground">
                          {activeStep.name}
                        </span>
                        {activeStep.values.map((val) => {
                          const selected =
                            selectedOptions[activeStep.index] === val.value;
                          const isColor = isColorOptionName(activeStep.name);
                          const swatch = isColor
                            ? getSwatchColor(val.value, val.colorCode)
                            : null;
                          const accent = liveAccentColor || "currentColor";

                          return (
                            <button
                              key={val.value}
                              type="button"
                              onClick={() => {
                                pauseStepAutoCycle();
                                selectOptionValue(activeStep.index, val.value);
                                if (steps.length > 1) {
                                  window.setTimeout(() => goStep(1), 240);
                                }
                              }}
                              style={
                                selected
                                  ? isColor && swatch
                                    ? {
                                        backgroundColor: `color-mix(in srgb, ${swatch} 22%, transparent)`,
                                        borderColor: swatch,
                                        boxShadow: `0 0 0 1px ${swatch}, 0 0 10px -2px color-mix(in srgb, ${swatch} 55%, transparent)`,
                                      }
                                    : {
                                        backgroundColor: `color-mix(in srgb, ${accent} 18%, transparent)`,
                                        borderColor: `color-mix(in srgb, ${accent} 78%, transparent)`,
                                        boxShadow: `0 0 0 1px color-mix(in srgb, ${accent} 55%, transparent)`,
                                        color: liveAccentColor || undefined,
                                      }
                                  : undefined
                              }
                              className={cn(
                                "inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full border px-3 text-xs font-semibold transition-all active:scale-95",
                                selected
                                  ? "border-[1.5px] shadow-xs"
                                  : "border-border/40 bg-foreground/[0.07] text-foreground/85 hover:bg-foreground/12",
                              )}
                            >
                              {isColor && swatch ? (
                                <span
                                  className="h-3.5 w-3.5 shrink-0 rounded-full border border-black/20 shadow-2xs"
                                  style={{ backgroundColor: swatch }}
                                />
                              ) : null}
                              <span className="whitespace-nowrap">
                                {val.value}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-1 items-center justify-center gap-2">
                      <span className="text-xs font-semibold text-muted-foreground">
                        Qty
                      </span>
                      <div className="inline-flex items-center gap-1 rounded-full bg-foreground/[0.08] p-1">
                        <button
                          type="button"
                          onClick={() =>
                            setQuantity(
                              Math.max(quantityMin, quantity - quantityStep),
                            )
                          }
                          disabled={quantity <= quantityMin}
                          aria-label="Decrease quantity"
                          className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-background/95 text-foreground transition active:scale-90 disabled:opacity-35"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <input
                          type="text"
                          inputMode="numeric"
                          pattern="[0-9]*"
                          enterKeyHint="done"
                          aria-label="Quantity"
                          value={qtyDraft}
                          onFocus={(e) => {
                            qtyInputFocusedRef.current = true;
                            e.currentTarget.select();
                          }}
                          onChange={(e) => {
                            const digits = e.target.value.replace(/\D/g, "");
                            setQtyDraft(digits);
                            if (digits) {
                              const parsed = Number.parseInt(digits, 10);
                              if (Number.isFinite(parsed) && parsed >= quantityMin) {
                                const clamped = Math.min(
                                  parsed,
                                  Math.max(quantityMin, quantityMax),
                                );
                                setQuantity(clamped);
                              }
                            }
                          }}
                          onBlur={(e) => {
                            qtyInputFocusedRef.current = false;
                            commitQuantityValue(e.target.value);
                          }}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              e.preventDefault();
                              qtyInputFocusedRef.current = false;
                              commitQuantityValue(qtyDraft);
                              e.currentTarget.blur();
                            }
                          }}
                          className="h-7 w-11 rounded-full border border-white/25 bg-white/15 text-center text-xs font-bold tabular-nums text-foreground backdrop-blur-md outline-none transition focus:border-white/45 focus:bg-white/25 focus:ring-1 focus:ring-white/35 dark:border-white/15 dark:bg-white/10 dark:focus:bg-white/18"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setQuantity(
                              Math.min(quantityMax, quantity + quantityStep),
                            )
                          }
                          disabled={quantity + quantityStep > quantityMax}
                          aria-label="Increase quantity"
                          className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-background/95 text-foreground transition active:scale-90 disabled:opacity-35"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  )}
                </motion.div>
              </AnimatePresence>
            </div>


          </div>
        ) : null}

        {/* Inline Cart + Swipe-to-Buy-Now Row */}
        <div className="w-full overflow-visible pb-1">{renderActionRow(true)}</div>

        {/* Boxless 9s Rotating Info Line */}
        {!quoteOnly ? (
          <RotatingInfoLine
            amount={displayedPrice * quantity}
            preorderPurchase={preorderPurchase}
          />
        ) : null}
      </div>

      {/* Out-of-stock Back-in-Stock Notify Sheet (for guests or email entry) */}
      <Sheet open={notifySheetOpen} onOpenChange={setNotifySheetOpen}>
        <SheetContent
          side="bottom"
          className="rounded-t-3xl border-t border-border/50 bg-background/92 backdrop-blur-xl"
        >
          <SheetHeader className="pb-2 text-left">
            <SheetTitle className="flex items-center gap-2 text-base font-bold">
              <BellRing
                className="h-4 w-4 text-primary"
                style={liveAccentColor ? { color: liveAccentColor } : undefined}
              />
              <span>Get notified when back in stock</span>
            </SheetTitle>
          </SheetHeader>
          <div className="space-y-3 px-4 pb-6">
            <p className="text-xs leading-relaxed text-muted-foreground">
              Enter your email or sign in so we can alert you the moment{" "}
              <span className="font-semibold text-foreground">{product.name}</span>{" "}
              is available again.
            </p>
            <form
              className="flex items-center gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                void submitStockNotify(notifyEmail);
              }}
            >
              <input
                type="email"
                required
                value={notifyEmail}
                onChange={(e) => setNotifyEmail(e.target.value)}
                placeholder="Enter your email address..."
                className="h-11 min-w-0 flex-1 rounded-xl border border-border/60 bg-foreground/[0.04] px-3.5 text-sm text-foreground outline-none placeholder:text-muted-foreground focus:border-foreground/40"
              />
              <button
                type="submit"
                disabled={notifySubmitting}
                style={
                  liveAccentColor
                    ? { backgroundColor: liveAccentColor, color: "#ffffff" }
                    : undefined
                }
                className="inline-flex h-11 shrink-0 items-center justify-center gap-1.5 rounded-xl bg-primary px-4 text-xs font-bold text-primary-foreground shadow-sm transition active:scale-95 disabled:opacity-60"
              >
                {notifySubmitting ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <BellRing className="h-3.5 w-3.5" />
                )}
                <span>Notify Me</span>
              </button>
            </form>
            <button
              type="button"
              onClick={() => {
                setNotifySheetOpen(false);
                if (typeof window !== "undefined") {
                  window.dispatchEvent(
                    new CustomEvent("storify:open-auth-sheet", {
                      detail: { reason: "notify", productName: product.name },
                    }),
                  );
                }
              }}
              className="w-full py-1 text-center text-xs font-medium text-muted-foreground underline underline-offset-4 transition hover:text-foreground"
            >
              Or sign in to subscribe with your account
            </button>
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
}
