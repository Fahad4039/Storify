import { type Locale } from "@/config/i18n.config";
import { setRequestLocale } from "next-intl/server";
import { RecentlyViewedPageClient } from "@/components/products/recently-viewed-page-client";

interface PageProps {
  params: Promise<{ locale: string }>;
}

export default async function RecentlyViewedPage({ params }: PageProps) {
  const { locale } = await params;
  setRequestLocale(locale);
  return <RecentlyViewedPageClient locale={locale as Locale} />;
}
