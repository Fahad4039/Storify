import mongoose, { Document, Model, Schema } from "mongoose";

export interface IProductBadge extends Document {
  _id: mongoose.Types.ObjectId;
  name: string;
  slug: string;
  color: string;
  textColor: string;
  isActive: boolean;
  /** Whether vendors/sellers are allowed to assign this badge to their products. */
  allowSellers: boolean;
  displayOrder: number;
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
    color: {
      type: String,
      default: "#10b981",
      trim: true,
    },
    textColor: {
      type: String,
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
  },
  { timestamps: true },
);

ProductBadgeSchema.index({ isActive: 1, displayOrder: 1, name: 1 });
ProductBadgeSchema.index({ allowSellers: 1, isActive: 1 });

export const ProductBadge: Model<IProductBadge> =
  (mongoose.models.ProductBadge as Model<IProductBadge>) ||
  mongoose.model<IProductBadge>("ProductBadge", ProductBadgeSchema);
