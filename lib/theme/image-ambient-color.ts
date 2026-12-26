"use client";

export interface AmbientColorPalette {
  /** Primary dominant RGB triple formatted for CSS `rgb(var(...) / 40%)`, e.g. `"59 130 246"`. */
  primaryRgb: string;
  /** Secondary harmonious RGB triple for multi-tone ambient depth. */
  secondaryRgb: string;
  /** Soft accent RGB triple for ambient depth. */
  accentRgb: string;
}

const paletteCache = new Map<string, AmbientColorPalette>();

function clampChannel(value: number): number {
  return Math.max(0, Math.min(255, Math.round(value)));
}

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = 0;
  if (max === rn) h = (gn - bn) / d + (gn < bn ? 6 : 0);
  else if (max === gn) h = (bn - rn) / d + 2;
  else h = (rn - gn) / d + 4;
  return [h / 6, s, l];
}

function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  const hn = ((h % 1) + 1) % 1;
  if (s === 0) {
    const v = clampChannel(l * 255);
    return [v, v, v];
  }
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  const hue2rgb = (t: number) => {
    let tn = t;
    if (tn < 0) tn += 1;
    if (tn > 1) tn -= 1;
    if (tn < 1 / 6) return p + (q - p) * 6 * tn;
    if (tn < 1 / 2) return q;
    if (tn < 2 / 3) return p + (q - p) * (2 / 3 - tn) * 6;
    return p;
  };
  return [
    clampChannel(hue2rgb(hn + 1 / 3) * 255),
    clampChannel(hue2rgb(hn) * 255),
    clampChannel(hue2rgb(hn - 1 / 3) * 255),
  ];
}

/**
 * Faithful ambient color refinement: preserves the TRUE hue of the image on screen
 * while balancing lightness so it glows cleanly in both light and dark modes.
 */
function refineAmbientPalette(
  primary: [number, number, number],
  secondary?: [number, number, number],
): AmbientColorPalette {
  const [h1, s1, l1] = rgbToHsl(primary[0], primary[1], primary[2]);
  // Preserve true saturation for colorful images; keep neutral products tastefully tinted
  const refinedS1 = s1 < 0.08 ? Math.max(0.06, s1) : Math.max(0.28, Math.min(0.84, s1 * 1.08));
  const refinedL1 = Math.max(0.38, Math.min(0.64, l1));
  const p = hslToRgb(h1, refinedS1, refinedL1);

  let sTuple: [number, number, number];
  if (secondary) {
    const [h2, s2, l2] = rgbToHsl(secondary[0], secondary[1], secondary[2]);
    sTuple = hslToRgb(
      h2,
      s2 < 0.08 ? Math.max(0.06, s2) : Math.max(0.26, Math.min(0.8, s2 * 1.04)),
      Math.max(0.4, Math.min(0.66, l2)),
    );
  } else {
    sTuple = hslToRgb(
      h1 + 0.05,
      Math.max(0.12, refinedS1 * 0.92),
      Math.min(0.68, refinedL1 + 0.05),
    );
  }

  const aTuple = hslToRgb(
    h1 - 0.05,
    Math.max(0.12, refinedS1 * 0.88),
    Math.min(0.7, refinedL1 + 0.06),
  );

  return {
    primaryRgb: `${p[0]} ${p[1]} ${p[2]}`,
    secondaryRgb: `${sTuple[0]} ${sTuple[1]} ${sTuple[2]}`,
    accentRgb: `${aTuple[0]} ${aTuple[1]} ${aTuple[2]}`,
  };
}

function loadImage(src: string, crossOrigin: boolean): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    if (crossOrigin) img.crossOrigin = "anonymous";
    img.decoding = "async";
    const timeout = window.setTimeout(() => reject(new Error("timeout")), 4500);
    img.onload = () => {
      window.clearTimeout(timeout);
      resolve(img);
    };
    img.onerror = () => {
      window.clearTimeout(timeout);
      reject(new Error("load-failed"));
    };
    img.src = src;
  });
}

/**
 * Samples a 40x40 grid from an HTMLImageElement, weighting the center 70% subject
 * area higher than studio background borders so extracted colors match what the user sees.
 */
function samplePaletteFromImage(img: HTMLImageElement): AmbientColorPalette | null {
  const size = 40;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return null;

  ctx.drawImage(img, 0, 0, size, size);
  const { data } = ctx.getImageData(0, 0, size, size);

  // 18 finer hue buckets (20 deg each) for accurate real-world color matching
  const buckets = Array.from({ length: 18 }, () => ({ r: 0, g: 0, b: 0, weight: 0 }));
  let neutralR = 0;
  let neutralG = 0;
  let neutralB = 0;
  let neutralW = 0;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4;
      const a = data[i + 3];
      if (a < 140) continue;
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      const [h, s, l] = rgbToHsl(r, g, b);

      // Ignore pure white studio backdrops and pure black margins
      if (l > 0.94 || l < 0.05) continue;

      // Center 70% subject gets 2.2x weight over outer edges
      const inCenter =
        x >= size * 0.15 && x <= size * 0.85 && y >= size * 0.15 && y <= size * 0.85;
      const spatialWeight = inCenter ? 2.2 : 0.8;

      if (s < 0.12) {
        neutralR += r * spatialWeight;
        neutralG += g * spatialWeight;
        neutralB += b * spatialWeight;
        neutralW += spatialWeight;
        continue;
      }

      const idx = Math.min(17, Math.floor(h * 18));
      const weight = spatialWeight * (0.4 + s * 1.8) * (1 - Math.abs(l - 0.5) * 0.85);
      buckets[idx].r += r * weight;
      buckets[idx].g += g * weight;
      buckets[idx].b += b * weight;
      buckets[idx].weight += weight;
    }
  }

  const ranked = buckets
    .filter((b) => b.weight > 1.2)
    .sort((a, b) => b.weight - a.weight);

  if (ranked.length > 0) {
    const top = ranked[0];
    const primary: [number, number, number] = [
      top.r / top.weight,
      top.g / top.weight,
      top.b / top.weight,
    ];
    const second = ranked[1];
    const secondary: [number, number, number] | undefined = second
      ? [second.r / second.weight, second.g / second.weight, second.b / second.weight]
      : undefined;
    return refineAmbientPalette(primary, secondary);
  }

  if (neutralW > 0) {
    return refineAmbientPalette([
      neutralR / neutralW,
      neutralG / neutralW,
      neutralB / neutralW,
    ]);
  }

  return null;
}

/**
 * Fast-path: extract real colors directly from an already-loaded DOM `<img>` element
 * (instant on scroll, zero extra network requests for same-origin `/_next/image` photos).
 */
export function extractPaletteFromImageElement(
  img: HTMLImageElement,
): AmbientColorPalette | null {
  if (typeof window === "undefined" || !img.complete || img.naturalWidth < 20) {
    return null;
  }
  const key = img.currentSrc || img.src;
  if (!key) return null;

  const cached = paletteCache.get(key);
  if (cached) return cached;

  try {
    const palette = samplePaletteFromImage(img);
    if (palette) {
      paletteCache.set(key, palette);
      return palette;
    }
  } catch {
    // Tainted cross-origin canvas: caller will fall back to extractImageAmbientPalette(key)
  }
  return null;
}

function isSameOriginUrl(url: string): boolean {
  if (url.startsWith("/")) return true;
  try {
    return new URL(url, window.location.href).origin === window.location.origin;
  } catch {
    return false;
  }
}

/**
 * Accurately extracts dominant + secondary ambient color palette from an image URL.
 * Never double-wraps `/_next/image` and never invents fake hash colors on error.
 */
export async function extractImageAmbientPalette(
  imageUrl: string,
): Promise<AmbientColorPalette | null> {
  const clean = imageUrl?.trim();
  if (!clean || typeof window === "undefined") return null;

  const cached = paletteCache.get(clean);
  if (cached) return cached;

  const sameOrigin = isSameOriginUrl(clean);
  const candidates: Array<{ src: string; crossOrigin: boolean }> = sameOrigin
    ? [{ src: clean, crossOrigin: false }]
    : [
        // Same-origin Next.js proxy first (never blocked by CORS)
        {
          src: `/_next/image?url=${encodeURIComponent(clean)}&w=96&q=60`,
          crossOrigin: false,
        },
        { src: clean, crossOrigin: true },
      ];

  for (const candidate of candidates) {
    try {
      const img = await loadImage(candidate.src, candidate.crossOrigin);
      const palette = samplePaletteFromImage(img);
      if (palette) {
        paletteCache.set(clean, palette);
        return palette;
      }
    } catch {
      // Try next candidate
    }
  }

  return null;
}
