import { NextResponse } from "next/server";
import * as z from "zod";
import { withApi } from "@/lib/api/handler";
import { validateBody } from "@/lib/api/validate";
import { createdResponse, successResponse } from "@/lib/api/response";
import { ProductBadge } from "@/models";

const BadgeCreateSchema = z.object({
  name: z.string().trim().min(1, "Badge name is required").max(40),
  color: z
    .string()
    .trim()
    .regex(/^#(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i, "Use a valid hex color")
    .optional(),
  textColor: z
    .string()
    .trim()
    .regex(/^#(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i, "Use a valid hex color")
    .optional(),
  isActive: z.boolean().optional(),
  allowSellers: z.boolean().optional(),
  displayOrder: z.number().int().min(0).max(9999).optional(),
});

function slugifyBadge(name: string): string {
  const base = name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return base || `badge-${Date.now()}`;
}

/**
 * GET /api/product-badges
 * - Admin/Staff: returns all badges (or only active if `?assignable=true`)
 * - Vendor/Seller: returns only active badges with `allowSellers: true`
 * - Public: returns active badges
 */
export const GET = withApi(
  async ({ request, session }) => {
    const { searchParams } = new URL(request.url);
    const assignable = searchParams.get("assignable") === "true";
    const role = session?.user?.role;

    const filter: Record<string, unknown> = {};
    if (role === "vendor") {
      filter.isActive = true;
      filter.allowSellers = true;
    } else if (role === "admin" || role === "staff") {
      if (assignable) {
        filter.isActive = true;
      }
    } else {
      filter.isActive = true;
    }

    const badges = await ProductBadge.find(filter)
      .sort({ displayOrder: 1, createdAt: 1 })
      .lean();

    return successResponse({
      badges: badges.map((b) => ({
        _id: String(b._id),
        name: b.name,
        slug: b.slug,
        color: b.color || "#10b981",
        textColor: b.textColor || "#ffffff",
        isActive: Boolean(b.isActive),
        allowSellers: Boolean(b.allowSellers),
        displayOrder: Number(b.displayOrder ?? 0),
      })),
    });
  },
  { auth: "optional" },
);

/**
 * POST /api/product-badges
 * Admin-only: create a new custom product badge.
 */
export const POST = withApi(
  async ({ request }) => {
    const parsed = await validateBody(request, BadgeCreateSchema);
    if (!parsed.ok) return parsed.response;
    const data = parsed.data;

    let slug = slugifyBadge(data.name);
    const existing = await ProductBadge.findOne({ slug }).lean();
    if (existing) {
      slug = `${slug}-${Date.now().toString(36).slice(-4)}`;
    }

    const badge = await ProductBadge.create({
      name: data.name,
      slug,
      color: data.color || "#10b981",
      textColor: data.textColor || "#ffffff",
      isActive: data.isActive ?? true,
      allowSellers: data.allowSellers ?? false,
      displayOrder: data.displayOrder ?? 0,
    });

    return createdResponse({
      badge: {
        _id: String(badge._id),
        name: badge.name,
        slug: badge.slug,
        color: badge.color,
        textColor: badge.textColor,
        isActive: badge.isActive,
        allowSellers: badge.allowSellers,
        displayOrder: badge.displayOrder,
      },
    });
  },
  { auth: "admin" },
);
