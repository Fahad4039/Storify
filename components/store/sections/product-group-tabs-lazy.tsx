"use client";

import type { ComponentProps } from "react";
import { ProductGroupTabs } from "@/components/store/sections/product-group-tabs";

export function ProductGroupTabsLazy(
  props: ComponentProps<typeof ProductGroupTabs>,
) {
  return <ProductGroupTabs {...props} />;
}
