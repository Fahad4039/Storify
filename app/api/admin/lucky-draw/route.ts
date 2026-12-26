import crypto from "crypto";
import { withApi } from "@/lib/api/handler";
import { ValidationError } from "@/lib/api/errors";
import { successResponse } from "@/lib/api/response";
import { connectDB } from "@/lib/db";
import {
  LuckyDrawConfig,
  type ILuckyDrawCardConfig,
  type ILuckyDrawTierConfig,
  type LuckyDrawCardId,
} from "@/models/lucky-draw-config.model";
import { LuckyDrawClaim } from "@/models/lucky-draw-claim.model";
import { LuckyDrawToken } from "@/models/lucky-draw-token.model";
import {
  getOrCreateLuckyDrawConfig,
  getUtcDateParts,
} from "@/lib/lucky-draw/service";

const VALID_CARD_IDS: LuckyDrawCardId[] = ["guide", "lucky_draw", "affiliate", "none"];

/**
 * GET /api/admin/lucky-draw
 * Returns full admin configuration, monthly stats, recent claims, and tokens.
 */
export const GET = withApi(
  { auth: "admin", rateLimit: { action: "admin:lucky-draw:read", preset: "lenient" } },
  async () => {
    await connectDB();

    const { monthKey } = getUtcDateParts();
    const [config, recentClaims, recentTokens, claimsThisMonth, tokensThisMonth] =
      await Promise.all([
        getOrCreateLuckyDrawConfig(),
        LuckyDrawClaim.find().sort({ claimedAt: -1 }).limit(60).lean(),
        LuckyDrawToken.find().sort({ createdAt: -1 }).limit(80).lean(),
        LuckyDrawClaim.countDocuments({ monthKey }),
        LuckyDrawToken.find({ monthKey }).lean(),
      ]);

    const submittedTokensCount = tokensThisMonth.filter(
      (t) => t.status === "submitted" || t.status === "winner",
    ).length;
    const winnerToken = tokensThisMonth.find((t) => t.status === "winner") ?? null;

    return successResponse({
      monthKey,
      config,
      stats: {
        claimsThisMonth,
        tokensIssuedThisMonth: tokensThisMonth.length,
        tokensSubmittedThisMonth: submittedTokensCount,
        winner: winnerToken
          ? {
              tokenCode: winnerToken.tokenCode,
              tierName: winnerToken.tierName,
              userName: winnerToken.userName || winnerToken.userEmail || winnerToken.userId,
              orderNumber: winnerToken.orderNumber,
              wonAt: winnerToken.wonAt,
            }
          : null,
      },
      recentClaims: recentClaims.map((c) => ({
        id: String(c._id),
        userName: c.userName || c.userEmail || c.userId,
        userEmail: c.userEmail || "",
        dateKey: c.dateKey,
        dayName: c.dayName,
        cardId: c.cardId,
        cardTitle: c.cardTitle,
        claimedAt: c.claimedAt,
      })),
      recentTokens: recentTokens.map((t) => ({
        id: String(t._id),
        userName: t.userName || t.userEmail || t.userId,
        userEmail: t.userEmail || "",
        orderNumber: t.orderNumber,
        orderTotal: t.orderTotal,
        productCount: t.productCount,
        tierName: t.tierName,
        badgeColor: t.badgeColor,
        drawWeight: t.drawWeight,
        tokenCode: t.tokenCode,
        status: t.status,
        dateKey: t.dateKey,
        submittedAt: t.submittedAt,
        wonAt: t.wonAt,
        createdAt: t.createdAt,
      })),
    });
  },
);

/**
 * PUT /api/admin/lucky-draw
 * Updates Lucky Draw master settings, 4 card probabilities/content, and custom token tiers.
 */
export const PUT = withApi(
  { auth: "admin", rateLimit: { action: "admin:lucky-draw:update", preset: "moderate" } },
  async ({ request }) => {
    await connectDB();

    const body = (await request.json().catch(() => ({}))) as {
      enabled?: boolean;
      monthlyDrawTitle?: string;
      monthlyPrizeSummary?: string;
      drawDayOfMonth?: number;
      giftBoxTotalBillDiscountEnabled?: boolean;
      giftBoxDiscountPercent?: number;
      requirePreCheckoutClaim?: boolean;
      cards?: ILuckyDrawCardConfig[];
      tiers?: ILuckyDrawTierConfig[];
    };

    const current = await getOrCreateLuckyDrawConfig();

    const nextCards: ILuckyDrawCardConfig[] = Array.isArray(body.cards) && body.cards.length > 0
      ? body.cards
          .filter((c) => VALID_CARD_IDS.includes(c.id))
          .map((c) => ({
            id: c.id,
            title: String(c.title || "").trim().slice(0, 140) || "Card",
            subtitle: String(c.subtitle || "").trim().slice(0, 220),
            badge: String(c.badge || "").trim().slice(0, 60),
            details: String(c.details || "").trim().slice(0, 2000),
            ctaLabel: String(c.ctaLabel || "").trim().slice(0, 80),
            ctaHref: String(c.ctaHref || "/products").trim().slice(0, 240),
            chancePercent: Math.max(0, Math.min(100, Number(c.chancePercent) || 0)),
            enabled: Boolean(c.enabled),
          }))
      : current.cards;

    const totalChance = nextCards
      .filter((c) => c.enabled)
      .reduce((sum, c) => sum + c.chancePercent, 0);
    if (totalChance <= 0) {
      throw new ValidationError("At least one enabled card must have a chance greater than 0%.");
    }

    const nextTiers: ILuckyDrawTierConfig[] = Array.isArray(body.tiers) && body.tiers.length > 0
      ? body.tiers.map((t, index) => ({
          id: String(t.id || `tier-${index + 1}`).trim().slice(0, 64),
          name: String(t.name || `Tier ${index + 1}`).trim().slice(0, 80),
          minProducts: Math.max(1, Math.floor(Number(t.minProducts) || 1)),
          minOrderAmount: Math.max(0, Number(t.minOrderAmount) || 0),
          tokenPrefix:
            String(t.tokenPrefix || "TKN")
              .replace(/[^A-Za-z0-9]/g, "")
              .toUpperCase()
              .slice(0, 6) || "TKN",
          drawWeight: Math.max(1, Math.min(100, Math.floor(Number(t.drawWeight) || 1))),
          badgeColor: String(t.badgeColor || "#f59e0b").trim().slice(0, 32),
          description: String(t.description || "").trim().slice(0, 500),
          enabled: t.enabled !== false,
        }))
      : current.tiers;

    const updated = await LuckyDrawConfig.findOneAndUpdate(
      { key: "default" },
      {
        $set: {
          enabled: typeof body.enabled === "boolean" ? body.enabled : current.enabled,
          monthlyDrawTitle:
            typeof body.monthlyDrawTitle === "string" && body.monthlyDrawTitle.trim()
              ? body.monthlyDrawTitle.trim().slice(0, 140)
              : current.monthlyDrawTitle,
          monthlyPrizeSummary:
            typeof body.monthlyPrizeSummary === "string"
              ? body.monthlyPrizeSummary.trim().slice(0, 600)
              : current.monthlyPrizeSummary,
          drawDayOfMonth:
            typeof body.drawDayOfMonth === "number"
              ? Math.max(1, Math.min(31, Math.floor(body.drawDayOfMonth)))
              : current.drawDayOfMonth,
          giftBoxTotalBillDiscountEnabled:
            typeof body.giftBoxTotalBillDiscountEnabled === "boolean"
              ? body.giftBoxTotalBillDiscountEnabled
              : current.giftBoxTotalBillDiscountEnabled,
          giftBoxDiscountPercent:
            typeof body.giftBoxDiscountPercent === "number"
              ? Math.max(0, Math.min(90, Number(body.giftBoxDiscountPercent) || 0))
              : current.giftBoxDiscountPercent,
          requirePreCheckoutClaim:
            typeof body.requirePreCheckoutClaim === "boolean"
              ? body.requirePreCheckoutClaim
              : current.requirePreCheckoutClaim !== false,
          cards: nextCards,
          tiers: nextTiers,
        },
      },
      { new: true, upsert: true },
    ).lean();

    return successResponse({
      config: updated,
      message: "Lucky Draw settings saved!",
    });
  },
);

/**
 * POST /api/admin/lucky-draw
 * Runs a weighted random draw among this month's submitted tokens to pick a winner.
 */
export const POST = withApi(
  { auth: "admin", rateLimit: { action: "admin:lucky-draw:draw", preset: "moderate" } },
  async ({ request }) => {
    await connectDB();

    const body = (await request.json().catch(() => ({}))) as { action?: string };
    if (body.action !== "pick_winner") {
      throw new ValidationError("Unsupported action.");
    }

    const { monthKey } = getUtcDateParts();
    const existingWinner = await LuckyDrawToken.findOne({
      monthKey,
      status: "winner",
    }).lean();
    if (existingWinner) {
      throw new ValidationError("A winner has already been selected for this month.");
    }

    const submitted = await LuckyDrawToken.find({
      monthKey,
      status: "submitted",
    });

    if (submitted.length === 0) {
      throw new ValidationError(
        "No submitted tokens found for this month yet.",
      );
    }

    const totalWeight = submitted.reduce(
      (sum, t) => sum + Math.max(1, Number(t.drawWeight) || 1),
      0,
    );
    const rand = (crypto.randomBytes(4).readUInt32BE(0) / 4294967296) * totalWeight;
    let acc = 0;
    let picked = submitted[0];
    for (const token of submitted) {
      acc += Math.max(1, Number(token.drawWeight) || 1);
      if (rand <= acc) {
        picked = token;
        break;
      }
    }

    picked.status = "winner";
    picked.wonAt = new Date();
    try {
      await picked.save();
    } catch (error: unknown) {
      if (
        typeof error === "object" &&
        error !== null &&
        (error as { code?: unknown }).code === 11000
      ) {
        throw new ValidationError("A winner has already been selected for this month.");
      }
      throw error;
    }

    return successResponse({
      winner: {
        id: String(picked._id),
        tokenCode: picked.tokenCode,
        tierName: picked.tierName,
        userName: picked.userName || picked.userEmail || picked.userId,
        orderNumber: picked.orderNumber,
        wonAt: picked.wonAt,
      },
      message: `Winner selected: ${picked.tokenCode} (${picked.tierName})!`,
    });
  },
);
