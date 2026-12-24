import * as z from "zod";
import mongoose from "mongoose";
import { withApi } from "@/lib/api/handler";
import { validateBody } from "@/lib/api/validate";
import { errorResponse, successResponse } from "@/lib/api/response";
import { Product, ProductBadge } from "@/models";

const BadgeUpdateSchema = z.object({
  name: z.string().trim().min(1).max(40).optional(),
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

/**
 * PATCH /api/product-badges/[id]
 * Admin-only: update a custom product badge and keep denormalized product cards in sync.
 */
export const PATCH = withApi(
  async ({ request, params }) => {
    const id = params?.id;
    if (!id || !mongoose.Types.ObjectId.isValid(id)) {
      return errorResponse("Invalid badge ID", 400);
    }

    const parsed = await validateBody(request, BadgeUpdateSchema);
    if (!parsed.ok) return parsed.response;
    const data = parsed.data;

    const updated = await ProductBadge.findByIdAndUpdate(
      id,
      { $set: data },
      { new: true },
    ).lean();

    if (!updated) {
      return errorResponse("Badge not found", 404);
    }

    // Sync denormalized badge label/colors on products referencing this badge
    if (data.name !== undefined || data.color !== undefined || data.textColor !== undefined) {
      await Product.updateMany(
        { "customBadges.badgeId": id },
        {
          $set: {
            "customBadges.$[elem].name": updated.name,
            "customBadges.$[elem].color": updated.color,
            "customBadges.$[elem].textColor": updated.textColor,
          },
        },
        { arrayFilters: [{ "elem.badgeId": id }] },
      );
    }

    return successResponse({
      badge: {
        _id: String(updated._id),
        name: updated.name,
        slug: updated.slug,
        color: updated.color,
        textColor: updated.textColor,
        isActive: updated.isActive,
        allowSellers: updated.allowSellers,
        displayOrder: updated.displayOrder,
      },
    });
  },
  { auth: "admin" },
);

/**
 * DELETE /api/product-badges/[id]
 * Admin-only: delete a custom badge and remove it from products.
 */
export const DELETE = withApi(
  async ({ params }) => {
    const id = params?.id;
    if (!id || !mongoose.Types.ObjectId.isValid(id)) {
      return errorResponse("Invalid badge ID", 400);
    }

    const deleted = await ProductBadge.findByIdAndDelete(id).lean();
    if (!deleted) {
      return errorResponse("Badge not found", 404);
    }

    await Product.updateMany(
      { "customBadges.badgeId": id },
      { $pull: { customBadges: { badgeId: id } } },
    );

    return successResponse({ deleted: true, id });
  },
  { auth: "admin" },
);
