"use client";

import type { ComponentProps } from "react";
import { HomeTopVendorsCarousel } from "@/components/store/home-top-vendors-carousel";

export function HomeTopVendorsCarouselLazy(
  props: ComponentProps<typeof HomeTopVendorsCarousel>,
) {
  return <HomeTopVendorsCarousel {...props} />;
}
