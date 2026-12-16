import { NextRequest, NextResponse } from "next/server";
import { asc, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { categories, products } from "@/db/schema";
import { createProductSchema } from "@/domain/schemas";
import { checkRateLimit } from "@/lib/rate-limit";
import { logAuditEvent, requireApiAuth, sanitizeText } from "@/lib/security";

export async function GET(request: NextRequest) {
  const authResult = await requireApiAuth(["ADMIN", "CASHIER"], "GET /api/products");
  if (authResult.errorResponse) return authResult.errorResponse;

  const db = getDb();
  const includeInactive = request.nextUrl.searchParams.get("all") === "1";

  const [cats, prods] = await Promise.all([
    db.select().from(categories).orderBy(asc(categories.sortOrder)),
    includeInactive
      ? db.select().from(products).orderBy(asc(products.nameEs))
      : db
          .select()
          .from(products)
          .where(eq(products.active, true))
          .orderBy(asc(products.nameEs)),
  ]);

  return NextResponse.json({ categories: cats, products: prods });
}

export async function POST(request: NextRequest) {
  const authResult = await requireApiAuth(["ADMIN"], "POST /api/products");
  if (authResult.errorResponse) return authResult.errorResponse;

  const rl = checkRateLimit(`products:create:${authResult.user.id}`, 30, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  const parsed = createProductSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const db = getDb();
  const data = parsed.data;

  try {
    const [created] = await db
      .insert(products)
      .values({
        categoryId: data.categoryId,
        sku: data.sku.toUpperCase(),
        nameEs: sanitizeText(data.nameEs),
        nameEn: sanitizeText(data.nameEn),
        descriptionEs: sanitizeText(data.descriptionEs),
        descriptionEn: sanitizeText(data.descriptionEn),
        productType: data.productType,
        priceCents: data.priceCents,
        stock: data.stock,
        minStock: data.minStock,
        active: data.active,
        emoji: data.emoji,
        imageUrl: data.imageUrl,
        badgeColor: data.badgeColor,
      })
      .returning();

    await logAuditEvent({
      actorId: authResult.user.id,
      actorEmail: authResult.user.email,
      action: "PRODUCT_CREATED",
      resource: `products/${created.id}`,
      status: "SUCCESS",
      ipAddress: authResult.ip,
      metadata: { sku: created.sku, priceCents: created.priceCents },
    });

    return NextResponse.json({ product: created }, { status: 201 });
  } catch (err) {
    const msg = err instanceof Error && err.message.includes("unique")
      ? "SKU already exists"
      : "Could not create product";
    return NextResponse.json({ error: msg }, { status: 409 });
  }
}
