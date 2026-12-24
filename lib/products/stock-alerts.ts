import { Types } from "mongoose";
import { StockAlert, Product } from "@/models";
import { sendEmail } from "@/lib/email/email";
import { absoluteAssetUrl } from "@/lib/email/email-templates";
import { escapeHtml } from "@/lib/email/escape-html";

export async function joinStockAlert(params: {
  productId: string;
  variantId?: string;
  email: string;
  userId?: string;
  locale?: string;
}): Promise<boolean> {
  if (!Types.ObjectId.isValid(params.productId)) return false;
  if (params.variantId && !Types.ObjectId.isValid(params.variantId)) return false;

  const productId = new Types.ObjectId(params.productId);
  const variantId = params.variantId
    ? new Types.ObjectId(params.variantId)
    : null;
  if (
    variantId &&
    !(await Product.exists({ _id: productId, "variants._id": variantId }))
  ) {
    return false;
  }

  const email = params.email.trim().toLowerCase();
  try {
    await StockAlert.updateOne(
      { productId, variantId, email, notifiedAt: null },
      {
        $set: {
          ...(params.userId && Types.ObjectId.isValid(params.userId)
            ? { userId: new Types.ObjectId(params.userId) }
            : {}),
          ...(params.locale ? { locale: params.locale } : {}),
        },
        $setOnInsert: { productId, variantId, email },
      },
      { upsert: true },
    );
  } catch (error) {
    if ((error as { code?: number } | null)?.code === 11000) return true;
    throw error;
  }
  return true;
}

export async function notifyStockAlertSubscribers(
  productId: string,
  variantId?: string,
): Promise<number> {
  if (!Types.ObjectId.isValid(productId)) return 0;
  if (variantId && !Types.ObjectId.isValid(variantId)) return 0;

  const product = await Product.findById(productId)
    .select("name slug variants._id variants.name")
    .lean<{
      name?: string;
      slug?: string;
      variants?: Array<{ _id?: unknown; name?: string }>;
    } | null>();
  if (!product) return 0;

  const selectedVariant = variantId
    ? product.variants?.find((variant) => String(variant._id) === variantId)
    : undefined;
  if (variantId && !selectedVariant) return 0;
  const productName = product.name || "Product";
  const itemName = selectedVariant?.name
    ? `${productName} - ${selectedVariant.name}`
    : productName;
  const slug = product.slug || productId;

  const waiting = await StockAlert.find({
    productId: new Types.ObjectId(productId),
    variantId: variantId ? new Types.ObjectId(variantId) : null,
    notifiedAt: null,
  })
    .select("_id email locale")
    .lean<Array<{ _id: unknown; email: string; locale?: string }>>();

  let sent = 0;
  for (const alert of waiting) {
    const notifiedAt = new Date();
    const claimed = await StockAlert.findOneAndUpdate(
      { _id: alert._id, notifiedAt: null },
      { $set: { notifiedAt } },
      { returnDocument: "after" },
    ).lean();
    if (!claimed) continue;

    const locale = alert.locale
      ? `/${encodeURIComponent(alert.locale)}`
      : "";
    const productUrl = absoluteAssetUrl(
      `${locale}/products/${encodeURIComponent(slug)}`,
    );
    const html = `
      <div style="font-family:Arial,sans-serif;color:#18181b;line-height:1.6">
        <h1 style="font-size:22px">Back in stock</h1>
        <p>${escapeHtml(itemName)} is available again.</p>
        <p><a href="${escapeHtml(productUrl || "")}">View product</a></p>
      </div>`;

    try {
      const delivered = await sendEmail({
        to: alert.email,
        subject: `${itemName} is back in stock`,
        html,
      });
      if (delivered) {
        sent += 1;
      } else {
        await StockAlert.updateOne(
          { _id: alert._id, notifiedAt },
          { $set: { notifiedAt: null } },
        );
      }
    } catch (error) {
      await StockAlert.updateOne(
        { _id: alert._id, notifiedAt },
        { $set: { notifiedAt: null } },
      );
      console.error("Failed to send a back-in-stock alert:", error);
    }
  }
  return sent;
}
