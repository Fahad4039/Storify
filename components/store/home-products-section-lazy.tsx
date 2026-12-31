"use client";

import type { ComponentProps } from "react";
import { HomeProductsSectionClient } from "@/components/store/home-products-section-client";
import { HomeProductsSectionInfinite } from "@/components/store/home-products-section-infinite";

export function HomeProductsSectionClientLazy(
  props: ComponentProps<typeof HomeProductsSectionClient>,
) {
  return <HomeProductsSectionClient {...props} />;
}

export function HomeProductsSectionInfiniteLazy(
  props: ComponentProps<typeof HomeProductsSectionInfinite>,
) {
  return <HomeProductsSectionInfinite {...props} />;
}
