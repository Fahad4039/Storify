import { mongoose } from "@/lib/db";
import type { Model } from "mongoose";

const { Schema, models, model } = mongoose;

export type LuckyDrawTokenStatus = "issued" | "submitted" | "winner";

export interface ILuckyDrawToken {
  userId: string;
  userEmail?: string;
  userName?: string;
  orderId: string;
  orderNumber: string;
  orderTotal: number;
  productCount: number;
  monthKey: string;
  dateKey: string;
  claimId?: string;
  claimedDateKey?: string;
  tierId: string;
  tierName: string;
  badgeColor: string;
  drawWeight: number;
  tokenCode: string;
  status: LuckyDrawTokenStatus;
  submittedAt?: Date | null;
  wonAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const LuckyDrawTokenSchema = new Schema<ILuckyDrawToken>(
  {
    userId: { type: String, required: true, index: true },
    userEmail: { type: String, default: "", trim: true },
    userName: { type: String, default: "", trim: true },
    // Strictly 1 token per checkout/order
    orderId: { type: String, required: true, unique: true },
    orderNumber: { type: String, required: true, trim: true },
    orderTotal: { type: Number, required: true, min: 0 },
    productCount: { type: Number, required: true, min: 1 },
    monthKey: { type: String, required: true, index: true },
    dateKey: { type: String, required: true, index: true },
    claimId: { type: String, default: "", trim: true },
    claimedDateKey: { type: String, default: "", trim: true },
    tierId: { type: String, required: true, trim: true },
    tierName: { type: String, required: true, trim: true },
    badgeColor: { type: String, default: "#f59e0b", trim: true },
    drawWeight: { type: Number, default: 1, min: 1 },
    tokenCode: { type: String, required: true, unique: true, trim: true, uppercase: true },
    status: {
      type: String,
      enum: ["issued", "submitted", "winner"],
      default: "issued",
      index: true,
    },
    submittedAt: { type: Date, default: null },
    wonAt: { type: Date, default: null },
  },
  { timestamps: true },
);

LuckyDrawTokenSchema.index({ userId: 1, monthKey: 1, createdAt: -1 });
LuckyDrawTokenSchema.index({ monthKey: 1, status: 1 });
LuckyDrawTokenSchema.index(
  { monthKey: 1 },
  {
    unique: true,
    partialFilterExpression: { status: "winner" },
    name: "one_lucky_draw_winner_per_month",
  },
);

export const LuckyDrawToken = ((models.LuckyDrawToken as
  | Model<ILuckyDrawToken>
  | undefined) ??
  model<ILuckyDrawToken>(
    "LuckyDrawToken",
    LuckyDrawTokenSchema,
  )) as Model<ILuckyDrawToken>;
