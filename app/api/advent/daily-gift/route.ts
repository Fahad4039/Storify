import { PRODUCT_STATUS } from "@/config/app.config";
import { withApi } from "@/lib/api/handler";
import { ValidationError } from "@/lib/api/errors";
import { successResponse } from "@/lib/api/response";
import { connectDB } from "@/lib/db";
import { isCustomerAccount } from "@/lib/access/customer-account";
import { grantPoints, withLoyaltyTransaction } from "@/lib/loyalty/balance";
import { isLoyaltyOn } from "@/lib/customers/loyalty";
import { CustomerProfile, LoyaltyTransaction, Product } from "@/models";
import { getSettings } from "@/models/settings.model";

const DAILY_POINT_TIERS = [
  15, 20, 25, 15, 30, 20, 50, 15, 25, 20, 35, 20,
  25, 40, 15, 30, 20, 25, 35, 20, 45, 25, 30, 100,
  20, 25, 30, 20, 35, 25, 75,
] as const;

function pointsForDay(day: number): number {
  const idx = Math.max(0, Math.min(DAILY_POINT_TIERS.length - 1, day - 1));
  return DAILY_POINT_TIERS[idx];
}

function formatDateKey(year: number, month: number, day: number): string {
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

interface DailyProductSummary {
  id: string;
  name: string;
  slug: string;
  price: number;
  comparePrice?: number;
  image: string;
}

async function fetchDailyProducts(limit = 31): Promise<DailyProductSummary[]> {
  const docs = await Product.find({ status: PRODUCT_STATUS.ACTIVE })
    .sort({ createdAt: -1 })
    .limit(limit)
    .select("name slug price comparePrice images")
    .lean<
      Array<{
        _id: unknown;
        name: string;
        slug: string;
        price: number;
        comparePrice?: number;
        images?: string[];
      }>
    >();

  return docs.map((p) => ({
    id: String(p._id),
    name: p.name,
    slug: p.slug,
    price: Number(p.price) || 0,
    comparePrice:
      typeof p.comparePrice === "number" && p.comparePrice > 0
        ? p.comparePrice
        : undefined,
    image: Array.isArray(p.images) && p.images[0] ? p.images[0] : "",
  }));
}

function pickProductForDay(
  products: DailyProductSummary[],
  day: number,
): DailyProductSummary | null {
  if (products.length === 0) return null;
  return products[(day - 1) % products.length];
}

/**
 * GET /api/advent/daily-gift
 * Returns current calendar metadata, unlocked days, claimed days, and daily product picks.
 */
export const GET = withApi(
  { auth: "optional", rateLimit: { action: "advent:read", preset: "lenient" } },
  async ({ session }) => {
    await connectDB();

    const now = new Date();
    const year = now.getUTCFullYear();
    const month = now.getUTCMonth() + 1;
    const today = now.getUTCDate();
    const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
    const monthPrefix = `advent:daily:${session?.user?.id ?? "guest"}:${year}-${String(month).padStart(2, "0")}-`;

    const [products, claimedRows] = await Promise.all([
      fetchDailyProducts(31),
      session?.user?.id
        ? LoyaltyTransaction.find({
            idempotencyKey: { $regex: `^${monthPrefix}` },
          })
            .select("idempotencyKey")
            .lean<Array<{ idempotencyKey?: string }>>()
        : Promise.resolve([]),
    ]);

    const claimedDays: number[] = [];
    for (const row of claimedRows) {
      const key = row.idempotencyKey || "";
      const dayPart = Number.parseInt(key.slice(-2), 10);
      if (Number.isFinite(dayPart) && dayPart >= 1 && dayPart <= daysInMonth) {
        claimedDays.push(dayPart);
      }
    }

    const days = Array.from({ length: daysInMonth }, (_, index) => {
      const day = index + 1;
      return {
        day,
        points: pointsForDay(day),
        unlocked: day <= today,
        claimed: claimedDays.includes(day),
        product: day <= today ? pickProductForDay(products, day) : null,
      };
    });

    return successResponse({
      year,
      month,
      today,
      daysInMonth,
      isAuthenticated: Boolean(session?.user?.id),
      days,
    });
  },
);

/**
 * POST /api/advent/daily-gift
 * Claims an unlocked day's gift: returns the daily new product and awards free daily loyalty points.
 */
export const POST = withApi(
  { auth: "optional", rateLimit: { action: "advent:claim", preset: "moderate" } },
  async ({ request, session }) => {
    await connectDB();

    const body = (await request.json().catch(() => ({}))) as { day?: number };
    const now = new Date();
    const year = now.getUTCFullYear();
    const month = now.getUTCMonth() + 1;
    const today = now.getUTCDate();
    const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();

    const requestedDay =
      typeof body.day === "number" && Number.isInteger(body.day)
        ? body.day
        : today;

    if (requestedDay < 1 || requestedDay > daysInMonth) {
      throw new ValidationError("Invalid calendar day selected");
    }
    if (requestedDay > today) {
      throw new ValidationError("This gift is still locked until its date arrives");
    }

    const rewardPoints = pointsForDay(requestedDay);
    const products = await fetchDailyProducts(31);
    const dailyProduct = pickProductForDay(products, requestedDay);

    let pointsCredited = 0;
    let alreadyClaimed = false;
    let requiresSignIn = !session?.user?.id;

    if (
      session?.user?.id &&
      isCustomerAccount(session.user as { role?: string; roles?: string[] })
    ) {
      requiresSignIn = false;
      const settings = await getSettings();
      if (isLoyaltyOn(settings.orders)) {
        const profile = await CustomerProfile.findOne({ userId: session.user.id })
          .select("_id")
          .lean<{ _id: typeof CustomerProfile.prototype._id } | null>();

        if (profile?._id) {
          const dateKey = formatDateKey(year, month, requestedDay);
          const idempotencyKey = `advent:daily:${session.user.id}:${dateKey}`;
          const result = await withLoyaltyTransaction((txSession) =>
            grantPoints({
              profileId: profile._id,
              points: rewardPoints,
              kind: "adjustment",
              source: "adjustment",
              countsTowardTier: false,
              note: `Daily Advent Gift (${dateKey})`,
              idempotencyKey,
              session: txSession,
            }),
          );
          if (result.applied) {
            pointsCredited = rewardPoints;
          } else {
            alreadyClaimed = true;
          }
        }
      }
    }

    return successResponse({
      day: requestedDay,
      points: rewardPoints,
      pointsCredited,
      alreadyClaimed,
      requiresSignIn,
      product: dailyProduct,
    });
  },
);
