"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { useAppTheme } from "@/providers/theme-provider";

const LiquidEther = dynamic(() => import("@/components/checkout/liquid-ether"), {
  ssr: false,
});

function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  return (
    "#" +
    [clamp(r), clamp(g), clamp(b)]
      .map((v) => v.toString(16).padStart(2, "0"))
      .join("")
  );
}

function adjustLightness(hex: string, factor: number): string {
  const clean = hex.replace("#", "");
  if (clean.length !== 6) return hex;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  if (factor >= 0) {
    return rgbToHex(
      r + (255 - r) * factor,
      g + (255 - g) * factor,
      b + (255 - b) * factor,
    );
  }
  const k = 1 + factor;
  return rgbToHex(r * k, g * k, b * k);
}

/**
 * Resolves any CSS color (oklch, hsl, rgb, hex) via a 1x1 canvas read so
 * Tailwind v4 / admin panel theme colors always convert cleanly to #rrggbb.
 */
function resolveCssVarToHex(varName: string): string | null {
  if (typeof window === "undefined" || typeof document === "undefined") return null;
  try {
    const raw = getComputedStyle(document.documentElement)
      .getPropertyValue(varName)
      .trim();
    if (!raw) return null;

    const probe = document.createElement("span");
    probe.style.color = `var(${varName})`;
    probe.style.display = "none";
    document.body.appendChild(probe);
    const computed = getComputedStyle(probe).color;
    document.body.removeChild(probe);

    const canvas = document.createElement("canvas");
    canvas.width = 1;
    canvas.height = 1;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.fillStyle = computed || raw;
    ctx.fillRect(0, 0, 1, 1);
    const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data;
    if (a === 0) return null;
    return rgbToHex(r, g, b);
  } catch {
    return null;
  }
}

/**
 * Checkout-only React Bits LiquidEther WebGL background (Storify v3.4.9).
 * - Uses the store's own primary & inbuilt theme colors from Admin Settings.
 * - Timing & intensity slowed by 50% (autoSpeed=0.25, autoIntensity=1.1, intensity=0.5, mouseForce=10).
 * - Tuned for smooth, lag-free 60/120fps rendering (resolution=0.35, maxDevicePixelRatio=1.5).
 */
export function CheckoutLiquidEtherBackground() {
  const { resolvedTheme } = useAppTheme();
  const isDark = resolvedTheme === "dark";
  const [colors, setColors] = useState<string[]>(["#3b82f6", "#60a5fa", "#1d4ed8"]);

  useEffect(() => {
    const primary =
      resolveCssVarToHex("--primary") ||
      resolveCssVarToHex("--store-primary") ||
      "#3b82f6";
    const accent = resolveCssVarToHex("--accent");
    const ring = resolveCssVarToHex("--ring");

    const c1 = primary;
    const c2 =
      ring && ring !== primary
        ? ring
        : adjustLightness(primary, isDark ? 0.22 : 0.28);
    const c3 =
      accent && accent !== primary && accent !== c2
        ? accent
        : adjustLightness(primary, isDark ? -0.25 : 0.45);

    setColors([c1, c2, c3]);
  }, [isDark]);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-background select-none"
      style={{ contain: "strict", willChange: "transform" }}
    >
      <LiquidEther
        colors={colors}
        mouseForce={10}
        cursorSize={100}
        persistence={0.75}
        autoDemo
        autoSpeed={0.25}
        autoIntensity={1.1}
        intensity={0.5}
        viscosity={0}
        resolution={0.35}
        maxDevicePixelRatio={1.5}
        clickBurst
        bounceEdges={false}
        intro
        lightMode={!isDark}
        backgroundColor={isDark ? "#09090b" : "#ffffff"}
        className="h-full w-full"
      />
      {/* Subtle readability veil so checkout text stays crisp */}
      <div
        className={
          isDark
            ? "absolute inset-0 bg-background/45"
            : "absolute inset-0 bg-background/55"
        }
      />
    </div>
  );
}
