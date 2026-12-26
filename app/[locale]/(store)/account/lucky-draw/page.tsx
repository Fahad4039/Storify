import { setRequestLocale } from "next-intl/server";
import { CustomerLuckyDraw } from "@/components/account/customer-lucky-draw";

interface PageProps {
  params: Promise<{ locale: string }>;
}

export default async function AccountLuckyDrawPage({ params }: PageProps) {
  const { locale } = await params;
  setRequestLocale(locale);
  return <CustomerLuckyDraw />;
}
