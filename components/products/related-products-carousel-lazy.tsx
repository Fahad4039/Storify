"use client";

import type { ComponentProps } from "react";
import { RelatedProductsCarousel } from "@/components/products/related-products-carousel";

export function RelatedProductsCarouselLazy(
  props: ComponentProps<typeof RelatedProductsCarousel>,
) {
  return <RelatedProductsCarousel {...props} />;
}
