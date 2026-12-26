import { requireAdminArea } from "@/lib/access/admin-page-guard";

export default async function AdminLuckyDrawLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  await requireAdminArea(locale, "/admin/lucky-draw");
  return children;
}
