import { redirect } from "next/navigation";
import { desc, inArray } from "drizzle-orm";
import { getDb } from "@/db";
import { saleItems, sales } from "@/db/schema";
import { getAuthenticatedUser } from "@/lib/security";
import { AppShell } from "@/components/layout/AppShell";
import { SalesHistory } from "@/components/sales/SalesHistory";

export const dynamic = "force-dynamic";

export default async function SalesPage() {
  const user = await getAuthenticatedUser();
  if (!user) redirect("/login");

  const db = getDb();
  const recentSales = await db
    .select()
    .from(sales)
    .orderBy(desc(sales.createdAt))
    .limit(50);

  const saleIds = recentSales.map((s) => s.id);
  const items =
    saleIds.length > 0
      ? await db
          .select()
          .from(saleItems)
          .where(inArray(saleItems.saleId, saleIds))
      : [];

  const bySale = new Map<string, typeof items>();
  for (const i of items) {
    const arr = bySale.get(i.saleId) ?? [];
    arr.push(i);
    bySale.set(i.saleId, arr);
  }

  const dto = recentSales.map((s) => ({
    ...s,
    createdAt: s.createdAt.toISOString(),
    items: bySale.get(s.id) ?? [],
  }));

  return (
    <AppShell user={user}>
      <SalesHistory initialSales={dto} isAdmin={user.role === "ADMIN"} />
    </AppShell>
  );
}
