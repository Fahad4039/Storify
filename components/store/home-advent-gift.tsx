"use client";

import dynamic from "next/dynamic";

const AdventGift = dynamic(
  () =>
    import("@/components/products/advent/AdventGift").then(
      (mod) => mod.AdventGift,
    ),
  { ssr: false },
);

/**
 * Home-only floating transparent Advent Gift pinned at the bottom-right
 * strictly above the mobile bottom navigation bar (z-45 > z-40).
 */
export function HomeAdventGift({ locale }: { locale: string }) {
  return <AdventGift locale={locale} pinned={false} className="adv-gift--home" />;
}
