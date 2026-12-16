import { redirect } from "next/navigation";
import { asc, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { categories, products, storeSettings } from "@/db/schema";
import { getAuthenticatedUser } from "@/lib/security";
import { AppShell } from "@/components/layout/AppShell";
import { PosTerminal } from "@/components/pos/PosTerminal";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const user = await getAuthenticatedUser();
  if (!user) {
    redirect("/login");
  }

  const db = getDb();
  const [cats, prods, settingsRows] = await Promise.all([
    db.select().from(categories).orderBy(asc(categories.sortOrder)),
    db
      .select()
      .from(products)
      .where(eq(products.active, true))
      .orderBy(asc(products.nameEs)),
    db.select().from(storeSettings).where(eq(storeSettings.id, "default")),
  ]);

  const settings = settingsRows[0] ?? {
    storeName: "GelatoPOS Artisanal",
    currency: "USD",
    taxRateBps: 800,
  };

  return (
    <AppShell user={user}>
      <PosTerminal
        initialCategories={cats}
        initialProducts={prods}
        settings={settings}
      />
    </AppShell>
  );
}
