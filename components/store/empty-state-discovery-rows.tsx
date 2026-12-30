"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  ModernProductCard,
  type ModernProduct,
} from "@/components/products/modern-product-card";
import { useAutoScrollRail } from "@/hooks/use-auto-scroll-rail";
import { ElectronicsSectionHeading } from "@/components/store/sections/themes/electronics-section-heading";
import type { Locale } from "@/config/i18n.config";

interface RawDiscoveryProduct extends ModernProduct {
  category?: { name?: string; slug?: string } | string | null;
  brand?: { name?: string; slug?: string } | string | null;
}

function DiscoveryRail({
  title,
  products,
  locale,
}: {
  title: string;
  products: ModernProduct[];
  locale: Locale;
}) {
  const railRef = useRef<HTMLDivElement | null>(null);
  useAutoScrollRail(railRef, {
    enabled: products.length > 1,
    intervalMs: 10_000,
    pauseAfterInteractionMs: 10_000,
  });

  if (products.length === 0) return null;

  return (
    <section className="space-y-3 text-left">
      <ElectronicsSectionHeading
        title={title}
        as="h2"
        className="text-left text-[17px] leading-snug sm:text-[19px]"
      />
      <div
        ref={railRef}
        className="flex snap-x snap-mandatory gap-3 overflow-x-auto pb-2 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {products.map((product) => (
          <div
            key={product._id}
            className="w-[172px] shrink-0 snap-start sm:w-[205px]"
          >
            <ModernProductCard product={product} locale={locale} />
          </div>
        ))}
      </div>
    </section>
  );
}

/**
 * Empty Cart & Empty Checkout Discovery Rows (Storify v3.5.5):
 * 1. "Discover Most Selling {CategoryName}"
 * 2. "Make a Better Day With {BrandName}"
 * Both rows use real catalog products and follow the 10-second auto-scroll rule.
 */
export function EmptyStateDiscoveryRows({ locale }: { locale: Locale }) {
  const [products, setProducts] = useState<RawDiscoveryProduct[]>([]);

  useEffect(() => {
    let active = true;
    fetch("/api/products?limit=24&sort=popular", { credentials: "same-origin" })
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (!active || !json) return;
        const list = Array.isArray(json?.data?.products)
          ? json.data.products
          : Array.isArray(json?.products)
            ? json.products
            : Array.isArray(json?.data)
              ? json.data
              : [];
        setProducts(list as RawDiscoveryProduct[]);
      })
      .catch(() => {
        // Silently ignore if catalog fetch fails
      });
    return () => {
      active = false;
    };
  }, []);

  const { categoryTitle, categoryProducts, brandTitle, brandProducts } =
    useMemo(() => {
      if (products.length === 0) {
        return {
          categoryTitle: "",
          categoryProducts: [] as ModernProduct[],
          brandTitle: "",
          brandProducts: [] as ModernProduct[],
        };
      }

      // Group by real category names
      const byCategory = new Map<string, ModernProduct[]>();
      const byBrand = new Map<string, ModernProduct[]>();

      for (const p of products) {
        const catName =
          typeof p.category === "string"
            ? p.category.trim()
            : p.category?.name?.trim() || "";
        if (catName) {
          const arr = byCategory.get(catName) ?? [];
          arr.push(p);
          byCategory.set(catName, arr);
        }

        const brandName =
          typeof p.brand === "string"
            ? p.brand.trim()
            : p.brand?.name?.trim() || "";
        if (brandName) {
          const arr = byBrand.get(brandName) ?? [];
          arr.push(p);
          byBrand.set(brandName, arr);
        }
      }

      const catEntries = Array.from(byCategory.entries()).sort(
        (a, b) => b[1].length - a[1].length,
      );
      const pickedCat =
        catEntries.length > 0
          ? catEntries[Math.floor(Date.now() / 60000) % Math.min(catEntries.length, 4)]
          : null;

      const brandEntries = Array.from(byBrand.entries()).sort(
        (a, b) => b[1].length - a[1].length,
      );
      const pickedBrand =
        brandEntries.length > 0
          ? brandEntries[
              (Math.floor(Date.now() / 60000) + 1) % Math.min(brandEntries.length, 4)
            ]
          : null;

      return {
        categoryTitle: pickedCat
          ? `Discover Most Selling ${pickedCat[0]}`
          : "Discover Most Selling",
        categoryProducts: pickedCat ? pickedCat[1].slice(0, 10) : products.slice(0, 10),
        brandTitle: pickedBrand
          ? `Make a Better Day With ${pickedBrand[0]}`
          : "Make a Better Day With Top Picks",
        brandProducts: pickedBrand
          ? pickedBrand[1].slice(0, 10)
          : products.slice(0, 10).reverse(),
      };
    }, [products]);

  if (products.length === 0) return null;

  return (
    <div className="mx-auto mt-10 w-full max-w-5xl space-y-8 px-1">
      <DiscoveryRail
        title={categoryTitle}
        products={categoryProducts}
        locale={locale}
      />
      <DiscoveryRail
        title={brandTitle}
        products={brandProducts}
        locale={locale}
      />
    </div>
  );
}
