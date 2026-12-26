import { mongoose } from "@/lib/db";
import type { Model } from "mongoose";

const { Schema, models, model } = mongoose;

export type LuckyDrawCardId = "guide" | "lucky_draw" | "affiliate" | "none";

export interface ILuckyDrawCardConfig {
  id: LuckyDrawCardId;
  title: string;
  subtitle: string;
  badge: string;
  details: string;
  ctaLabel: string;
  ctaHref: string;
  chancePercent: number;
  enabled: boolean;
}

export interface ILuckyDrawTierConfig {
  id: string;
  name: string;
  minProducts: number;
  minOrderAmount: number;
  tokenPrefix: string;
  drawWeight: number;
  badgeColor: string;
  description: string;
  enabled: boolean;
}

export interface ILuckyDrawConfig {
  key: string;
  enabled: boolean;
  monthlyDrawTitle: string;
  monthlyPrizeSummary: string;
  drawDayOfMonth: number;
  giftBoxTotalBillDiscountEnabled: boolean;
  giftBoxDiscountPercent: number;
  requirePreCheckoutClaim: boolean;
  cards: ILuckyDrawCardConfig[];
  tiers: ILuckyDrawTierConfig[];
  updatedAt: Date;
  createdAt: Date;
}

export const DEFAULT_LUCKY_DRAW_CARDS: ILuckyDrawCardConfig[] = [
  {
    id: "guide",
    title: "What is Storify? Platform Guide",
    subtitle: "Discover how our multi-vendor marketplace works for you",
    badge: "Store Guide",
    details:
      "Storify brings verified independent stores, curated everyday essentials, and secure checkout together in one seamless platform. Browse authentic products across multiple vendors, compare prices transparently, enjoy buyer protection on every order, track deliveries in real time, and collect rewards every time you shop.",
    ctaLabel: "Explore Products",
    ctaHref: "/products",
    chancePercent: 50,
    enabled: true,
  },
  {
    id: "lucky_draw",
    title: "Monthly Mega Lucky Draw",
    subtitle: "Shop daily featured picks & collect tokens to win big",
    badge: "Lucky Draw",
    details:
      "Every day our store picks fresh random products across 3 shopping tiers. Complete a qualifying checkout to earn 1 Lucky Draw Token per order, then submit your token in your Account → Lucky Draw page. The more tokens you submit in a month, the higher your chances of winning the grand monthly prize!",
    ctaLabel: "My Lucky Draw Tokens",
    ctaHref: "/account/lucky-draw",
    chancePercent: 33.3,
    enabled: true,
  },
  {
    id: "affiliate",
    title: "Join the Affiliate Program",
    subtitle: "Share products you love & earn real commissions",
    badge: "Earn Money",
    details:
      "Turn your audience, friends, or social profile into a steady income stream. Join the Storify Affiliate Program for free, get your personal tracking link and promo tools, share trending store items, and earn commission on every verified order placed through your referrals with transparent dashboard tracking and payouts.",
    ctaLabel: "Join Affiliate Program",
    ctaHref: "/affiliate",
    chancePercent: 16.6,
    enabled: true,
  },
  {
    id: "none",
    title: "Better Luck Tomorrow",
    subtitle: "No reward unlocked on this card today",
    badge: "Try Again",
    details:
      "Today's mystery card came up empty — don't worry! Come back tomorrow to open a brand-new date on the calendar and try your luck again.",
    ctaLabel: "Continue Shopping",
    ctaHref: "/products",
    chancePercent: 0.1,
    enabled: true,
  },
];

export const DEFAULT_LUCKY_DRAW_TIERS: ILuckyDrawTierConfig[] = [
  {
    id: "tier-bronze",
    name: "Bronze Spark",
    minProducts: 3,
    minOrderAmount: 10000,
    tokenPrefix: "BRZ",
    drawWeight: 1,
    badgeColor: "#cd7f32",
    description:
      "Shop at least 3 products totaling 10,000+ in one checkout to earn 1 Bronze Spark Lucky Draw Token (1x entry weight).",
    enabled: true,
  },
  {
    id: "tier-silver",
    name: "Silver Crown",
    minProducts: 5,
    minOrderAmount: 20000,
    tokenPrefix: "SLV",
    drawWeight: 2,
    badgeColor: "#94a3b8",
    description:
      "Shop at least 5 products totaling 20,000+ in one checkout to earn 1 Silver Crown Lucky Draw Token (2x winning power).",
    enabled: true,
  },
  {
    id: "tier-gold",
    name: "Gold Royale",
    minProducts: 10,
    minOrderAmount: 50000,
    tokenPrefix: "GLD",
    drawWeight: 5,
    badgeColor: "#f59e0b",
    description:
      "Shop at least 10 products totaling 50,000+ in one checkout to earn 1 Gold Royale Lucky Draw Token (5x winning power).",
    enabled: true,
  },
];

const CardConfigSchema = new Schema<ILuckyDrawCardConfig>(
  {
    id: {
      type: String,
      enum: ["guide", "lucky_draw", "affiliate", "none"],
      required: true,
    },
    title: { type: String, required: true, trim: true, maxlength: 140 },
    subtitle: { type: String, default: "", trim: true, maxlength: 220 },
    badge: { type: String, default: "", trim: true, maxlength: 60 },
    details: { type: String, default: "", trim: true, maxlength: 2000 },
    ctaLabel: { type: String, default: "", trim: true, maxlength: 80 },
    ctaHref: { type: String, default: "/products", trim: true, maxlength: 240 },
    chancePercent: { type: Number, required: true, min: 0, max: 100 },
    enabled: { type: Boolean, default: true },
  },
  { _id: false },
);

const TierConfigSchema = new Schema<ILuckyDrawTierConfig>(
  {
    id: { type: String, required: true, trim: true, maxlength: 64 },
    name: { type: String, required: true, trim: true, maxlength: 80 },
    minProducts: { type: Number, required: true, min: 1, max: 1000 },
    minOrderAmount: { type: Number, required: true, min: 0 },
    tokenPrefix: { type: String, default: "TKN", trim: true, maxlength: 10 },
    drawWeight: { type: Number, default: 1, min: 1, max: 100 },
    badgeColor: { type: String, default: "#f59e0b", trim: true, maxlength: 32 },
    description: { type: String, default: "", trim: true, maxlength: 500 },
    enabled: { type: Boolean, default: true },
  },
  { _id: false },
);

const LuckyDrawConfigSchema = new Schema<ILuckyDrawConfig>(
  {
    key: { type: String, required: true, unique: true, default: "default" },
    enabled: { type: Boolean, default: true },
    monthlyDrawTitle: {
      type: String,
      default: "Monthly Mega Lucky Draw",
      trim: true,
      maxlength: 140,
    },
    monthlyPrizeSummary: {
      type: String,
      default:
        "Submit your post-checkout tokens in Account → Lucky Draw. More tokens mean higher chances to win our grand monthly prizes!",
      trim: true,
      maxlength: 600,
    },
    drawDayOfMonth: { type: Number, default: 28, min: 1, max: 31 },
    giftBoxTotalBillDiscountEnabled: { type: Boolean, default: false },
    giftBoxDiscountPercent: { type: Number, default: 0, min: 0, max: 90 },
    requirePreCheckoutClaim: { type: Boolean, default: true },
    cards: {
      type: [CardConfigSchema],
      default: () => DEFAULT_LUCKY_DRAW_CARDS,
    },
    tiers: {
      type: [TierConfigSchema],
      default: () => DEFAULT_LUCKY_DRAW_TIERS,
    },
  },
  { timestamps: true },
);

export const LuckyDrawConfig = ((models.LuckyDrawConfig as
  | Model<ILuckyDrawConfig>
  | undefined) ??
  model<ILuckyDrawConfig>(
    "LuckyDrawConfig",
    LuckyDrawConfigSchema,
  )) as Model<ILuckyDrawConfig>;
