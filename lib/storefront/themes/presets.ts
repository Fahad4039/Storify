import { getDefaultProductTemplateSections } from "@/lib/storefront/pages/default-templates";
import { VARIANT_FIELD_KEY } from "@/lib/storefront/sections/types";
import type { SectionInstance } from "@/lib/storefront/sections/types";

/**
 * Per-theme starter layouts — the design a theme delivers when it is
 * activated. Ids are deterministic so a re-seed is idempotent, and settings
 * are partial: the write normalizer fills every remaining field from the
 * section schema.
 *
 * A preset describes SHAPE and DESIGN only — which sections, in what order,
 * and which `variant` each one wears. The slots that carry content are left
 * unset here and bound to the merchant's own catalogue at activation by
 * `preset-content.ts`; a preset cannot know a store's collections, and a
 * shelf that arrives unbound renders nothing at all.
 */

function instance(
  theme: string,
  n: number,
  type: string,
  settings: Record<string, unknown> = {},
  blocks?: { type: string; settings?: Record<string, unknown> }[],
): SectionInstance {
  return {
    id: `preset-${theme}-${n}`,
    type,
    version: 1,
    visible: true,
    settings,
    ...(blocks
      ? {
          blocks: blocks.map((block, index) => ({
            id: `preset-${theme}-${n}-${index + 1}`,
            type: block.type,
            visible: true,
            settings: block.settings ?? {},
          })),
        }
      : {}),
  };
}

/**
 * Essential's own layout — the balanced general-retail home.
 *
 * Reproduced from what Essential stores actually published, not from a
 * mockup: same ten sections in the same order, same headings, same limits.
 * A starter that quietly drops sections a merchant had (the sponsored rail,
 * the articles grid, the Instagram row) reads to them as data loss, whether
 * or not the old version is still recoverable.
 *
 * Essential MUST carry a starter like every other theme. Without one,
 * activating it changes nothing but an id: the storefront keeps rendering
 * whatever the previous theme published, while the Themes page says
 * "Essential — Active". A theme you cannot switch back TO is not a theme.
 */

export const MARKETPLACE_HOME_PRESET: SectionInstance[] = [
  // Artwork under /public/templates/electronics ships with the product
  // (exported from the approved design), so the starter arrives dressed —
  // the binder fills only what a slot leaves empty.
  instance(
    "electronics",
    1,
    "slideshow",
    {
      layout: "showcase",
      showCategoryRail: true,
      height: "banner",
      transition: "slide",
      sideCardOneImage: "/templates/electronics/side-card-1.png",
      sideCardOneHeading: "Latest Smartphones",
      sideCardOneCta: "Shop Now",
      sideCardOneLink: "/products",
      sideCardTwoImage: "/templates/electronics/side-card-2.png",
      sideCardTwoHeading: "Smart Watches",
      sideCardTwoCta: "Shop Now",
      sideCardTwoLink: "/products",
    },
    [
      {
        type: "slide",
        settings: {
          // The artwork is the product cutout ONLY — the design's headline
          // and button are real, translatable elements over it, which is
          // also what lets a merchant retitle the slide.
          image: "/templates/electronics/hero-slide.png",
          backgroundColor: "#e3e5e8",
          alt: "Surface laptops",
          // The design breaks the headline after "on"; the slider honours
          // a newline in showcase layout, so the starter arrives set the
          // way it was drawn.
          heading: "Go All in on\nBig Screen Action",
          ctaLabel: "Shop Now",
          link: "/products",
          position: "top-center",
        },
      },
    ],
  ),
  // With no curated brand blocks the section auto-fills from the store's
  // Brands, running untitled under the hero as the design draws it.
  instance("electronics", 2, "brand-list", { variant: "strip" }),
  instance("electronics", 3, "category-list", {
    variant: "circles",
    title: "Shop by Categories",
    source: "featured",
    limit: 6,
  }),
  // The old "split" design, now stated as a grid: tall ends with two small
  // tiles over a wide one. Cells fill the grid's slots IN ORDER (a b c d e),
  // so the wide tile has to sit at index 3 — the slot it occupies — not last
  // as it did when the layout was hand-wired.
  instance(
    "electronics",
    4,
    "promotion-grid",
    { grid: "feature", width: "fixed", height: "half" },
    [
      {
        type: "cell",
        settings: {
          kind: "image",
          image: "/templates/electronics/tile-tall-1.png",
        },
      },
      {
        type: "cell",
        settings: {
          kind: "image",
          image: "/templates/electronics/tile-small-1.png",
          alt: "10% OFF!",
        },
      },
      {
        type: "cell",
        settings: {
          kind: "image",
          image: "/templates/electronics/tile-small-2.png",
          alt: "Nomad Tech Collection",
        },
      },
      {
        type: "cell",
        settings: {
          kind: "image",
          image: "/templates/electronics/tile-wide.png",
        },
      },
      {
        type: "cell",
        settings: {
          kind: "image",
          image: "/templates/electronics/tile-tall-2.png",
          alt: "15% OFF! Power Bank",
        },
      },
    ],
  ),
  instance(
    "electronics",
    5,
    "product-group",
    { variant: "centered", title: "Best Selling" },
    [
      { type: "tab", settings: { label: "Featured", source: "featured" } },
      { type: "tab", settings: { label: "New Arrivals", source: "latest" } },
      { type: "tab", settings: { label: "On Sale", source: "discounted" } },
    ],
  ),
  // The paid boost rail. Not in the approved mockup, but boost placement
  // DEPTHS are read from the published home's sponsored-rail — a default
  // template without one would zero the home ladder and make home boosts
  // unsellable out of the box. It renders as an ordinary product row (with
  // organic fill) until boosts run, and it is deletable, not locked.
  instance("electronics", 15, "sponsored-rail", { limit: 8 }),
  instance("electronics", 6, "countdown-offer", {
    variant: "deals-panel",
    subheading: "Today's Featured",
    heading: "Deals",
    ctaLabel: "View All Deals",
    link: "/products",
  }),
  // Three collection shelves ("Top Collections" in the design) — quiet
  // until the merchant binds each one to a collection.
  instance("electronics", 16, "heading", {
    title: "Top",
    accent: "Collections",
    align: "center",
    size: "large",
  }),
  instance("electronics", 7, "featured-collection"),
  instance("electronics", 8, "featured-collection"),
  instance("electronics", 9, "featured-collection"),
  // The flagship-product strip, dressed from the design.
  instance("electronics", 10, "promotion-banner", {
    image: "/templates/electronics/banner-macbook.png",
    heading: "MacBook Pro",
    subheading:
      "Market-specific assortments balancing contemporary styling, comfort, durability.",
    ctaLabel: "Shop Now",
    link: "/products",
  }),
  instance("electronics", 17, "heading", {
    title: "Find",
    accent: "Products",
    align: "center",
    size: "large",
  }),
  // Untitled on purpose: the heading above carries the title, the browser
  // brings the chips and filter row.
  instance("electronics", 11, "product-browser", {
    title: "",
    source: "all",
  }),
  instance("electronics", 12, "coupon-banner", {
    heading: "Get 20% off",
    subheading: "Use coupon code at checkout",
    ctaLabel: "Shop Now",
    link: "/products",
  }),
  instance("electronics", 13, "blog-posts", {
    title: "Top Articles",
    limit: 3,
    desktopColumns: 3,
  }),
  instance(
    "electronics",
    14,
    "image-gallery",
    { title: "From Our Instagram" },
    Array.from({ length: 5 }, () => ({ type: "image" })),
  ),
];

/**
 * Electronics' product page, to the approved design (Figma 675:5021): the
 * `electronics` buy-box design over the gallery arrangement the mockup
 * shows — one large image with the thumbnail row beneath it — followed by
 * the shared reviews/sponsored/related run and the closing promo banner.
 *
 * Reusing the default template's deterministic ids keeps a publish of an
 * unchanged layout a no-op for the activation guard. `product-sponsored`
 * stays even though the mockup omits it: `getSponsoredPlacementDepths`
 * zeroes the product-page depth when a published template has no visible
 * rail, so dropping it would quietly make product-page boosts unsellable.
 */
// product-main, product-specification and product-reviews are absent on
// purpose: they ship ONE design each (Figma 774:4992 / 829-2420) rather
// than stored variants.
const MARKETPLACE_PRODUCT_VARIANTS: Record<string, string> = {
  "product-related": "electronics",
};

export const MARKETPLACE_PRODUCT_PRESET: SectionInstance[] = (() => {
  const base = getDefaultProductTemplateSections("bottom").map((section) => {
    const design = MARKETPLACE_PRODUCT_VARIANTS[section.type];
    return design
      ? {
          ...section,
          settings: { ...section.settings, [VARIANT_FIELD_KEY]: design },
        }
      : section;
  });
  // The design runs spec BEFORE the reviews thread, and the spec table is a
  // section here rather than a tab inside product-main.
  const mainIndex = base.findIndex((s) => s.type === "product-main");
  return [
    ...base.slice(0, mainIndex + 1),
    {
      id: "product-specification",
      type: "product-specification",
      version: 1,
      visible: true,
      settings: { title: "" },
    },
    ...base.slice(mainIndex + 1),
    // Artwork is left empty on purpose — the binder fills it from the
    // store's own catalogue at activation, like every other promo slot.
    instance("electronics-product", 1, "promotion-banner", {
      fullWidth: false,
    }),
  ];
})();

/**
 * Classic's product page — the engine's own arrangement with the gallery
 * under the image, which is what the theme has always rendered.
 *
 * It exists for the same reason the plain chrome presets do: a surface ANY
 * theme designs, EVERY theme has to state, or switching away from the one
 * that designed it leaves its layout behind. Electronics publishes a GRID
 * gallery on activation; without this, going back to Classic changed the id
 * and the home page while the product page stayed Electronics' forever.
 * `tests/section-variants.test.ts` pins the parity.
 */

export const MARKETPLACE_GROUP_PRESETS = {
  header: [
    instance("electronics-header", 1, "announcement-bar", {
      text: "Free shipping on orders over $50",
    }),
    instance("electronics-header", 2, "header-bar", {}),
  ],
  footer: [instance("electronics-footer", 1, "footer-bar", {})],
};

/**
 * Fashion — the apparel home, to the design top-to-bottom: the
 * campaign hero, the four department tiles with their names on the picture,
 * the tabbed Best Selling shelf, the five-tile magazine grid, two collection
 * rows (a feature panel beside three pieces), the deals panel, the Get the
 * Look outfit with Add All to Cart, the Looks row, and the journal.
 *
 * Every section here either carries its own copy or is one the activation
 * binder fills from the merchant's catalogue (`preset-binding.ts`) — nothing
 * arrives as a blank frame. The hero and the magazine grid are authored in
 * the grid/cell shape the current sections use, so their v1 migration is a
 * pass-through rather than a reshape. The Looks row is automatic: it lists
 * whatever the merchant marks as a Look, and stays quiet until they do.
 */
