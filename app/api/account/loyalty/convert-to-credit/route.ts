import { NextRequest } from "next/server";
import * as z from "zod";
import { withApi } from "@/lib/api/handler";
import { successResponse } from "@/lib/api/response";
import { ValidationError } from "@/lib/api/errors";
import { connectDB } from "@/lib/db";
import { CustomerProfile } from "@/models";
import { getSettings } from "@/models/settings.model";
import { issueStoreCredit } from "@/lib/store-credit/store-credit";

const ConvertSchema = z.object({
  points: z.number().int().positive(),
});

/**
 * POST /api/account/loyalty/convert-to-credit (Storify v3.5.4)
 * Converts a shopper's Loyalty Points into real Store Credits using the
 * Admin-configured exchange rate (`orders.pointsToStoreCreditRate`).
 * Store Credits are then used directly at Checkout Payment.
 */
export const POST = withApi(
  {
    auth: "user",
    rateLimit: { action: "loyalty:convert-to-credit", preset: "moderate" },
  },
  async ({ request, session }) => {
    const parsed = ConvertSchema.safeParse(await (request as NextRequest).json());
    if (!parsed.success) {
      throw new ValidationError("Please enter a valid number of points to convert.");
    }

    await connectDB();
    const settings = await getSettings();
    const orders = settings.orders;

    if (orders?.pointsToStoreCreditEnabled === false) {
      throw new ValidationError("Converting points to store credits is currently turned off.");
    }

    const rate = Math.max(
      1,
      Math.floor(Number(orders?.pointsToStoreCreditRate) || 100),
    );
    const minPoints = Math.max(
      rate,
      Math.floor(Number(orders?.pointsToStoreCreditMinPoints) || rate),
    );
    const pointsRequested = parsed.data.points;

    if (pointsRequested < minPoints) {
      throw new ValidationError(
        `You need at least ${minPoints.toLocaleString()} points to convert to store credits.`,
      );
    }

    const currency = String(settings.general?.defaultCurrency || "USD").toUpperCase();
    const creditAmount = Math.round((pointsRequested / rate) * 100) / 100;
    if (!(creditAmount > 0)) {
      throw new ValidationError("Selected points are too small to create store credit.");
    }

    // Atomically deduct loyalty points only if the customer has enough balance
    const updated = await CustomerProfile.findOneAndUpdate(
      {
        userId: session.user.id,
        loyaltyPoints: { $gte: pointsRequested },
      },
      {
        $inc: { loyaltyPoints: -pointsRequested },
      },
      { new: true },
    ).lean<{ loyaltyPoints?: number } | null>();

    if (!updated) {
      throw new ValidationError("You do not have enough loyalty points for this conversion.");
    }

    const idempotencyKey = `loyalty-convert:${session.user.id}:${Date.now()}:${pointsRequested}`;
    await issueStoreCredit({
      customerId: session.user.id,
      currency,
      amount: creditAmount,
      source: "loyalty_conversion",
      note: `Converted ${pointsRequested.toLocaleString()} loyalty points to store credits`,
      createdBy: session.user.id,
      idempotencyKey,
    });

    return successResponse({
      pointsConverted: pointsRequested,
      creditAdded: creditAmount,
      currency,
      remainingPoints: Math.max(0, Math.floor(Number(updated.loyaltyPoints) || 0)),
    });
  },
);
