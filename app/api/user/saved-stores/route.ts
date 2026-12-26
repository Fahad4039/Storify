import { VENDOR_STATUS } from "@/config/app.config";
import { withApi } from "@/lib/api/handler";
import { successResponse } from "@/lib/api/response";
import { connectDB } from "@/lib/db";
import {
  EMPTY_VENDOR_REVIEW_STATS,
  getVendorReviewStatsMap,
  getVendorRevenueMap,
  getVendorUnitsSoldMap,
} from "@/lib/storefront/storefront-vendors";
import { getExternalVendorFilter } from "@/lib/vendors/multi-vendor";
import { Vendor, VendorFollow } from "@/models";

interface FollowRow {
  vendorId: unknown;
  createdAt?: Date;
}

interface VendorRow {
  _id: unknown;
  storeName: string;
  slug: string;
  logo?: string;
  banner?: string;
  verified?: boolean;
}

/**
 * GET /api/user/saved-stores
 * Returns the authenticated shopper's saved/followed stores with live stats.
 */
export const GET = withApi(
  { auth: "user", rateLimit: { action: "user:saved-stores", preset: "lenient" } },
  async ({ session }) => {
    await connectDB();

    const follows = await VendorFollow.find({ userId: session.user.id })
      .sort({ createdAt: -1 })
      .limit(100)
      .select("vendorId createdAt")
      .lean<FollowRow[]>();

    if (follows.length === 0) {
      return successResponse([]);
    }

    const vendorIds = follows.map((f) => f.vendorId);
    const savedAtById = new Map<string, string>();
    for (const row of follows) {
      savedAtById.set(
        String(row.vendorId),
        row.createdAt ? new Date(row.createdAt).toISOString() : new Date().toISOString(),
      );
    }

    const vendors = await Vendor.find({
      ...getExternalVendorFilter(),
      _id: { $in: vendorIds },
      status: VENDOR_STATUS.APPROVED,
      storeActive: { $ne: false },
    })
      .select("storeName slug logo banner verified")
      .lean<VendorRow[]>();

    if (vendors.length === 0) {
      return successResponse([]);
    }

    const activeIds = vendors.map((v) => v._id);
    const [reviewMap, unitsMap, revenueMap] = await Promise.all([
      getVendorReviewStatsMap(activeIds),
      getVendorUnitsSoldMap(activeIds),
      getVendorRevenueMap(activeIds),
    ]);

    const vendorById = new Map(vendors.map((v) => [String(v._id), v]));

    const items = follows
      .map((f) => {
        const key = String(f.vendorId);
        const vendor = vendorById.get(key);
        if (!vendor) return null;
        const reviews = reviewMap.get(key) ?? EMPTY_VENDOR_REVIEW_STATS;
        return {
          id: key,
          slug: vendor.slug,
          storeName: vendor.storeName,
          logo: vendor.logo || "",
          banner: vendor.banner || "",
          verified: Boolean(vendor.verified),
          rating: reviews.rating,
          unitsSold: unitsMap.get(key) ?? 0,
          totalSalesRevenue: revenueMap.get(key) ?? 0,
          savedAt: savedAtById.get(key) ?? new Date().toISOString(),
        };
      })
      .filter((item): item is NonNullable<typeof item> => item !== null);

    return successResponse(items);
  },
);
