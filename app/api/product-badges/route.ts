import * as z from "zod";
import { withApi } from "@/lib/api/handler";
import { validateBody } from "@/lib/api/validate";
import { createdResponse, successResponse } from "@/lib/api/response";
import { ProductBadge } from "@/models";

const BadgeCreateSchema = z.object({
  name: z.string().trim().min(1, "Badge name is required").max(40),
  icon: z.string().trim().max(40).optional(),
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

const LOCKED_SYSTEM_BADGES = [
  {
    systemKey: "discount" as const,
    name: "Discount",
    slug: "discount",
    icon: "Percent",
    color: "#e11d48",
    textColor: "#ffffff",
    isActive: true,
    allowSellers: true,
    displayOrder: 0,
    isSystem: true,
  },
  {
    systemKey: "preorder" as const,
    name: "Pre-order",
    slug: "preorder",
    icon: "CalendarClock",
    color: "#2563eb",
    textColor: "#ffffff",
    isActive: true,
    allowSellers: true,
    displayOrder: 1,
    isSystem: true,
  },
  {
    systemKey: "featured" as const,
    name: "Featured",
    slug: "featured",
    icon: "Award",
    color: "#d97706",
    textColor: "#ffffff",
    isActive: true,
    allowSellers: false,
    displayOrder: 2,
    isSystem: true,
  },
  {
    systemKey: "digital" as const,
    name: "Digital",
    slug: "digital",
    icon: "Download",
    color: "#7c3aed",
    textColor: "#ffffff",
    isActive: true,
    allowSellers: true,
    displayOrder: 3,
    isSystem: true,
  },
];

async function ensureSystemBadges() {
  await Promise.all(
    LOCKED_SYSTEM_BADGES.map((def) =>
      ProductBadge.findOneAndUpdate(
        { $or: [{ systemKey: def.systemKey }, { slug: def.slug }] },
        {
          $setOnInsert: {
            name: def.name,
            slug: def.slug,
            icon: def.icon,
            color: def.color,
            textColor: def.textColor,
            isActive: def.isActive,
            allowSellers: def.allowSellers,
            displayOrder: def.displayOrder,
          },
          $set: {
            isSystem: true,
            systemKey: def.systemKey,
          },
        },
        { upsert: true, new: true },
      ).catch(() => null),
    ),
  );
}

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
 * - Admin/Staff: returns all badges (auto-seeds the 4 locked default system badges)
 * - Vendor/Seller: returns only active badges with `allowSellers: true`
 * - Public: returns active badges
 */
export const GET = withApi(
  async ({ request, session }) => {
    await ensureSystemBadges();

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
      .sort({ isSystem: -1, displayOrder: 1, createdAt: 1 })
      .lean();

    return successResponse({
      badges: badges.map((b) => ({
        _id: String(b._id),
        name: b.name,
        slug: b.slug,
        icon: b.icon || "",
        color: b.color || "#10b981",
        textColor: b.textColor || "#ffffff",
        isActive: Boolean(b.isActive),
        allowSellers: Boolean(b.allowSellers),
        displayOrder: Number(b.displayOrder ?? 0),
        isSystem: Boolean(b.isSystem || b.systemKey),
        systemKey: b.systemKey ?? null,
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
      icon: data.icon || "",
      color: data.color || "#10b981",
      textColor: data.textColor || "#ffffff",
      isActive: data.isActive ?? true,
      allowSellers: data.allowSellers ?? false,
      displayOrder: data.displayOrder ?? 10,
      isSystem: false,
      systemKey: null,
    });

    return createdResponse({
      badge: {
        _id: String(badge._id),
        name: badge.name,
        slug: badge.slug,
        icon: badge.icon || "",
        color: badge.color,
        textColor: badge.textColor,
        isActive: badge.isActive,
        allowSellers: badge.allowSellers,
        displayOrder: badge.displayOrder,
        isSystem: false,
        systemKey: null,
      },
    });
  },
  { auth: "admin" },
);
