"use client";

import { useEffect } from "react";
import type { ModernProduct } from "@/lib/products/modern-product";
import { recordRecentlyViewed } from "@/lib/products/recently-viewed";

export function RecentlyViewedTracker({ product }: { product: ModernProduct }) {
  useEffect(() => {
    if (!product?._id || !product?.slug) return;
    recordRecentlyViewed(product);
  }, [product._id, product.slug]);

  return null;
}
