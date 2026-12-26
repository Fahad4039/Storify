import { withApi } from "@/lib/api/handler";
import { NotFoundError, ValidationError } from "@/lib/api/errors";
import { successResponse } from "@/lib/api/response";
import { connectDB } from "@/lib/db";
import { LuckyDrawClaim } from "@/models/lucky-draw-claim.model";
import { LuckyDrawToken } from "@/models/lucky-draw-token.model";
import {
  getOrCreateLuckyDrawConfig,
  getUtcDateParts,
} from "@/lib/lucky-draw/service";

/**
 * GET /api/lucky-draw/account
 * Returns the signed-in user's full claim history, earned/submitted tokens,
 * and monthly draw winning power.
 */
export const GET = withApi(
  { auth: "user", rateLimit: { action: "lucky-draw:account:read", preset: "lenient" } },
  async ({ session }) => {
    await connectDB();

    const userId = String(session.user.id);
    const { monthKey } = getUtcDateParts();

    const [config, claims, tokens, monthTotalSubmittedWeightAgg] = await Promise.all([
      getOrCreateLuckyDrawConfig(),
      LuckyDrawClaim.find({ userId }).sort({ claimedAt: -1 }).limit(120).lean(),
      LuckyDrawToken.find({ userId }).sort({ createdAt: -1 }).limit(120).lean(),
      LuckyDrawToken.aggregate<{ totalWeight: number; totalTokens: number }>([
        { $match: { monthKey, status: { $in: ["submitted", "winner"] } } },
        {
          $group: {
            _id: null,
            totalWeight: { $sum: "$drawWeight" },
            totalTokens: { $sum: 1 },
          },
        },
      ]),
    ]);

    const thisMonthTokens = tokens.filter((t) => t.monthKey === monthKey);
    const submittedThisMonth = thisMonthTokens.filter(
      (t) => t.status === "submitted" || t.status === "winner",
    );
    const pendingThisMonth = thisMonthTokens.filter((t) => t.status === "issued");
    const myDrawWeight = submittedThisMonth.reduce(
      (sum, t) => sum + (Number(t.drawWeight) || 1),
      0,
    );
    const poolWeight = monthTotalSubmittedWeightAgg[0]?.totalWeight ?? 0;
    const estimatedWinChancePercent =
      poolWeight > 0 ? Math.min(100, Number(((myDrawWeight / poolWeight) * 100).toFixed(1))) : 0;

    return successResponse({
      monthKey,
      monthlyDrawTitle: config.monthlyDrawTitle,
      monthlyPrizeSummary: config.monthlyPrizeSummary,
      drawDayOfMonth: config.drawDayOfMonth,
      tiers: config.tiers.filter((t) => t.enabled),
      stats: {
        daysClaimedThisMonth: claims.filter((c) => c.monthKey === monthKey).length,
        totalClaimsAllTime: claims.length,
        pendingTokens: pendingThisMonth.length,
        submittedTokensThisMonth: submittedThisMonth.length,
        myDrawWeight,
        estimatedWinChancePercent,
      },
      tokens: tokens.map((t) => ({
        id: String(t._id),
        orderNumber: t.orderNumber,
        orderTotal: t.orderTotal,
        productCount: t.productCount,
        monthKey: t.monthKey,
        dateKey: t.dateKey,
        tierName: t.tierName,
        badgeColor: t.badgeColor,
        drawWeight: t.drawWeight,
        tokenCode: t.tokenCode,
        status: t.status,
        submittedAt: t.submittedAt,
        wonAt: t.wonAt,
        createdAt: t.createdAt,
      })),
      claims: claims.map((c) => ({
        id: String(c._id),
        dateKey: c.dateKey,
        dayName: c.dayName,
        cardId: c.cardId,
        cardTitle: c.cardTitle,
        claimedAt: c.claimedAt,
      })),
    });
  },
);

/**
 * POST /api/lucky-draw/account
 * Submits a user's post-checkout Lucky Draw Token into the Monthly Draw.
 * Accepts `{ tokenId }` or `{ tokenCode }`.
 */
export const POST = withApi(
  { auth: "user", rateLimit: { action: "lucky-draw:token:submit", preset: "moderate" } },
  async ({ request, session }) => {
    await connectDB();

    const userId = String(session.user.id);
    const body = (await request.json().catch(() => ({}))) as {
      tokenId?: string;
      tokenCode?: string;
    };

    const tokenId = typeof body.tokenId === "string" ? body.tokenId.trim() : "";
    const tokenCode =
      typeof body.tokenCode === "string" ? body.tokenCode.trim().toUpperCase() : "";

    if (!tokenId && !tokenCode) {
      throw new ValidationError("Please provide a token to submit.");
    }

    const query = tokenId
      ? { _id: tokenId, userId }
      : { tokenCode, userId };

    const token = await LuckyDrawToken.findOne(query);
    if (!token) {
      throw new NotFoundError(
        "Token not found on your account. Complete a qualifying checkout first to receive a token.",
      );
    }

    if (token.status === "submitted" || token.status === "winner") {
      return successResponse({
        alreadySubmitted: true,
        message: "This token is already entered in the monthly draw.",
        token: {
          id: String(token._id),
          tokenCode: token.tokenCode,
          tierName: token.tierName,
          status: token.status,
          submittedAt: token.submittedAt,
        },
      });
    }

    token.status = "submitted";
    token.submittedAt = new Date();
    await token.save();

    return successResponse({
      alreadySubmitted: false,
      message: `Token ${token.tokenCode} (${token.tierName}) submitted to the Monthly Lucky Draw!`,
      token: {
        id: String(token._id),
        tokenCode: token.tokenCode,
        tierName: token.tierName,
        status: token.status,
        submittedAt: token.submittedAt,
      },
    });
  },
);
