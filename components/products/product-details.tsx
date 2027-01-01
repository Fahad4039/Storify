import { Fragment, Suspense, type CSSProperties, type ReactNode } from "react";
import { getTranslations } from "next-intl/server";
import { messageTemplate } from "@/lib/i18n/message-template";
import {
  ChevronDown,
  ChevronRight,
  Home,
  Plus,
  Star,
  Store,
} from "lucide-react";
import Link from "@/components/language/link";
import { AppImage } from "@/components/ui/app-image";
import { ElectronicsSectionHeading } from "@/components/store/sections/themes/electronics-section-heading";
import { AutoMarqueeLine } from "@/components/products/auto-marquee-line";
import { VendorExternalChannels } from "@/components/chat/vendor-external-channels";
import { type Locale } from "@/config/i18n.config";
import {
  vendorInstagramUrl,
  vendorMessengerUrl,
  vendorTelegramUrl,
  vendorWhatsAppUrl,
} from "@/lib/notifications/vendor-messaging";
import type { ProductFulfillmentNotes } from "@/lib/products/fulfillment-notes";
import {
  productInfoSectionKind,
  toPurchaseProduct,
  type ProductPageProduct,
} from "@/lib/products/purchase-product";
import {
  DEFAULT_PRODUCT_DETAIL_GROUPS,
  visibleProductDetailGroups,
  type ProductDetailRow,
  type ProductDetailRowItem,
} from "@/lib/storefront/sections/product-detail-rows";
import type { ProductDetailConfig } from "@/lib/storefront/sections/product-detail-style";
import { typographyCss } from "@/lib/storefront/sections/product-detail-css";
import { buildStorefrontUrl } from "@/lib/storefront/storefront-metadata";
import { getStorefrontSettings } from "@/lib/storefront/storefront-settings";
import { cn } from "@/lib/utils";
import { ProductIsland, ProductPurchaseProvider } from "./product-details-lazy";
import { ProductDetailsSkeleton } from "./product-details-skeleton";
import { ProductShareRow } from "./product-share-row";
import { HeaderBreadcrumbSync, type HeaderBreadcrumbItem } from "@/components/store/header-breadcrumb-bridge";

/* The buy box's Description row is a summary, not the whole
   article — the full rich text still renders in the page's Description
   section below. Merchants who wrote a short description get theirs
   verbatim; otherwise we trim the long copy down to its opening sentences. */
const DESCRIPTION_SUMMARY_MAX_CHARS = 240;

function getDescriptionSummary(product: ProductPageProduct) {
  const short = product.shortDescription?.trim();
  if (short) return short;

  const plain = (product.description || "")
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/\s+/g, " ")
    .trim();
  if (plain.length <= DESCRIPTION_SUMMARY_MAX_CHARS) return plain;

  // Cut on the last whole word so the ellipsis never lands mid-word.
  const clipped = plain.slice(0, DESCRIPTION_SUMMARY_MAX_CHARS);
  const lastSpace = clipped.lastIndexOf(" ");
  return `${(lastSpace > 0 ? clipped.slice(0, lastSpace) : clipped).replace(/[,;:.\s]+$/, "")}…`;
}

interface ProductDetailsProps {
  product: ProductPageProduct;
  locale: Locale;
  /**
   * What the "Delivery info" row may promise: the delivery window checkout
   * would quote and the return terms in force, resolved on the server from
   * the store's settings (lib/products/product-fulfillment-notes.ts). Absent
   * or empty, the row draws nothing — never the old placeholder copy.
   */
  fulfillment?: ProductFulfillmentNotes | null;
  /**
   * Whether the product — and each variant, by id — is final sale, resolved on
   * the server with the store's final-sale collections (lib/returns/final-sale.ts).
   * A final-sale choice replaces the return terms in the "Delivery info" row.
   */
  finalSale?: { product: boolean; variants: Record<string, boolean> } | null;
  /**
   * The store shows its payment protection on product pages (Checkout →
   * Trust & reassurance): a line of the "Delivery info" row, which then has
   * something to say on every product.
   */
  protectionRow?: boolean;
  /**
   * The product template's `galleryLayout` setting (product-main section).
   * "full", "carousel" and "vertical" also change the page arrangement:
   * "full" and "carousel" stack the gallery above the buy box at every
   * width (the carousel needs the page width to show several slides at
   * once); "vertical" keeps the two
   * columns but makes the BUY BOX the sticky side while the media list
   * scrolls.
   */
  galleryLayout?: "bottom" | "left" | "grid" | "carousel" | "vertical" | "full";
  /**
   * The Minimal design's row arrangement: visible row keys per group, a
   * hairline between groups. Resolved by the section definition from the
   * stored `rows` setting.
   */
  rowGroups?: ProductDetailRowItem[][];
  /**
   * The Minimal design's Visibility + Style knobs, resolved by the section
   * definition from the stored `detailStyle` setting.
   */
  detail: ProductDetailConfig;
  /**
   * The template also renders the standalone `product-specification`
   * section (the Electronics preset does), so the inline spec block here
   * stands down — two spec tables on one page is the bug this prevents.
   */
  standaloneSpecs: boolean;
  /**
   * Which sections the tab strip may send the shopper to, besides the
   * description. A section the page does not draw gets no tab, and without
   * a reviews section the rating's review count stops linking to one.
   */
  sectionTargets: { specifications: boolean; reviews: boolean };
  /** The store runs as a marketplace, so third-party sellers are named. */
  isMultiVendor: boolean;
}

/**
 * The product page's main section: gallery, buy box, description.
 *
 * Drawn on the server. What does not change while the shopper is on the page
 * — the breadcrumb, the title, the rating, the seller, the summary, the
 * description and the specification table, the whole arrangement — is plain
 * markup that ships no code. The controls that answer to the shopper (the
 * variant picker and everything it moves: the gallery, the price and stock,
 * the cart buttons, the details list, the pinned tab strip) are client
 * islands sharing one purchase state (product-purchase.tsx), loaded as one
 * chunk through product-details-lazy.tsx.
 */
export async function ProductDetails({
  product,
  locale,
  fulfillment = null,
  finalSale = null,
  protectionRow = false,
  galleryLayout = "bottom",
  rowGroups,
  detail,
  standaloneSpecs,
  sectionTargets,
  isMultiVendor,
}: ProductDetailsProps) {
  const [t, { shareSettings }, shareUrl] = await Promise.all([
    getTranslations({ locale }),
    getStorefrontSettings(),
    buildStorefrontUrl(locale, `/products/${product.slug}`),
  ]);
  const tf = (
    key: string,
    fallback: string,
    values?: Record<string, string | number>,
  ) => {
    if (t.has(key)) {
      return t(key as never, values as never);
    }
    if (!values) return fallback;
    return fallback.replace(/\{(\w+)\}/g, (_, token) =>
      String(values[token] ?? `{${token}}`),
    );
  };
  /**
   * Same as `tf`, for templates whose {placeholders} are substituted by the
   * component that RECEIVES them rather than here: the placeholder survives to
   * the consumer instead of being resolved (or stripped) at this layer.
   */
  const traw = (key: string, fallback: string) =>
    messageTemplate(t, key, fallback);

  const directVendor =
    product.vendorId && product.vendorId.isDefault !== true
      ? product.vendorId
      : undefined;
  const messaging = directVendor?.messaging || product.platformMessaging;
  // "Sold by" attribution — only in a marketplace (multi-vendor on), and only
  // for third-party sellers: the default vendor IS the store itself and has no
  // public /vendors page to stand behind the link.
  const soldByVendor = isMultiVendor ? directVendor : undefined;

  const hasSpecifications =
    Array.isArray(product.attributes) && product.attributes.length > 0;
  const hasDescription = !!product.description?.trim();
  const descriptionSummary = getDescriptionSummary(product);
  const hasOptions =
    Array.isArray(product.options) && product.options.length > 0;
  const productInfoSectionKindValue = productInfoSectionKind(product);
  const productInfoSectionTitle = {
    sizeFit: tf("product.sizeAndFit", "Size & Fit"),
    technicalDetails: tf("product.technicalDetails", "Technical Details"),
    dimensionsDetails: tf("product.dimensionsDetails", "Dimensions & Details"),
    productInformation: tf("product.productInformation", "Product Information"),
    productDetails: tf("product.productDetails", "Product Details"),
  }[productInfoSectionKindValue];

  // "full" stacks everything in one column and renders the gallery in its
  // classic bottom arrangement; "carousel" stacks the same way, so its strip
  // runs the page width with the next slides in view instead of one slide
  // squeezed into a column; "vertical" flips which column is sticky — the
  // media list scrolls while the buy box holds.
  const isFullWidthLayout =
    galleryLayout === "full" || galleryLayout === "carousel";
  const isVerticalLayout = galleryLayout === "vertical";
  const galleryInternalLayout = galleryLayout === "full" ? "bottom" : galleryLayout;

  /* "Sold by {seller}" line, used by the Sold by row. The template is
     split around its placeholder so the seller name can carry emphasis and
     the link while translators keep control of word order. `cart.soldBy` is
     the phrase's existing home (the bag's per-seller group headers). */
  const renderSoldBy = () => {
    if (!soldByVendor) return null;
    const template = traw("cart.soldBy", "Sold by {seller}");
    const [beforeSeller, afterSeller = ""] = template.split("{seller}");
    return (
      <Link
        href={`/vendors/${encodeURIComponent(soldByVendor.slug)}`}
        className="group/vendor flex w-fit max-w-full items-center gap-2 text-sm text-muted-foreground"
      >
        {soldByVendor.logo ? (
          <span className="relative h-5 w-5 shrink-0 overflow-hidden rounded-full border border-border">
            <AppImage
              src={soldByVendor.logo}
              alt=""
              fill
              sizes="20px"
              className="object-cover"
            />
          </span>
        ) : (
          <Store className="h-4 w-4 shrink-0" aria-hidden />
        )}
        <span className="min-w-0 truncate">
          {beforeSeller}
          <span className="font-semibold text-foreground group-hover/vendor:underline">
            {soldByVendor.storeName}
          </span>
          {afterSeller}
        </span>
      </Link>
    );
  };

  /* Live chat plus the seller's click-to-chat channels, used by the Sold by
     and Chat rows. Live chat follows the server's rule — on unless switched
     off, so a seller with no saved messaging settings still gets the button —
     while the external channels need those settings to exist. */
  /** Whether `renderChatControls` draws anything at all. */
  const hasChatControls =
    messaging?.liveChatEnabled !== false ||
    Boolean(
      messaging &&
        (vendorWhatsAppUrl(messaging) ||
          vendorMessengerUrl(messaging) ||
          vendorTelegramUrl(messaging) ||
          vendorInstagramUrl(messaging)),
    );
  const renderChatControls = () => (
    <div className="hidden flex-wrap items-center gap-2 lg:flex">
      {messaging?.liveChatEnabled !== false ? (
        <ProductIsland
          island="chat"
          vendorId={directVendor?._id}
          vendorName={
            directVendor?.storeName || tf("chat.storeSupport", "Store support")
          }
          label={
            directVendor
              ? tf("chat.chatWithSeller", "Chat with Seller")
              : tf("chat.chatWithStore", "Chat with store")
          }
        />
      ) : null}
      {messaging ? (
        <VendorExternalChannels
          // raw(): the messages keep their {vendor}/{channel}/{product}
          // placeholders for VendorExternalChannels to substitute, since
          // only that component knows the values.
          chatOnLabel={traw(
            "chat.externalChannels.chatOn",
            "Chat with {vendor} on {channel}",
          )}
          whatsappProductMessage={traw(
            "chat.externalChannels.whatsappProductMessage",
            "Hello {vendor}, I have a question about {product}.",
          )}
          whatsappStoreMessage={traw(
            "chat.externalChannels.whatsappStoreMessage",
            "Hello {vendor}, I have a question about your store.",
          )}
          settings={messaging}
          vendorName={
            directVendor?.storeName || tf("chat.storeSupport", "Store support")
          }
          productName={product.name}
        />
      ) : null}
    </div>
  );

  // ── Minimal design rows (Figma 774:4992) ────────────────────────────────
  // Merchant-ordered rows from the section's "Order" setting. Groups come
  // from that setting; a hairline is drawn between some of them.
  const minimalGroups =
    rowGroups && rowGroups.length > 0
      ? rowGroups
      : visibleProductDetailGroups(DEFAULT_PRODUCT_DETAIL_GROUPS);
  const { visibility: vis, style: sty } = detail;
  const typo = sty.typography;
  /** The accordion "Open first" applies to: the first one in page order. */
  const minimalFirstAccordion = minimalGroups
    .flat()
    .find((item) => item.key === "description" || item.key === "details")
    ?.key;
  const pinColumn = sty.stickyColumn;
  const hasChatRow = minimalGroups.some((items) =>
    items.some((item) => item.key === "chat"),
  );
  /**
   * The gallery's bleeds. A max content width puts the page in a narrower
   * box than the one the inset measures, so the left bleed stands down there
   * rather than running to the wrong edge.
   */
  const bleedLeft = sty.galleryBleedLeft && !(sty.contentMaxWidth > 0);
  const bleedTop = sty.galleryBleedTop;

  /**
   * The Delivery info card has something to say for good when the store
   * promises a delivery window or return terms, or shows its payment
   * protection. Without any it speaks only for a pre-order — so for a product
   * that can be pre-ordered it is there exactly while the shopper's choice is
   * one.
   */
  const infoCardAlways = Boolean(
    fulfillment?.deliveryDays || fulfillment?.returns || protectionRow,
  );
  const infoCardForPreorder =
    !infoCardAlways &&
    Boolean(
      product.preorder?.enabled ||
        product.variants?.some((variant) => variant.preorder?.enabled),
    );

  /* Accordion rows per the Figma: hairline-separated, title with a plus on
     the end edge that turns into an X when open — no boxed chrome. Native
     <details> so open state needs no React state. */
  const minimalAccordion = (
    key: ProductDetailRow,
    title: string,
    content: ReactNode,
  ) => (
    <details
      className="group/acc py-2 first:pt-0 last:pb-0 lg:py-3.5"
      // Initial state only: the shopper's own toggles stay theirs.
      open={minimalFirstAccordion === key && vis.accordionOpenFirst}
    >
      <summary
        className="flex cursor-pointer list-none items-center justify-between gap-3 text-[15px] font-medium text-foreground [&::-webkit-details-marker]:hidden"
        style={typographyCss(typo.accordion)}
      >
        {title}
        {sty.accordionIcon === "chevron" ? (
          <ChevronDown
            className="h-[18px] w-[18px] shrink-0 transition-transform duration-200 group-open/acc:rotate-180"
            aria-hidden
          />
        ) : (
          <Plus
            className="h-[18px] w-[18px] shrink-0 transition-transform duration-200 group-open/acc:rotate-45"
            aria-hidden
          />
        )}
      </summary>
      <div className="pt-2 lg:pt-3">{content}</div>
    </details>
  );

  const renderMinimalRow = (item: ProductDetailRowItem): ReactNode => {
    const row: ProductDetailRow = item.key;
    switch (row) {
      case "breadcrumb": {
        const headerTrail: HeaderBreadcrumbItem[] = [
          { label: t("common.home"), href: "/" },
          ...(product.category
            ? [
                {
                  label: product.category.name,
                  href: `/categories/${product.category.slug}`,
                },
              ]
            : []),
          ...(product.brand?.name
            ? [
                {
                  label: product.brand.name,
                  href: `/brands/${encodeURIComponent(product.brand.slug)}`,
                },
              ]
            : []),
          { label: product.name },
        ];
        const productHeaderContext = {
          categoryName: product.category?.name,
          categorySlug: product.category?.slug,
          categoryLogo: product.category?.image || undefined,
          brandName: product.brand?.name,
          brandSlug: product.brand?.slug,
          brandLogo: product.brand?.logo || undefined,
          vendorName: soldByVendor?.storeName,
          vendorSlug: soldByVendor?.slug,
          vendorLogo: soldByVendor?.logo || undefined,
        };
        return (
          <>
            <HeaderBreadcrumbSync
              trail={headerTrail}
              productContext={productHeaderContext}
            />
            <nav
              aria-label={tf("common.breadcrumb", "Breadcrumb")}
              className="hidden lg:flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground"
              style={typographyCss(typo.category)}
            >
            <Link
              href="/"
              aria-label={t("common.home")}
              // A 14px icon is the whole link. The pseudo-element takes the
              // reach to ~30x22 without moving anything; it stops there
              // rather than at 44 because the breadcrumb's own items sit
              // 6px apart and overlapping hit areas mis-fire.
              className="relative transition-colors before:absolute before:-inset-x-1 before:-inset-y-2 before:content-[''] hover:text-foreground"
            >
              <Home className="h-3.5 w-3.5" />
            </Link>
            {product.category ? (
              <>
                <ChevronRight className="h-3 w-3 opacity-60" aria-hidden />
                <Link
                  href={`/categories/${product.category.slug}`}
                  className="transition-colors hover:text-foreground"
                >
                  {product.category.name}
                </Link>
              </>
            ) : null}
            {product.brand?.name ? (
              <>
                <ChevronRight className="h-3 w-3 opacity-60" aria-hidden />
                <Link
                  href={`/brands/${encodeURIComponent(product.brand.slug)}`}
                  className="transition-colors hover:text-foreground"
                >
                  {product.brand.name}
                </Link>
              </>
            ) : null}
            </nav>
          </>
        );
      }
      case "brand":
        // Only the brand logo is shown here — never the brand name. When the
        // brand has no logo the row still reserves its height so the blocks
        // below it do not shift.
        if (!product.brand?.name) return null;
        return product.brand.logo ? (
          <Link
            href={`/brands/${encodeURIComponent(product.brand.slug)}`}
            className="hidden lg:flex w-fit items-center hover:opacity-80"
            style={{ height: sty.brandLogoHeight }}
            aria-label={product.brand.name}
          >
            <span
              className="relative shrink-0"
              style={{
                height: sty.brandLogoHeight,
                width: sty.brandLogoMaxWidth,
              }}
            >
              <AppImage
                src={product.brand.logo}
                alt={product.brand.name}
                fill
                sizes="224px"
                className="object-contain object-left"
              />
            </span>
          </Link>
        ) : (
          <div className="hidden lg:block" style={{ height: sty.brandLogoHeight }} aria-hidden />
        );
      case "title":
        return (
          <h1
            className="w-full text-center text-lg font-bold leading-snug tracking-tight text-foreground sm:text-xl md:text-2xl lg:text-left"
            style={typographyCss(typo.product)}
          >
            <AutoMarqueeLine pauseSeconds={5} speedPxPerSec={32} centerWhenFits>
              {product.name}
            </AutoMarqueeLine>
          </h1>
        );
      case "vendor": {
        // A marketplace shopper reaches the seller from its name, so the
        // "Sold by" row — on in every arrangement — carries the chat
        // controls. The name shows only for a third-party seller in
        // multi-vendor mode; the store's own products keep the row with the
        // name's side left empty, so their chat (to the store) sits in the
        // same place. A store that placed the `chat` row itself keeps them
        // there instead of showing them twice.
        const soldBy = renderSoldBy();
        const chat =
          !hasChatRow && (soldBy || hasChatControls)
            ? renderChatControls()
            : null;
        return chat ? (
          <div
            className={cn(
              "flex flex-wrap items-center gap-x-4 gap-y-2",
              soldBy ? "justify-between" : "justify-end",
            )}
          >
            <div className="hidden lg:block">{soldBy}</div>
            {chat}
          </div>
        ) : soldBy ? (
          <div className="hidden lg:block">{soldBy}</div>
        ) : null;
      }
      case "rating": {
        const starStyle = sty.ratingColor
          ? { color: sty.ratingColor, fill: sty.ratingColor }
          : undefined;
        return (
          <div className="hidden flex-wrap items-center gap-2 lg:flex">
            {vis.ratingMinimized ? (
              <span className="flex items-center gap-1.5">
                <Star
                  className="h-4 w-4 fill-current text-(--store-rating,#a86500)"
                  style={starStyle}
                />
                <span className="text-sm font-semibold text-foreground">
                  {product.rating.toFixed(1)}
                </span>
              </span>
            ) : (
              <div className="flex items-center">
                {Array.from({ length: 5 }).map((_, index) => (
                  <Star
                    key={`minimal-rating-star-${index}`}
                    className={cn(
                      "h-4 w-4",
                      index < Math.round(product.rating)
                        ? "fill-current text-(--store-rating,#a86500)"
                        : "fill-muted-foreground text-muted-foreground opacity-30",
                    )}
                    style={
                      index < Math.round(product.rating) ? starStyle : undefined
                    }
                  />
                ))}
              </div>
            )}
            {vis.ratingCount ? (
              sectionTargets.reviews ? (
                <Link
                  href="#reviews"
                  className="relative text-xs font-medium text-store-link before:absolute before:-inset-x-1 before:-inset-y-2 before:content-[''] hover:text-foreground"
                >
                  ({product.reviewCount})
                </Link>
              ) : (
                <span className="text-xs font-medium text-muted-foreground">
                  ({product.reviewCount})
                </span>
              )
            ) : null}
          </div>
        );
      }
      case "price":
        return <ProductIsland island="price" />;
      case "variants":
        return hasOptions ? <ProductIsland island="variants" /> : null;
      case "quantity-cart":
        return <ProductIsland island="cart" />;
      case "description":
      case "details":
        // Consolidated into the horizontal Description / Reviews / Overview / Product Details tab bar below.
        return null;
      case "info-card":
        return infoCardAlways || infoCardForPreorder ? (
          <ProductIsland island="infoCard" />
        ) : null;
      case "share":
        // Bottom share row removed from product page; header third-box share button remains.
        return null;
      case "chat":
        return renderChatControls();
      // Layout rows: space or a rule, with the settings the Order editor set
      // on this one instance (parseProductDetailGroups clamps them).
      case "gap":
        return <div aria-hidden style={{ height: item.size ?? 24 }} />;
      case "divider":
        return null;
      default:
        return null;
    }
  };

  /* A row can render nothing for a given product — `variants` on a product
     with no options is the everyday case. Its group wrapper still carried the
     hairline and the half-gap padding, so those products showed an empty
     bordered strip between the price and the cart row. Render the rows first
     and drop any group that came back with nothing in it, so the hairline and
     the gap leave together.

     The one row whose presence the shopper decides is a pre-order-only
     Delivery info card; a group holding nothing else is handed to the card
     itself, which draws the group's frame only while it has something to
     show. So the first group's missing top padding, the last group's missing
     bottom padding and the hairline "between" groups are CSS structure
     (first/last child) rather than indexes counted here — they have to hold
     for whichever groups are actually in the page. */
  const minimalRenderedGroups = minimalGroups
    .map((items) => ({
      keys: items.map((item) => item.key),
      // Keyed by the row's id: a gap or a line can appear more than once.
      rows: items
        .map((item) => ({
          key: item.id,
          row: item.key,
          node: renderMinimalRow(item),
        }))
        .filter((entry) => entry.node != null),
    }))
    .filter((group) => group.rows.length > 0);

  const productForClient = toPurchaseProduct(product);

  // The skeleton while the controls' chunk loads — see product-details-lazy.tsx.
  return (
    <Suspense fallback={<ProductDetailsSkeleton />}>
      <ProductPurchaseProvider
        product={productForClient}
        locale={locale}
        fulfillment={fulfillment}
        finalSale={finalSale}
        detail={detail}
      >
        <div
          data-product-page="true"
          className={cn(
            "space-y-6 lg:space-y-14",
            sty.contentMaxWidth > 0 && "mx-auto w-full",
          )}
          style={{
            overflowX: "clip",
            ...(sty.contentMaxWidth > 0 ? { maxWidth: sty.contentMaxWidth } : {}),
          }}
        >
          <div
            className={cn(
              "grid grid-cols-1 gap-2",
              // The split used to wait for xl (1280): a 13" laptop at default
              // zoom never reached it, so 1024 rendered the phone layout — a
              // 992px-wide gallery with the price a full screen below it.
              // The gallery's share of the row is the merchant's; the buy box
              // takes what is left.
              !isFullWidthLayout &&
                "lg:grid-cols-[minmax(0,var(--pdp-gallery-w,50%))_minmax(0,1fr)] lg:gap-10 xl:gap-12",
            )}
            style={
              !isFullWidthLayout
                ? ({ "--pdp-gallery-w": `${sty.galleryWidth}%` } as CSSProperties)
                : undefined
            }
          >
            {/* Sticky offset tracks the real header height (--storefront-header-height,
                published by store-header) instead of a hardcoded value that pushed the
                gallery below the buy box at scroll 0. Pinned from lg, where the
                two-column layout starts. */}
            <div
              className={cn(
                !isFullWidthLayout &&
                  !isVerticalLayout &&
                  pinColumn &&
                  (bleedTop
                    ? // Flush under the header while it scrolls, too.
                      "lg:sticky lg:top-[var(--storefront-header-height,4rem)] lg:self-start"
                    : "lg:sticky lg:top-[calc(var(--storefront-header-height,4rem)+1.5rem)] lg:self-start"),
                // Stacked, the gallery runs edge to edge; beside the buy box it
                // runs out to the left edge only. Negative margins on a stretched
                // grid item widen it by exactly the inset.
                bleedLeft &&
                  (isFullWidthLayout
                    ? "-mx-[var(--store-content-inset,1rem)]"
                    : "-mx-[var(--store-content-inset,1rem)] lg:mr-0"),
                // Larger top hero banner presence with minimal dead gap above gallery
                bleedTop ? "-mt-3 lg:-mt-5" : "mt-0 lg:mt-0",
              )}
            >
              <ProductIsland island="gallery" layout={galleryInternalLayout} />
            </div>

            <div
              className={cn(
                // Same cap the gallery carries (GALLERY_STACK_CLASS) so the two
                // read as one centred column while stacked, instead of a label
                // pinned left and its values flung 400px away at the right edge.
                !isFullWidthLayout && "mx-auto w-full max-w-xl lg:max-w-none",
                isVerticalLayout &&
                  pinColumn &&
                  "lg:sticky lg:top-[calc(var(--storefront-header-height,4rem)+1.5rem)] lg:self-start",
              )}
            >
              {/* ── Minimal buy box (Figma 774:4992) ──────────────────────────
                Merchant-ordered rows from the section's "Order" setting.
                Hairlines are not between every pair of groups: per the Figma
                they sit ON TOP of the variants block, the cart row, and each
                accordion row — the heading, price, and info-card runs separate
                by whitespace alone. */}
              <div
                style={
                  { "--pdp-group-pad": `${sty.groupGap / 2}px` } as CSSProperties
                }
              >
                {minimalRenderedGroups.map(({ keys, rows }, groupIndex) => {
                  // A group of nothing but accordions renders as one hairline
                  // list (the Figma's Description / Technical Details run)
                  // instead of gap-spaced rows.
                  const accordionsOnly = keys.every(
                    (key) => key === "description" || key === "details",
                  );
                  const desktopOnlyVariants =
                    keys.length === 1 && keys[0] === "variants";
                  const groupClassName = cn(
                    desktopOnlyVariants
                      ? "hidden xl:flex flex-col py-(--pdp-group-pad) first:pt-0 last:pb-0"
                      : "flex flex-col py-0.5 lg:py-(--pdp-group-pad) first:pt-0 last:pb-0",
                    (accordionsOnly ||
                      keys[0] === "variants" ||
                      keys[0] === "quantity-cart") &&
                      "border-0",
                  );
                  const isTitleOrPriceGroup =
                    keys.includes("title") || keys.includes("price");
                  const groupStyle = {
                    rowGap: accordionsOnly
                      ? 0
                      : isTitleOrPriceGroup
                        ? 6
                        : Math.max(10, Math.min(sty.itemGap, 14)),
                  };
                  if (
                    infoCardForPreorder &&
                    rows.length === 1 &&
                    rows[0].row === "info-card"
                  ) {
                    return (
                      <ProductIsland
                        key={`minimal-group-${groupIndex}`}
                        island="infoCard"
                        group={{ className: groupClassName, style: groupStyle }}
                      />
                    );
                  }
                  return (
                    <div
                      key={`minimal-group-${groupIndex}`}
                      className={groupClassName}
                      style={groupStyle}
                    >
                      {accordionsOnly ? (
                        <div
                          className="space-y-2"
                          // The hairline colour, scoped to this list.
                          style={
                            sty.accordionDivider
                              ? ({
                                  "--border": sty.accordionDivider,
                                } as CSSProperties)
                              : undefined
                          }
                        >
                          {rows.map(({ key, node }) => (
                            <Fragment key={key}>{node}</Fragment>
                          ))}
                        </div>
                      ) : (
                        rows.map(({ key, node }) => (
                          <Fragment key={key}>{node}</Fragment>
                        ))
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          <section className="pb-2 pt-1 lg:py-4">
            {vis.sectionTabs ? (
              <ProductIsland island="tabs" sectionTargets={sectionTargets} />
            ) : null}

            <div className="max-w-4xl space-y-8 text-sm leading-7 text-muted-foreground">
              {/* Tab 1 (Default): Description */}
              <div data-section="description" className="scroll-mt-24">
                {!vis.sectionTabs ? (
                  <ElectronicsSectionHeading
                    title={tf("product.description", "Description")}
                    className="mb-5 text-left text-xl sm:text-2xl"
                  />
                ) : null}
                {hasDescription ? (
                  <div className="relative">
                    <div
                      className="rich-text-content storify-description-scroll max-w-none overflow-x-auto text-muted-foreground [&_img]:h-auto [&_img]:max-h-[640px] [&_img]:w-auto [&_img]:max-w-full [&_img]:rounded-2xl [&_img]:border-0 [&_img]:object-contain"
                      // Already sanitized by getStorefrontProductBySlug on the
                      // server — see lib/products/storefront-product-detail.ts.
                      dangerouslySetInnerHTML={{ __html: product.description }}
                    />
                  </div>
                ) : (
                  <p>{tf("product.noDescription", "No description available.")}</p>
                )}
              </div>

              {/* Tab 3: Overview */}
              <div data-section="overview" className="hidden scroll-mt-24">
                {!vis.sectionTabs ? (
                  <ElectronicsSectionHeading
                    title={tf("product.overview", "Overview")}
                    className="mb-5 text-left text-xl sm:text-2xl"
                  />
                ) : null}
                {(() => {
                  const rawProduct = product as unknown as Record<string, unknown>;
                  const rawVendor = product.vendorId as unknown as
                    | (Record<string, unknown> & {
                        storeName?: string;
                        slug?: string;
                        logo?: string;
                        isDefault?: boolean;
                        verified?: boolean;
                        status?: string;
                        rating?: { average?: number; count?: number };
                      })
                    | undefined;
                  const sellerName =
                    rawVendor?.storeName ||
                    tf("product.officialStore", "Official Store");
                  const sellerSlug =
                    rawVendor && rawVendor.isDefault !== true ? rawVendor.slug : undefined;
                  const sellerStatusLabel = rawVendor?.verified
                    ? "Verified Seller"
                    : rawVendor?.isDefault === true
                      ? "Official Store"
                      : rawVendor?.status === "active"
                        ? "Active Seller"
                        : "Store Seller";
                  const publishedAtRaw =
                    typeof rawProduct.createdAt === "string"
                      ? rawProduct.createdAt
                      : undefined;
                  let publishedFormatted: string | null = null;
                  if (publishedAtRaw) {
                    const parsedDate = new Date(publishedAtRaw);
                    if (!Number.isNaN(parsedDate.getTime())) {
                      publishedFormatted = new Intl.DateTimeFormat(locale || "en-US", {
                        dateStyle: "medium",
                        timeStyle: "short",
                      }).format(parsedDate);
                    }
                  }
                  const rawMatches = Number(rawProduct.overviewMatchesCount ?? 0);
                  const matchesCount = Number.isFinite(rawMatches) && rawMatches > 0 ? rawMatches : 0;
                  const isDigitalProduct =
                    rawProduct.productFormat === "digital" ||
                    (Array.isArray(rawProduct.digitalAssets) && rawProduct.digitalAssets.length > 0);
                  const categoryObj = product.category;
                  const brandObj = product.brand;
                  const viewAllHref = categoryObj?.slug
                    ? `/products?category=${encodeURIComponent(categoryObj.slug)}`
                    : brandObj?.slug
                      ? `/products?brand=${encodeURIComponent(brandObj.slug)}`
                      : "/products";
                  const totalStock = Number(product.stock ?? 0);
                  const availabilityLabel =
                    product.preorder?.enabled
                      ? "Pre-order"
                      : totalStock > 0 || product.inventory?.tracked === false
                        ? "In Stock"
                        : "Out of Stock";

                  return (
                    <div className="rounded-2xl border border-border/60 bg-transparent p-4 sm:p-5 dark:border-white/15">
                      {/* Seller identity, real status & publish date/time */}
                      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/50 pb-3.5 dark:border-white/10">
                        <div className="flex min-w-0 items-center gap-3">
                          {rawVendor?.logo ? (
                            <span className="relative h-10 w-10 shrink-0 overflow-hidden rounded-full border border-border/70 bg-transparent">
                              <AppImage
                                src={rawVendor.logo}
                                alt={sellerName}
                                fill
                                sizes="40px"
                                className="object-cover"
                              />
                            </span>
                          ) : (
                            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-border/70 bg-transparent text-foreground">
                              <Store className="h-4.5 w-4.5" aria-hidden />
                            </span>
                          )}
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              {sellerSlug ? (
                                <Link
                                  href={`/vendors/${encodeURIComponent(sellerSlug)}`}
                                  className="truncate text-sm font-semibold text-foreground hover:underline"
                                >
                                  {sellerName}
                                </Link>
                              ) : (
                                <span className="truncate text-sm font-semibold text-foreground">
                                  {sellerName}
                                </span>
                              )}
                              <span className="inline-flex items-center rounded-full border border-emerald-500/35 bg-emerald-500/10 px-2 py-0.5 text-[10.5px] font-semibold text-emerald-700 dark:text-emerald-300">
                                {sellerStatusLabel}
                              </span>
                            </div>
                            {publishedFormatted ? (
                              <p className="mt-0.5 text-xs text-muted-foreground">
                                Listed publicly on {publishedFormatted}
                              </p>
                            ) : null}
                          </div>
                        </div>

                        {typeof product.rating?.average === "number" &&
                        Number(product.rating?.count ?? 0) > 0 ? (
                          <div className="inline-flex items-center gap-1.5 rounded-full border border-border/60 bg-transparent px-2.5 py-1 text-xs font-semibold text-foreground">
                            <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500" aria-hidden />
                            <span className="tabular-nums">{product.rating.average.toFixed(1)}</span>
                            <span className="text-muted-foreground tabular-nums">
                              ({product.rating.count})
                            </span>
                          </div>
                        ) : null}
                      </div>

                      {/* Overall product summary */}
                      <p className="mt-3.5 text-sm leading-relaxed text-foreground/90">
                        {descriptionSummary ||
                          tf("product.noDescription", "No description available.")}
                      </p>

                      {/* Real product overview attributes */}
                      <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                        {categoryObj?.name ? (
                          <div className="rounded-xl border border-border/50 bg-transparent px-3 py-2 dark:border-white/10">
                            <p className="text-[10.5px] font-medium uppercase tracking-wide text-muted-foreground">
                              Category
                            </p>
                            <p className="mt-0.5 truncate text-xs font-semibold text-foreground">
                              {categoryObj.name}
                            </p>
                          </div>
                        ) : null}
                        {brandObj?.name ? (
                          <div className="rounded-xl border border-border/50 bg-transparent px-3 py-2 dark:border-white/10">
                            <p className="text-[10.5px] font-medium uppercase tracking-wide text-muted-foreground">
                              Brand
                            </p>
                            <p className="mt-0.5 truncate text-xs font-semibold text-foreground">
                              {brandObj.name}
                            </p>
                          </div>
                        ) : null}
                        <div className="rounded-xl border border-border/50 bg-transparent px-3 py-2 dark:border-white/10">
                          <p className="text-[10.5px] font-medium uppercase tracking-wide text-muted-foreground">
                            Type
                          </p>
                          <p className="mt-0.5 truncate text-xs font-semibold text-foreground">
                            {isDigitalProduct ? "Digital Product" : "Physical Product"}
                          </p>
                        </div>
                        <div className="rounded-xl border border-border/50 bg-transparent px-3 py-2 dark:border-white/10">
                          <p className="text-[10.5px] font-medium uppercase tracking-wide text-muted-foreground">
                            Availability
                          </p>
                          <p className="mt-0.5 truncate text-xs font-semibold text-foreground">
                            {availabilityLabel}
                          </p>
                        </div>
                      </div>

                      {/* Footer: Real Matches count + Category/Brand + View all */}
                      <div className="mt-4 flex flex-wrap items-center justify-between gap-2.5 border-t border-border/50 pt-3.5 dark:border-white/10">
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span className="font-bold text-foreground tabular-nums">
                            {matchesCount > 0 ? `${matchesCount}+ Matches` : "Explore Collection"}
                          </span>
                          {categoryObj?.name ? (
                            <Link
                              href={`/products?category=${encodeURIComponent(categoryObj.slug)}`}
                              className="rounded-full border border-border/60 bg-transparent px-2.5 py-0.5 text-[11px] font-medium text-foreground transition hover:bg-muted/40"
                            >
                              {categoryObj.name}
                            </Link>
                          ) : null}
                          {brandObj?.name ? (
                            <Link
                              href={`/products?brand=${encodeURIComponent(brandObj.slug)}`}
                              className="rounded-full border border-border/60 bg-transparent px-2.5 py-0.5 text-[11px] font-medium text-foreground transition hover:bg-muted/40"
                            >
                              {brandObj.name}
                            </Link>
                          ) : null}
                        </div>

                        <Link
                          href={viewAllHref}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-foreground transition hover:opacity-75"
                        >
                          <span>View all</span>
                          <ChevronRight className="h-3.5 w-3.5" aria-hidden />
                        </Link>
                      </div>
                    </div>
                  );
                })()}
              </div>

              {/* Tab 4: Product Details (+ inline specifications if not standalone) */}
              <div data-section="product-details" className="hidden space-y-6 scroll-mt-24">
                <div>
                  {!vis.sectionTabs ? (
                    <ElectronicsSectionHeading
                      title={productInfoSectionTitle}
                      className="mb-5 text-left text-xl sm:text-2xl"
                    />
                  ) : null}
                  <ProductIsland
                    island="details"
                    sectionKind={productInfoSectionKindValue}
                  />
                </div>

                {standaloneSpecs ? null : (
                  <div data-section="specifications" className="scroll-mt-24">
                    <ElectronicsSectionHeading
                      title={tf("product.specifications", "Specifications")}
                      className="mb-4 text-left text-lg sm:text-xl"
                    />
                    {hasSpecifications ? (
                      <div className="overflow-hidden rounded-2xl bg-foreground/[0.03]">
                        <table className="w-full text-sm">
                          <tbody>
                            {product.attributes.map((attr, index) => (
                              <tr key={`${attr.name}-${index}`}>
                                <th
                                  scope="row"
                                  className="w-1/3 bg-muted/30 px-4 py-3 text-left align-top font-medium text-foreground"
                                >
                                  {attr.name}
                                </th>
                                <td className="px-4 py-3 align-top text-foreground/90">
                                  {attr.value}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    ) : (
                      <p>
                        {tf(
                          "product.noSpecifications",
                          "No specifications available for this product.",
                        )}
                      </p>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Product tags intentionally hidden on product detail page (v3.3.12) */}
          </section>
        </div>
      </ProductPurchaseProvider>
    </Suspense>
  );
}
