import { VENDOR_STATUS } from "@/config/app.config";
import { withApi } from "@/lib/api/handler";
import { rateLimitByIP } from "@/lib/api/rate-limit-middleware";
import { successResponse } from "@/lib/api/response";
import { connectDB } from "@/lib/db";
import { getExternalVendorFilter } from "@/lib/vendors/multi-vendor";
import { Vendor } from "@/models";

/**
 * GET /api/vendors
 * Public list of approved, active vendor stores (used by store chat picker & storefront discovery).
 */
export const GET = withApi({}, async ({ request }) => {
  await rateLimitByIP(request, "browse");
  await connectDB();

  const search = request.nextUrl.searchParams.get("search")?.trim();
  const rawLimit = Number(request.nextUrl.searchParams.get("limit") || 60);
  const limit = Math.min(100, Math.max(1, Number.isFinite(rawLimit) ? rawLimit : 60));

  const filter: Record<string, unknown> = {
    ...getExternalVendorFilter(),
    status: VENDOR_STATUS.APPROVED,
    storeActive: { $ne: false },
  };

  if (search) {
    filter.storeName = { $regex: search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), $options: "i" };
  }

  const vendors = await Vendor.find(filter)
    .select("_id storeName slug logo verified")
    .sort({ verified: -1, storeName: 1 })
    .limit(limit)
    .lean<
      Array<{
        _id: unknown;
        storeName?: string;
        slug?: string;
        logo?: string | null;
        verified?: boolean;
      }>
    >();

  return successResponse({
    vendors: vendors.map((v) => ({
      _id: String(v._id),
      storeName: v.storeName || "Store",
      slug: v.slug || "",
      logo: v.logo || null,
      verified: Boolean(v.verified),
    })),
  });
});
