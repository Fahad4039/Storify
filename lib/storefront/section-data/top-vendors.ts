import "server-only";

import { unstable_cache } from "next/cache";
import { PRODUCT_STATUS, VENDOR_STATUS } from "@/config/app.config";
import { CACHE_TAGS } from "@/lib/cache-invalidation";
import { isStorefrontMultiVendorEnabled } from "@/lib/catalog/product-visibility";
import { connectDB, mongoose } from "@/lib/db";
import { readStoreCurrency } from "@/lib/intl/server-currency";
import { withFallback } from "@/lib/storefront/cached-read";
import type { TopVendorSource } from "@/lib/storefront/sections/top-vendors";
import {
  EMPTY_VENDOR_REVIEW_STATS,
  getVendorRevenueMap,
  getVendorReviewStatsMap,
  getVendorUnitsSoldMap,
} from "@/lib/storefront/storefront-vendors";
import { getExternalVendorFilter } from "@/lib/vendors/multi-vendor";
import { Category, Product, Vendor, VendorFollow } from "@/models";

/** One store in the Top Vendors row. */
export interface TopVendorCard {
  id: string;
  storeName: string;
  slug: string;
  tagline: string;
  logo: string;
  banner: string;
  /** Admin-awarded verification badge status. */
  verified: boolean;
  /** Mean of approved product reviews; 0 when the store has none yet. */
  rating: number;
  reviewCount: number;
  /** Units in delivered sub-orders. */
  unitsSold: number;
  /** Real-time delivered sales revenue for this store. */
  totalSalesRevenue: number;
  /** Two purpose/category tags derived from store products or spec keywords. */
  tags: [string, string];
  /** Number of shoppers following this store. */
  followerCount?: number;
  priceTier: string;
}

interface VendorCandidate {
  _id: mongoose.Types.ObjectId;
  storeName: string;
  slug: string;
  description?: string;
  logo?: string;
  banner?: string;
  verified?: boolean;
}

const CANDIDATE_POOL_CAP = 60;

const CANDIDATE_FIELDS =
  "storeName slug description logo banner verified createdAt";

const STORE_TAG_FALLBACKS: ReadonlyArray<[string, string]> = [
  ["Curated Shop", "Fast Dispatch"],
  ["Top Essentials", "Direct Seller"],
  ["Quality Picks", "Trusted Brand"],
  ["Trending Gear", "Express Ship"],
  ["Everyday Value", "Verified Stock"],
  ["Modern Finds", "Buyer Safe"],
];

function hashString(input: string): number {
  let hash = 0;
  for (let i = 0; i < input.length; i++) {
    hash = (hash * 31 + input.charCodeAt(i)) | 0;
  }
  return Math.abs(hash);
}

function buildStoreTags(
  vendor: VendorCandidate,
  categoryNames: string[],
): [string, string] {
  const cleanedCategories = categoryNames
    .map((c) => c.trim())
    .filter((c) => c.length >= 2 && c.length <= 22);

  if (cleanedCategories.length >= 2) {
    return [cleanedCategories[0], cleanedCategories[1]];
  }

  const fallback =
    STORE_TAG_FALLBACKS[
      hashString(vendor.slug || vendor.storeName) % STORE_TAG_FALLBACKS.length
    ];

  if (cleanedCategories.length === 1) {
    return [cleanedCategories[0], fallback[1]];
  }

  return [fallback[0], fallback[1]];
}

const RANKINGS: Record<
  Exclude<TopVendorSource, "manual">,
  ((a: TopVendorCard, b: TopVendorCard) => number) | null
> = {
  topRated: (a, b) => b.rating - a.rating || b.unitsSold - a.unitsSold,
  bestSelling: (a, b) => b.unitsSold - a.unitsSold || b.rating - a.rating,
  newest: null,
};

function priceTier(
  avgPrice: number | null | undefined,
  symbol: string,
): string {
  const level =
    !avgPrice || !Number.isFinite(avgPrice) || avgPrice <= 0 || avgPrice < 50
      ? 1
      : avgPrice < 200
        ? 2
        : 3;

  return symbol.length === 1
    ? symbol.repeat(level)
    : `${symbol}${"+".repeat(level - 1)}`;
}

function findRankCandidates(limit: number) {
  return Vendor.find({
    ...getExternalVendorFilter(),
    status: VENDOR_STATUS.APPROVED,
  })
    .select(CANDIDATE_FIELDS)
    .sort({ createdAt: -1 })
    .limit(Math.min(Math.max(limit * 5, 24), CANDIDATE_POOL_CAP))
    .lean<VendorCandidate[]>();
}

async function findPickedVendors(ids: string[]): Promise<VendorCandidate[]> {
  const valid = ids.filter((id) => mongoose.isValidObjectId(id));
  if (valid.length === 0) return [];
  const vendors = await Vendor.find({
    ...getExternalVendorFilter(),
    _id: { $in: valid },
    status: VENDOR_STATUS.APPROVED,
  })
    .select(CANDIDATE_FIELDS)
    .lean<VendorCandidate[]>();
  const byId = new Map(vendors.map((vendor) => [String(vendor._id), vendor]));
  return valid.flatMap((id) => byId.get(id) ?? []);
}

export const readTopVendors = unstable_cache(
  async (
    limit: number,
    source: TopVendorSource = "topRated",
    pickedIds = "",
    hideEmptyStores = false,
  ): Promise<TopVendorCard[]> => {
    await connectDB();

    const enabled = await isStorefrontMultiVendorEnabled();
    if (!enabled) return [];

    const storeCurrency = await readStoreCurrency();
    const currencySymbol = storeCurrency.symbol || storeCurrency.code;

    const manual = source === "manual";
    const candidates = manual
      ? await findPickedVendors(pickedIds ? pickedIds.split(",") : [])
      : await findRankCandidates(limit);

    if (candidates.length === 0) return [];

    const vendorIds = candidates.map((v) => v._id);

    const [aggregates, reviewStats, unitsSold, revenueMap, followerAgg] =
      await Promise.all([
        Product.aggregate<{
          _id: mongoose.Types.ObjectId;
          avgPrice: number;
          productCount: number;
          categoryIds: mongoose.Types.ObjectId[];
        }>([
          {
            $match: {
              vendorId: { $in: vendorIds },
              status: PRODUCT_STATUS.ACTIVE,
            },
          },
          {
            $group: {
              _id: "$vendorId",
              avgPrice: { $avg: "$price" },
              productCount: { $sum: 1 },
              categoryIds: { $addToSet: "$category" },
            },
          },
        ]),
        getVendorReviewStatsMap(vendorIds),
        getVendorUnitsSoldMap(vendorIds),
        getVendorRevenueMap(vendorIds),
        VendorFollow.aggregate<{ _id: mongoose.Types.ObjectId; count: number }>([
          { $match: { vendorId: { $in: vendorIds } } },
          { $group: { _id: "$vendorId", count: { $sum: 1 } } },
        ]),
      ]);

    const allCategoryIds = Array.from(
      new Set(
        aggregates.flatMap((item) =>
          (item.categoryIds || [])
            .filter(Boolean)
            .map((id) => String(id)),
        ),
      ),
    ).filter((id) => mongoose.isValidObjectId(id));

    const categoryRows =
      allCategoryIds.length > 0
        ? await Category.find({ _id: { $in: allCategoryIds } })
            .select("name")
            .lean<Array<{ _id: mongoose.Types.ObjectId; name?: string }>>()
        : [];
    const categoryNameMap = new Map(
      categoryRows
        .filter((c) => typeof c.name === "string" && c.name.trim())
        .map((c) => [String(c._id), c.name!.trim()]),
    );

    const followerMap = new Map<string, number>();
    for (const row of followerAgg) {
      followerMap.set(String(row._id), row.count);
    }

    const aggregateMap = new Map<
      string,
      { avgPrice: number; productCount: number; categoryNames: string[] }
    >();
    for (const item of aggregates) {
      const names = (item.categoryIds || [])
        .map((id) => categoryNameMap.get(String(id)))
        .filter((name): name is string => Boolean(name));
      aggregateMap.set(String(item._id), {
        avgPrice: item.avgPrice,
        productCount: item.productCount,
        categoryNames: names,
      });
    }

    const cards = candidates
      .filter(
        (vendor) =>
          !hideEmptyStores ||
          (aggregateMap.get(String(vendor._id))?.productCount ?? 0) > 0,
      )
      .map((vendor): TopVendorCard => {
        const key = String(vendor._id);
        const stats = aggregateMap.get(key);
        const reviews = reviewStats.get(key) ?? EMPTY_VENDOR_REVIEW_STATS;

        return {
          id: key,
          storeName: vendor.storeName,
          slug: vendor.slug,
          tagline: vendor.description?.trim() || "",
          logo: vendor.logo || "",
          banner: vendor.banner || "",
          verified: Boolean(vendor.verified),
          rating: reviews.rating,
          reviewCount: reviews.reviewCount,
          unitsSold: unitsSold.get(key) ?? 0,
          totalSalesRevenue: revenueMap.get(key) ?? 0,
          tags: buildStoreTags(vendor, stats?.categoryNames ?? []),
          followerCount: followerMap.get(key) ?? 0,
          priceTier: priceTier(stats?.avgPrice, currencySymbol),
        };
      });

    if (manual) return cards;

    const ranking = RANKINGS[source];
    return (ranking ? cards.sort(ranking) : cards).slice(0, limit);
  },
  ["home-top-vendors"],
  {
    revalidate: 60,
    tags: [CACHE_TAGS.products, CACHE_TAGS.settings],
  },
);

export const fetchTopVendors = withFallback(readTopVendors, () => []);
