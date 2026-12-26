import { mongoose } from "@/lib/db";
import type { Model } from "mongoose";

const { Schema, models, model } = mongoose;

interface IStockAlert {
  productId: mongoose.Types.ObjectId;
  variantId?: mongoose.Types.ObjectId | null;
  email: string;
  userId?: mongoose.Types.ObjectId | null;
  locale?: string;
  notifiedAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const StockAlertSchema = new Schema<IStockAlert>(
  {
    productId: { type: Schema.Types.ObjectId, ref: "Product", required: true },
    variantId: { type: Schema.Types.ObjectId, default: null },
    email: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
      maxlength: 254,
    },
    userId: { type: Schema.Types.ObjectId, ref: "User", default: null },
    locale: { type: String, trim: true, maxlength: 10 },
    notifiedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

StockAlertSchema.index(
  { productId: 1, variantId: 1, email: 1 },
  {
    unique: true,
    partialFilterExpression: { notifiedAt: null },
  },
);
StockAlertSchema.index({ productId: 1, variantId: 1, notifiedAt: 1 });

export const StockAlert = ((models.StockAlert as Model<IStockAlert> | undefined) ??
  model<IStockAlert>("StockAlert", StockAlertSchema)) as Model<IStockAlert>;
