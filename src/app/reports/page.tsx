import { redirect } from "next/navigation";
import { and, desc, eq, gte, lte, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { auditLogs, products, saleItems, sales, storeSettings } from "@/db/schema";
import { getAuthenticatedUser } from "@/lib/security";
import { AppShell } from "@/components/layout/AppShell";
import { ReportsDashboard } from "@/components/reports/ReportsDashboard";

export const dynamic = "force-dynamic";

export default async function ReportsPage() {
  const user = await getAuthenticatedUser();
  if (!user) redirect("/login");

  const db = getDb();
  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);

  const [completedSales, lowStockProducts, topItems, settingsRows, logs] =
    await Promise.all([
      db
        .select()
        .from(sales)
        .where(
          and(eq(sales.status, "COMPLETED"), gte(sales.createdAt, startOfDay))
        ),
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
        .groupBy(
          saleItems.productId,
          saleItems.productNameEs,
          saleItems.productNameEn
        )
        .orderBy(desc(sql`sum(${saleItems.quantity})`))
        .limit(5),
      db.select().from(storeSettings).where(eq(storeSettings.id, "default")),
      user.role === "ADMIN"
        ? db.select().from(auditLogs).orderBy(desc(auditLogs.createdAt)).limit(50)
        : Promise.resolve([]),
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

  const settings = settingsRows[0] ?? {
    storeName: "GelatoPOS Artisanal",
    currency: "USD",
    taxRateBps: 800,
  };

  return (
    <AppShell user={user}>
      <ReportsDashboard
        summary={{
          today: {
            orderCount,
            totalRevenueCents,
            averageTicketCents,
            byMethod,
          },
          lowStockProducts,
          topItems,
        }}
        auditLogs={logs.map((l) => ({
          ...l,
          createdAt: l.createdAt.toISOString(),
        }))}
        settings={settings}
        isAdmin={user.role === "ADMIN"}
      />
    </AppShell>
  );
}
