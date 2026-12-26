import { setRequestLocale } from "next-intl/server";
import { LuckyDrawAdminClient } from "@/components/admin/lucky-draw-admin-client";

interface PageProps {
  params: Promise<{ locale: string }>;
}

export default async function AdminLuckyDrawPage({ params }: PageProps) {
  const { locale } = await params;
  setRequestLocale(locale);
  return <LuckyDrawAdminClient />;
}
