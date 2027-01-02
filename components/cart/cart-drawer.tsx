"use client";

import { priceServiceFee, serviceFeeWaiverGap } from "@/lib/checkout/service-fee";
import { useEffect, useMemo, useRef, useState } from "react";
import Link from "@/components/language/link";
import { useTranslations } from "next-intl";
import { motion, useDragControls } from "motion/react";
import { X, ShoppingBag, Trash2, Loader2, ArrowRight, Minus, Plus, CalendarClock, AlertTriangle } from "lucide-react";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetClose,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { AppImage } from "@/components/ui/app-image";
import { useCurrency } from "@/providers/currency-provider";
import { useCart } from "@/hooks/use-cart";
import { FreeShippingProgress } from "@/components/cart/free-shipping-progress";
import { ServiceFeeNudge } from "@/components/cart/service-fee-nudge";
import { EarnPointsNote } from "@/components/loyalty/earn-points-note";
import {
  TossOutConfirmDialog,
  type TossOutPendingItem,
} from "@/components/cart/toss-out-confirm-dialog";
import { groupCartItemsBySeller } from "@/lib/cart/cart-sellers";
import { formatVariantOptionLines } from "@/lib/cart/variant-options";
import type { CartItem } from "@/types";
import { toast } from "@/components/ui/toast-notification";
import { refusalMessage } from "@/lib/api/client";
import { analyticsItemsFromCart, trackCartView } from "@/lib/analytics/events";
import { formatPreorderReleaseDate } from "@/lib/products/preorder-date";
import { AnimatedPrice } from "@/components/ui/animated-price";
import { AutoScrollText } from "@/components/ui/auto-scroll-text";
import { BadgeIcon } from "@/lib/products/badge-icons";
import {
  cartChangeErrorText,
  cartLineFixText,
  cartLineIssueText,
  cartQuantityBlockedText,
} from "@/lib/cart/order-quantity-copy";

interface CartDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

function formatPreorderDate(value?: unknown) {
  return formatPreorderReleaseDate(value);
}

function getPreorderPaymentLabel(item: {
  preorderDepositAmount?: number;
  preorderOutstandingAmount?: number;
}) {
  const dueNow = Number(item.preorderDepositAmount || 0);
  const dueLater = Number(item.preorderOutstandingAmount || 0);
  if (dueLater <= 0) return "";
  return { dueNow, dueLater };
}


function CartDrawerDraggableLine({
  itemKey,
  disabled,
  tossDir,
  onTossConfirm,
  children,
}: {
  itemKey: string;
  disabled: boolean;
  tossDir?: 1 | -1;
  onTossConfirm: (dir: 1 | -1) => void;
  children: (startTitleDrag: (e: React.PointerEvent) => void) => React.ReactNode;
}) {
  const dragControls = useDragControls();
  const startTitleDrag = (e: React.PointerEvent) => {
    if (disabled) return;
    dragControls.start(e);
  };

  return (
    <div
      data-cart-item-key={itemKey}
      className="relative overflow-hidden bg-background"
    >
      {/* Revealed Toss-Out backdrop when swiping the title sideways */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 flex items-center justify-between bg-destructive/10 px-6 text-xs font-bold text-destructive"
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

      <motion.div
        drag={disabled ? false : "x"}
        dragControls={dragControls}
        dragListener={!disabled}
        dragDirectionLock
        dragConstraints={{ left: -170, right: 170 }}
        dragElastic={0.45}
        dragMomentum={false}
        dragSnapToOrigin={!tossDir}
        whileDrag={{ scale: 0.985, cursor: "grabbing" }}
        onDragEnd={(_, info) => {
          if (Math.abs(info.offset.x) >= 50 || Math.abs(info.velocity.x) >= 240) {
            onTossConfirm(info.offset.x >= 0 ? 1 : -1);
          }
        }}
        animate={
          tossDir
            ? {
                x: tossDir * 240,
                y: 72,
                rotate: tossDir * 16,
                opacity: 0,
                scale: 0.88,
              }
            : { x: 0, y: 0, rotate: 0, opacity: 1, scale: 1 }
        }
        transition={{ type: "spring", stiffness: 420, damping: 30 }}
        style={{ touchAction: "pan-y", willChange: "transform" }}
        className="relative z-10 cursor-grab select-none bg-background px-6 py-5 active:cursor-grabbing [&_a]:select-none [&_img]:pointer-events-none"
      >
        {children(startTitleDrag)}
      </motion.div>
    </div>
  );
}

export function CartDrawer({ open, onOpenChange }: CartDrawerProps) {
  const t = useTranslations();
  const { currency, formatPrice } = useCurrency();
  const {
    items,
    subtotal,
    isLoading,
    hasShippableItems,
    updateItem,
    removeItem,
    orderConfig,
  } = useCart();

  // Grouped only when the bag actually holds more than one seller — on a
  // single-seller cart the header is noise on every line.
  const sellerGroups = useMemo(
    () =>
      groupCartItemsBySeller(
        items,
        t.has("cart.unknownSeller") ? t("cart.unknownSeller") : "Another seller",
      ),
    [items, t],
  );
  const [removingItems, setRemovingItems] = useState<Set<string>>(new Set());
  const [tossingItems, setTossingItems] = useState<Record<string, 1 | -1>>({});
  const [pendingTossItem, setPendingTossItem] = useState<TossOutPendingItem | null>(null);
  const lastTossCancelAtRef = useRef(0);
  const cartViewSignature = useMemo(
    () =>
      items
        .map(
          (item) =>
            `${String(item.productId)}:${String(item.variantId || "")}:${
              item.quantity
            }`,
        )
        .join("|"),
    [items],
  );

  useEffect(() => {
    if (!open || !items.length || !cartViewSignature) return;

    trackCartView({
      currency: currency.code,
      value: subtotal,
      items: analyticsItemsFromCart(items),
    });
  }, [cartViewSignature, currency.code, items, open, subtotal]);

  // The store's service fee on what the bag holds now, before any coupon:
  // named here so checkout adds nothing the shopper has not been told about.
  const drawerFee = priceServiceFee({
    settings: orderConfig.serviceFee,
    goods: subtotal,
    taxRate: 0,
    currency: currency.code,
  });
  const drawerFeeName =
    orderConfig.serviceFee?.label ||
    (t.has("cart.serviceFee") ? t("cart.serviceFee") : "Service fee");

  const getItemKey = (productId: string, variantId?: string) =>
    variantId ? `${productId}-${variantId}` : productId;

  const handleQuantityChange = async (
    productId: string,
    quantity: number,
    variantId?: string
  ) => {
    try {
      await updateItem(productId, quantity, variantId);
    } catch (error) {
      toast.error(refusalMessage(error) ?? cartChangeErrorText(t, error, t("common.error")));
    }
  };

  // A line that breaks its product's quantity rule keeps checkout shut until
  // the shopper changes it (lib/cart/cart-response.ts).
  const quantityBlocked = items.some((item) => item.quantityIssue);

  const handleRemoveItem = async (productId: string, variantId?: string) => {
    const key = getItemKey(productId, variantId);
    setRemovingItems((prev) => new Set(prev).add(key));
    try {
      await removeItem(productId, variantId);
      toast.success(t("cart.itemRemoved"));
    } catch (error) {
      toast.error(refusalMessage(error) ?? t("common.error"));
    } finally {
      setRemovingItems((prev) => {
        const next = new Set(prev);
        next.delete(key);
        return next;
      });
    }
  };

  const executeConfirmedToss = (target: TossOutPendingItem) => {
    const key = getItemKey(target.productId, target.variantId);
    setPendingTossItem(null);
    if (removingItems.has(key) || tossingItems[key]) return;
    const dir = target.direction ?? -1;
    setTossingItems((prev) => ({ ...prev, [key]: dir }));
    window.setTimeout(() => {
      void handleRemoveItem(target.productId, target.variantId).finally(() => {
        setTossingItems((prev) => {
          const next = { ...prev };
          delete next[key];
          return next;
        });
      });
    }, 260);
  };

  /**
   * One drawer line. Extracted so the list can render flat or under
   * per-seller headers without duplicating the markup.
   */
  // Said before they pay: a final-sale line cannot be sent back.
  const finalSaleLabel = t("cart.finalSale");

  const renderLine = (item: CartItem) => {
        const productId = item.productId.toString();
        const variantId = item.variantId?.toString();
        const key = getItemKey(productId, variantId);
        const isRemoving = removingItems.has(key);
        const preorderPayment = getPreorderPaymentLabel(item);
        const variantLines = formatVariantOptionLines(item);
        // The merchant's quantity rule for the line: the stepper moves a pack
        // at a time and stops at the minimum (removing the line is the bin).
        const lineMin = item.quantityRule?.min ?? 1;
        const lineStep = item.quantityRule?.increment ?? 1;
        // The most it may hold now (rule, shelf and cap), else the rule's own.
        const lineMax = item.maxQuantity ?? item.quantityRule?.max ?? undefined;
        const issueText = cartLineIssueText(t, item);
        const suggested = item.quantityIssue?.suggestedQuantity ?? null;

        const tossDir = tossingItems[key];
        const requestTossConfirm = (dir: 1 | -1 = -1) => {
          if (isRemoving || tossDir || pendingTossItem || Date.now() - lastTossCancelAtRef.current < 350) return;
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
          <CartDrawerDraggableLine
            key={key}
            itemKey={key}
            disabled={isRemoving || Boolean(tossDir)}
            tossDir={tossDir}
            onTossConfirm={requestTossConfirm}
          >
            {(startTitleDrag) => (
            <div className="flex gap-4">
              {/* Product Image — full uncut box */}
              <div className="relative h-24 w-24 shrink-0 overflow-hidden rounded-2xl border border-border/50 bg-muted/35 p-1.5">
                {item.image ? (
                  <AppImage
                    src={item.image}
                    alt={item.name}
                    fill
                    sizes="96px"
                    className="object-contain p-1"
                  />
                ) : (
                  <div className="flex h-full items-center justify-center text-muted-foreground">
                    <ShoppingBag className="h-6 w-6" />
                  </div>
                )}
              </div>

              {/* Product Details: 1) Title (auto-scroll) -> 2) Badges -> 3) Specs row by row -> 4) Qty +/- & Price */}
              <div className="flex-1 min-w-0">
                <h3
                  onPointerDown={startTitleDrag}
                  title="Drag title sideways to remove"
                  className="mb-1.5 cursor-grab touch-pan-y select-none text-sm font-semibold leading-snug text-foreground active:cursor-grabbing"
                >
                  <AutoScrollText title={item.name}>{item.name}</AutoScrollText>
                </h3>

                {/* Real product-page & admin badges */}
                {(() => {
                  const hasDiscount =
                    typeof item.compareAtPrice === "number" &&
                    item.compareAtPrice > item.price;
                  const unitSavings =
                    hasDiscount && item.compareAtPrice
                      ? (item.compareAtPrice - item.price) * item.quantity
                      : 0;
                  const pctOff =
                    hasDiscount && item.compareAtPrice && item.compareAtPrice > 0
                      ? Math.round(((item.compareAtPrice - item.price) / item.compareAtPrice) * 100)
                      : 0;
                  return (
                    <>
                      {(hasDiscount ||
                        item.featured ||
                        item.isDigital ||
                        item.finalSale ||
                        item.purchaseType === "preorder" ||
                        (item.customBadges && item.customBadges.length > 0)) ? (
                        <div className="mb-1.5 flex flex-wrap items-center gap-1.5">
                          {hasDiscount && pctOff > 0 ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-store-sale px-2 py-0.5 text-[10px] font-bold text-store-on-sale">
                              <BadgeIcon name="Percent" className="h-2.5 w-2.5 shrink-0" />
                              <span>-{pctOff}% OFF</span>
                            </span>
                          ) : null}
                          {hasDiscount && unitSavings > 0 ? (
                            <span className="inline-flex items-center rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300">
                              Save {formatPrice(unitSavings)}
                            </span>
                          ) : null}
                          {item.featured ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-highlight px-2 py-0.5 text-[10px] font-bold text-highlight-foreground">
                              <BadgeIcon name="Award" className="h-2.5 w-2.5 shrink-0" />
                              <span>Featured</span>
                            </span>
                          ) : null}
                          {item.isDigital ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-violet-600 px-2 py-0.5 text-[10px] font-bold text-white">
                              <BadgeIcon name="Download" className="h-2.5 w-2.5 shrink-0" />
                              <span>Digital</span>
                            </span>
                          ) : null}
                          {item.purchaseType === "preorder" ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-status-info px-2 py-0.5 text-[10px] font-bold text-status-on-info">
                              <CalendarClock className="h-2.5 w-2.5 shrink-0" />
                              <span>
                                Pre-order
                                {formatPreorderDate(item.preorderReleaseDate)
                                  ? ` · ${formatPreorderDate(item.preorderReleaseDate)}`
                                  : ""}
                              </span>
                            </span>
                          ) : null}
                          {item.finalSale ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-black px-2 py-0.5 text-[10px] font-bold text-white">
                              <AlertTriangle className="h-2.5 w-2.5 shrink-0" />
                              <span>{finalSaleLabel}</span>
                            </span>
                          ) : null}
                          {item.customBadges?.map((badge, bIdx) => (
                            <span
                              key={`${badge.badgeId || badge.name}-${bIdx}`}
                              style={{
                                backgroundColor: badge.color || "var(--primary)",
                                color: badge.textColor || "#ffffff",
                              }}
                              className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold"
                            >
                              <BadgeIcon name={badge.icon} className="h-2.5 w-2.5 shrink-0" />
                              <span>{badge.name}</span>
                            </span>
                          ))}
                        </div>
                      ) : null}

                      {/* Row-by-row Specifications (Colour, Size, Storage, etc.) */}
                      {variantLines.length > 0 ? (
                        <div className="mb-2 space-y-0.5 text-xs text-muted-foreground">
                          {variantLines.map((line, lIdx) => (
                            <AutoScrollText key={`spec-${lIdx}`} title={line}>
                              {line}
                            </AutoScrollText>
                          ))}
                        </div>
                      ) : null}

                      {item.purchaseType === "preorder" && preorderPayment ? (
                        <p className="mb-1.5 text-[11px] font-medium text-muted-foreground">
                          Due now {formatPrice(preorderPayment.dueNow)} / later {formatPrice(preorderPayment.dueLater)}
                        </p>
                      ) : null}
                    </>
                  );
                })()}

                {/* Bottom row: Quantity +/- stepper (left) + Price (right) */}
                <div className="mt-2 flex items-center justify-between gap-2">
                  <div className="inline-flex h-8 items-center justify-between rounded-lg border border-input bg-background px-1">
                    <button
                      type="button"
                      onClick={() =>
                        void handleQuantityChange(
                          productId,
                          Math.max(lineMin, item.quantity - lineStep),
                          variantId,
                        )
                      }
                      disabled={isRemoving || item.quantity <= lineMin}
                      aria-label={
                        t.has("common.decreaseQuantity")
                          ? t("common.decreaseQuantity")
                          : "Decrease quantity"
                      }
                      className="inline-flex h-full w-7 items-center justify-center rounded-sm text-foreground transition hover:bg-muted disabled:opacity-40 disabled:hover:bg-transparent"
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                    <span
                      aria-live="polite"
                      aria-label={t("cart.quantity")}
                      className="min-w-6 text-center text-xs font-semibold tabular-nums text-foreground"
                    >
                      {item.quantity}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        void handleQuantityChange(
                          productId,
                          item.quantity + lineStep,
                          variantId,
                        )
                      }
                      disabled={
                        isRemoving ||
                        (lineMax !== undefined && item.quantity + lineStep > lineMax)
                      }
                      aria-label={
                        t.has("common.increaseQuantity")
                          ? t("common.increaseQuantity")
                          : "Increase quantity"
                      }
                      className="inline-flex h-full w-7 items-center justify-center rounded-sm text-foreground transition hover:bg-muted disabled:opacity-40 disabled:hover:bg-transparent"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <div className="flex items-center gap-1.5 tabular-nums">
                    {isRemoving ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin text-muted-foreground" />
                    ) : null}
                    {typeof item.compareAtPrice === "number" &&
                    item.compareAtPrice > item.price ? (
                      <span className="text-[11px] text-muted-foreground line-through">
                        {formatPrice(item.compareAtPrice * item.quantity)}
                      </span>
                    ) : null}
                    <span className="text-sm font-bold text-foreground">
                      <AnimatedPrice amount={item.price * item.quantity} />
                    </span>
                  </div>
                </div>

                {issueText ? (
                  <div className="mt-2 space-y-1 text-xs">
                    <p className="font-medium text-destructive">{issueText}</p>
                    {suggested !== null && suggested !== item.quantity ? (
                      <button
                        type="button"
                        disabled={isRemoving}
                        onClick={() =>
                          void handleQuantityChange(
                            productId,
                            suggested,
                            variantId,
                          )
                        }
                        className="font-medium text-foreground underline underline-offset-2 hover:no-underline disabled:opacity-40"
                      >
                        {cartLineFixText(t, suggested)}
                      </button>
                    ) : null}
                  </div>
                ) : null}
              </div>
            </div>
            )}
          </CartDrawerDraggableLine>
        );
  };

  return (
    <>
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent
          side="right"
          showCloseButton={false}
          className="flex w-[min(92vw,420px)] flex-col gap-0 p-0 sm:max-w-[420px]"
        >
          {/* Header */}
          <SheetHeader className="px-6 py-5 border-b">
            <div className="flex items-center justify-between">
              <SheetTitle className="text-xl font-semibold">
                {t("cart.title")}
              </SheetTitle>
              <SheetClose className="rounded-full p-1 hover:bg-muted transition-colors -mr-1">
                <X className="h-5 w-5" />
                <span className="sr-only">Close</span>
              </SheetClose>
            </div>
          </SheetHeader>

          {/* Cart Items */}
          <div className="flex-1 overflow-y-auto overscroll-contain">
            {isLoading ? (
              <div className="flex items-center justify-center h-48">
                <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
              </div>
            ) : items.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-64 px-6">
                <ShoppingBag className="h-16 w-16 text-muted-foreground mb-4" />
                <p className="text-lg font-medium mb-2">
                  {t("cart.empty")}
                </p>
                <p className="text-sm text-muted-foreground text-center mb-4">
                  {t("cart.emptyDescription")}
                </p>
                <Button
                  asChild
                  className="rounded-full bg-black text-white hover:bg-black/90 dark:bg-white dark:text-black dark:hover:bg-white/90"
                  onClick={() => onOpenChange(false)}
                >
                  <Link href="/products">
                    {t("cart.startShopping")}
                  </Link>
                </Button>
              </div>
            ) : (
              <div className="divide-y">
                {sellerGroups.length > 1
                  ? sellerGroups.map((group) => (
                      <section
                        key={group.vendorId ?? "unknown-seller"}
                        aria-label={
                          t.has("cart.soldBy")
                            ? t("cart.soldBy", { seller: group.vendorName })
                            : `Sold by ${group.vendorName}`
                        }
                      >
                        <p className="bg-muted/40 px-6 py-2 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                          {t.has("cart.soldBy")
                            ? t("cart.soldBy", { seller: group.vendorName })
                            : `Sold by ${group.vendorName}`}
                        </p>
                        <div className="divide-y">
                          {group.items.map(renderLine)}
                        </div>
                      </section>
                    ))
                  : items.map(renderLine)}
              </div>
            )}
          </div>

          {/* Footer */}
          {items.length > 0 && (
            <div className="border-t px-6 py-5 space-y-4">
              {/* Subtotal */}
              <div className="flex items-center justify-between">
                <span className="text-base font-medium">
                  {t("cart.subtotal")}
                </span>
                <span className="text-lg font-semibold">
                  <AnimatedPrice amount={subtotal} />
                </span>
              </div>

              <EarnPointsNote variant="order" amount={subtotal} />

              <FreeShippingProgress
                subtotal={subtotal}
                threshold={orderConfig.freeShippingThreshold}
                zoneShippingEnabled={orderConfig.zoneShippingEnabled}
                hasShippableItems={hasShippableItems}
                formatPrice={formatPrice}
              />

              {/* Shipping Notice */}
              <p className="text-sm text-muted-foreground">
                {t("cart.shippingNotice")}
              </p>
              {/* The store's service fee (lib/checkout/service-fee.ts). */}
              {drawerFee && drawerFee.amount > 0 ? (
                <div className="space-y-1">
                  <p className="text-sm text-muted-foreground">
                    {t.has("cart.serviceFeeNotice")
                      ? t("cart.serviceFeeNotice", {
                          name: drawerFeeName,
                          amount: formatPrice(drawerFee.amount),
                        })
                      : `${drawerFeeName}: ${formatPrice(drawerFee.amount)}, added once at checkout.`}
                  </p>
                  <ServiceFeeNudge
                    gap={serviceFeeWaiverGap(orderConfig.serviceFee, subtotal, currency.code)}
                    name={drawerFeeName}
                    formatPrice={formatPrice}
                  />
                </div>
              ) : null}

              {/* Action Buttons */}
              <div className="grid grid-cols-2 gap-3">
                <Button
                  variant="outline"
                  className="rounded-full"
                  asChild
                  onClick={() => onOpenChange(false)}
                >
                  <Link href="/cart">
                    {t("cart.viewCart")}
                  </Link>
                </Button>
                {quantityBlocked ? (
                  <Button
                    className="rounded-full bg-black text-white hover:bg-black/90 dark:bg-white dark:text-black dark:hover:bg-white/90"
                    disabled
                  >
                    {t("cart.checkout")}
                  </Button>
                ) : (
                  <Button
                    className="rounded-full bg-black text-white hover:bg-black/90 dark:bg-white dark:text-black dark:hover:bg-white/90"
                    asChild
                    onClick={() => onOpenChange(false)}
                  >
                    <Link href="/checkout">
                      {t("cart.checkout")}
                    </Link>
                  </Button>
                )}
              </div>
              {quantityBlocked ? (
                <p className="text-center text-xs text-destructive">
                  {cartQuantityBlockedText(t)}
                </p>
              ) : null}


              {/* Continue Shopping */}
              <button
                onClick={() => onOpenChange(false)}
                className="w-full text-center text-sm text-muted-foreground hover:text-foreground transition-colors flex items-center justify-center gap-1"
              >
                <span>{t("common.or")}</span>
                <Link
                  href="/products"
                  className="uppercase font-medium tracking-wide hover:underline"
                >
                  {t("cart.continueShopping")}
                </Link>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          )}
        </SheetContent>
      </Sheet>

      <TossOutConfirmDialog
        item={pendingTossItem}
        onCancel={() => {
          lastTossCancelAtRef.current = Date.now();
          setPendingTossItem(null);
        }}
        onConfirm={executeConfirmedToss}
      />
    </>
  );
}
