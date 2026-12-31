"use client";

import type { ComponentProps } from "react";
import { HomeNewArrivalsCarousel } from "@/components/store/home-new-arrivals-carousel";

export function HomeNewArrivalsCarouselLazy(
  props: ComponentProps<typeof HomeNewArrivalsCarousel>,
) {
  return <HomeNewArrivalsCarousel {...props} />;
}
