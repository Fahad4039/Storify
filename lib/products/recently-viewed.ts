"use client";

import type { ModernProduct } from "@/lib/products/modern-product";

const STORAGE_KEY = "storify_recently_viewed_v1";
const MAX_RECENT_ITEMS = 24;
const CHANGE_EVENT = "storify:recently-viewed-changed";

export function readRecentlyViewed(): ModernProduct[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is ModernProduct =>
        Boolean(
          item &&
            typeof item === "object" &&
            item._id &&
            item.slug &&
            item.name &&
            Array.isArray(item.images),
        ),
    );
  } catch {
    return [];
  }
}

export function recordRecentlyViewed(product: ModernProduct): void {
  if (typeof window === "undefined" || !product?._id || !product?.slug) return;
  try {
    const current = readRecentlyViewed();
    const compact: ModernProduct = {
      _id: String(product._id),
      name: product.name,
      slug: product.slug,
      price: Number(product.price ?? 0),
      comparePrice: product.comparePrice,
      images: Array.isArray(product.images) ? product.images.slice(0, 2) : [],
      media: Array.isArray(product.media) ? product.media.slice(0, 2) : [],
      shipping: product.shipping,
      inventory: product.inventory,
      category: product.category,
      brand: product.brand,
      options: Array.isArray(product.options) ? product.options.slice(0, 3) : undefined,
      rating: Number(product.rating ?? 0),
      reviewCount: Number(product.reviewCount ?? 0),
      stock: product.stock,
      featured: product.featured,
      customBadges: product.customBadges,
      preorder: product.preorder,
    };
    const next = [
      compact,
      ...current.filter((item) => String(item._id) !== String(compact._id)),
    ].slice(0, MAX_RECENT_ITEMS);
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    window.dispatchEvent(new Event(CHANGE_EVENT));
  } catch {
    // Ignore storage quota or private mode errors
  }
}

export function subscribeRecentlyViewed(listener: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const onStorage = (e: StorageEvent) => {
    if (e.key === STORAGE_KEY) listener();
  };
  window.addEventListener(CHANGE_EVENT, listener);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(CHANGE_EVENT, listener);
    window.removeEventListener("storage", onStorage);
  };
}
