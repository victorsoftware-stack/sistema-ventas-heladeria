import { NextResponse } from "next/server";
import { and, desc, eq, gte, lte, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { products, saleItems, sales } from "@/db/schema";
import { requireApiAuth } from "@/lib/security";

export async function GET() {
  const authResult = await requireApiAuth(["ADMIN", "CASHIER"], "GET /api/reports/summary");
  if (authResult.errorResponse) return authResult.errorResponse;

  const db = getDb();
  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);

  const [completedSales, lowStockProducts, topItems] = await Promise.all([
    db
      .select()
      .from(sales)
      .where(and(eq(sales.status, "COMPLETED"), gte(sales.createdAt, startOfDay))),
    db
      .select()
      .from(products)
      .where(and(eq(products.active, true), lte(products.stock, products.minStock)))
      .orderBy(products.stock),
    db
      .select({
        productId: saleItems.productId,
        productNameEs: saleItems.productNameEs,
        productNameEn: saleItems.productNameEn,
        unitsSold: sql<number>`coalesce(sum(${saleItems.quantity}), 0)::int`,
        revenueCents: sql<number>`coalesce(sum(${saleItems.lineTotalCents}), 0)::int`,
      })
      .from(saleItems)
      .innerJoin(sales, eq(saleItems.saleId, sales.id))
      .where(eq(sales.status, "COMPLETED"))
      .groupBy(saleItems.productId, saleItems.productNameEs, saleItems.productNameEn)
      .orderBy(desc(sql`sum(${saleItems.quantity})`))
      .limit(5),
  ]);

  let totalRevenueCents = 0;
  const byMethod: Record<string, number> = { CASH: 0, CARD: 0, TRANSFER: 0 };

  for (const s of completedSales) {
    totalRevenueCents += s.totalCents;
    byMethod[s.paymentMethod] = (byMethod[s.paymentMethod] ?? 0) + s.totalCents;
  }

  const orderCount = completedSales.length;
  const averageTicketCents =
    orderCount > 0 ? Math.round(totalRevenueCents / orderCount) : 0;

  return NextResponse.json({
    today: {
      orderCount,
      totalRevenueCents,
      averageTicketCents,
      byMethod,
    },
    lowStockProducts,
    topItems,
  });
}
