"use client";

import type { ComponentProps } from "react";
import { ElectronicsCart } from "@/components/store/sections/themes/electronics-cart";

export function ElectronicsCartLazy(props: ComponentProps<typeof ElectronicsCart>) {
  return <ElectronicsCart {...props} />;
}
