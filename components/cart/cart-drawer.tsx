"use client";

import { priceServiceFee, serviceFeeWaiverGap } from "@/lib/checkout/service-fee";
import { useEffect, useMemo, useState } from "react";
import Link from "@/components/language/link";
import { useTranslations } from "next-intl";
import { AnimatePresence, motion } from "motion/react";
import { X, ShoppingBag, ShoppingCart, Trash2, ChevronDown, Loader2, ArrowRight, Minus, Plus } from "lucide-react";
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
import { groupCartItemsBySeller } from "@/lib/cart/cart-sellers";
import { formatVariantOptionLines } from "@/lib/cart/variant-options";
import type { CartItem } from "@/types";
import { toast } from "@/components/ui/toast-notification";
import { refusalMessage } from "@/lib/api/client";
import { analyticsItemsFromCart, trackCartView } from "@/lib/analytics/events";
import { formatPreorderReleaseDate } from "@/lib/products/preorder-date";
import { CartProtection } from "@/components/checkout/payment-protection";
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
  const [trolleyExpanded, setTrolleyExpanded] = useState(false);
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

  /**
   * One drawer line. Extracted so the list can render flat or under
   * per-seller headers without duplicating the markup.
   */
  // Said before they pay: a final-sale line cannot be sent back.
  const finalSaleLabel = t("cart.finalSale");

  const renderLine = (item: CartItem) => {
        const key = getItemKey(
          item.productId.toString(),
          item.variantId?.toString()
        );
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
        const triggerTossRemove = (dir: 1 | -1 = -1) => {
          if (isRemoving || tossDir) return;
          setTossingItems((prev) => ({ ...prev, [key]: dir }));
          window.setTimeout(() => {
            void handleRemoveItem(
              item.productId.toString(),
              item.variantId?.toString(),
            ).finally(() => {
              setTossingItems((prev) => {
                const next = { ...prev };
                delete next[key];
                return next;
              });
            });
          }, 260);
        };

        return (
          <div
            key={key}
            data-cart-item-key={key}
            className="relative overflow-hidden bg-background"
          >
            {/* Revealed Toss-Out backdrop when swiping sideways */}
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
              layout
              drag={isRemoving || Boolean(tossDir) ? false : "x"}
              dragConstraints={{ left: -140, right: 140 }}
              dragElastic={0.22}
              dragSnapToOrigin={!tossDir}
              onDragEnd={(_, info) => {
                if (Math.abs(info.offset.x) >= 90 || Math.abs(info.velocity.x) >= 480) {
                  triggerTossRemove(info.offset.x >= 0 ? 1 : -1);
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
              transition={{ type: "spring", stiffness: 360, damping: 28 }}
              className="relative z-10 bg-background px-6 py-5"
            >
            <div className="flex gap-4">
              {/* Product Image */}
              <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-lg bg-muted">
                {item.image ? (
                  <AppImage
                    src={item.image}
                    alt={item.name}
                    fill
                    className="object-contain p-2"
                  />
                ) : (
                  <div className="flex h-full items-center justify-center text-muted-foreground">
                    <ShoppingBag className="h-6 w-6" />
                  </div>
                )}
              </div>

              {/* Product Details */}
              <div className="flex-1 min-w-0">
                <h3 className="font-medium text-sm leading-tight line-clamp-2 mb-1">
                  {item.name}
                </h3>

                {/* What was chosen on this line: "Color: White · Size: M" */}
                {variantLines.length > 0 && (
                  <p className="text-sm text-muted-foreground mb-2">
                    {variantLines.join(" · ")}
                  </p>
                )}
                {item.finalSale ? (
                  <p className="mb-2 text-xs text-muted-foreground">
                    {finalSaleLabel}
                  </p>
                ) : null}
                {item.purchaseType === "preorder" && (
                  <div className="mb-2 space-y-1 text-xs font-medium text-status-on-info">
                    <p>
                      {formatPreorderDate(item.preorderReleaseDate)
                        ? `Pre-order - ships around ${formatPreorderDate(
                            item.preorderReleaseDate,
                          )}`
                        : "Pre-order"}
                    </p>
                    {preorderPayment ? (
                      <p className="text-muted-foreground">
                        Due now {formatPrice(preorderPayment.dueNow)} /
                        later {formatPrice(preorderPayment.dueLater)}
                      </p>
                    ) : null}
                  </div>
                )}

                {/* Quantity stepper — the same control as the product page,
                    so a shopper adjusts the line without opening a keyboard. */}
                <div className="mt-2">
                  <div className="inline-flex h-9 items-center justify-between rounded-md border border-input bg-background px-1">
                    <button
                      type="button"
                      onClick={() =>
                        void handleQuantityChange(
                          item.productId.toString(),
                          Math.max(lineMin, item.quantity - lineStep),
                          item.variantId?.toString(),
                        )
                      }
                      disabled={isRemoving || item.quantity <= lineMin}
                      aria-label={
                        t.has("common.decreaseQuantity")
                          ? t("common.decreaseQuantity")
                          : "Decrease quantity"
                      }
                      className="inline-flex h-full w-8 items-center justify-center rounded-sm text-foreground transition hover:bg-muted disabled:opacity-40 disabled:hover:bg-transparent"
                    >
                      <Minus className="h-4 w-4" />
                    </button>
                    <span
                      aria-live="polite"
                      aria-label={t("cart.quantity")}
                      className="min-w-6 text-center text-sm font-semibold tabular-nums text-foreground"
                    >
                      {item.quantity}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        void handleQuantityChange(
                          item.productId.toString(),
                          item.quantity + lineStep,
                          item.variantId?.toString(),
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
                      className="inline-flex h-full w-8 items-center justify-center rounded-sm text-foreground transition hover:bg-muted disabled:opacity-40 disabled:hover:bg-transparent"
                    >
                      <Plus className="h-4 w-4" />
                    </button>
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
                              item.productId.toString(),
                              suggested,
                              item.variantId?.toString(),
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

              {/* Price & Remove */}
              <div className="flex flex-col items-end justify-between shrink-0">
                <span className="inline-flex items-center rounded-full border border-border px-2.5 py-0.5 text-sm font-semibold text-foreground">
                  {formatPrice(item.price * item.quantity)}
                </span>
                <button
                  onClick={() => triggerTossRemove(-1)}
                  disabled={isRemoving || Boolean(tossDir)}
                  className="text-sm font-medium text-store-link hover:underline disabled:opacity-50"
                >
                  {isRemoving ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    t("common.remove")
                  )}
                </button>
              </div>
            </div>
            </motion.div>
          </div>
        );
  };

  return (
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

        {/* Interactive Trolley / Bucket Peek Bar */}
        {!isLoading && items.length > 0 ? (
          <div className="border-b border-border/60 bg-muted/30 px-5 py-3">
            <button
              type="button"
              onClick={() => setTrolleyExpanded((prev) => !prev)}
              className="flex w-full items-center justify-between gap-3 rounded-2xl border border-border/60 bg-background/85 px-3.5 py-2.5 text-left shadow-xs transition hover:bg-background active:scale-[0.99]"
            >
              <div className="flex min-w-0 items-center gap-3">
                <motion.div
                  key={items.length}
                  initial={{ scale: 0.88, rotate: -6 }}
                  animate={{ scale: 1, rotate: 0 }}
                  transition={{ type: "spring", stiffness: 420, damping: 20 }}
                  className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/12 text-primary"
                >
                  <ShoppingCart className="h-5 w-5" />
                  <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-bold text-primary-foreground">
                    {items.reduce((sum, it) => sum + it.quantity, 0)}
                  </span>
                </motion.div>
                <div className="min-w-0">
                  <div className="flex items-center -space-x-2">
                    {items.slice(0, 4).map((it, idx) => (
                      <div
                        key={`peek-${it.productId}-${it.variantId ?? idx}`}
                        className="relative h-7 w-7 overflow-hidden rounded-full border-2 border-background bg-muted shadow-xs"
                      >
                        {it.image ? (
                          <AppImage
                            src={it.image}
                            alt={it.name}
                            fill
                            className="object-cover"
                          />
                        ) : (
                          <ShoppingBag className="m-auto h-3.5 w-3.5 text-muted-foreground" />
                        )}
                      </div>
                    ))}
                    {items.length > 4 ? (
                      <span className="inline-flex h-7 w-7 items-center justify-center rounded-full border-2 border-background bg-muted text-[10px] font-bold text-foreground">
                        +{items.length - 4}
                      </span>
                    ) : null}
                  </div>
                  <p className="mt-1 truncate text-[11px] font-medium text-muted-foreground">
                    Swipe any item sideways to toss out · Tap to peek
                  </p>
                </div>
              </div>
              <ChevronDown
                className={`h-4 w-4 shrink-0 text-muted-foreground transition-transform duration-200 ${
                  trolleyExpanded ? "rotate-180" : ""
                }`}
              />
            </button>

            <AnimatePresence initial={false}>
              {trolleyExpanded ? (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.22 }}
                  className="overflow-hidden"
                >
                  <div className="mt-2.5 flex gap-2 overflow-x-auto pb-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                    {items.map((it) => {
                      const k = getItemKey(it.productId.toString(), it.variantId?.toString());
                      return (
                        <div
                          key={`tray-${k}`}
                          className="group relative flex w-20 shrink-0 flex-col items-center rounded-xl border border-border/60 bg-background p-1.5 text-center shadow-xs"
                        >
                          <button
                            type="button"
                            aria-label={`Remove ${it.name}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              void handleRemoveItem(it.productId.toString(), it.variantId?.toString());
                            }}
                            className="absolute -right-1 -top-1 z-10 flex h-5 w-5 items-center justify-center rounded-full bg-destructive text-white shadow-xs transition active:scale-90"
                          >
                            <X className="h-3 w-3" />
                          </button>
                          <div className="relative h-12 w-12 overflow-hidden rounded-lg bg-muted">
                            {it.image ? (
                              <AppImage src={it.image} alt={it.name} fill className="object-contain p-1" />
                            ) : (
                              <ShoppingBag className="m-auto h-4 w-4 text-muted-foreground" />
                            )}
                          </div>
                          <span className="mt-1 w-full truncate text-[10px] font-medium text-foreground">
                            {it.name}
                          </span>
                          <span className="text-[10px] font-bold text-primary">
                            ×{it.quantity}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </motion.div>
              ) : null}
            </AnimatePresence>
          </div>
        ) : null}

        {/* Cart Items */}
        <div className="flex-1 overflow-y-auto">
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
              <Button asChild onClick={() => onOpenChange(false)}>
                <Link href="/products">
                  {t("cart.startShopping")}
                </Link>
              </Button>
            </div>
          ) : (
            <div className="divide-y">
              {sellerGroups.length > 1
                ? sellerGroups.map((group) => (
                    // Labelled as a region so the grouping is not purely
                    // visual — a screen reader announces whose items these are
                    // rather than reading one undifferentiated list.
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
                {formatPrice(subtotal)}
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
                <Button className="rounded-full" disabled>
                  {t("cart.checkout")}
                </Button>
              ) : (
                <Button
                  className="rounded-full"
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
            {/* The logos alone: the cart page and checkout carry the rest. */}
            <CartProtection allFinalSale={false} compact />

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
  );
}
