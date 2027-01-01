"use client";

/**
 * Electronics' take on the `cart-main` contract: the "View Cart" spec-table
 * design — column headers over the lines, a carded order summary with the
 * delivery strip, gradient-free token CTAs. Same brain as Classic's bag
 * (`useCartPageState`), different skin; every state the Classic cart serves
 * (per-seller grouping, pre-order, low stock, coupon, deferred tax and
 * shipping) renders here too, so switching theme loses nothing.
 */

import { useRef, useState } from "react";
import { motion, useDragControls } from "motion/react";
import { InfoTip } from "@/components/ui/info-tip";
import { useStoreDefaultLocale } from "@/hooks/use-locale-navigation";
import Link from "@/components/language/link";
import type { CartItem } from "@/types";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { AppImage } from "@/components/ui/app-image";
import { CouponInput } from "@/components/checkout/coupon-input";
import { FreeShippingProgress } from "@/components/cart/free-shipping-progress";
import { ServiceFeeNudge } from "@/components/cart/service-fee-nudge";
import { CartShippingEstimator } from "@/components/cart/cart-shipping-estimator";
import {
  TossOutConfirmDialog,
  type TossOutPendingItem,
} from "@/components/cart/toss-out-confirm-dialog";
import { EarnPointsNote } from "@/components/loyalty/earn-points-note";
import { StoreBreadcrumb } from "@/components/store/store-breadcrumb";
import { WishlistButton } from "@/components/products/wishlist-button";
import { formatVariantOptionLines } from "@/lib/cart/variant-options";
import {
  ArrowRight,
  Award,
  CalendarClock,
  Download,
  Clock3,
  Loader2,
  Lock,
  Minus,
  Plus,
  ShoppingBag,
  Store,
  Trash2,
  Truck,
} from "lucide-react";
import {
  formatPreorderDate,
  getPreorderPaymentLabel,
  useCartPageState,
  type CartLineMetadata,
} from "@/components/cart/use-cart-page-state";
import { AutoScrollText } from "@/components/ui/auto-scroll-text";
import { BadgeIcon } from "@/lib/products/badge-icons";
import { EmptyStateDiscoveryRows } from "@/components/store/empty-state-discovery-rows";
import type { Locale } from "@/config/i18n.config";

/**
 * One template string, used by the header row and every line, so the columns
 * can never drift apart: tile / name / price / qty / subtotal / toss-out.
 */
const LINE_GRID =
  "md:grid-cols-[112px_minmax(0,1fr)_108px_124px_116px]";

function SummaryRow({
  label,
  children,
}: {
  label: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="flex items-baseline justify-between gap-6 text-[14px] leading-5">
      <span className="text-muted-foreground">{label}</span>
      <span className="text-right text-foreground">{children}</span>
    </div>
  );
}

function QtyStepper({
  quantity,
  stock,
  rule,
  max,
  isUpdating,
  onChange,
}: {
  quantity: number;
  stock?: number | null;
  rule?: { min: number; increment: number; max: number | null };
  max?: number;
  isUpdating: boolean;
  onChange: (quantity: number) => void;
}) {
  const min = rule?.min ?? 1;
  const step = rule?.increment ?? 1;
  const atMax =
    (typeof max === "number" && quantity + step > max) ||
    (typeof stock === "number" && stock > 0 && quantity + step > stock) ||
    (typeof rule?.max === "number" && quantity + step > rule.max);

  return (
    <div className="inline-flex h-9 items-center overflow-hidden rounded-[9px] border border-input bg-background">
      <button
        type="button"
        aria-label="Decrease quantity"
        disabled={isUpdating || quantity <= min}
        onClick={() => onChange(Math.max(min, quantity - step))}
        className="grid h-full w-8 place-items-center text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:cursor-not-allowed disabled:opacity-40"
      >
        <Minus className="h-3.5 w-3.5" aria-hidden />
      </button>
      <span
        aria-live="polite"
        className="grid h-full min-w-[30px] place-items-center border-x border-input px-1 text-[13px] font-semibold tabular-nums text-foreground"
      >
        {isUpdating ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin text-muted-foreground" />
        ) : (
          quantity
        )}
      </span>
      <button
        type="button"
        aria-label="Increase quantity"
        disabled={isUpdating || atMax}
        onClick={() => onChange(quantity + step)}
        className="grid h-full w-8 place-items-center text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:cursor-not-allowed disabled:opacity-40"
      >
        <Plus className="h-3.5 w-3.5" aria-hidden />
      </button>
    </div>
  );
}


function ElectronicsCartDraggableRow({
  disabled,
  tossDir,
  onTossConfirm,
  lineGridClass,
  children,
}: {
  disabled: boolean;
  tossDir?: 1 | -1;
  onTossConfirm: (dir: 1 | -1) => void;
  lineGridClass: string;
  children: (startTitleDrag: (e: React.PointerEvent) => void) => React.ReactNode;
}) {
  const dragControls = useDragControls();
  const startTitleDrag = (e: React.PointerEvent) => {
    if (disabled) return;
    dragControls.start(e);
  };

  return (
    <div className="relative overflow-hidden rounded-2xl border border-border/75 bg-card/85 shadow-xs dark:border-white/12 dark:bg-zinc-900/80">
      {/* Revealed Toss-Out backdrop when swiping the title sideways */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 my-1 flex items-center justify-between rounded-2xl bg-destructive/10 px-6 text-xs font-bold text-destructive"
      >
        <span className="inline-flex items-center gap-1.5">
          <Trash2 className="h-4 w-4" />
          <span>Toss out</span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span>Toss out</span>
          <Trash2 className="h-4 w-4" />
        </span>
      </div>

      <motion.article
        drag={disabled ? false : "x"}
        dragControls={dragControls}
        dragListener={false}
        dragConstraints={{ left: -140, right: 140 }}
        dragElastic={0.22}
        dragSnapToOrigin={!tossDir}
        onDragEnd={(_, info) => {
          if (Math.abs(info.offset.x) >= 85 || Math.abs(info.velocity.x) >= 440) {
            onTossConfirm(info.offset.x >= 0 ? 1 : -1);
          }
        }}
        animate={
          tossDir
            ? {
                x: tossDir * 240,
                y: 64,
                rotate: tossDir * 14,
                opacity: 0,
                scale: 0.88,
              }
            : { x: 0, y: 0, rotate: 0, opacity: 1, scale: 1 }
        }
        transition={{ type: "spring", stiffness: 360, damping: 28 }}
        className={`relative z-10 grid grid-cols-[100px_minmax(0,1fr)] items-start gap-x-4 gap-y-3 rounded-2xl bg-card/95 p-3.5 md:items-center md:gap-x-0 md:px-4 md:py-4 ${lineGridClass}`}
      >
        {children(startTitleDrag)}
      </motion.article>
    </div>
  );
}

export function ElectronicsCart() {
  const storeDefault = useStoreDefaultLocale();
  const [tossingItems, setTossingItems] = useState<Record<string, 1 | -1>>({});
  const [pendingTossItem, setPendingTossItem] = useState<TossOutPendingItem | null>(null);
  const lastTossCancelAtRef = useRef(0);
  const {
    t,
    locale,
    items,
    isLoading,
    subtotal,
    hasShippableItems,
    sellerGroups,
    soldByLabel,
    showMixedCartNotice,
    orderConfig,
    updatingItems,
    handleUpdateQuantity,
    handleRemoveItem,
    handleCheckout,
    quantityBlocked,
    allFinalSale,
    quantityBlockedText,
    lineIssueText,
    lineFixText,
    isCouponOpen,
    setIsCouponOpen,
    appliedCoupon,
    setAppliedCoupon,
    appliedCouponForDisplay,
    taxRequested,
    setTaxRequested,
    isTaxConfigured,
    taxNotApplicableLabel,
    calculateTaxLabel,
    setEstimatedShipping,
    unitCount,
    deliveryEstimateText,
    setEstimatedDeliveryDays,
    summaryShippingCost,
    cartViewSignature,
    couponCartItems,
    currency,
    formatCartPrice,
    saleSavings,
    discount,
    tax,
    total,
    serviceFee,
  } = useCartPageState();

  const executeConfirmedToss = (target: TossOutPendingItem) => {
    const key = target.variantId ? `${target.productId}-${target.variantId}` : target.productId;
    setPendingTossItem(null);
    if (tossingItems[key]) return;
    const dir = target.direction ?? -1;
    setTossingItems((prev) => ({ ...prev, [key]: dir }));
    window.setTimeout(() => {
      void Promise.resolve(handleRemoveItem(target.productId, target.variantId)).finally(() => {
        setTossingItems((prev) => {
          const next = { ...prev };
          delete next[key];
          return next;
        });
      });
    }, 260);
  };

  if (isLoading) {
    return <ElectronicsCartSkeleton />;
  }

  const titleLabel = t.has("cart.viewCartTitle")
    ? t("cart.viewCartTitle")
    : "View Cart";

  if (items.length === 0) {
    return (
      <div className="container mx-auto px-4 py-16">
        <div className="mx-auto flex max-w-md flex-col items-center gap-4 rounded-3xl border-0 bg-transparent px-8 py-14 text-center shadow-none">
          <span className="grid h-[76px] w-[76px] place-items-center rounded-[20px] border border-border/40 bg-transparent text-muted-foreground">
            <ShoppingBag className="h-9 w-9" aria-hidden />
          </span>
          <h1 className="text-2xl font-bold tracking-[-0.03em]">
            {t("cart.emptyCart")}
          </h1>
          <p className="text-[14px] leading-5 text-muted-foreground">
            {t("cart.emptyCartDescription")}
          </p>
          <Button asChild className="mt-2">
            <Link href="/products">
              {t("common.shopNow")}
              <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
          </Button>
        </div>
        <EmptyStateDiscoveryRows locale={locale as Locale} />
      </div>
    );
  }

  const subtitleLabel = t.has("cart.viewCartSubtitle")
    ? t("cart.viewCartSubtitle")
    : "Review your selected items before checkout.";
  const productColumnLabel = t.has("cart.productColumn")
    ? t("cart.productColumn")
    : "Product";
  const orLabel = t.has("common.or") ? t("common.or") : "or";
  const finalSaleLabel = t("cart.finalSale");

  const renderCartLine = (item: CartItem) => {
    const NameHeading = sellerGroups.length > 1 ? "h3" : "h2";
    const productId = String(item.productId);
    const variantId = item.variantId?.toString();
    const itemKey = variantId ? `${productId}-${variantId}` : productId;
    const isUpdating = updatingItems.has(itemKey);
    const tossDir = tossingItems[itemKey];
    const variantLines = formatVariantOptionLines(item);
    const metadata = item as CartLineMetadata;
    const comparePrice = metadata.comparePrice;
    const hasComparePrice =
      typeof comparePrice === "number" && comparePrice > item.price;
    const stock =
      typeof metadata.stock === "number"
        ? metadata.stock
        : metadata.availableStock;
    const isLowStock = typeof stock === "number" && stock > 0 && stock <= 5;
    const preorderPayment = getPreorderPaymentLabel(item);

    const requestTossConfirm = (dir: 1 | -1 = -1) => {
      if (
        isUpdating ||
        tossDir ||
        pendingTossItem ||
        Date.now() - lastTossCancelAtRef.current < 350
      ) {
        return;
      }
      setPendingTossItem({
        productId,
        variantId,
        name: item.name,
        image: item.image,
        quantity: item.quantity,
        variantText: variantLines.join(" · "),
        direction: dir,
      });
    };



    return (
      <ElectronicsCartDraggableRow
        key={itemKey}
        disabled={isUpdating || Boolean(tossDir)}
        tossDir={tossDir}
        onTossConfirm={requestTossConfirm}
        lineGridClass={LINE_GRID}
      >
        {(startTitleDrag) => (
          <>
          {/* Full uncut square product image box */}
          <div className="relative h-[100px] w-[100px] overflow-hidden rounded-2xl border border-border/50 bg-muted/30 p-1.5 md:h-[96px] md:w-[96px]">
            {item.image ? (
              <AppImage
                src={item.image}
                alt={item.name}
                fill
                className="object-contain p-1"
                sizes="104px"
              />
            ) : (
              <div className="flex h-full items-center justify-center px-2 text-center text-[11px] text-muted-foreground">
                No Image
              </div>
            )}
            <WishlistButton
              productId={productId}
              size="sm"
              className="absolute right-1.5 top-1.5 h-6 w-6 border-0 bg-background/90 text-foreground shadow-sm hover:bg-background"
            />
          </div>

          <div className="min-w-0 md:pr-6">
            <div className="flex items-start justify-between gap-2 md:block">
              <div className="min-w-0">
                <NameHeading
                  onPointerDown={startTitleDrag}
                  className="cursor-grab touch-pan-y select-none text-[15px] font-semibold leading-5 tracking-[-0.01em] text-foreground active:cursor-grabbing"
                  title="Drag title sideways to remove"
                >
                  <AutoScrollText title={item.name}>{item.name}</AutoScrollText>
                </NameHeading>

                {/* Real product-page & admin badges */}
                {(hasComparePrice ||
                  item.featured ||
                  item.finalSale ||
                  item.purchaseType === "preorder" ||
                  item.isDigital ||
                  (item.customBadges && item.customBadges.length > 0)) ? (
                  <div className="mt-1.5 flex flex-wrap items-center gap-1">
                    {hasComparePrice && comparePrice ? (
                      <>
                        <span className="inline-flex items-center rounded-full bg-store-sale px-2 py-0.5 text-[10px] font-bold text-store-on-sale">
                          -{Math.round(((comparePrice - item.price) / comparePrice) * 100)}% OFF
                        </span>
                        <span className="inline-flex items-center rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-600 dark:text-emerald-400">
                          Save {formatCartPrice((comparePrice - item.price) * item.quantity)}
                        </span>
                      </>
                    ) : null}
                    {item.featured ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-highlight px-2 py-0.5 text-[10px] font-bold text-highlight-foreground">
                        <Award className="h-2.5 w-2.5 shrink-0" aria-hidden />
                        Featured
                      </span>
                    ) : null}
                    {item.purchaseType === "preorder" ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-status-info px-2 py-0.5 text-[10px] font-bold text-status-on-info">
                        <CalendarClock className="h-2.5 w-2.5 shrink-0" aria-hidden />
                        Pre-order
                      </span>
                    ) : null}
                    {item.isDigital ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-violet-600 px-2 py-0.5 text-[10px] font-bold text-white">
                        <Download className="h-2.5 w-2.5 shrink-0" aria-hidden />
                        Digital
                      </span>
                    ) : null}
                    {item.finalSale ? (
                      <span className="inline-flex items-center rounded-full bg-black px-2 py-0.5 text-[10px] font-bold text-white">
                        {finalSaleLabel}
                      </span>
                    ) : null}
                    {item.customBadges?.slice(0, 3).map((badge, bIdx) => (
                      <span
                        key={`${badge.badgeId || badge.name}-${bIdx}`}
                        style={{
                          backgroundColor: badge.color || "var(--primary)",
                          color: badge.textColor || "#ffffff",
                        }}
                        className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold"
                      >
                        <BadgeIcon name={badge.icon} className="h-2.5 w-2.5 shrink-0" />
                        {badge.name}
                      </span>
                    ))}
                  </div>
                ) : null}

                {/* Row-by-row Specifications */}
                {variantLines.length > 0 ? (
                  <div className="mt-1.5 space-y-0.5 text-[12.5px] leading-4 text-muted-foreground">
                    {variantLines.map((line, lIdx) => (
                      <AutoScrollText key={`ec-spec-${lIdx}`} title={line}>
                        {line}
                      </AutoScrollText>
                    ))}
                  </div>
                ) : null}
                {item.purchaseType === "preorder" && (
                  <div className="mt-1.5 space-y-0.5 text-[12.5px] leading-4">
                    <p className="flex items-center gap-1.5 font-medium text-status-on-info">
                      <CalendarClock className="h-3.5 w-3.5 shrink-0" aria-hidden />
                      {formatPreorderDate(item.preorderReleaseDate)
                        ? `Pre-order · ships around ${formatPreorderDate(
                            item.preorderReleaseDate,
                          )}`
                        : "Pre-order"}
                    </p>
                    {preorderPayment ? (
                      <p className="text-muted-foreground">
                        Due now {formatCartPrice(preorderPayment.dueNow)} / later{" "}
                        {formatCartPrice(preorderPayment.dueLater)}
                      </p>
                    ) : null}
                  </div>
                )}
                {isLowStock && (
                  <p className="mt-1.5 flex items-center gap-1 text-[12.5px] font-medium leading-4 text-status-on-warning">
                    <Clock3 className="h-3.5 w-3.5 shrink-0" aria-hidden />
                    Only {stock} left
                  </p>
                )}
                {item.finalSale ? (
                  <p className="mt-1.5 text-[12.5px] leading-4 text-muted-foreground">
                    {finalSaleLabel}
                  </p>
                ) : null}
                {lineIssueText(item) ? (
                  <div className="mt-1.5 space-y-0.5 text-[12.5px] leading-4">
                    <p className="font-medium text-destructive">{lineIssueText(item)}</p>
                    {item.quantityIssue?.suggestedQuantity != null &&
                    item.quantityIssue.suggestedQuantity !== item.quantity ? (
                      <button
                        type="button"
                        disabled={isUpdating}
                        onClick={() =>
                          handleUpdateQuantity(
                            productId,
                            item.quantityIssue!.suggestedQuantity!,
                            variantId,
                          )
                        }
                        className="font-medium text-store-link underline underline-offset-2 hover:no-underline disabled:opacity-60"
                      >
                        {lineFixText(item.quantityIssue.suggestedQuantity)}
                      </button>
                    ) : null}
                  </div>
                ) : null}
              </div>
            </div>
          </div>

          <div className="hidden md:block">
            {hasComparePrice && (
              <span className="block text-[12px] leading-4 text-muted-foreground line-through">
                {formatCartPrice(comparePrice)}
              </span>
            )}
            <span
              className={`text-[15px] font-semibold leading-5 tabular-nums ${
                hasComparePrice ? "text-store-sale-text" : "text-foreground"
              }`}
            >
              {formatCartPrice(item.price)}
            </span>
          </div>

          <div className="col-span-2 flex flex-wrap items-center justify-between gap-2.5 md:col-span-1 md:block">
            <div className="flex items-center gap-2.5">
              <QtyStepper
                quantity={item.quantity}
                stock={stock}
                rule={item.quantityRule}
                max={item.maxQuantity}
                isUpdating={isUpdating}
                onChange={(quantity) =>
                  handleUpdateQuantity(productId, quantity, variantId)
                }
              />
            </div>
            <span className="text-[15px] font-bold leading-5 tabular-nums text-foreground md:hidden">
              {formatCartPrice(item.price * item.quantity)}
            </span>
          </div>

          <div className="hidden text-[15px] font-bold leading-5 tabular-nums text-foreground md:block">
            {formatCartPrice(item.price * item.quantity)}
          </div>


          </>
        )}
      </ElectronicsCartDraggableRow>
    );
  };

  const renderLineList = (lineItems: CartItem[]) => (
    <div className="space-y-3">{lineItems.map(renderCartLine)}</div>
  );

  return (
    <div className="mx-auto max-w-[1298px] px-4 pb-16 pt-6 sm:px-6 sm:pt-10 lg:px-8 lg:pt-[42px] xl:px-0">
      <StoreBreadcrumb
        className="mb-5 sm:mb-7"
        locale={locale}
        storeDefault={storeDefault}
        jsonLd={false}
        items={[{ label: t("common.cart") }]}
      />

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_334px] lg:gap-9">
        <section aria-labelledby="view-cart-heading" className="min-w-0">
          <div className="flex flex-wrap items-baseline gap-x-3">
            <h1
              id="view-cart-heading"
              className="text-[24px] font-bold leading-[1.1] tracking-[-0.03em] text-foreground sm:text-[28px]"
            >
              {titleLabel}
            </h1>
            <span className="text-[13.5px] font-medium leading-5 text-muted-foreground">
              {t.has("cart.itemCount")
                ? t("cart.itemCount", { count: unitCount })
                : `${unitCount} items`}
            </span>
          </div>
          <p className="mt-1.5 text-[14px] leading-5 text-muted-foreground">
            {subtitleLabel}
          </p>

          {showMixedCartNotice ? (
            <p className="mt-6 rounded-[10px] border bg-muted/40 p-3 text-[13px] leading-5 text-muted-foreground">
              {t.has("cart.mixedCartDeliveryOnly")
                ? t("cart.mixedCartDeliveryOnly", { count: sellerGroups.length })
                : `Your bag has items from ${sellerGroups.length} sellers, so this order will be delivered. In-store collection is only offered when everything comes from one seller.`}
            </p>
          ) : null}

          <div
            className={`mt-6 hidden border-b border-border pb-3 text-[12px] font-medium uppercase leading-4 tracking-[0.06em] text-muted-foreground sm:mt-8 md:grid ${LINE_GRID}`}
          >
            <span className="col-span-2">{productColumnLabel}</span>
            <span>{t("common.price")}</span>
            <span>{t("common.quantity")}</span>
            <span>{t("common.subtotal")}</span>
            <span className="text-right">Action</span>
          </div>

          <div className="mt-4 space-y-4 md:mt-4">
            {sellerGroups.length > 1
              ? sellerGroups.map((group) => (
                  <section key={group.vendorId ?? "unknown-seller"}>
                    <h2 className="flex items-center gap-2 pb-1 pt-5 text-[13px] font-medium leading-5 text-muted-foreground">
                      <Store className="h-4 w-4 shrink-0" aria-hidden />
                      {soldByLabel(group.vendorName)}
                    </h2>
                    {renderLineList(group.items)}
                  </section>
                ))
              : renderLineList(items)}
          </div>
        </section>

        <aside
          aria-labelledby="order-summary-heading"
          className="self-start rounded-3xl border border-border/75 bg-card/92 p-6 shadow-sm dark:border-white/12 dark:bg-zinc-900/90 lg:sticky lg:top-24"
        >
          <h2
            id="order-summary-heading"
            className="text-[18px] font-bold leading-6 tracking-[-0.02em] text-foreground"
          >
            {t("checkout.orderSummary")}
          </h2>

          <div className="mt-5 space-y-3.5">
            <SummaryRow label={t("common.subtotal")}>
              <span className="font-semibold tabular-nums">
                {formatCartPrice(subtotal)}
              </span>
            </SummaryRow>
            <CartShippingEstimator
              hasShippableItems={hasShippableItems}
              cartSignature={cartViewSignature}
              formatPrice={formatCartPrice}
              onEstimate={setEstimatedShipping}
              onDeliveryDays={setEstimatedDeliveryDays}
              renderRow={(value) => (
                <SummaryRow label={t("common.shipping")}>{value}</SummaryRow>
              )}
            />
            <FreeShippingProgress
              subtotal={subtotal}
              threshold={orderConfig.freeShippingThreshold}
              zoneShippingEnabled={orderConfig.zoneShippingEnabled}
              hasShippableItems={hasShippableItems}
              formatPrice={formatCartPrice}
              className="pt-1"
            />
            {serviceFee ? (
              <SummaryRow
                label={
                  <span className="inline-flex items-center gap-1">
                    {serviceFee.label ||
                      (t.has("checkout.serviceFee") ? t("checkout.serviceFee") : "Service fee")}
                    <InfoTip
                      text={
                        serviceFee.explanation ||
                        (serviceFee.percentBased
                          ? t.has("checkout.serviceFeeInfoPercent")
                            ? t("checkout.serviceFeeInfoPercent")
                            : "Charged once per order and worked out from your items. It helps us run the store and support your order."
                          : t.has("checkout.serviceFeeInfo")
                            ? t("checkout.serviceFeeInfo")
                            : "A fixed fee charged once per order. It helps us run the store and support your order.")
                      }
                    />
                  </span>
                }
              >
                <span className="font-semibold tabular-nums">{formatCartPrice(serviceFee.amount)}</span>
              </SummaryRow>
            ) : null}
            {serviceFee ? (
              <ServiceFeeNudge
                gap={serviceFee.waiverGap}
                name={
                  serviceFee.label ||
                  (t.has("checkout.serviceFee") ? t("checkout.serviceFee") : "Service fee")
                }
                formatPrice={formatCartPrice}
                className="-mt-1"
              />
            ) : null}
            <SummaryRow label={t("checkout.estimatedTax")}>
              {taxRequested ? (
                isTaxConfigured ? (
                  <span className="font-semibold tabular-nums">
                    {formatCartPrice(tax)}
                  </span>
                ) : (
                  <span className="text-muted-foreground">
                    {taxNotApplicableLabel}
                  </span>
                )
              ) : (
                <button
                  type="button"
                  onClick={() => setTaxRequested(true)}
                  className="text-muted-foreground underline underline-offset-2 transition-colors hover:text-foreground"
                >
                  {calculateTaxLabel}
                </button>
              )}
            </SummaryRow>
            <SummaryRow label={t("checkout.promoCode")}>
              {appliedCoupon ? (
                <span className="font-semibold uppercase">
                  {appliedCoupon.code}
                </span>
              ) : isCouponOpen ? (
                <span />
              ) : (
                <button
                  type="button"
                  onClick={() => setIsCouponOpen(true)}
                  className="text-muted-foreground underline underline-offset-2 transition-colors hover:text-foreground"
                >
                  {t("checkout.enterCode")}
                </button>
              )}
            </SummaryRow>
            {isCouponOpen || appliedCoupon ? (
              <CouponInput
                cartItems={couponCartItems}
                subtotal={subtotal}
                shippingCost={summaryShippingCost}
                appliedCoupon={appliedCouponForDisplay}
                onApply={(coupon) => {
                  setAppliedCoupon(coupon);
                  setIsCouponOpen(true);
                }}
                onRemove={() => {
                  setAppliedCoupon(null);
                  setIsCouponOpen(false);
                }}
              />
            ) : null}
            {discount > 0 ? (
              <SummaryRow
                label={`${t("common.discount")}${
                  appliedCoupon ? ` (${appliedCoupon.code})` : ""
                }`}
              >
                <span className="font-semibold tabular-nums text-status-on-positive">
                  -{formatCartPrice(discount)}
                </span>
              </SummaryRow>
            ) : null}
            {saleSavings > 0 ? (
              <SummaryRow label={t("common.sale")}>
                <span className="font-semibold tabular-nums text-status-on-positive">
                  -{formatCartPrice(saleSavings)}
                </span>
              </SummaryRow>
            ) : null}
          </div>

          <div className="mt-4 flex items-baseline justify-between gap-6 border-t border-border pt-4">
            <span className="text-[17px] font-bold leading-6 tracking-[-0.02em] text-foreground">
              {t("common.total")}
            </span>
            <span className="text-right">
              <span className="mr-2 text-[11px] font-medium uppercase leading-none text-muted-foreground">
                {currency.code}
              </span>
              <span className="text-[19px] font-bold leading-none tracking-[-0.02em] tabular-nums text-foreground">
                {formatCartPrice(total)}
              </span>
            </span>
          </div>

          <EarnPointsNote
            variant="order"
            amount={Math.max(0, subtotal - discount)}
            className="mt-3 text-[12.5px]"
          />

          {deliveryEstimateText ? (
            <div className="mt-4 flex items-start gap-3 rounded-[10px] bg-primary/[0.07] p-3">
              <Truck
                className="mt-0.5 h-[18px] w-[18px] shrink-0 text-store-link"
                aria-hidden
              />
              <p className="text-[12.5px] leading-5 text-muted-foreground">
                {deliveryEstimateText}
              </p>
            </div>
          ) : null}

          <button
            type="button"
            data-slot="button"
            onClick={handleCheckout}
            disabled={quantityBlocked}
            className="mt-5 flex h-[46px] w-full items-center justify-center gap-2 rounded-[10px] bg-black px-4 text-[14px] font-semibold leading-none text-white transition-opacity hover:bg-black/90 focus:outline-none focus:ring-2 focus:ring-black/30 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-white dark:text-black dark:hover:bg-white/90 dark:focus:ring-white/30"
          >
            <Lock className="h-4 w-4" aria-hidden />
            {t("cart.proceedToCheckout")}
          </button>
          {quantityBlocked ? (
            <p className="mt-2 text-center text-[12.5px] leading-4 text-destructive">
              {quantityBlockedText}
            </p>
          ) : null}


          <div className="my-3.5 flex items-center gap-3 text-[12px] leading-4 text-muted-foreground">
            <span className="h-px flex-1 bg-border" aria-hidden />
            {orLabel}
            <span className="h-px flex-1 bg-border" aria-hidden />
          </div>

          <Link
            href="/products"
            data-slot="button"
            className="flex h-[44px] w-full items-center justify-center gap-2 rounded-[10px] border border-black/20 bg-background px-4 text-[14px] font-semibold leading-none text-foreground transition-colors hover:bg-muted/60 focus:outline-none focus:ring-2 focus:ring-black/20 dark:border-white/20 dark:focus:ring-white/20"
          >
            {t("cart.continueShopping")}
            <ArrowRight className="h-4 w-4" aria-hidden />
          </Link>
        </aside>
      </div>

      <TossOutConfirmDialog
        item={pendingTossItem}
        onCancel={() => {
          lastTossCancelAtRef.current = Date.now();
          setPendingTossItem(null);
        }}
        onConfirm={executeConfirmedToss}
      />
    </div>
  );
}

function ElectronicsCartSkeleton() {
  return (
    <div className="mx-auto max-w-[1298px] px-4 pb-16 pt-6 sm:px-6 sm:pt-10 lg:px-8 lg:pt-[42px] xl:px-0">
      <Skeleton className="h-5 w-36" />
      <div className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_334px] lg:gap-9">
        <section>
          <Skeleton className="h-10 w-56" />
          <Skeleton className="mt-3 h-4 w-72" />
          <Skeleton className="mt-10 h-4 w-full" />
          {Array.from({ length: 3 }).map((_, index) => (
            <div
              key={index}
              className="flex items-center gap-4 border-b border-border py-4"
            >
              <Skeleton className="h-[100px] w-[100px] shrink-0 rounded-2xl" />
              <div className="min-w-0 flex-1">
                <Skeleton className="h-5 w-full max-w-48" />
                <Skeleton className="mt-2 h-4 w-20" />
              </div>
              <Skeleton className="hidden h-5 w-16 md:block" />
              <Skeleton className="h-9 w-[100px] rounded-[9px]" />
              <Skeleton className="hidden h-5 w-16 md:block" />
              <Skeleton className="hidden h-8 w-20 rounded-full md:block" />
            </div>
          ))}
        </section>
        <Skeleton className="h-[430px] w-full rounded-2xl" />
      </div>
    </div>
  );
}
