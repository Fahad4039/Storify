"use client";

import dynamic from "next/dynamic";
import { useAppTheme } from "@/providers/theme-provider";

const Beams = dynamic(() => import("@/components/checkout/beams"), {
  ssr: false,
});

/**
 * Checkout-only React Bits Beams WebGL2 background (v3.4.8).
 * Applies the user's configured parameters:
 * color="#ffffff", preset="jade", glow=0.6, rotation=180, variation=7.
 */
export function CheckoutBeamsBackground() {
  const { resolvedTheme } = useAppTheme();
  const isDark = resolvedTheme === "dark";

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden select-none"
    >
      {/* Official React Bits Beams WebGL2 shader */}
      <Beams
        color="#ffffff"
        glow={0.6}
        rotation={180}
        variation={7}
        lightMode={!isDark}
        backgroundColor={isDark ? "#051411" : "#f2fbf7"}
        opacity={isDark ? 0.55 : 0.45}
        quality={0.75}
        mouseInteraction
        mouseStrength={0.8}
        intro
        className="h-full w-full"
      />

      {/* Jade preset ambient wash & readability veil */}
      <div
        className={
          isDark
            ? "absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(16,185,129,0.16),transparent_60%),linear-gradient(to_bottom,rgba(5,20,17,0.45),rgba(9,13,12,0.82))]"
            : "absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(16,185,129,0.14),transparent_60%),linear-gradient(to_bottom,rgba(242,251,247,0.52),rgba(255,255,255,0.86))]"
        }
      />
    </div>
  );
}
