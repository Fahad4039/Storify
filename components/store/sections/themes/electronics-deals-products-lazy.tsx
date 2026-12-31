"use client";

import type { ComponentProps } from "react";
import { ElectronicsDealsProducts } from "@/components/store/sections/themes/electronics-deals-products";

export function ElectronicsDealsProductsLazy(
  props: ComponentProps<typeof ElectronicsDealsProducts>,
) {
  return <ElectronicsDealsProducts {...props} />;
}
