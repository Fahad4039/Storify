"use client";

import type { ComponentProps } from "react";
import { ProductGridClient } from "@/components/products/product-grid-client";
import { ProductGridInfinite } from "@/components/products/product-grid-infinite";

export function ProductGridClientLazy(
  props: ComponentProps<typeof ProductGridClient>,
) {
  return <ProductGridClient {...props} />;
}

export function ProductGridInfiniteLazy(
  props: ComponentProps<typeof ProductGridInfinite>,
) {
  return <ProductGridInfinite {...props} />;
}
