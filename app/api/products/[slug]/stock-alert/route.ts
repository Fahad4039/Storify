import * as z from "zod";
import { Types } from "mongoose";
import { Product } from "@/models";
import { PRODUCT_STATUS } from "@/config/app.config";
import { getStorefrontProductConstraint } from "@/lib/catalog/product-visibility";
import { successResponse, notFoundResponse } from "@/lib/api/response";
import { ValidationError } from "@/lib/api/errors";
import { withApi } from "@/lib/api/handler";
import { validateBody } from "@/lib/api/validate";
import { joinStockAlert } from "@/lib/products/stock-alerts";

const BodySchema = z.object({
  email: z.string().email().max(254).optional(),
  variantId: z.string().max(40).optional(),
  locale: z.string().max(10).optional(),
});

export const POST = withApi<{ slug: string }>(
  {
    auth: "optional",
    rateLimit: { action: "products:stock-alert", preset: "strict" },
  },
  async ({ request, params, session }) => {
    const body = await validateBody(request, BodySchema);
    const email = session?.user?.email || body.email;
    if (!email) {
      throw new ValidationError({ email: ["Enter your email to join the list"] });
    }

    const product = await Product.findOne({
      ...(Types.ObjectId.isValid(params.slug)
        ? { $or: [{ _id: params.slug }, { slug: params.slug }] }
        : { slug: params.slug }),
      status: PRODUCT_STATUS.ACTIVE,
      ...(await getStorefrontProductConstraint()),
    })
      .select("_id")
      .lean<{ _id: unknown } | null>();
    if (!product) return notFoundResponse("Product");

    const joined = await joinStockAlert({
      productId: String(product._id),
      variantId: body.variantId,
      email,
      userId: session?.user?.id,
      locale: body.locale,
    });
    if (!joined) return notFoundResponse("Product variant");

    return successResponse({ joined: true });
  },
);
