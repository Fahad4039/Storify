import mongoose, { Schema, Document, Model } from "mongoose";

export type ProductBadgeSystemKey = "discount" | "preorder" | "featured" | "digital";

export interface IProductBadge extends Document {
  _id: mongoose.Types.ObjectId;
  name: string;
  slug: string;
  icon?: string;
  color: string;
  textColor: string;
  isActive: boolean;
  allowSellers: boolean;
  displayOrder: number;
  isSystem?: boolean;
  systemKey?: ProductBadgeSystemKey | null;
  createdAt: Date;
  updatedAt: Date;
}

const ProductBadgeSchema = new Schema<IProductBadge>(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 40,
    },
    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    icon: {
      type: String,
      trim: true,
      maxlength: 40,
      default: "",
    },
    color: {
      type: String,
      required: true,
      default: "#10b981",
      trim: true,
    },
    textColor: {
      type: String,
      required: true,
      default: "#ffffff",
      trim: true,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    allowSellers: {
      type: Boolean,
      default: false,
    },
    displayOrder: {
      type: Number,
      default: 0,
    },
    isSystem: {
      type: Boolean,
      default: false,
    },
    systemKey: {
      type: String,
      enum: ["discount", "preorder", "featured", "digital", null],
      default: null,
    },
  },
  { timestamps: true },
);

ProductBadgeSchema.index({ isActive: 1, displayOrder: 1 });
ProductBadgeSchema.index({ systemKey: 1 }, { sparse: true });

export const ProductBadge: Model<IProductBadge> =
  mongoose.models.ProductBadge ||
  mongoose.model<IProductBadge>("ProductBadge", ProductBadgeSchema);
