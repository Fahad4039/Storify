import crypto from "crypto";
import { PRODUCT_STATUS } from "@/config/app.config";
import { connectDB } from "@/lib/db";
import { Product } from "@/models";
import {
  DEFAULT_LUCKY_DRAW_CARDS,
  DEFAULT_LUCKY_DRAW_TIERS,
  LuckyDrawConfig,
  type ILuckyDrawCardConfig,
  type ILuckyDrawConfig,
  type ILuckyDrawTierConfig,
} from "@/models/lucky-draw-config.model";
import { LuckyDrawClaim } from "@/models/lucky-draw-claim.model";
import { LuckyDrawToken } from "@/models/lucky-draw-token.model";

export interface DailyFeaturedProduct {
  id: string;
  name: string;
  slug: string;
  price: number;
  comparePrice?: number;
  image: string;
}

const WEEKDAYS = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
] as const;

export function getUtcDateParts(now = new Date()) {
  const year = now.getUTCFullYear();
  const month = now.getUTCMonth() + 1;
  const day = now.getUTCDate();
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const monthKey = `${year}-${String(month).padStart(2, "0")}`;
  const dateKey = `${monthKey}-${String(day).padStart(2, "0")}`;
  const dayName = WEEKDAYS[now.getUTCDay()] ?? "Today";
  return { year, month, day, daysInMonth, monthKey, dateKey, dayName };
}

export function getDayNameForDate(year: number, month: number, day: number): string {
  const d = new Date(Date.UTC(year, month - 1, day));
  return WEEKDAYS[d.getUTCDay()] ?? "";
}

export function formatDateKey(year: number, month: number, day: number): string {
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

export async function getOrCreateLuckyDrawConfig(): Promise<ILuckyDrawConfig> {
  await connectDB();
  let doc = await LuckyDrawConfig.findOne({ key: "default" }).lean<ILuckyDrawConfig | null>();
  if (!doc) {
    const created = await LuckyDrawConfig.create({
      key: "default",
      enabled: true,
      cards: DEFAULT_LUCKY_DRAW_CARDS,
      tiers: DEFAULT_LUCKY_DRAW_TIERS,
    });
    doc = created.toObject() as ILuckyDrawConfig;
  }
  return {
    ...doc,
    requirePreCheckoutClaim: doc.requirePreCheckoutClaim !== false,
    cards: Array.isArray(doc.cards) && doc.cards.length > 0 ? doc.cards : DEFAULT_LUCKY_DRAW_CARDS,
    tiers: Array.isArray(doc.tiers) && doc.tiers.length > 0 ? doc.tiers : DEFAULT_LUCKY_DRAW_TIERS,
  };
}

/** Deterministic PRNG seeded by dateKey so every day picks a fresh random set of products. */
function seededHash(seed: string): number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export async function getDailyRandomProducts(
  dateKey: string,
  count = 10,
): Promise<DailyFeaturedProduct[]> {
  await connectDB();
  const docs = await Product.find({ status: PRODUCT_STATUS.ACTIVE })
    .sort({ createdAt: -1 })
    .limit(120)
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

  if (docs.length === 0) return [];

  // Deterministic Fisher-Yates shuffle keyed by dateKey
  const pool = [...docs];
  let state = seededHash(`storify-lucky-${dateKey}`) || 1;
  const nextRand = () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };

  for (let i = pool.length - 1; i > 0; i -= 1) {
    const j = Math.floor(nextRand() * (i + 1));
    const tmp = pool[i];
    pool[i] = pool[j];
    pool[j] = tmp;
  }

  return pool.slice(0, Math.min(count, pool.length)).map((p) => ({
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

/** Weighted random card selection using admin-configured chances. */
export function rollLuckyDrawCard(
  cards: ILuckyDrawCardConfig[],
): ILuckyDrawCardConfig {
  const active = cards.filter((c) => c.enabled && c.chancePercent > 0);
  if (active.length === 0) {
    return cards[0] ?? DEFAULT_LUCKY_DRAW_CARDS[0];
  }

  const totalWeight = active.reduce((sum, c) => sum + c.chancePercent, 0);
  const randBytes = crypto.randomBytes(4).readUInt32BE(0) / 4294967296;
  let threshold = randBytes * totalWeight;

  for (const card of active) {
    threshold -= card.chancePercent;
    if (threshold <= 0) return card;
  }

  return active[active.length - 1];
}

/** Pick highest qualifying enabled tier for a completed checkout order. */
export function matchQualifyingTier(
  tiers: ILuckyDrawTierConfig[],
  productCount: number,
  orderTotal: number,
): ILuckyDrawTierConfig | null {
  const qualifying = tiers
    .filter(
      (t) =>
        t.enabled &&
        productCount >= t.minProducts &&
        orderTotal >= t.minOrderAmount,
    )
    .sort((a, b) => {
      if (b.minOrderAmount !== a.minOrderAmount) {
        return b.minOrderAmount - a.minOrderAmount;
      }
      return b.minProducts - a.minProducts;
    });

  return qualifying[0] ?? null;
}

function generateTokenCode(prefix: string): string {
  const cleanPrefix = (prefix || "TKN").replace(/[^A-Z0-9]/gi, "").toUpperCase().slice(0, 5) || "TKN";
  const suffix = crypto.randomBytes(3).toString("hex").toUpperCase();
  return `STR-${cleanPrefix}-${suffix}`;
}

/**
 * Best-effort post-checkout hook: issues strictly 1 Lucky Draw Token per qualifying order.
 * Called from lib/orders/persist-order.ts after an order is persisted.
 */
export async function issueLuckyDrawTokenForOrder(input: {
  userId?: string | null;
  userEmail?: string;
  userName?: string;
  orderId: string;
  orderNumber: string;
  orderTotal: number;
  productCount: number;
}) {
  if (!input.userId || !input.orderId) return null;

  const config = await getOrCreateLuckyDrawConfig();
  if (!config.enabled) return null;

  const tier = matchQualifyingTier(
    config.tiers,
    input.productCount,
    input.orderTotal,
  );
  if (!tier) return null;

  // Idempotent: strictly 1 token per checkout order
  const existing = await LuckyDrawToken.findOne({ orderId: input.orderId }).lean();
  if (existing) return existing;

  const { monthKey, dateKey } = getUtcDateParts();

  // Require the user to have claimed the Lucky Draw card before checkout (enabled by default)
  let qualifyingClaim: { _id?: unknown; dateKey?: string } | null = null;
  if (config.requirePreCheckoutClaim !== false) {
    qualifyingClaim = await LuckyDrawClaim.findOne({
      userId: String(input.userId),
      monthKey,
      cardId: "lucky_draw",
    })
      .sort({ claimedAt: -1 })
      .select("_id dateKey")
      .lean<{ _id?: unknown; dateKey?: string } | null>();

    if (!qualifyingClaim) {
      return null;
    }
  }

  const tokenCode = generateTokenCode(tier.tokenPrefix);

  const created = await LuckyDrawToken.create({
    userId: String(input.userId),
    userEmail: input.userEmail || "",
    userName: input.userName || "",
    orderId: String(input.orderId),
    orderNumber: input.orderNumber,
    orderTotal: input.orderTotal,
    productCount: input.productCount,
    monthKey,
    dateKey,
    claimId: qualifyingClaim?._id ? String(qualifyingClaim._id) : "",
    claimedDateKey: qualifyingClaim?.dateKey || "",
    tierId: tier.id,
    tierName: tier.name,
    badgeColor: tier.badgeColor || "#f59e0b",
    drawWeight: Math.max(1, Number(tier.drawWeight) || 1),
    tokenCode,
    status: "issued",
  });

  return created.toObject();
}
