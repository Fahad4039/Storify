"use client";

import type { ComponentProps } from "react";
import { CategoryTiles } from "@/components/store/sections/category-tiles";

export function CategoryTilesLazy(props: ComponentProps<typeof CategoryTiles>) {
  return <CategoryTiles {...props} />;
}
