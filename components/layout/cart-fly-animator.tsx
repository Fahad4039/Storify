"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ShoppingCart } from "lucide-react";

export const CART_FLY_EVENT = "storify:cart-fly";

export interface CartFlyEventDetail {
  startX: number;
  startY: number;
  imageUrl?: string | null;
}

/**
 * Triggers the global fly-to-header cart animation, reveals the header if hidden,
 * and switches Header Box 3 to the Cart icon with a live count bounce.
 */
export function dispatchCartFlyEvent(detail: CartFlyEventDetail) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent<CartFlyEventDetail>(CART_FLY_EVENT, { detail }));
}

interface FlyingParticle {
  id: number;
  startX: number;
  startY: number;
  endX: number;
  endY: number;
  imageUrl?: string | null;
}

/**
 * Lightweight GPU-accelerated fly-to-header cart animation overlay (Storify v3.2.7).
 */
export function CartFlyAnimator() {
  const reducedMotion = Boolean(useReducedMotion());
  const [particles, setParticles] = useState<FlyingParticle[]>([]);

  useEffect(() => {
    if (typeof window === "undefined" || reducedMotion) return;
    let counter = 0;

    const onFly = (event: Event) => {
      const detail = (event as CustomEvent<CartFlyEventDetail>).detail;
      if (!detail) return;

      // Measure Header Box 3 target (falls back to top-right corner if header is mid-reveal)
      const targetEl = document.querySelector<HTMLElement>("[data-header-cart-orb]");
      let endX = window.innerWidth - 36;
      let endY = 38;
      if (targetEl) {
        const rect = targetEl.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) {
          endX = rect.left + rect.width / 2;
          endY = Math.max(24, rect.top + rect.height / 2);
        }
      }

      const id = ++counter;
      const particle: FlyingParticle = {
        id,
        startX: detail.startX,
        startY: detail.startY,
        endX,
        endY,
        imageUrl: detail.imageUrl,
      };

      setParticles((prev) => [...prev.slice(-3), particle]);
      window.setTimeout(() => {
        setParticles((prev) => prev.filter((item) => item.id !== id));
      }, 780);
    };

    window.addEventListener(CART_FLY_EVENT, onFly);
    return () => window.removeEventListener(CART_FLY_EVENT, onFly);
  }, [reducedMotion]);

  if (reducedMotion || particles.length === 0) return null;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[80] overflow-hidden"
    >
      <AnimatePresence>
        {particles.map((p) => {
          const midX = (p.startX + p.endX) / 2 + (p.startX < p.endX ? -28 : 28);
          const midY = Math.min(p.startY, p.endY) - 48;
          return (
            <motion.div
              key={p.id}
              initial={{
                x: p.startX - 18,
                y: p.startY - 18,
                scale: 1.05,
                opacity: 1,
              }}
              animate={{
                x: [p.startX - 18, midX - 18, p.endX - 18],
                y: [p.startY - 18, midY - 18, p.endY - 18],
                scale: [1.05, 0.92, 0.36],
                opacity: [1, 0.96, 0.25],
              }}
              exit={{ opacity: 0, scale: 0.2 }}
              transition={{
                duration: 0.68,
                ease: [0.22, 1, 0.36, 1],
              }}
              className="fixed left-0 top-0 flex h-9 w-9 items-center justify-center overflow-hidden rounded-full border border-white/60 bg-background/90 text-foreground shadow-[0_6px_22px_rgba(0,0,0,0.22)] backdrop-blur-xl"
            >
              {p.imageUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={p.imageUrl}
                  alt=""
                  className="h-full w-full object-cover"
                />
              ) : (
                <ShoppingCart className="h-4 w-4" />
              )}
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
