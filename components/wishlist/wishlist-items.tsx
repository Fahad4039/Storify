"use client";

import { use, useEffect, useState } from "react";
import Link from "@/components/language/link";
import { useParams } from "next/navigation";
import { useTranslations } from "next-intl";
import {
  AlertCircle,
  BadgeCheck,
  Bookmark,
  Heart,
  Star,
  Store,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { AppImage } from "@/components/ui/app-image";
import { SpotlightCard } from "@/components/ui/spotlight-card";
import { StorefrontChatButton } from "@/components/chat/storefront-chat-button";
import { useWishlist, wishlistFirstSync } from "@/hooks/use-wishlist";
import { useSavedStores } from "@/hooks/use-saved-stores";
import { useAuth } from "@/hooks/use-auth";
import { useCurrency } from "@/providers/currency-provider";
import { useTheme } from "@/providers/theme-provider";
import { DEFAULT_STALE_TIME_MS } from "@/hooks/use-suspense-resource";
import {
  ModernProductCard,
  type ModernProduct,
} from "@/components/products/modern-product-card";
import { type Locale } from "@/config/i18n.config";
import { CARD_GRID_GAP } from "@/components/store/product-grid-columns";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

/**
 * Saved hub on /account/wishlist (Storify v3.3.4):
 * Separates Saved Products (Heart) from Saved Stores (Bookmark) cleanly in one place.
 */
export function WishlistItems() {
  const t = useTranslations();
  const params = useParams();
  const locale = params.locale as Locale;
  const { user } = useAuth();
  const { formatPrice } = useCurrency();
  const { resolvedTheme } = useTheme();
  const { items, isSynced, syncedAt, fetchWishlist } = useWishlist();
  const {
    stores: savedStores,
    isSynced: storesSynced,
    syncFromServer,
    removeStore,
  } = useSavedStores();
  const [activeTab, setActiveTab] = useState<"products" | "stores">("products");

  if (!isSynced) use(wishlistFirstSync());

  useEffect(() => {
    if (isSynced && Date.now() - syncedAt > DEFAULT_STALE_TIME_MS) {
      void fetchWishlist();
    }
  }, [isSynced, syncedAt, fetchWishlist]);

  useEffect(() => {
    if (user && !storesSynced) {
      void syncFromServer();
    }
  }, [user, storesSynced, syncFromServer]);

  type WishlistProduct = (typeof items)[number]["product"] &
    Partial<
      Pick<
        ModernProduct,
        | "comparePrice"
        | "rating"
        | "reviewCount"
        | "featured"
        | "options"
        | "variants"
        | "createdAt"
        | "vendorId"
      >
    >;

  const products: ModernProduct[] = items.map((item) => {
    const product = item.product as WishlistProduct;
    return {
      _id: product._id,
      name: product.name,
      slug: product.slug,
      price: product.price,
      comparePrice: product.comparePrice,
      images: product.images || [],
      rating: product.rating || 0,
      reviewCount: product.reviewCount || 0,
      stock: product.stock || 0,
      featured: product.featured,
      status: product.status,
      options: product.options,
      variants: product.variants,
      createdAt: product.createdAt,
      vendorId: product.vendorId,
    };
  });

  return (
    <div className="space-y-5">
      {/* Segmented Switcher: Saved Products (Heart) vs Saved Stores (Bookmark) */}
      <div className="inline-flex items-center gap-1 rounded-full border border-border/60 bg-muted/45 p-1">
        <button
          type="button"
          onClick={() => setActiveTab("products")}
          className={cn(
            "inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold transition-all sm:text-sm",
            activeTab === "products"
              ? "bg-foreground text-background shadow-xs"
              : "text-muted-foreground hover:text-foreground",
          )}
        >
          <Heart className="h-3.5 w-3.5" />
          Saved Products
          <span className="ml-0.5 rounded-full bg-background/20 px-1.5 py-0.5 text-[10px] tabular-nums">
            {products.length}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("stores")}
          className={cn(
            "inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold transition-all sm:text-sm",
            activeTab === "stores"
              ? "bg-foreground text-background shadow-xs"
              : "text-muted-foreground hover:text-foreground",
          )}
        >
          <Bookmark className="h-3.5 w-3.5" />
          Saved Stores
          <span className="ml-0.5 rounded-full bg-background/20 px-1.5 py-0.5 text-[10px] tabular-nums">
            {savedStores.length}
          </span>
        </button>
      </div>

      {activeTab === "products" ? (
        products.length === 0 ? (
          <div className="py-16 text-center">
            <Heart className="mx-auto mb-4 h-16 w-16 text-muted-foreground" />
            <h2 className="mb-2 text-xl font-semibold">{t("wishlist.empty")}</h2>
            <p className="mb-6 text-muted-foreground">
              {t("wishlist.emptyDescription")}
            </p>
            <Button asChild>
              <Link href="/products">{t("common.browseProducts")}</Link>
            </Button>
          </div>
        ) : (
          <div
            className={`grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 ${CARD_GRID_GAP}`}
          >
            {products.map((product) => (
              <ModernProductCard
                key={product._id}
                product={product}
                locale={locale}
                showQuickView={true}
              />
            ))}
          </div>
        )
      ) : savedStores.length === 0 ? (
        <div className="py-16 text-center">
          <Bookmark className="mx-auto mb-4 h-16 w-16 text-muted-foreground" />
          <h2 className="mb-2 text-xl font-semibold">No saved stores yet</h2>
          <p className="mb-6 text-muted-foreground">
            Tap the save icon on any store card to keep your favorite shops here.
          </p>
          <Button asChild>
            <Link href="/">{t("common.home")}</Link>
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {savedStores.map((store) => (
            <SpotlightCard
              key={store.id || store.slug}
              className="flex flex-col p-3.5"
            >
              <Link
                href={`/${locale}/vendors/${store.slug}`}
                className="relative block aspect-[293/118] w-full overflow-hidden rounded-2xl bg-muted"
              >
                {store.banner ? (
                  <AppImage
                    src={store.banner}
                    alt={store.storeName}
                    fill
                    sizes="(max-width: 768px) 90vw, 33vw"
                    className="object-cover"
                  />
                ) : (
                  <div className="grid h-full w-full place-items-center bg-linear-to-br from-primary/15 via-muted to-muted/50">
                    <Store className="h-8 w-8 text-muted-foreground/40" />
                  </div>
                )}
              </Link>

              <div className="relative flex flex-1 flex-col pt-8">
                <Link
                  href={`/${locale}/vendors/${store.slug}`}
                  className="absolute -top-7 left-1 flex h-14 w-14 items-center justify-center overflow-hidden rounded-full border-[3px] border-card bg-background shadow-md"
                >
                  {store.logo ? (
                    <AppImage
                      src={store.logo}
                      alt={store.storeName}
                      width={56}
                      height={56}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="grid h-full w-full place-items-center bg-amber-400 text-sm font-bold text-black">
                      {store.storeName.charAt(0).toUpperCase()}
                    </div>
                  )}
                </Link>

                <button
                  type="button"
                  onClick={() => {
                    void removeStore(store.slug || store.id, Boolean(user));
                    toast.info(`${store.storeName} removed from Saved Stores`);
                  }}
                  aria-label={`Remove ${store.storeName}`}
                  className="absolute right-0 top-2 grid h-8 w-8 place-items-center rounded-full border border-border/70 text-muted-foreground transition-colors hover:border-destructive/40 hover:text-destructive"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>

                <Link
                  href={`/${locale}/vendors/${store.slug}`}
                  className="truncate pr-10 text-base font-bold text-foreground hover:underline"
                >
                  {store.storeName}
                </Link>
                <div className="mt-0.5 flex items-center gap-1.5 text-xs font-medium">
                  {store.verified ? (
                    <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
                      <BadgeCheck className="h-3.5 w-3.5" />
                      Verified Store
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-400">
                      <AlertCircle className="h-3.5 w-3.5" />
                      New Store
                    </span>
                  )}
                </div>

                <div className="mt-3 grid grid-cols-3 divide-x divide-border/60 rounded-2xl bg-muted/40 py-2 text-center text-xs">
                  <div>
                    <span className="inline-flex items-center gap-1 font-bold">
                      <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                      {(store.rating ?? 0).toFixed(1)}
                    </span>
                    <p className="text-[10px] text-muted-foreground">Rating</p>
                  </div>
                  <div>
                    <span className="font-bold">
                      {formatPrice(store.totalSalesRevenue ?? 0)}
                    </span>
                    <p className="text-[10px] text-muted-foreground">Sales</p>
                  </div>
                  <div>
                    <span className="font-bold">{store.unitsSold ?? 0}</span>
                    <p className="text-[10px] text-muted-foreground">Items Sold</p>
                  </div>
                </div>

                <div className="mt-3 flex items-center gap-2">
                  <div className="min-w-0 flex-1">
                    <StorefrontChatButton
                      locale={locale}
                      vendorId={store.id}
                      vendorName={store.storeName}
                      label="Get in Touch"
                      variant="outline"
                      className="h-9 w-full justify-center rounded-full bg-foreground text-xs font-semibold text-background hover:bg-foreground/90 hover:text-background dark:bg-white dark:text-black"
                    />
                  </div>
                  <Button
                    asChild
                    size="sm"
                    variant="outline"
                    className="h-9 rounded-full px-3.5 text-xs"
                  >
                    <Link href={`/${locale}/vendors/${store.slug}`}>Visit</Link>
                  </Button>
                </div>
              </div>
            </SpotlightCard>
          ))}
        </div>
      )}
    </div>
  );
}
