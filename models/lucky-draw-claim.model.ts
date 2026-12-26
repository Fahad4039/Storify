import { mongoose } from "@/lib/db";
import type { Model } from "mongoose";
import type { LuckyDrawCardId } from "./lucky-draw-config.model";

const { Schema, models, model } = mongoose;

export interface ILuckyDrawClaim {
  userId: string;
  userEmail?: string;
  userName?: string;
  monthKey: string;
  dateKey: string;
  dayOfMonth: number;
  dayName: string;
  cardId: LuckyDrawCardId;
  cardTitle: string;
  claimedAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const LuckyDrawClaimSchema = new Schema<ILuckyDrawClaim>(
  {
    userId: { type: String, required: true, index: true },
    userEmail: { type: String, default: "", trim: true },
    userName: { type: String, default: "", trim: true },
    monthKey: { type: String, required: true, index: true },
    dateKey: { type: String, required: true, index: true },
    dayOfMonth: { type: Number, required: true, min: 1, max: 31 },
    dayName: { type: String, required: true, trim: true },
    cardId: {
      type: String,
      enum: ["guide", "lucky_draw", "affiliate", "none"],
      required: true,
    },
    cardTitle: { type: String, required: true, trim: true },
    claimedAt: { type: Date, default: () => new Date() },
  },
  { timestamps: true },
);

// Strictly enforce 1 daily claim per user per date
LuckyDrawClaimSchema.index({ userId: 1, dateKey: 1 }, { unique: true });
LuckyDrawClaimSchema.index({ monthKey: 1, claimedAt: -1 });

export const LuckyDrawClaim = ((models.LuckyDrawClaim as
  | Model<ILuckyDrawClaim>
  | undefined) ??
  model<ILuckyDrawClaim>(
    "LuckyDrawClaim",
    LuckyDrawClaimSchema,
  )) as Model<ILuckyDrawClaim>;
