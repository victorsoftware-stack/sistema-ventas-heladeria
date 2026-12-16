import { redirect } from "next/navigation";
import { asc, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { categories, products, storeSettings } from "@/db/schema";
import { getAuthenticatedUser } from "@/lib/security";
import { AppShell } from "@/components/layout/AppShell";
import { InventoryManager } from "@/components/inventory/InventoryManager";

export const dynamic = "force-dynamic";

export default async function InventoryPage() {
  const user = await getAuthenticatedUser();
  if (!user) redirect("/login");

  const db = getDb();
  const [cats, prods, settingsRows] = await Promise.all([
    db.select().from(categories).orderBy(asc(categories.sortOrder)),
    db.select().from(products).orderBy(asc(products.nameEs)),
    db.select().from(storeSettings).where(eq(storeSettings.id, "default")),
  ]);

  const currency = settingsRows[0]?.currency ?? "USD";

  return (
    <AppShell user={user}>
      <InventoryManager
        initialCategories={cats}
        initialProducts={prods}
        currency={currency}
        isAdmin={user.role === "ADMIN"}
      />
    </AppShell>
  );
}
