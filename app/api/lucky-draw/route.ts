import { withApi } from "@/lib/api/handler";
import { ValidationError } from "@/lib/api/errors";
import { successResponse } from "@/lib/api/response";
import { connectDB } from "@/lib/db";
import { LuckyDrawClaim } from "@/models/lucky-draw-claim.model";
import { LuckyDrawToken } from "@/models/lucky-draw-token.model";
import {
  formatDateKey,
  getDailyRandomProducts,
  getDayNameForDate,
  getOrCreateLuckyDrawConfig,
  getUtcDateParts,
  rollLuckyDrawCard,
} from "@/lib/lucky-draw/service";

/**
 * GET /api/lucky-draw
 * Returns monthly calendar status, daily random products, active tiers,
 * and (when signed in) the user's monthly claims and token counts.
 */
export const GET = withApi(
  { auth: "optional", rateLimit: { action: "lucky-draw:read", preset: "lenient" } },
  async ({ session }) => {
    await connectDB();

    const config = await getOrCreateLuckyDrawConfig();
    const { year, month, day: today, daysInMonth, monthKey, dateKey, dayName } =
      getUtcDateParts();

    const maxProductsNeeded = Math.max(
      10,
      ...config.tiers.filter((t) => t.enabled).map((t) => t.minProducts || 0),
    );

    const userId = session?.user?.id ? String(session.user.id) : null;

    const [dailyProducts, userClaims, userTokens] = await Promise.all([
      getDailyRandomProducts(dateKey, maxProductsNeeded),
      userId
        ? LuckyDrawClaim.find({ userId, monthKey })
            .sort({ dayOfMonth: 1 })
            .lean()
        : Promise.resolve([]),
      userId
        ? LuckyDrawToken.find({ userId, monthKey })
            .sort({ createdAt: -1 })
            .lean()
        : Promise.resolve([]),
    ]);

    const claimsByDay = new Map<number, (typeof userClaims)[number]>();
    for (const c of userClaims) {
      claimsByDay.set(c.dayOfMonth, c);
    }

    const days = Array.from({ length: daysInMonth }, (_, idx) => {
      const d = idx + 1;
      const claim = claimsByDay.get(d);
      const dKey = formatDateKey(year, month, d);
      const dName = getDayNameForDate(year, month, d);
      let status: "missed" | "claimed" | "today" | "locked";
      if (claim) {
        status = "claimed";
      } else if (d < today) {
        status = "missed";
      } else if (d === today) {
        status = "today";
      } else {
        status = "locked";
      }

      return {
        day: d,
        dateKey: dKey,
        dayName: dName,
        status,
        claim: claim
          ? {
              cardId: claim.cardId,
              cardTitle: claim.cardTitle,
              claimedAt: claim.claimedAt,
            }
          : null,
      };
    });

    const todayClaim = claimsByDay.get(today) ?? null;

    return successResponse({
      enabled: config.enabled,
      monthlyDrawTitle: config.monthlyDrawTitle,
      monthlyPrizeSummary: config.monthlyPrizeSummary,
      drawDayOfMonth: config.drawDayOfMonth,
      giftBoxTotalBillDiscountEnabled: config.giftBoxTotalBillDiscountEnabled,
      giftBoxDiscountPercent: config.giftBoxDiscountPercent,
      calendar: {
        year,
        month,
        today,
        daysInMonth,
        monthKey,
        dateKey,
        dayName,
        serverTimeIso: new Date().toISOString(),
        days,
      },
      isAuthenticated: Boolean(userId),
      claimedToday: Boolean(todayClaim),
      todayClaim: todayClaim
        ? {
            cardId: todayClaim.cardId,
            cardTitle: todayClaim.cardTitle,
            claimedAt: todayClaim.claimedAt,
          }
        : null,
      cards: config.cards.map((c) => ({
        id: c.id,
        title: c.title,
        subtitle: c.subtitle,
        badge: c.badge,
        details: c.details,
        ctaLabel: c.ctaLabel,
        ctaHref: c.ctaHref,
        enabled: c.enabled,
      })),
      tiers: config.tiers.filter((t) => t.enabled),
      dailyProducts,
      tokenSummary: {
        totalThisMonth: userTokens.length,
        pendingSubmission: userTokens.filter((t) => t.status === "issued").length,
        submitted: userTokens.filter((t) => t.status === "submitted" || t.status === "winner").length,
      },
    });
  },
);

/**
 * POST /api/lucky-draw
 * Claims today's calendar gift (1 claim per day per user), rolls 1 of 4 cards
 * by admin-configured probability weights, and saves full history to MongoDB.
 */
export const POST = withApi(
  { auth: "optional", rateLimit: { action: "lucky-draw:claim", preset: "moderate" } },
  async ({ request, session }) => {
    await connectDB();

    const config = await getOrCreateLuckyDrawConfig();
    if (!config.enabled) {
      throw new ValidationError("The Monthly Lucky Draw is currently paused.");
    }

    const body = (await request.json().catch(() => ({}))) as { day?: number };
    const { year, month, day: today, daysInMonth, monthKey, dateKey, dayName } =
      getUtcDateParts();

    const requestedDay =
      typeof body.day === "number" && Number.isInteger(body.day)
        ? body.day
        : today;

    if (requestedDay < 1 || requestedDay > daysInMonth) {
      throw new ValidationError("Invalid calendar date selected.");
    }

    const reqDayName = getDayNameForDate(year, month, requestedDay);
    const reqDateKey = formatDateKey(year, month, requestedDay);

    // Past date check -> "You lost this day" with day name & date/time
    if (requestedDay < today) {
      return successResponse({
        missed: true,
        day: requestedDay,
        dayName: reqDayName,
        dateKey: reqDateKey,
        serverTimeIso: new Date().toISOString(),
        message: `You lost this day (${reqDayName}, ${reqDateKey}). Past dates cannot be claimed.`,
      });
    }

    if (requestedDay > today) {
      throw new ValidationError("This date is still locked. Come back on its day!");
    }

    const userId = session?.user?.id ? String(session.user.id) : null;

    // If user is signed in, check if they already claimed today (strictly 1 per day)
    if (userId) {
      const existing = await LuckyDrawClaim.findOne({ userId, dateKey }).lean();
      if (existing) {
        const matchedCard =
          config.cards.find((c) => c.id === existing.cardId) ?? config.cards[0];
        return successResponse({
          alreadyClaimed: true,
          requiresSignIn: false,
          dateKey,
          dayName,
          claimedAt: existing.claimedAt,
          card: matchedCard,
        });
      }
    }

    const wonCard = rollLuckyDrawCard(config.cards);
    const claimedAt = new Date();

    if (userId) {
      try {
        await LuckyDrawClaim.create({
          userId,
          userEmail: session?.user?.email || "",
          userName: session?.user?.name || "",
          monthKey,
          dateKey,
          dayOfMonth: today,
          dayName,
          cardId: wonCard.id,
          cardTitle: wonCard.title,
          claimedAt,
        });
      } catch (err: unknown) {
        // Handle concurrent double-click race via unique index
        const duplicate = await LuckyDrawClaim.findOne({ userId, dateKey }).lean();
        if (duplicate) {
          const matchedCard =
            config.cards.find((c) => c.id === duplicate.cardId) ?? wonCard;
          return successResponse({
            alreadyClaimed: true,
            requiresSignIn: false,
            dateKey,
            dayName,
            claimedAt: duplicate.claimedAt,
            card: matchedCard,
          });
        }
        throw err;
      }
    }

    return successResponse({
      alreadyClaimed: false,
      requiresSignIn: !userId,
      savedToAccount: Boolean(userId),
      dateKey,
      dayName,
      claimedAt: claimedAt.toISOString(),
      card: {
        id: wonCard.id,
        title: wonCard.title,
        subtitle: wonCard.subtitle,
        badge: wonCard.badge,
        details: wonCard.details,
        ctaLabel: wonCard.ctaLabel,
        ctaHref: wonCard.ctaHref,
      },
    });
  },
);
