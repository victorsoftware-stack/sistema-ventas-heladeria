import { NextRequest, NextResponse } from "next/server";
import { desc, inArray } from "drizzle-orm";
import { getDb } from "@/db";
import { saleItems, sales } from "@/db/schema";
import { createSaleSchema } from "@/domain/schemas";
import { createSale, DomainError } from "@/domain/services/sales.service";
import { checkRateLimit } from "@/lib/rate-limit";
import { requireApiAuth } from "@/lib/security";

export async function GET() {
  const authResult = await requireApiAuth(["ADMIN", "CASHIER"], "GET /api/sales");
  if (authResult.errorResponse) return authResult.errorResponse;

  const db = getDb();
  const recentSales = await db
    .select()
    .from(sales)
    .orderBy(desc(sales.createdAt))
    .limit(50);

  if (recentSales.length === 0) {
    return NextResponse.json({ sales: [] });
  }

  const saleIds = recentSales.map((s) => s.id);
  const items = await db
    .select()
    .from(saleItems)
    .where(inArray(saleItems.saleId, saleIds));

  const itemsBySale = new Map<string, typeof items>();
  for (const item of items) {
    const arr = itemsBySale.get(item.saleId) ?? [];
    arr.push(item);
    itemsBySale.set(item.saleId, arr);
  }

  return NextResponse.json({
    sales: recentSales.map((s) => ({
      ...s,
      items: itemsBySale.get(s.id) ?? [],
    })),
  });
}

export async function POST(request: NextRequest) {
  const authResult = await requireApiAuth(["ADMIN", "CASHIER"], "POST /api/sales");
  if (authResult.errorResponse) return authResult.errorResponse;

  const rl = checkRateLimit(`sales:create:${authResult.user.id}`, 60, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  const parsed = createSaleSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  try {
    const result = await createSale({
      input: parsed.data,
      cashierId: authResult.user.id,
      cashierEmail: authResult.user.email,
      ipAddress: authResult.ip,
    });
    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    if (err instanceof DomainError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    return NextResponse.json({ error: "Could not process sale" }, { status: 500 });
  }
}
