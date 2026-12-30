"use client";

import { posthogClient } from "@/lib/analytics/posthog-client";
import { useEffect, useState } from "react";
import Link from "@/components/language/link";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { motion } from "motion/react";
import {
  ArrowRight,
  Check,
  CircleAlert,
  Clock3,
  Copy,
  Download,
  Loader2,
  Package,
  ShoppingBag,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { toast } from "@/components/ui/toast-notification";
import { WarningBanner } from "@/components/ui/warning-banner";
import { OrderDownloads } from "@/components/account/order-downloads";
import {
  OrderConfirmedHeroAnimation,
  OrderMilestoneRewardCard,
  type OrderMilestoneRewardConfig,
} from "@/components/checkout/order-complete-animations";
import { RelatedProductsCarousel } from "@/components/products/related-products-carousel";
import type { ModernProduct } from "@/components/products/modern-product-card";
import type { Locale } from "@/config/i18n.config";
import { useCartActions } from "@/hooks/use-cart";
import { useAuth } from "@/hooks/use-auth";
import { useCurrency } from "@/providers/currency-provider";
import { readGuestCheckoutEmail } from "@/lib/checkout/checkout-guest-contact";
import { trackVerifiedPurchase } from "@/lib/analytics/verified-purchase";
import { RAZORPAY_RETURN_PARAM } from "@/lib/payments/razorpay-callback";
import { SSLCOMMERZ_RETURN_PARAM } from "@/lib/payments/sslcommerz-return";
import { BKASH_RETURN_PARAM } from "@/lib/payments/bkash-return";
import { PAYMATE_RETURN_PARAM } from "@/lib/payments/paymate-return";

const PAYMENT_VERIFY_ATTEMPTS = 10;
const PAYMENT_VERIFY_DELAY_MS = 1500;
// ioTec mobile money waits on the payer entering a PIN prompt, which can take
// longer than a redirect flow — poll for longer before falling back to pending.
const IOTEC_VERIFY_ATTEMPTS = 30;
const IOTEC_VERIFY_DELAY_MS = 3000;
// Orange Money payers leave the site to validate with an OTP they generate over
// USSD, so give the same long window as ioTec's PIN prompt.
const ORANGE_MONEY_VERIFY_ATTEMPTS = 30;
const ORANGE_MONEY_VERIFY_DELAY_MS = 3000;
// MTN MoMo pushes a PIN prompt to the payer's phone. Finding the phone and
// typing the PIN takes minutes, and MTN's own request lives that long before
// expiring — so this polls the longest of any gateway (~160s).
const MTN_MOMO_VERIFY_ATTEMPTS = 40;
const MTN_MOMO_VERIFY_DELAY_MS = 4000;

// The user-facing MoMo failure codes, said in words the shopper can act on;
// anything unlisted falls back to the bare code.
const MTN_MOMO_FAILURE_MESSAGES: Record<string, string> = {
  APPROVAL_REJECTED: "The payment request was declined on your phone.",
  EXPIRED: "The payment request expired before it was approved.",
  NOT_ENOUGH_FUNDS: "The mobile money wallet does not have enough funds.",
  PAYER_NOT_FOUND: "That number is not a registered MTN MoMo account.",
  PAYER_LIMIT_REACHED: "This payment exceeds the wallet's transaction limit.",
};

type PaymentVerificationState =
  | "verifying"
  | "confirmed"
  | "pending"
  | "failed"
  // The card was charged, the order was written, and then it was cancelled
  // and refunded — the goods sold out while the card was confirming.
  | "cancelled"
  // The card was charged but no order could be built from the cart, so the
  // payment was sent back.
  | "returned";

/** Cash on delivery with part paid online: what was paid now, and what the courier collects. */
type CodAdvanceReceipt = { paidNow: number; dueOnDelivery: number };

/** The receipt off a verify response, when the order paid a cash-on-delivery advance. */
function readCodAdvanceReceipt(value: unknown): CodAdvanceReceipt | null {
  const receipt = value as Partial<CodAdvanceReceipt> | null | undefined;
  const paidNow = Number(receipt?.paidNow);
  const dueOnDelivery = Number(receipt?.dueOnDelivery);
  return paidNow > 0 && dueOnDelivery >= 0 ? { paidNow, dueOnDelivery } : null;
}

type PaymentVerificationData = {
  status?: string;
  orderCreated?: boolean;
  orderId?: string;
  orderNumber?: string;
  /** See `CardPaymentOutcome` in lib/payments/card-payment-outcome.ts. */
  outcome?: "order_placed" | "order_cancelled" | "payment_returned";
  soldOut?: boolean;
  refunded?: boolean;
  refundedAmount?: number;
  codAdvance?: CodAdvanceReceipt;
};

type PaymentRefundDetails = {
  soldOut: boolean;
  refunded: boolean;
  refundedAmount: number;
};

// Razorpay's callback marks a payment that did not go through with a reason
// token only; its wording never travels in the URL, so it is said here.
const RAZORPAY_FAILED_MESSAGE =
  "Razorpay could not complete this payment. Please try again or choose another payment method.";

// The same for SSLCommerz's return bridge, which forwards only `failed` or
// `cancelled`.
const SSLCOMMERZ_FAILED_MESSAGE =
  "SSLCommerz could not complete this payment. Please try again or choose another payment method.";
const SSLCOMMERZ_CANCELLED_MESSAGE = "Payment was canceled. Please try again.";

// And for bKash's callback bridge. Nothing was taken in either case: a bKash
// payment moves money only when the store executes it.
const BKASH_FAILED_MESSAGE =
  "bKash could not complete this payment. Nothing was charged — please try again or choose another payment method.";
const BKASH_CANCELLED_MESSAGE = "Payment was canceled. Nothing was charged.";

// And for PayMate's return bridge, same shape as SSLCommerz's.
const PAYMATE_FAILED_MESSAGE =
  "PayMate could not complete this payment. Please try again or choose another payment method.";
const PAYMATE_CANCELLED_MESSAGE = "Payment was canceled. Please try again.";

function wait(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * A throttled or briefly unavailable verify endpoint says nothing about the
 * payment itself — keep polling instead of telling the shopper it failed. Nor
 * does a 409: the IPN or webhook holds the checkout attempt's claim while it
 * writes the order, and the answer a moment later is the order.
 */
function isTransientVerifyStatus(status: number) {
  return status === 409 || status === 429 || status >= 500;
}

function isFinalPaymentIntentStatus(status: string) {
  return status === "succeeded";
}

function isPendingPaymentIntentStatus(status: string) {
  return status === "processing" || status === "requires_capture";
}

function isFailedPaymentIntentStatus(status: string) {
  return (
    status === "canceled" ||
    status === "requires_payment_method" ||
    status === "requires_action" ||
    status === "requires_confirmation"
  );
}

function isFinalCheckoutSessionStatus(status: string) {
  return status === "paid" || status === "no_payment_required";
}

function isFailedCheckoutSessionStatus(status: string) {
  return status === "unpaid";
}

export interface CheckoutSuccessContentProps {
  locale?: Locale;
  storeName?: string;
  milestoneReward?: OrderMilestoneRewardConfig;
  trendingProducts?: ModernProduct[];
}

export function CheckoutSuccessContent({
  locale = "en" as Locale,
  storeName = "Storify",
  milestoneReward,
  trendingProducts = [],
}: CheckoutSuccessContentProps) {
  const t = useTranslations();
  const searchParams = useSearchParams();
  const { refreshCart } = useCartActions();
  const { isAuthenticated } = useAuth();
  const { formatPrice } = useCurrency();

  const sessionId = searchParams.get("session_id");
  const orderNumber = searchParams.get("order");
  const paymentIntentId = searchParams.get("payment_intent");
  const paypalOrderId = searchParams.get("paypal_order_id") || searchParams.get("token");
  const paystackReference =
    searchParams.get("paystack_reference") ||
    searchParams.get("reference") ||
    searchParams.get("trxref");
  const pesapalOrderTrackingId =
    searchParams.get("OrderTrackingId") ||
    searchParams.get("orderTrackingId");
  const pesapalMerchantReference =
    searchParams.get("OrderMerchantReference") ||
    searchParams.get("pesapal_reference");
  const iotecTransactionId = searchParams.get("iotec_transaction_id");
  const iotecExternalId = searchParams.get("iotec_external_id");
  const orangeMoneyOrderId = searchParams.get("orange_money_order_id");
  const mtnMomoReferenceId = searchParams.get("mtn_momo_reference_id");
  const razorpayOrderId = searchParams.get(RAZORPAY_RETURN_PARAM.orderId);
  const razorpayPaymentId = searchParams.get(RAZORPAY_RETURN_PARAM.paymentId);
  const razorpaySignature = searchParams.get(RAZORPAY_RETURN_PARAM.signature);
  const razorpayFailed = searchParams.has(RAZORPAY_RETURN_PARAM.error);
  const sslcommerzTranId = searchParams.get(SSLCOMMERZ_RETURN_PARAM.tranId);
  const sslcommerzValId = searchParams.get(SSLCOMMERZ_RETURN_PARAM.valId);
  const sslcommerzError = searchParams.get(SSLCOMMERZ_RETURN_PARAM.error);
  const sslcommerzFailedMessage = sslcommerzError
    ? sslcommerzError === "cancelled"
      ? SSLCOMMERZ_CANCELLED_MESSAGE
      : SSLCOMMERZ_FAILED_MESSAGE
    : null;
  const bkashPaymentId = searchParams.get(BKASH_RETURN_PARAM.paymentId);
  const bkashError = searchParams.get(BKASH_RETURN_PARAM.error);
  const bkashFailedMessage = bkashError
    ? bkashError === "cancelled"
      ? BKASH_CANCELLED_MESSAGE
      : BKASH_FAILED_MESSAGE
    : null;
  const paymateTranId = searchParams.get(PAYMATE_RETURN_PARAM.tranId);
  const paymateError = searchParams.get(PAYMATE_RETURN_PARAM.error);
  const paymateFailedMessage = paymateError
    ? paymateError === "cancelled"
      ? PAYMATE_CANCELLED_MESSAGE
      : PAYMATE_FAILED_MESSAGE
    : null;
  const needsPaymentVerification =
    !!sessionId ||
    !!paypalOrderId ||
    !!paymentIntentId ||
    !!paystackReference ||
    !!pesapalOrderTrackingId ||
    !!pesapalMerchantReference ||
    !!iotecTransactionId ||
    !!iotecExternalId ||
    !!orangeMoneyOrderId ||
    !!mtnMomoReferenceId ||
    !!razorpayPaymentId ||
    !!sslcommerzTranId ||
    !!bkashPaymentId ||
    !!paymateTranId;

  const [verificationState, setVerificationState] =
    useState<PaymentVerificationState>(
      razorpayFailed ||
        sslcommerzFailedMessage ||
        bkashFailedMessage ||
        paymateFailedMessage
        ? "failed"
        : needsPaymentVerification
          ? "verifying"
          : "confirmed",
    );
  const [verificationMessage, setVerificationMessage] = useState<string | null>(
    razorpayFailed
      ? RAZORPAY_FAILED_MESSAGE
      : (sslcommerzFailedMessage ?? bkashFailedMessage ?? paymateFailedMessage),
  );
  const [verifiedOrder, setVerifiedOrder] = useState<string | null>(
    orderNumber,
  );
  const [orderId, setOrderId] = useState<string | null>(null);
  const [codAdvanceReceipt, setCodAdvanceReceipt] = useState<CodAdvanceReceipt | null>(null);
  const [refundDetails, setRefundDetails] =
    useState<PaymentRefundDetails | null>(null);
  const [isDownloading, setIsDownloading] = useState(false);
  const [copiedOrder, setCopiedOrder] = useState(false);
  const [completedOrdersCount, setCompletedOrdersCount] = useState(1);

  useEffect(() => {
    if (verificationState !== "confirmed" || !isAuthenticated) return;
    let cancelled = false;
    fetch("/api/orders?limit=1", { credentials: "same-origin" })
      .then((res) => (res.ok ? res.json() : null))
      .then((payload) => {
        if (cancelled || !payload) return;
        const total = Number(
          payload?.pagination?.total ??
            payload?.data?.pagination?.total ??
            payload?.total ??
            1,
        );
        if (Number.isFinite(total) && total >= 1) {
          setCompletedOrdersCount(Math.floor(total));
        }
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [verificationState, isAuthenticated]);

  const handleCopyOrderNumber = async () => {
    if (!verifiedOrder) return;
    try {
      await navigator.clipboard.writeText(verifiedOrder);
      setCopiedOrder(true);
      toast.success("Order ID copied");
      window.setTimeout(() => setCopiedOrder(false), 2000);
    } catch {
      // Ignore clipboard errors
    }
  };

  useEffect(() => {
    if (verificationState === "confirmed") {
      posthogClient.capture("order_completed", {
        order_number: verifiedOrder,
      });
    }
  }, [verificationState, verifiedOrder]);

  // Settling an order empties the shopper's cart on the server, so the copy
  // held in the browser only needs re-reading, in the background: the
  // confirmation never waits on it. A re-read rather than a delete, so
  // revisiting this page from history leaves a newer cart alone.
  useEffect(() => {
    if (verificationState === "confirmed") void refreshCart(true);
  }, [verificationState, refreshCart]);

  useEffect(() => {
    if (verificationState !== "confirmed") return;
    const controller = new AbortController();
    void trackVerifiedPurchase({ orderId, orderNumber: verifiedOrder, signal: controller.signal });
    return () => controller.abort();
  }, [orderId, verificationState, verifiedOrder]);

  useEffect(() => {
    async function verifyStripePayment() {
      if (!sessionId && !paymentIntentId) return;

      const isPaymentIntent = Boolean(paymentIntentId);
      const query = isPaymentIntent
        ? `payment_intent_id=${encodeURIComponent(paymentIntentId as string)}`
        : `session_id=${encodeURIComponent(sessionId as string)}`;

      try {
        for (let attempt = 0; attempt < PAYMENT_VERIFY_ATTEMPTS; attempt++) {
          if (cancelled) return;

          const res = await fetch(`/api/payments/verify?${query}`);
          const data = await res.json().catch(() => null);

          if (!res.ok || !data?.success) {
            throw new Error(
              data?.message || data?.error || "Payment verification failed",
            );
          }

          const details = (data.data || {}) as PaymentVerificationData;
          const status = String(details.status || "").toLowerCase();
          const isFinalPayment = isPaymentIntent
            ? isFinalPaymentIntentStatus(status)
            : isFinalCheckoutSessionStatus(status);
          const isPendingPayment = isPaymentIntent
            ? isPendingPaymentIntentStatus(status)
            : !isFailedCheckoutSessionStatus(status);
          const isFailedPayment = isPaymentIntent
            ? isFailedPaymentIntentStatus(status)
            : isFailedCheckoutSessionStatus(status);

          // Where the money went decides the page, before whether an order
          // exists: a sold-out order exists too, cancelled and refunded, and
          // thanking the shopper for it told them goods were coming.
          if (details.outcome === "payment_returned") {
            if (!cancelled) {
              setRefundDetails({
                soldOut: false,
                refunded: Boolean(details.refunded),
                refundedAmount: Number(details.refundedAmount || 0),
              });
              setVerificationMessage(null);
              setVerificationState("returned");
            }
            return;
          }

          if (details.orderCreated && details.orderNumber) {
            setVerifiedOrder(details.orderNumber);
            if (details.orderId) setOrderId(details.orderId);
            setCodAdvanceReceipt(readCodAdvanceReceipt(details.codAdvance));
            if (!cancelled) {
              const isCancelled = details.outcome === "order_cancelled";
              const refundedAmount = Number(details.refundedAmount || 0);
              setRefundDetails(
                isCancelled || refundedAmount > 0
                  ? {
                      soldOut: Boolean(details.soldOut),
                      refunded: isCancelled
                        ? Boolean(details.refunded)
                        : true,
                      refundedAmount,
                    }
                  : null,
              );
              setVerificationMessage(null);
              setVerificationState(isCancelled ? "cancelled" : "confirmed");
            }
            return;
          }

          if (isFailedPayment) {
            throw new Error("Payment was not completed");
          }

          if (attempt < PAYMENT_VERIFY_ATTEMPTS - 1) {
            await wait(PAYMENT_VERIFY_DELAY_MS);
            continue;
          }

          if (isFinalPayment || isPendingPayment) {
            setVerificationMessage(
              isFinalPayment
                ? "Stripe confirmed the payment, but the order is still being finalized. Refresh this page in a moment or check My Orders."
                : "Stripe is still processing the payment. We'll confirm the order once processing is complete.",
            );
            setVerificationState("pending");
            return;
          }
        }
      } catch (error) {
        console.error("Failed to verify Stripe payment:", error);
        if (!cancelled) {
          setVerificationMessage(
            error instanceof Error
              ? error.message
              : "Payment verification failed",
          );
          setVerificationState("failed");
        }
      }
    }

    let cancelled = false;
    verifyStripePayment();

    return () => {
      cancelled = true;
    };
  }, [sessionId, paymentIntentId]);

  useEffect(() => {
    async function capturePayPal() {
      if (!paypalOrderId) return;

      try {
        const res = await fetch("/api/payments/paypal/capture", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ orderId: paypalOrderId }),
        });
        const data = await res.json().catch(() => null);
        if (res.ok && data?.success && data.data?.orderNumber) {
          setVerifiedOrder(data.data.orderNumber);
          setCodAdvanceReceipt(readCodAdvanceReceipt(data.data.codAdvance));
          if (data.data.orderId) {
            setOrderId(data.data.orderId);
          }
          setVerificationMessage(null);
          setVerificationState("confirmed");
          return;
        }

        throw new Error(
          data?.message || data?.error || "PayPal payment capture failed",
        );
      } catch (error) {
        console.error("Failed to capture PayPal order:", error);
        setVerificationMessage(
          error instanceof Error ? error.message : "PayPal payment capture failed",
        );
        setVerificationState("failed");
      }
    }

    capturePayPal();
  }, [paypalOrderId]);

  useEffect(() => {
    async function verifyRazorpay() {
      if (!razorpayPaymentId) return;

      try {
        for (let attempt = 0; attempt < PAYMENT_VERIFY_ATTEMPTS; attempt++) {
          if (cancelled) return;

          const res = await fetch("/api/payments/razorpay/verify", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              razorpay_order_id: razorpayOrderId,
              razorpay_payment_id: razorpayPaymentId,
              razorpay_signature: razorpaySignature,
            }),
          });
          const data = await res.json().catch(() => null);
          if (res.ok && data?.success && data.data?.orderNumber) {
            if (cancelled) return;
            setVerifiedOrder(data.data.orderNumber);
            setCodAdvanceReceipt(readCodAdvanceReceipt(data.data.codAdvance));
            if (data.data.orderId) setOrderId(data.data.orderId);
            setVerificationMessage(null);
            setVerificationState("confirmed");
            return;
          }

          // The verify route allows a handful of calls per quarter hour, so a
          // shopper reloading this page can be throttled well after the order
          // was settled. Neither that nor an outage says the payment failed,
          // and the webhook settles it regardless: report it as pending.
          const transient = isTransientVerifyStatus(res.status);
          if (
            transient &&
            res.status !== 429 &&
            attempt < PAYMENT_VERIFY_ATTEMPTS - 1
          ) {
            await wait(PAYMENT_VERIFY_DELAY_MS);
            continue;
          }
          if (transient) {
            if (!cancelled) {
              setVerificationMessage(
                "We could not confirm your Razorpay payment yet. Refresh this page in a moment or check My Orders.",
              );
              setVerificationState("pending");
            }
            return;
          }

          throw new Error(
            data?.message || data?.error || "Razorpay payment verification failed",
          );
        }
      } catch (error) {
        console.error("Failed to verify Razorpay payment:", error);
        if (!cancelled) {
          setVerificationMessage(
            error instanceof Error
              ? error.message
              : "Razorpay payment verification failed",
          );
          setVerificationState("failed");
        }
      }
    }

    let cancelled = false;
    verifyRazorpay();

    return () => {
      cancelled = true;
    };
  }, [razorpayOrderId, razorpayPaymentId, razorpaySignature]);

  useEffect(() => {
    async function verifyPaystack() {
      if (!paystackReference) return;

      try {
        const res = await fetch("/api/payments/paystack/verify", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ reference: paystackReference }),
        });
        const data = await res.json().catch(() => null);
        if (res.ok && data?.success && data.data?.orderNumber) {
          setVerifiedOrder(data.data.orderNumber);
          setCodAdvanceReceipt(readCodAdvanceReceipt(data.data.codAdvance));
          if (data.data.orderId) {
            setOrderId(data.data.orderId);
          }
          setVerificationMessage(null);
          setVerificationState("confirmed");
          return;
        }

        throw new Error(
          data?.message || data?.error || "Paystack payment verification failed",
        );
      } catch (error) {
        console.error("Failed to verify Paystack transaction:", error);
        setVerificationMessage(
          error instanceof Error
            ? error.message
            : "Paystack payment verification failed",
        );
        setVerificationState("failed");
      }
    }

    verifyPaystack();
  }, [paystackReference]);

  useEffect(() => {
    async function verifyPesapal() {
      // Pesapal appends OrderTrackingId to the callback, but our own callback
      // URL carries only the merchant reference — either one must verify.
      if (!pesapalOrderTrackingId && !pesapalMerchantReference) return;

      try {
        for (let attempt = 0; attempt < PAYMENT_VERIFY_ATTEMPTS; attempt++) {
          if (cancelled) return;

          const res = await fetch("/api/payments/pesapal/verify", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              orderTrackingId: pesapalOrderTrackingId || undefined,
              merchantReference: pesapalMerchantReference || undefined,
            }),
          });
          const data = await res.json().catch(() => null);
          if (!res.ok && isTransientVerifyStatus(res.status)) {
            if (attempt < PAYMENT_VERIFY_ATTEMPTS - 1) {
              await wait(PAYMENT_VERIFY_DELAY_MS);
              continue;
            }
            if (!cancelled) {
              setVerificationMessage(
                "Pesapal is still processing the payment. We'll confirm the order when the payment status changes.",
              );
              setVerificationState("pending");
            }
            return;
          }
          if (!res.ok || !data?.success) {
            throw new Error(
              data?.message || data?.error || "Pesapal payment verification failed",
            );
          }

          const status = String(data.data?.status || "").toLowerCase();
          if (status === "completed" && data.data?.orderNumber) {
            setVerifiedOrder(data.data.orderNumber);
            setCodAdvanceReceipt(readCodAdvanceReceipt(data.data.codAdvance));
            if (data.data.orderId) setOrderId(data.data.orderId);
            if (!cancelled) {
              setVerificationMessage(null);
              setVerificationState("confirmed");
            }
            return;
          }

          if (["failed", "reversed", "invalid"].includes(status)) {
            throw new Error(`Pesapal payment status: ${status}`);
          }

          if (attempt < PAYMENT_VERIFY_ATTEMPTS - 1) {
            await wait(PAYMENT_VERIFY_DELAY_MS);
            continue;
          }

          if (!cancelled) {
            setVerificationMessage(
              "Pesapal is still processing the payment. We'll confirm the order when the payment status changes.",
            );
            setVerificationState("pending");
          }
        }
      } catch (error) {
        console.error("Failed to verify Pesapal transaction:", error);
        if (!cancelled) {
          setVerificationMessage(
            error instanceof Error
              ? error.message
              : "Pesapal payment verification failed",
          );
          setVerificationState("failed");
        }
      }
    }

    let cancelled = false;
    void verifyPesapal();

    return () => {
      cancelled = true;
    };
  }, [pesapalOrderTrackingId, pesapalMerchantReference]);

  useEffect(() => {
    async function verifySslcommerz() {
      if (!sslcommerzTranId) return;

      try {
        for (let attempt = 0; attempt < PAYMENT_VERIFY_ATTEMPTS; attempt++) {
          if (cancelled) return;

          const res = await fetch("/api/payments/sslcommerz/verify", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              tranId: sslcommerzTranId,
              valId: sslcommerzValId || undefined,
            }),
          });
          const data = await res.json().catch(() => null);
          if (!res.ok && isTransientVerifyStatus(res.status)) {
            if (attempt < PAYMENT_VERIFY_ATTEMPTS - 1) {
              await wait(PAYMENT_VERIFY_DELAY_MS);
              continue;
            }
            if (!cancelled) {
              setVerificationMessage(
                "We could not confirm your SSLCommerz payment yet. Refresh this page in a moment or check My Orders.",
              );
              setVerificationState("pending");
            }
            return;
          }
          if (!res.ok || !data?.success) {
            throw new Error(
              data?.message ||
                data?.error ||
                "SSLCommerz payment verification failed",
            );
          }

          const status = String(data.data?.status || "").toLowerCase();
          if (status === "paid" && data.data?.orderNumber) {
            if (cancelled) return;
            setVerifiedOrder(data.data.orderNumber);
            if (data.data.orderId) setOrderId(data.data.orderId);
            setCodAdvanceReceipt(readCodAdvanceReceipt(data.data.codAdvance));
            setVerificationMessage(null);
            setVerificationState("confirmed");
            return;
          }

          if (status === "failed") {
            throw new Error(SSLCOMMERZ_FAILED_MESSAGE);
          }

          if (attempt < PAYMENT_VERIFY_ATTEMPTS - 1) {
            await wait(PAYMENT_VERIFY_DELAY_MS);
            continue;
          }

          if (!cancelled) {
            setVerificationMessage(
              "SSLCommerz is still processing the payment. We'll confirm the order when the payment status changes.",
            );
            setVerificationState("pending");
          }
        }
      } catch (error) {
        console.error("Failed to verify SSLCommerz payment:", error);
        if (!cancelled) {
          setVerificationMessage(
            error instanceof Error
              ? error.message
              : "SSLCommerz payment verification failed",
          );
          setVerificationState("failed");
        }
      }
    }

    let cancelled = false;
    void verifySslcommerz();

    return () => {
      cancelled = true;
    };
  }, [sslcommerzTranId, sslcommerzValId]);

  useEffect(() => {
    async function verifyPaymate() {
      if (!paymateTranId) return;

      try {
        for (let attempt = 0; attempt < PAYMENT_VERIFY_ATTEMPTS; attempt++) {
          if (cancelled) return;

          const res = await fetch("/api/payments/paymate/verify", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ tranId: paymateTranId }),
          });
          const data = await res.json().catch(() => null);
          if (!res.ok && isTransientVerifyStatus(res.status)) {
            if (attempt < PAYMENT_VERIFY_ATTEMPTS - 1) {
              await wait(PAYMENT_VERIFY_DELAY_MS);
              continue;
            }
            if (!cancelled) {
              setVerificationMessage(
                "We could not confirm your PayMate payment yet. Refresh this page in a moment or check My Orders.",
              );
              setVerificationState("pending");
            }
            return;
          }
          if (!res.ok || !data?.success) {
            throw new Error(
              data?.message || data?.error || "PayMate payment verification failed",
            );
          }

          const status = String(data.data?.status || "").toLowerCase();
          if (status === "paid" && data.data?.orderNumber) {
            if (cancelled) return;
            setVerifiedOrder(data.data.orderNumber);
            setCodAdvanceReceipt(readCodAdvanceReceipt(data.data.codAdvance));
            if (data.data.orderId) setOrderId(data.data.orderId);
            setVerificationMessage(null);
            setVerificationState("confirmed");
            return;
          }

          if (status === "failed") {
            throw new Error(PAYMATE_FAILED_MESSAGE);
          }

          if (attempt < PAYMENT_VERIFY_ATTEMPTS - 1) {
            await wait(PAYMENT_VERIFY_DELAY_MS);
            continue;
          }

          if (!cancelled) {
            setVerificationMessage(
              "PayMate is still processing the payment. We'll confirm the order when the payment status changes.",
            );
            setVerificationState("pending");
          }
        }
      } catch (error) {
        console.error("Failed to verify PayMate payment:", error);
        if (!cancelled) {
          setVerificationMessage(
            error instanceof Error
              ? error.message
              : "PayMate payment verification failed",
          );
          setVerificationState("failed");
        }
      }
    }

    let cancelled = false;
    void verifyPaymate();

    return () => {
      cancelled = true;
    };
  }, [paymateTranId]);

  useEffect(() => {
    async function verifyBkash() {
      if (!bkashPaymentId) return;

      try {
        for (let attempt = 0; attempt < PAYMENT_VERIFY_ATTEMPTS; attempt++) {
          if (cancelled) return;

          // The verify executes the approved payment — once, server-side —
          // and answers where it stands.
          const res = await fetch("/api/payments/bkash/verify", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ paymentId: bkashPaymentId }),
          });
          const data = await res.json().catch(() => null);
          if (!res.ok && isTransientVerifyStatus(res.status)) {
            if (attempt < PAYMENT_VERIFY_ATTEMPTS - 1) {
              await wait(PAYMENT_VERIFY_DELAY_MS);
              continue;
            }
            if (!cancelled) {
              setVerificationMessage(
                "We could not confirm your bKash payment yet. Refresh this page in a moment or check My Orders.",
              );
              setVerificationState("pending");
            }
            return;
          }
          if (!res.ok || !data?.success) {
            throw new Error(
              data?.message || data?.error || "bKash payment verification failed",
            );
          }

          const status = String(data.data?.status || "").toLowerCase();
          if (status === "completed" && data.data?.orderNumber) {
            if (cancelled) return;
            setVerifiedOrder(data.data.orderNumber);
            if (data.data.orderId) setOrderId(data.data.orderId);
            setCodAdvanceReceipt(readCodAdvanceReceipt(data.data.codAdvance));
            setVerificationMessage(null);
            setVerificationState("confirmed");
            return;
          }

          if (status === "failed") {
            throw new Error(BKASH_FAILED_MESSAGE);
          }

          if (attempt < PAYMENT_VERIFY_ATTEMPTS - 1) {
            await wait(PAYMENT_VERIFY_DELAY_MS);
            continue;
          }

          if (!cancelled) {
            setVerificationMessage(
              "bKash has not confirmed the payment yet. We'll confirm the order as soon as it does.",
            );
            setVerificationState("pending");
          }
        }
      } catch (error) {
        console.error("Failed to verify bKash payment:", error);
        if (!cancelled) {
          setVerificationMessage(
            error instanceof Error
              ? error.message
              : "bKash payment verification failed",
          );
          setVerificationState("failed");
        }
      }
    }

    let cancelled = false;
    void verifyBkash();

    return () => {
      cancelled = true;
    };
  }, [bkashPaymentId]);

  useEffect(() => {
    async function verifyIotec() {
      // Mobile money lands here with the transaction id; card payments come
      // back from ioTec's hosted page with only the external reference.
      if (!iotecTransactionId && !iotecExternalId) return;

      try {
        for (let attempt = 0; attempt < IOTEC_VERIFY_ATTEMPTS; attempt++) {
          if (cancelled) return;

          const res = await fetch("/api/payments/iotec/verify", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              transactionId: iotecTransactionId || undefined,
              externalId: iotecExternalId || undefined,
            }),
          });
          const data = await res.json().catch(() => null);
          if (!res.ok && isTransientVerifyStatus(res.status)) {
            if (attempt < IOTEC_VERIFY_ATTEMPTS - 1) {
              await wait(IOTEC_VERIFY_DELAY_MS);
              continue;
            }
            if (!cancelled) {
              setVerificationMessage(
                "We're still waiting for your payment confirmation. We'll confirm the order as soon as the payment goes through.",
              );
              setVerificationState("pending");
            }
            return;
          }
          if (!res.ok || !data?.success) {
            throw new Error(
              data?.message || data?.error || "ioTec payment verification failed",
            );
          }

          const status = String(data.data?.status || "").toLowerCase();
          if (status === "completed" && data.data?.orderNumber) {
            setVerifiedOrder(data.data.orderNumber);
            setCodAdvanceReceipt(readCodAdvanceReceipt(data.data.codAdvance));
            if (data.data.orderId) setOrderId(data.data.orderId);
            if (!cancelled) {
              setVerificationMessage(null);
              setVerificationState("confirmed");
            }
            return;
          }

          if (["failed", "invalid"].includes(status)) {
            throw new Error(`ioTec payment status: ${status}`);
          }

          if (attempt < IOTEC_VERIFY_ATTEMPTS - 1) {
            await wait(IOTEC_VERIFY_DELAY_MS);
            continue;
          }

          if (!cancelled) {
            setVerificationMessage(
              "We're still waiting for your payment confirmation. We'll confirm the order as soon as the payment goes through.",
            );
            setVerificationState("pending");
          }
        }
      } catch (error) {
        console.error("Failed to verify ioTec transaction:", error);
        if (!cancelled) {
          setVerificationMessage(
            error instanceof Error
              ? error.message
              : "ioTec payment verification failed",
          );
          setVerificationState("failed");
        }
      }
    }

    let cancelled = false;
    void verifyIotec();

    return () => {
      cancelled = true;
    };
  }, [iotecTransactionId, iotecExternalId]);

  useEffect(() => {
    async function verifyOrangeMoney() {
      if (!orangeMoneyOrderId) return;

      try {
        for (
          let attempt = 0;
          attempt < ORANGE_MONEY_VERIFY_ATTEMPTS;
          attempt++
        ) {
          if (cancelled) return;

          const res = await fetch("/api/payments/orange-money/verify", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ orderId: orangeMoneyOrderId }),
          });
          const data = await res.json().catch(() => null);
          if (!res.ok && isTransientVerifyStatus(res.status)) {
            if (attempt < ORANGE_MONEY_VERIFY_ATTEMPTS - 1) {
              await wait(ORANGE_MONEY_VERIFY_DELAY_MS);
              continue;
            }
            if (!cancelled) {
              setVerificationMessage(
                "We're still waiting for your payment confirmation. We'll confirm the order as soon as the payment goes through.",
              );
              setVerificationState("pending");
            }
            return;
          }
          if (!res.ok || !data?.success) {
            throw new Error(
              data?.message ||
                data?.error ||
                "Orange Money payment verification failed",
            );
          }

          const status = String(data.data?.status || "").toLowerCase();
          if (status === "completed" && data.data?.orderNumber) {
            setVerifiedOrder(data.data.orderNumber);
            setCodAdvanceReceipt(readCodAdvanceReceipt(data.data.codAdvance));
            if (data.data.orderId) setOrderId(data.data.orderId);
            if (!cancelled) {
              setVerificationMessage(null);
              setVerificationState("confirmed");
            }
            return;
          }

          if (["failed", "invalid"].includes(status)) {
            throw new Error(`Orange Money payment status: ${status}`);
          }

          if (attempt < ORANGE_MONEY_VERIFY_ATTEMPTS - 1) {
            await wait(ORANGE_MONEY_VERIFY_DELAY_MS);
            continue;
          }

          if (!cancelled) {
            setVerificationMessage(
              "We're still waiting for your payment confirmation. We'll confirm the order as soon as the payment goes through.",
            );
            setVerificationState("pending");
          }
        }
      } catch (error) {
        console.error("Failed to verify Orange Money transaction:", error);
        if (!cancelled) {
          setVerificationMessage(
            error instanceof Error
              ? error.message
              : "Orange Money payment verification failed",
          );
          setVerificationState("failed");
        }
      }
    }

    let cancelled = false;
    void verifyOrangeMoney();

    return () => {
      cancelled = true;
    };
  }, [orangeMoneyOrderId]);

  useEffect(() => {
    async function verifyMtnMomo() {
      if (!mtnMomoReferenceId) return;

      try {
        for (let attempt = 0; attempt < MTN_MOMO_VERIFY_ATTEMPTS; attempt++) {
          if (cancelled) return;

          const res = await fetch("/api/payments/mtn-momo/verify", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ referenceId: mtnMomoReferenceId }),
          });
          const data = await res.json().catch(() => null);
          if (!res.ok && isTransientVerifyStatus(res.status)) {
            if (attempt < MTN_MOMO_VERIFY_ATTEMPTS - 1) {
              await wait(MTN_MOMO_VERIFY_DELAY_MS);
              continue;
            }
            if (!cancelled) {
              setVerificationMessage(
                "We're still waiting for your payment confirmation. We'll confirm the order as soon as the payment goes through.",
              );
              setVerificationState("pending");
            }
            return;
          }
          if (!res.ok || !data?.success) {
            throw new Error(
              data?.message ||
                data?.error ||
                "MTN MoMo payment verification failed",
            );
          }

          const status = String(data.data?.status || "").toLowerCase();
          if (status === "completed" && data.data?.orderNumber) {
            setVerifiedOrder(data.data.orderNumber);
            setCodAdvanceReceipt(readCodAdvanceReceipt(data.data.codAdvance));
            if (data.data.orderId) setOrderId(data.data.orderId);
            if (!cancelled) {
              setVerificationMessage(null);
              setVerificationState("confirmed");
            }
            return;
          }

          if (status === "failed") {
            const reason = String(data.data?.reason || "").toUpperCase();
            throw new Error(
              MTN_MOMO_FAILURE_MESSAGES[reason] ||
                (reason
                  ? `MTN MoMo payment failed: ${reason}`
                  : "MTN MoMo payment failed"),
            );
          }

          if (attempt < MTN_MOMO_VERIFY_ATTEMPTS - 1) {
            await wait(MTN_MOMO_VERIFY_DELAY_MS);
            continue;
          }

          if (!cancelled) {
            setVerificationMessage(
              "We're still waiting for your payment confirmation. We'll confirm the order as soon as the payment goes through.",
            );
            setVerificationState("pending");
          }
        }
      } catch (error) {
        console.error("Failed to verify MTN MoMo transaction:", error);
        if (!cancelled) {
          setVerificationMessage(
            error instanceof Error
              ? error.message
              : "MTN MoMo payment verification failed",
          );
          setVerificationState("failed");
        }
      }
    }

    let cancelled = false;
    void verifyMtnMomo();

    return () => {
      cancelled = true;
    };
  }, [mtnMomoReferenceId]);

  const handleDownloadInvoice = async () => {
    const invoiceId = orderId || verifiedOrder;
    if (!invoiceId) return;

    setIsDownloading(true);
    try {
      // The session-authenticated route only serves the signed-in shopper
      // their own order, so a guest goes through the public tracking endpoint
      // instead, proving ownership with the order number plus the email the
      // checkout stashed for this tab before redirecting to payment. When the
      // stash is missing — or the auth state simply hasn't resolved yet — the
      // session route is still the right attempt: the cookie, if any, rides
      // along regardless of what the client-side auth hook has loaded.
      const guestEmail = isAuthenticated ? null : readGuestCheckoutEmail();
      const res =
        !isAuthenticated && guestEmail && verifiedOrder
          ? await fetch("/api/orders/track/invoice", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                orderNumber: verifiedOrder,
                identifier: guestEmail,
              }),
            })
          : await fetch(`/api/orders/${invoiceId}/invoice`);
      if (!res.ok) throw new Error("Failed to download invoice");

      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `invoice-${verifiedOrder || invoiceId}.pdf`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (error) {
      // Both routes only serve the shopper their own order, so a stale
      // session, a cleared guest-email stash (new tab, tab closed) or someone
      // else's order number lands here. Without a toast the click looked like
      // a no-op.
      console.error("Failed to download invoice:", error);
      toast.error(t("orders.invoiceDownloadFailed"));
    } finally {
      setIsDownloading(false);
    }
  };

  if (verificationState === "verifying") {
    return (
      <div className="container mx-auto px-4 py-16">
        <Card className="max-w-lg mx-auto text-center">
          <CardContent className="pt-8 pb-8">
            <Loader2 className="h-12 w-12 mx-auto text-store-link animate-spin mb-4" />
            <h1 className="text-xl font-bold mb-2">
              {t("checkout.verifyingPayment")}
            </h1>
            <p className="text-muted-foreground">
              {t("checkout.pleaseWait")}
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (verificationState === "pending") {
    return (
      <div className="container mx-auto px-4 py-16">
        <Card className="max-w-lg mx-auto text-center">
          <CardContent className="pt-8 pb-8">
            <Clock3 className="h-16 w-16 mx-auto text-store-link mb-4" />
            <h1 className="text-xl font-bold mb-2">
              Payment confirmation pending
            </h1>
            <p className="text-muted-foreground mb-6">
              {verificationMessage ||
                "We're still confirming your order. Please check back shortly."}
            </p>
            <div className="flex flex-col sm:flex-row gap-3 justify-center">
              <Button asChild>
                <Link href="/account/orders">
                  {t("orders.viewOrders")}
                </Link>
              </Button>
              <Button variant="outline" asChild>
                <Link href="/products">
                  {t("cart.continueShopping")}
                  <ArrowRight className="ml-2 h-4 w-4" />
                </Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (verificationState === "failed") {
    return (
      <div className="container mx-auto px-4 py-16">
        <Card className="max-w-lg mx-auto text-center">
          <CardContent className="pt-8 pb-8">
            <CircleAlert className="h-16 w-16 mx-auto text-destructive mb-4" />
            <h1 className="text-xl font-bold mb-2">
              Payment could not be confirmed
            </h1>
            <p className="text-muted-foreground mb-6">
              {verificationMessage ||
                "We could not confirm this payment. Please try again."}
            </p>
            <div className="flex flex-col sm:flex-row gap-3 justify-center">
              <Button asChild>
                <Link href="/checkout">
                  {t("common.tryAgain")}
                </Link>
              </Button>
              <Button variant="outline" asChild>
                <Link href="/products">
                  {t("cart.continueShopping")}
                </Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (verificationState === "cancelled" || verificationState === "returned") {
    const isReturned = verificationState === "returned";
    const refunded = Boolean(refundDetails?.refunded);
    const refundedAmount = refundDetails?.refundedAmount ?? 0;
    const title = isReturned
      ? t("checkout.paymentReturnedTitle")
      : refundDetails?.soldOut
        ? t("checkout.orderSoldOutTitle")
        : t("checkout.orderCancelledTitle");
    const description = isReturned
      ? refunded
        ? t("checkout.paymentReturnedRefunded")
        : t("checkout.paymentReturnedRefundPending")
      : refunded && refundedAmount > 0
        ? t("checkout.orderCancelledRefunded", {
            amount: formatPrice(refundedAmount),
          })
        : t("checkout.orderCancelledRefundPending");

    return (
      <div className="container mx-auto px-4 py-16">
        <Card className="max-w-lg mx-auto text-center">
          <CardContent className="pt-8 pb-8">
            <CircleAlert className="h-16 w-16 mx-auto text-amber-500 mb-4" />
            <h1 className="text-xl font-bold mb-2">{title}</h1>
            <p className="text-muted-foreground mb-6">{description}</p>

            {!isReturned && verifiedOrder && (
              <div className="bg-muted/50 rounded-lg p-4 mb-6">
                <div className="flex items-center justify-center gap-2 text-sm">
                  <Package className="h-4 w-4" />
                  <span>
                    {t("checkout.orderNumber")}
                    : <strong>{verifiedOrder}</strong>
                  </span>
                </div>
              </div>
            )}

            <div className="flex flex-col sm:flex-row gap-3 justify-center">
              <Button asChild>
                <Link href="/products">
                  {t("cart.continueShopping")}
                  <ArrowRight className="ml-2 h-4 w-4" />
                </Link>
              </Button>
              <Button variant="outline" asChild>
                {isReturned ? (
                  <Link href="/cart">{t("cart.viewCart")}</Link>
                ) : (
                  <Link href="/account/orders">
                    {t("orders.viewOrders")}
                  </Link>
                )}
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  const effectiveMilestone: OrderMilestoneRewardConfig = milestoneReward ?? {
    enabled: true,
    targetOrders: 5,
    title: `Complete 5 orders to unlock a free ${storeName} Credit Card`,
    description:
      "Keep shopping to unlock a free virtual store credit card for fast online payments.",
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:py-12">
      <div className="mx-auto max-w-lg space-y-5">
        {/* Main Order Confirmed Card */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
        >
          <Card className="overflow-hidden rounded-[28px] border-border/60 bg-background/95 text-center shadow-xl shadow-black/5">
            <CardContent className="space-y-5 px-5 pt-7 pb-7 sm:px-7">
              {/* Stage 1 Animation: Green Checkmark + Congratulations Burst */}
              <OrderConfirmedHeroAnimation storeName={storeName} />

              <div className="space-y-1.5">
                <h1 className="text-2xl font-bold tracking-tight text-foreground">
                  {t("checkout.orderSuccess")}
                </h1>
                <p className="text-sm leading-relaxed text-muted-foreground">
                  {t("checkout.orderSuccessDescription")}
                </p>
              </div>

              {refundDetails && refundDetails.refundedAmount > 0 && (
                <WarningBanner className="text-start">
                  {t("checkout.itemsDroppedRefunded", {
                    amount: formatPrice(refundDetails.refundedAmount),
                  })}
                </WarningBanner>
              )}

              {/* Order ID Box with Copy + COD Advance Breakdown */}
              {verifiedOrder && (
                <motion.div
                  initial={{ opacity: 0, scale: 0.96 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ delay: 0.2, duration: 0.3 }}
                  className="rounded-2xl border border-border/60 bg-muted/40 p-4"
                >
                  <div className="flex items-center justify-between gap-2 text-sm">
                    <div className="flex min-w-0 items-center gap-2">
                      <Package className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                      <span className="truncate text-muted-foreground">
                        {t("checkout.orderNumber")}:{" "}
                        <strong className="font-mono text-foreground">{verifiedOrder}</strong>
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleCopyOrderNumber()}
                      className="inline-flex shrink-0 items-center gap-1 rounded-full border border-border/70 bg-background px-2.5 py-1 text-[11px] font-semibold text-foreground transition-colors hover:bg-muted"
                    >
                      {copiedOrder ? (
                        <>
                          <Check className="h-3 w-3 text-emerald-600" />
                          <span>Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3 w-3" />
                          <span>Copy</span>
                        </>
                      )}
                    </button>
                  </div>

                  {codAdvanceReceipt ? (
                    <div className="mt-3 space-y-1 border-t border-border/50 pt-3 text-sm">
                      <div className="flex items-center justify-between">
                        <span className="text-muted-foreground">
                          {t.has("checkout.codAdvance.paidNow")
                            ? t("checkout.codAdvance.paidNow")
                            : "Paid now"}
                        </span>
                        <span className="font-semibold tabular-nums">
                          {formatPrice(codAdvanceReceipt.paidNow)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between font-medium">
                        <span>
                          {t.has("checkout.codAdvance.dueOnDelivery")
                            ? t("checkout.codAdvance.dueOnDelivery")
                            : "Due on delivery"}
                        </span>
                        <span className="font-semibold tabular-nums">
                          {formatPrice(codAdvanceReceipt.dueOnDelivery)}
                        </span>
                      </div>
                    </div>
                  ) : null}
                </motion.div>
              )}

              {/* Stage 2 Animation: Repeat-Order Milestone Reward Card with Cheeky Animated Checkboxes */}
              {effectiveMilestone.enabled ? (
                <OrderMilestoneRewardCard
                  config={effectiveMilestone}
                  completedOrders={completedOrdersCount}
                  storeName={storeName}
                />
              ) : null}

              {/* 3 Animated Bottom Action Options */}
              <motion.div
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.45, duration: 0.35 }}
                className="grid grid-cols-1 gap-2.5 pt-1 sm:grid-cols-3"
              >
                {(orderId || verifiedOrder) ? (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={handleDownloadInvoice}
                    disabled={isDownloading}
                    className="h-11 rounded-2xl border-border/70 text-xs font-semibold transition-transform active:scale-[0.98]"
                  >
                    {isDownloading ? (
                      <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
                    ) : (
                      <Download className="mr-1.5 h-4 w-4" />
                    )}
                    {t("checkout.downloadInvoice")}
                  </Button>
                ) : null}

                <Button
                  asChild
                  variant="outline"
                  className="h-11 rounded-2xl border-border/70 text-xs font-semibold transition-transform active:scale-[0.98]"
                >
                  <Link href="/account/orders">
                    <ShoppingBag className="mr-1.5 h-4 w-4" />
                    {t("orders.viewOrders")}
                  </Link>
                </Button>

                <Button
                  asChild
                  className="h-11 rounded-2xl text-xs font-semibold transition-transform active:scale-[0.98]"
                >
                  <Link href="/products">
                    {t("cart.continueShopping")}
                    <ArrowRight className="ml-1.5 h-4 w-4" />
                  </Link>
                </Button>
              </motion.div>
            </CardContent>
          </Card>
        </motion.div>

        {/* Digital files bought with this order — downloadable right away */}
        {(orderId || verifiedOrder) && (
          <div className="text-left">
            <OrderDownloads orderId={orderId || verifiedOrder!} />
          </div>
        )}
      </div>

      {/* Top Trending Horizontal Product Row (like product page "You might also like") */}
      {trendingProducts.length > 0 ? (
        <div className="mt-12">
          <RelatedProductsCarousel
            products={trendingProducts}
            locale={locale}
            title="Top Trending"
            appearance="electronics"
          />
        </div>
      ) : null}
    </div>
  );
}
