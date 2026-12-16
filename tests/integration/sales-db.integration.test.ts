import { describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { products, sales, user } from "@/db/schema";
import { createSale, DomainError, voidSale } from "@/domain/services/sales.service";

describe("Sales & Inventory DB Integration (Neon Postgres)", () => {
  it("creates a sale with server-side pricing, decrements stock, and restores stock on void", async () => {
    const db = getDb();
    const [admin] = await db
      .select()
      .from(user)
      .where(eq(user.email, "admin@gelatopos.com"));
    expect(admin).toBeDefined();

    const [product] = await db
      .select()
      .from(products)
      .where(eq(products.sku, "FLV-VNL"));
    expect(product).toBeDefined();

    const stockBefore = product.stock;

    // Create sale of 2 units
    const created = await createSale({
      input: {
        items: [{ productId: product.id, quantity: 2, notes: "Integration test" }],
        discountCents: 0,
        paymentMethod: "CASH",
        amountPaidCents: product.priceCents * 3,
        customerName: "Test Customer",
      },
      cashierId: admin.id,
      cashierEmail: admin.email,
      ipAddress: "127.0.0.1",
    });

    expect(created.sale.status).toBe("COMPLETED");
    expect(created.sale.subtotalCents).toBe(product.priceCents * 2);

    const [afterSale] = await db
      .select()
      .from(products)
      .where(eq(products.id, product.id));
    expect(afterSale.stock).toBe(stockBefore - 2);

    // Void sale and confirm stock restoration
    const voided = await voidSale({
      saleId: created.sale.id,
      actorId: admin.id,
      actorEmail: admin.email,
      ipAddress: "127.0.0.1",
    });
    expect(voided.status).toBe("VOIDED");

    const [afterVoid] = await db
      .select()
      .from(products)
      .where(eq(products.id, product.id));
    expect(afterVoid.stock).toBe(stockBefore);

    // Cleanup test sale row
    await db.delete(sales).where(eq(sales.id, created.sale.id));
  });

  it("rejects sale when requested quantity exceeds available stock", async () => {
    const db = getDb();
    const [admin] = await db
      .select()
      .from(user)
      .where(eq(user.email, "admin@gelatopos.com"));
    const [product] = await db
      .select()
      .from(products)
      .where(eq(products.sku, "TOP-BRY"));

    await expect(
      createSale({
        input: {
          items: [{ productId: product.id, quantity: product.stock + 50 }],
          discountCents: 0,
          paymentMethod: "CARD",
          amountPaidCents: 999999,
        },
        cashierId: admin.id,
        cashierEmail: admin.email,
        ipAddress: "127.0.0.1",
      })
    ).rejects.toBeInstanceOf(DomainError);
  });
});
