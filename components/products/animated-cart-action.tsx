"use client";

import type { CSSProperties } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Check, Package, ShoppingCart } from "lucide-react";
import { cn } from "@/lib/utils";

export type CartAnimState = "idle" | "adding" | "added";

interface AnimatedCartIconProps {
  state: CartAnimState;
  className?: string;
  iconClassName?: string;
  accentStyle?: CSSProperties;
}

/**
 * Kinetic Add-to-Cart micro-interaction icon (Storify v3.4.9):
 * - idle: crisp shopping cart icon
 * - adding: miniature package drops into the cart while the cart tilts & rolls
 * - added: springs into a verified checkmark with subtle pop ring
 * Used as icon-only on Home product cards and inside the Add to Cart box on Product pages.
 */
export function AnimatedCartIcon({
  state,
  className,
  iconClassName = "h-[18px] w-[18px]",
  accentStyle,
}: AnimatedCartIconProps) {
  return (
    <span
      className={cn(
        "relative inline-flex h-6 w-6 shrink-0 items-center justify-center overflow-visible",
        className,
      )}
    >
      <AnimatePresence mode="wait" initial={false}>
        {state === "added" ? (
          <motion.span
            key="cart-added"
            initial={{ scale: 0.4, opacity: 0, rotate: -25 }}
            animate={{ scale: 1, opacity: 1, rotate: 0 }}
            exit={{ scale: 0.6, opacity: 0 }}
            transition={{ type: "spring", stiffness: 500, damping: 24 }}
            className="relative inline-flex items-center justify-center"
          >
            <motion.span
              aria-hidden="true"
              initial={{ scale: 0.6, opacity: 0.8 }}
              animate={{ scale: 1.75, opacity: 0 }}
              transition={{ duration: 0.48, ease: "easeOut" }}
              className="pointer-events-none absolute inset-0 rounded-full border-2 border-current"
            />
            <Check className={cn(iconClassName)} strokeWidth={2.9} />
          </motion.span>
        ) : state === "adding" ? (
          <motion.span
            key="cart-adding"
            initial={{ x: -4, opacity: 0.8 }}
            animate={{
              x: [0, 4, -2, 6],
              rotate: [0, -10, 6, -4],
              opacity: [1, 1, 1, 0.85],
            }}
            exit={{ x: 10, opacity: 0 }}
            transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
            className="relative inline-flex items-center justify-center"
          >
            {/* Dropping item into cart */}
            <motion.span
              aria-hidden="true"
              initial={{ y: -11, scale: 0.75, opacity: 0 }}
              animate={{ y: [-11, -2, 1], scale: [0.75, 0.9, 0.4], opacity: [0, 1, 0] }}
              transition={{ duration: 0.42, ease: "easeIn" }}
              className="pointer-events-none absolute -top-1 left-1/2 -translate-x-1/2"
              style={accentStyle}
            >
              <Package className="h-3 w-3" strokeWidth={2.4} />
            </motion.span>
            <ShoppingCart
              className={cn(iconClassName)}
              strokeWidth={2.2}
              style={accentStyle}
            />
          </motion.span>
        ) : (
          <motion.span
            key="cart-idle"
            initial={{ scale: 0.8, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.8, opacity: 0 }}
            transition={{ duration: 0.18, ease: "easeOut" }}
            className="inline-flex items-center justify-center"
          >
            <ShoppingCart
              className={cn("storify-card-cart-icon", iconClassName)}
              strokeWidth={2.1}
              style={accentStyle}
            />
          </motion.span>
        )}
      </AnimatePresence>
    </span>
  );
}
