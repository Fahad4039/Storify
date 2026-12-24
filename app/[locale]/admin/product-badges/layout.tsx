import { requireAdminArea } from "@/lib/access/admin-page-guard";

export default async function AdminProductBadgesLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  await requireAdminArea(locale, "/admin/product-badges");
  return children;
}
