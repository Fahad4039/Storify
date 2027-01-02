"use client";

import { useState } from "react";
import {
  BadgeCheck,
  Calendar,
  Clock,
  MessageCircle,
  Send,
  Sparkles,
  Store,
} from "lucide-react";
import Link from "@/components/language/link";
import { AppImage } from "@/components/ui/app-image";
import { ProductWhatsAppChatSheet } from "@/components/chat/product-whatsapp-chat-sheet";

interface ProductOverviewStoreChatProps {
  locale: string;
  productId: string;
  productName: string;
  productImage?: string;
  priceLabel?: string;
  vendorId?: string;
  vendorName: string;
  vendorSlug?: string;
  vendorLogo?: string;
  vendorBanner?: string;
  vendorVerified?: boolean;
  vendorCreatedAt?: string;
  publishedFormatted?: string | null;
}

function bannerHue(storeName: string): number {
  let hash = 0;
  for (let i = 0; i < storeName.length; i += 1) {
    hash = (hash * 31 + storeName.charCodeAt(i)) % 360;
  }
  return hash;
}

const QUICK_CHAT_OPTIONS = [
  "Is this item in stock & ready to ship?",
  "How long does delivery take?",
  "What is the warranty or return policy?",
] as const;

/**
 * End-of-Overview Store Banner + Inline "Ask about this product" Chat Box + Published Date (Storify 1.0.3).
 */
export function ProductOverviewStoreChat({
  locale,
  productId,
  productName,
  productImage,
  priceLabel,
  vendorId,
  vendorName,
  vendorSlug,
  vendorLogo,
  vendorBanner,
  vendorVerified = false,
  vendorCreatedAt,
  publishedFormatted,
}: ProductOverviewStoreChatProps) {
  const [chatOpen, setChatOpen] = useState(false);

  const hue = bannerHue(vendorName || "Storify");
  let sinceYear: number | null = null;
  if (vendorCreatedAt) {
    const parsed = new Date(vendorCreatedAt);
    if (!Number.isNaN(parsed.getTime())) {
      sinceYear = parsed.getFullYear();
    }
  }
  const currentYear = new Date().getFullYear();
  const isNewStore = !sinceYear || sinceYear >= currentYear;
  const storeHref = vendorSlug ? `/sellers/${encodeURIComponent(vendorSlug)}` : null;

  return (
    <div className="mt-5 space-y-4">
      {/* Store Banner matching the Store page banner size */}
      <div className="overflow-hidden rounded-2xl border border-border/60 bg-transparent dark:border-white/15">
        <div className="relative aspect-[1360/314] max-h-40 w-full overflow-hidden bg-muted lg:max-h-48">
          {vendorBanner ? (
            <AppImage
              src={vendorBanner}
              alt={`${vendorName} banner`}
              fill
              sizes="(max-width: 768px) 100vw, 896px"
              className="object-cover"
            />
          ) : (
            <div
              aria-hidden="true"
              className="h-full w-full"
              style={{
                backgroundImage: `linear-gradient(120deg, hsl(${hue} 42% 86%), hsl(${
                  (hue + 42) % 360
                } 38% 72%))`,
              }}
            />
          )}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-black/45 via-black/15 to-transparent"
          />
        </div>

        {/* Left Store Photo + Store Name + Verified Blue Tick + Since Year / New Store */}
        <div className="flex items-center gap-3.5 px-4 pb-4 pt-3 sm:px-5">
          <div className="-mt-9 relative h-16 w-16 shrink-0 overflow-hidden rounded-2xl border-2 border-background bg-background shadow-md sm:-mt-10 sm:h-18 sm:w-18">
            {vendorLogo ? (
              <AppImage
                src={vendorLogo}
                alt={vendorName}
                fill
                sizes="72px"
                className="object-cover"
              />
            ) : (
              <span className="flex h-full w-full items-center justify-center bg-muted text-foreground">
                <Store className="h-6 w-6" aria-hidden />
              </span>
            )}
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              {storeHref ? (
                <Link
                  href={storeHref}
                  className="truncate text-base font-bold text-foreground hover:underline"
                >
                  {vendorName}
                </Link>
              ) : (
                <span className="truncate text-base font-bold text-foreground">
                  {vendorName}
                </span>
              )}
              {vendorVerified ? (
                <BadgeCheck
                  className="h-4.5 w-4.5 shrink-0 fill-sky-500 text-white"
                  aria-label="Verified Seller"
                />
              ) : null}
            </div>

            <div className="mt-0.5 flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
              {isNewStore ? (
                <>
                  <Sparkles className="h-3.5 w-3.5 shrink-0 text-amber-500" aria-hidden />
                  <span>{sinceYear ? `New Store · Since ${sinceYear}` : "New Store"}</span>
                </>
              ) : (
                <>
                  <Calendar className="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden />
                  <span>Since {sinceYear}</span>
                </>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Ask about this product — Inline Chat Box with 3 quick options */}
      <div className="rounded-2xl border border-border/60 bg-transparent p-4 sm:p-5 dark:border-white/15">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-foreground/10 text-foreground">
              <MessageCircle className="h-4 w-4" aria-hidden />
            </span>
            <div>
              <p className="text-sm font-semibold text-foreground">
                Ask about this product?
              </p>
              <p className="text-xs text-muted-foreground">
                Chat directly with {vendorName}
              </p>
            </div>
          </div>
        </div>

        {/* 3 quick-ask options */}
        <div className="mt-3 flex flex-wrap gap-2">
          {QUICK_CHAT_OPTIONS.map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => setChatOpen(true)}
              className="rounded-full border border-border/70 bg-foreground/[0.03] px-3 py-1.5 text-left text-xs font-medium text-foreground transition-colors hover:bg-foreground/[0.08] active:scale-[0.98]"
            >
              {option}
            </button>
          ))}
        </div>

        {/* Chat trigger bar */}
        <button
          type="button"
          onClick={() => setChatOpen(true)}
          className="mt-3 flex w-full items-center justify-between gap-2 rounded-xl border border-border/70 bg-background/60 px-3.5 py-2.5 text-left text-xs text-muted-foreground transition-colors hover:border-foreground/30 hover:text-foreground"
        >
          <span>Type a message to {vendorName}...</span>
          <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-foreground text-background">
            <Send className="h-3.5 w-3.5" aria-hidden />
          </span>
        </button>
      </div>

      {/* Published date line at the very bottom */}
      {publishedFormatted ? (
        <p className="flex items-center justify-center gap-1.5 pt-1 text-center text-xs text-muted-foreground">
          <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden />
          <span>Listed publicly on {publishedFormatted}</span>
        </p>
      ) : null}

      <ProductWhatsAppChatSheet
        open={chatOpen}
        onOpenChange={setChatOpen}
        locale={locale}
        product={{
          id: productId,
          name: productName,
          vendorId,
          vendorName,
          vendorSlug,
          vendorLogo,
          vendorVerified,
          image: productImage,
          priceLabel,
        }}
      />
    </div>
  );
}
