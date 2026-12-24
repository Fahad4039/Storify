import { setRequestLocale } from "next-intl/server";
import { requireAdminPageAccess } from "@/lib/access/admin-page-guard";
import { BottomBarStudio } from "@/components/admin/online-store/bottom-bar-studio";

interface PageProps {
  params: Promise<{ locale: string }>;
}

export default async function OnlineStoreMenusBottomBarPage({ params }: PageProps) {
  const { locale } = await params;
  setRequestLocale(locale);
  await requireAdminPageAccess(locale);

  return <BottomBarStudio />;
}
