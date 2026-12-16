import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { products } from "@/db/schema";
import { updateProductSchema, uuidSchema } from "@/domain/schemas";
import { logAuditEvent, requireApiAuth, sanitizeText } from "@/lib/security";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const authResult = await requireApiAuth(["ADMIN"], `PATCH /api/products/${id}`);
  if (authResult.errorResponse) return authResult.errorResponse;

  if (!uuidSchema.safeParse(id).success) {
    return NextResponse.json({ error: "Invalid product ID" }, { status: 400 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  const parsed = updateProductSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const d = parsed.data;
  const updates: Record<string, unknown> = { updatedAt: new Date() };
  if (d.categoryId !== undefined) updates.categoryId = d.categoryId;
  if (d.sku !== undefined) updates.sku = d.sku.toUpperCase();
  if (d.nameEs !== undefined) updates.nameEs = sanitizeText(d.nameEs);
  if (d.nameEn !== undefined) updates.nameEn = sanitizeText(d.nameEn);
  if (d.descriptionEs !== undefined) updates.descriptionEs = sanitizeText(d.descriptionEs);
  if (d.descriptionEn !== undefined) updates.descriptionEn = sanitizeText(d.descriptionEn);
  if (d.productType !== undefined) updates.productType = d.productType;
  if (d.priceCents !== undefined) updates.priceCents = d.priceCents;
  if (d.stock !== undefined) updates.stock = d.stock;
  if (d.minStock !== undefined) updates.minStock = d.minStock;
  if (d.active !== undefined) updates.active = d.active;
  if (d.emoji !== undefined) updates.emoji = d.emoji;
  if (d.imageUrl !== undefined) updates.imageUrl = d.imageUrl;
  if (d.badgeColor !== undefined) updates.badgeColor = d.badgeColor;

  const db = getDb();
  const [updated] = await db
    .update(products)
    .set(updates)
    .where(eq(products.id, id))
    .returning();

  if (!updated) {
    return NextResponse.json({ error: "Product not found" }, { status: 404 });
  }

  await logAuditEvent({
    actorId: authResult.user.id,
    actorEmail: authResult.user.email,
    action: "PRODUCT_UPDATED",
    resource: `products/${id}`,
    status: "SUCCESS",
    ipAddress: authResult.ip,
    metadata: { sku: updated.sku },
  });

  return NextResponse.json({ product: updated });
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const authResult = await requireApiAuth(["ADMIN"], `DELETE /api/products/${id}`);
  if (authResult.errorResponse) return authResult.errorResponse;

  if (!uuidSchema.safeParse(id).success) {
    return NextResponse.json({ error: "Invalid product ID" }, { status: 400 });
  }

  const db = getDb();
  try {
    const [deleted] = await db
      .delete(products)
      .where(eq(products.id, id))
      .returning();

    if (!deleted) {
      return NextResponse.json({ error: "Product not found" }, { status: 404 });
    }

    await logAuditEvent({
      actorId: authResult.user.id,
      actorEmail: authResult.user.email,
      action: "PRODUCT_DELETED",
      resource: `products/${id}`,
      status: "SUCCESS",
      ipAddress: authResult.ip,
      metadata: { sku: deleted.sku },
    });

    return NextResponse.json({ deleted: true });
  } catch {
    // If referenced by past sales, soft-deactivate instead
    const [deactivated] = await db
      .update(products)
      .set({ active: false, updatedAt: new Date() })
      .where(eq(products.id, id))
      .returning();

    if (!deactivated) {
      return NextResponse.json({ error: "Product not found" }, { status: 404 });
    }
    return NextResponse.json({ deleted: false, deactivated: true, product: deactivated });
  }
}
