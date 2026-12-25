import { getTranslations } from "next-intl/server";
import { RelatedProducts } from "@/components/products/related-products";
import { RecentlyViewedSection } from "@/components/products/recently-viewed-section";
import { RecentlyViewedTracker } from "@/components/products/recently-viewed-tracker";
import type { ModernProduct } from "@/lib/products/modern-product";
import { RelatedProductsSkeleton } from "@/components/products/product-details-skeleton";
import { lt } from "../localized";
import type { LocalizedText, SectionDefinition } from "../types";

/**
 * "You may also like" — related products by category, the same shelf for
 * every shopper (a card strip takes no location; see
 * `StorefrontProductCardQuery`). The title falls back to the LOCALIZED
 * storefront string while unset, so the default template reads identically
 * in every locale; typing a custom title takes over from there.
 *
 * The two variants share the shelf entirely — same query, same cards, same
 * scroller — and differ only in the header the carousel draws.
 */
function renderWith(
  appearance: "classic" | "electronics",
): SectionDefinition["Render"] {
  return async function Render({ settings, ctx }) {
    const resource = ctx.resource;
    if (resource?.type !== "product") return null;
    const product = resource.product;
    const category = product.category as
      | { _id?: string }
      | string
      | null
      | undefined;
    const categoryId =
      typeof category === "string" ? category : category?._id;

    const custom = lt(
      settings.title as LocalizedText,
      ctx.locale,
      ctx.defaultLanguage,
    ).trim();
    const title = custom
      ? custom
      : (await getTranslations({ locale: ctx.locale }))(
          "product.youMayAlsoLike",
        );

    return (
      <>
        <RecentlyViewedTracker product={product as unknown as ModernProduct} />
        <section
          id="customers-also-purchased"
          className="container mx-auto mt-0 px-4 pt-0 pb-2"
        >
          <RelatedProducts
            productId={String(product._id)}
            categoryId={categoryId as string}
            locale={ctx.locale}
            title={title}
            appearance={appearance}
          />
        </section>
        <RecentlyViewedSection
          locale={ctx.locale}
          excludeProductId={String(product._id)}
          limit={10}
        />
      </>
    );
  };
}

export const productRelated: SectionDefinition = {
  type: "product-related",
  version: 1,
  category: "products",
  templates: ["product"],
  maxPerPage: 1,
  resourceType: "product",
  fields: [{ key: "title", type: "text", translatable: true, default: "" }],
  // NEVER reorder — the first entry is what stored documents render.
  variants: [
    { key: "classic", name: "Classic", Render: renderWith("classic") },
    {
      key: "electronics",
      name: "Electronics",
      Render: renderWith("electronics"),
    },
  ],
  Render: renderWith("classic"),
  Skeleton: () => (
    <div className="container mx-auto mt-2 px-4 py-2">
      <RelatedProductsSkeleton />
    </div>
  ),
};
