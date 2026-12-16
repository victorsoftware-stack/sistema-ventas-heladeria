import { eq } from "drizzle-orm";
import { getDb } from "./index";
import { categories, products, storeSettings, user } from "./schema";
import { auth } from "@/lib/auth";

export async function seedDatabase() {
  const db = getDb();

  // 1. Store settings (Colombian Pesos COP, 8% Impoconsumo)
  await db
    .insert(storeSettings)
    .values({
      id: "default",
      storeName: "GelatoPOS Artisanal",
      currency: "COP",
      taxRateBps: 800, // 8%
    })
    .onConflictDoUpdate({
      target: storeSettings.id,
      set: { currency: "COP", taxRateBps: 800 },
    });

  // 2. Demo Users via Better Auth API so password hashing uses official scrypt
  const usersToCreate = [
    {
      name: "Victoria Admin",
      email: "admin@gelatopos.com",
      password: "AdminGelato2026!",
      role: "ADMIN" as const,
    },
    {
      name: "Carlos Cajero",
      email: "cajero@gelatopos.com",
      password: "CajeroGelato2026!",
      role: "CASHIER" as const,
    },
  ];

  for (const u of usersToCreate) {
    const existing = await db
      .select()
      .from(user)
      .where(eq(user.email, u.email));

    if (existing.length === 0) {
      await auth.api.signUpEmail({
        body: {
          name: u.name,
          email: u.email,
          password: u.password,
        },
      });
      await db
        .update(user)
        .set({ role: u.role, emailVerified: true })
        .where(eq(user.email, u.email));
    }
  }

  // 3. Categories
  const categorySeed = [
    {
      slug: "flavors",
      nameEs: "Sabores Artesanales",
      nameEn: "Artisanal Flavors",
      sortOrder: 1,
    },
    {
      slug: "presentations",
      nameEs: "Conos y Envases",
      nameEn: "Cones & Cups",
      sortOrder: 2,
    },
    {
      slug: "toppings",
      nameEs: "Toppings y Salsas",
      nameEn: "Toppings & Sauces",
      sortOrder: 3,
    },
    {
      slug: "combos",
      nameEs: "Combos y Malteadas",
      nameEn: "Combos & Shakes",
      sortOrder: 4,
    },
  ];

  for (const cat of categorySeed) {
    await db.insert(categories).values(cat).onConflictDoNothing();
  }

  const allCategories = await db.select().from(categories);
  const catMap = new Map(allCategories.map((c) => [c.slug, c.id]));

  // 4. Products
  const productSeed = [
    {
      categoryId: catMap.get("flavors")!,
      sku: "FLV-STR",
      nameEs: "Bola de Fresa Silvestre",
      nameEn: "Wild Strawberry Scoop",
      descriptionEs: "Helado cremoso con fresas frescas de temporada",
      descriptionEn: "Creamy gelato made with fresh seasonal strawberries",
      productType: "FLAVOR",
      priceCents: 900000,
      stock: 80,
      minStock: 15,
      emoji: "🍓",
      badgeColor: "#f43f5e",
    },
    {
      categoryId: catMap.get("flavors")!,
      sku: "FLV-CHC",
      nameEs: "Bola de Chocolate Belga",
      nameEn: "Belgian Chocolate Scoop",
      descriptionEs: "Cacao oscuro 70% con textura aterciopelada",
      descriptionEn: "70% dark cocoa with velvety texture",
      productType: "FLAVOR",
      priceCents: 950000,
      stock: 95,
      minStock: 15,
      emoji: "🍫",
      badgeColor: "#78350f",
    },
    {
      categoryId: catMap.get("flavors")!,
      sku: "FLV-PST",
      nameEs: "Bola de Pistacho Siciliano",
      nameEn: "Sicilian Pistachio Scoop",
      descriptionEs: "Pistacho tostado artesanal con toque salino",
      descriptionEn: "Roasted artisanal pistachio with a hint of sea salt",
      productType: "FLAVOR",
      priceCents: 1150000,
      stock: 45,
      minStock: 10,
      emoji: "💚",
      badgeColor: "#16a34a",
    },
    {
      categoryId: catMap.get("flavors")!,
      sku: "FLV-VNL",
      nameEs: "Bola de Vainilla Bourbon",
      nameEn: "Bourbon Vanilla Scoop",
      descriptionEs: "Vaina natural de vainilla de Madagascar",
      descriptionEn: "Natural Madagascar vanilla bean",
      productType: "FLAVOR",
      priceCents: 850000,
      stock: 100,
      minStock: 15,
      emoji: "🍦",
      badgeColor: "#eab308",
    },
    {
      categoryId: catMap.get("flavors")!,
      sku: "FLV-MNG",
      nameEs: "Sorbete de Mango Maracuyá",
      nameEn: "Mango Passion Sorbet",
      descriptionEs: "100% fruta tropical, libre de lácteos",
      descriptionEn: "100% tropical fruit, dairy-free sorbet",
      productType: "FLAVOR",
      priceCents: 900000,
      stock: 60,
      minStock: 12,
      emoji: "🥭",
      badgeColor: "#f97316",
    },
    {
      categoryId: catMap.get("flavors")!,
      sku: "FLV-MNT",
      nameEs: "Bola de Menta Granizada",
      nameEn: "Mint Chocolate Chip Scoop",
      descriptionEs: "Menta fresca con trozos de chocolate semiamargo",
      descriptionEn: "Fresh mint with semi-sweet chocolate flakes",
      productType: "FLAVOR",
      priceCents: 950000,
      stock: 50,
      minStock: 10,
      emoji: "🌿",
      badgeColor: "#10b981",
    },
    {
      categoryId: catMap.get("presentations")!,
      sku: "PRS-WFL",
      nameEs: "Cono Waffle Artesanal",
      nameEn: "Artisanal Waffle Cone",
      descriptionEs: "Cono crujiente recién horneado",
      descriptionEn: "Freshly baked crispy waffle cone",
      productType: "PRESENTATION",
      priceCents: 350000,
      stock: 150,
      minStock: 25,
      emoji: "🧇",
      badgeColor: "#d97706",
    },
    {
      categoryId: catMap.get("presentations")!,
      sku: "PRS-CUP",
      nameEs: "Vaso Térmico 12 oz",
      nameEn: "Thermal Cup 12 oz",
      descriptionEs: "Vaso ecológico con cucharita",
      descriptionEn: "Eco-friendly cup with spoon",
      productType: "PRESENTATION",
      priceCents: 150000,
      stock: 200,
      minStock: 30,
      emoji: "🥤",
      badgeColor: "#0ea5e9",
    },
    {
      categoryId: catMap.get("presentations")!,
      sku: "PRS-LTR",
      nameEs: "Caja Térmica 1 Litro",
      nameEn: "1 Liter Thermal Box",
      descriptionEs: "Para llevar hasta 4 sabores",
      descriptionEn: "Takeaway box for up to 4 flavors",
      productType: "PRESENTATION",
      priceCents: 4200000,
      stock: 30,
      minStock: 8,
      emoji: "📦",
      badgeColor: "#6366f1",
    },
    {
      categoryId: catMap.get("toppings")!,
      sku: "TOP-ALM",
      nameEs: "Almendras Caramelizadas",
      nameEn: "Caramelized Almonds",
      descriptionEs: "Porción crujiente de 25g",
      descriptionEn: "Crunchy 25g topping portion",
      productType: "TOPPING",
      priceCents: 300000,
      stock: 70,
      minStock: 10,
      emoji: "🥜",
      badgeColor: "#b45309",
    },
    {
      categoryId: catMap.get("toppings")!,
      sku: "TOP-FUD",
      nameEs: "Salsa Hot Fudge",
      nameEn: "Hot Fudge Sauce",
      descriptionEs: "Baño tibio de chocolate artesanal",
      descriptionEn: "Warm artisanal chocolate fudge drizzle",
      productType: "TOPPING",
      priceCents: 250000,
      stock: 85,
      minStock: 10,
      emoji: "🍯",
      badgeColor: "#451a03",
    },
    {
      categoryId: catMap.get("toppings")!,
      sku: "TOP-BRY",
      nameEs: "Frutos Rojos Frescos",
      nameEn: "Fresh Mixed Berries",
      descriptionEs: "Arándanos, frambuesas y moras",
      descriptionEn: "Blueberries, raspberries, and blackberries",
      productType: "TOPPING",
      priceCents: 400000,
      stock: 8,
      minStock: 10, // Intentionally low stock to demonstrate low-stock badge
      emoji: "🫐",
      badgeColor: "#7c3aed",
    },
    {
      categoryId: catMap.get("combos")!,
      sku: "CMB-DBL",
      nameEs: "Dúo Gelato + Cono + Topping",
      nameEn: "Gelato Duo + Cone + Topping",
      descriptionEs: "2 bolas a elección en cono waffle con 1 topping",
      descriptionEn: "2 scoops of choice in waffle cone with 1 topping",
      productType: "COMBO",
      priceCents: 2100000,
      stock: 40,
      minStock: 10,
      emoji: "🍧",
      badgeColor: "#ec4899",
    },
    {
      categoryId: catMap.get("combos")!,
      sku: "CMB-MLK",
      nameEs: "Malteada Suprema 16 oz",
      nameEn: "Supreme Milkshake 16 oz",
      descriptionEs: "Batido cremoso con crema chantilly",
      descriptionEn: "Creamy milkshake topped with whipped cream",
      productType: "COMBO",
      priceCents: 1850000,
      stock: 55,
      minStock: 10,
      emoji: "🥛",
      badgeColor: "#8b5cf6",
    },
  ];

  for (const prod of productSeed) {
    const imageUrl = `/images/products/${prod.sku.toLowerCase()}.jpg`;
    await db
      .insert(products)
      .values({ ...prod, imageUrl })
      .onConflictDoUpdate({
        target: products.sku,
        set: { imageUrl, priceCents: prod.priceCents },
      });
  }

  console.log("Seed completed successfully.");
}

if (require.main === module) {
  seedDatabase()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error("Seed error:", err);
      process.exit(1);
    });
}
