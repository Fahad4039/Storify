import { Suspense } from "react";
import { CheckoutChrome } from "@/components/checkout/checkout-chrome";
import { CheckoutSuccessContent } from "@/components/checkout/success-content";
import { Skeleton } from "@/components/ui/skeleton";
import { Card, CardContent } from "@/components/ui/card";
import { getStorefrontSettings } from "@/lib/storefront/storefront-settings";
import { getStorefrontProductCards } from "@/lib/products/storefront-product-cards";
import type { Locale } from "@/config/i18n.config";

interface PageProps {
  params: Promise<{ locale: string }>;
}

export default async function CheckoutSuccessPage({ params }: PageProps) {
  const { locale } = await params;
  const [
    { checkoutSettings, storeName, logoUrl, darkModeLogoUrl, orderMilestoneReward },
    trendingProducts,
  ] = await Promise.all([
    getStorefrontSettings(),
    getStorefrontProductCards({
      limit: 12,
      sortBy: "reviewCount",
      sortOrder: "desc",
    }).catch(() => []),
  ]);

  return (
    <CheckoutChrome
      locale={locale}
      settings={checkoutSettings}
      brand={{ storeName, logoUrl, darkModeLogoUrl }}
    >
      <Suspense fallback={<SuccessSkeleton />}>
        <CheckoutSuccessContent
          locale={locale as Locale}
          storeName={storeName}
          milestoneReward={orderMilestoneReward}
          trendingProducts={trendingProducts}
        />
      </Suspense>
    </CheckoutChrome>
  );
}

function SuccessSkeleton() {
  return (
    <div className="container mx-auto px-4 py-16">
      <Card className="mx-auto max-w-lg text-center">
        <CardContent className="pt-8 pb-8">
          <Skeleton className="mx-auto mb-4 h-20 w-20 rounded-full" />
          <Skeleton className="mx-auto mb-2 h-8 w-48" />
          <Skeleton className="mx-auto mb-6 h-4 w-64" />
          <Skeleton className="mb-4 h-12 w-full" />
          <div className="flex justify-center gap-3">
            <Skeleton className="h-10 w-32" />
            <Skeleton className="h-10 w-32" />
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
