"use client";

import { posthogClient } from "@/lib/analytics/posthog-client";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { Tag, X, Loader2, Check } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast-notification";
import { cn } from "@/lib/utils";
import { useCurrency } from "@/providers/currency-provider";
import { isFreeShippingCouponType } from "@/lib/catalog/discounts";
import { useFallbackTranslator } from "@/hooks/use-fallback-translator";

interface CartItem {
  productId: string;
  price: number;
  quantity: number;
  categoryId?: string;
  /** Priced by a quote offer: the coupon leaves the line out. */
  quoted?: boolean;
}

interface CouponInputProps {
  cartItems: CartItem[];
  subtotal: number;
  shippingCost: number;
  /** Each seller's delivery, when the cart is rated per seller. */
  shippingByVendor?: Record<string, number>;
  onApply: (couponData: {
    code: string;
    discount: number;
    type: string;
    discountTarget?: "subtotal" | "shipping";
    maxDiscount?: number;
    vendorShares?: Record<string, number>;
    eligibleProductIds?: string[];
    shippingVendorId?: string;
  }) => void;
  onRemove: () => void;
  appliedCoupon?: {
    code: string;
    discount: number;
    type?: string;
    discountTarget?: "subtotal" | "shipping";
  } | null;
  className?: string;
}

function getCouponErrorMessage(payload: unknown, fallback: string) {
  if (!payload || typeof payload !== "object") return fallback;

  const errors = "errors" in payload ? payload.errors : null;
  if (errors && typeof errors === "object") {
    const firstFieldErrors = Object.values(
      errors as Record<string, unknown>,
    )[0];
    if (
      Array.isArray(firstFieldErrors) &&
      typeof firstFieldErrors[0] === "string"
    ) {
      return firstFieldErrors[0];
    }
  }

  const message = "message" in payload ? payload.message : null;
  return typeof message === "string" && message.trim() ? message : fallback;
}

function getThrowableMessage(error: unknown, fallback: string) {
  return error instanceof Error && error.message ? error.message : fallback;
}

export function CouponInput({
  cartItems,
  subtotal,
  shippingCost,
  shippingByVendor,
  onApply,
  onRemove,
  appliedCoupon,
  className,
}: CouponInputProps) {
  const t = useTranslations();
  const tf = useFallbackTranslator(t);
  const { formatPrice } = useCurrency();
  const [code, setCode] = useState("");
  const [isValidating, setIsValidating] = useState(false);
  const appliedToShipping =
    appliedCoupon?.discountTarget === "shipping" ||
    isFreeShippingCouponType(appliedCoupon?.type);

  const handleApply = async () => {
    if (!code.trim()) {
      toast.error(
        t("coupon.enterCode")
      );
      return;
    }

    setIsValidating(true);

    try {
      const res = await fetch("/api/coupons/validate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: code.trim(),
          cartItems,
          subtotal,
          shippingCost,
          ...(shippingByVendor ? { shippingByVendor } : {}),
        }),
      });

      // Optional-chained: the body is already `null` when it would not parse,
      // and a 200 carrying something that is not JSON used to throw a
      // TypeError here instead of the coupon error the shopper needs to read.
      const data = await res.json().catch(() => null);

      if (!res.ok || !data?.success) {
        throw new Error(
          getCouponErrorMessage(
            data,
            t("coupon.invalid"),
          ),
        );
      }

      onApply({
        code: data.data.code,
        discount: data.data.discount,
        type: data.data.type,
        discountTarget: data.data.discountTarget,
        maxDiscount: data.data.maxDiscount,
        vendorShares: data.data.vendorShares,
        eligibleProductIds: data.data.eligibleProductIds,
        shippingVendorId: data.data.shippingVendorId,
      });
      posthogClient.capture("coupon_applied", {
        coupon_code: data.data.code,
        discount_type: data.data.type,
        discount_amount: data.data.discount,
        discount_target: data.data.discountTarget,
      });

      // What the coupon was worth, which is the whole reason the shopper
      // typed it. It used to be passed to next-intl as `defaultMessage` — a
      // react-intl idea that next-intl has no notion of, so the values were
      // dropped and every shopper saw a bare "Coupon applied!". The saving is
      // a real placeholder now, interpolated into the fallback too.
      toast.success(
        data.data.discountTarget === "shipping"
          ? t("coupon.freeShippingApplied")
          : tf("coupon.appliedWithSavings", "Coupon applied! You save {amount}", {
              amount: formatPrice(data.data.discount),
            }),
      );
      setCode("");
    } catch (error: unknown) {
      toast.error(
        getThrowableMessage(
          error,
          t("coupon.invalid"),
        ),
      );
    } finally {
      setIsValidating(false);
    }
  };

  const handleRemove = () => {
    onRemove();
    setCode("");
    toast.success(t("coupon.removed"));
  };

  if (appliedCoupon) {
    const appliedCouponDetail = appliedToShipping
      ? appliedCoupon.discount > 0
        ? `(${t("common.shipping")}: -${formatPrice(
            appliedCoupon.discount,
          )})`
        : `(${t("common.shipping")})`
      : `(-${formatPrice(appliedCoupon.discount)})`;

    return (
      <div
        className={cn(
          "flex items-center justify-between p-3 bg-status-positive text-status-on-positive rounded-lg border border-current/20",
          className
        )}
      >
        <div className="flex items-center gap-2">
          <Check className="h-4 w-4 text-status-on-positive" />
          <span className="font-medium text-status-on-positive">
            {appliedCoupon.code}
          </span>
          <span className="text-sm text-status-on-positive">
            {appliedCouponDetail}
          </span>
        </div>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={handleRemove}
          className="text-status-on-positive hover:bg-status-positive"
        >
          <X className="h-4 w-4" />
        </Button>
      </div>
    );
  }

  return (
    <div className={cn("isolate space-y-2", className)}>
      <div className="flex items-center gap-2">
        <div className="relative flex-1 min-w-0">
          <Tag
            className="pointer-events-none absolute left-3 top-1/2 z-10 h-4 w-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            type="text"
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            onKeyDown={(event) => {
              if (event.key !== "Enter") return;
              event.preventDefault();
              if (isValidating || !code.trim()) return;
              void handleApply();
            }}
            placeholder={t("coupon.placeholder")}
            className="h-10 rounded-xl border-border/70 bg-background/80 pl-9 pr-3 text-sm shadow-none focus-visible:ring-1 focus-visible:ring-ring focus-visible:ring-offset-0"
            disabled={isValidating}
          />
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="h-10 shrink-0 rounded-xl border-border/70 bg-background/80 px-4 text-xs font-semibold shadow-none transition-colors hover:bg-muted/60 focus-visible:ring-1 focus-visible:ring-ring focus-visible:ring-offset-0"
          onClick={handleApply}
          disabled={isValidating || !code.trim()}
        >
          {isValidating ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            t("coupon.apply")
          )}
        </Button>
      </div>
    </div>
  );
}
