import { and, eq, gte, inArray, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { products, saleItems, sales, storeSettings } from "@/db/schema";
import { calculateSaleTotals, generateReceiptNumber } from "@/domain/pricing";
import { logAuditEvent, sanitizeText } from "@/lib/security";

export interface CreateSaleInput {
  items: Array<{ productId: string; quantity: number; notes?: string }>;
  discountCents: number;
  paymentMethod: "CASH" | "CARD" | "TRANSFER";
  amountPaidCents: number;
  customerName?: string;
}

export class DomainError extends Error {
  constructor(
    message: string,
    public statusCode: number = 400
  ) {
    super(message);
  }
}

export async function createSale(params: {
  input: CreateSaleInput;
  cashierId: string;
  cashierEmail: string;
  ipAddress: string;
}) {
  const db = getDb();
  const { input, cashierId, cashierEmail, ipAddress } = params;

  // Merge duplicate productIds in request to validate aggregate stock accurately
  const requestedMap = new Map<string, { quantity: number; notes: string }>();
  for (const item of input.items) {
    const prev = requestedMap.get(item.productId);
    if (prev) {
      prev.quantity += item.quantity;
      if (item.notes) {
        prev.notes = sanitizeText(`${prev.notes}; ${item.notes}`).slice(0, 160);
      }
    } else {
      requestedMap.set(item.productId, {
        quantity: item.quantity,
        notes: sanitizeText(item.notes ?? ""),
      });
    }
  }

  const productIds = Array.from(requestedMap.keys());
  const dbProducts = await db
    .select()
    .from(products)
    .where(inArray(products.id, productIds));

  if (dbProducts.length !== productIds.length) {
    throw new DomainError("One or more products do not exist", 404);
  }

  const productById = new Map(dbProducts.map((p) => [p.id, p]));

  const pricedLines: Array<{
    productId: string;
    productNameEs: string;
    productNameEn: string;
    quantity: number;
    unitPriceCents: number;
    lineTotalCents: number;
    notes: string;
  }> = [];

  for (const [productId, req] of requestedMap.entries()) {
    const product = productById.get(productId)!;
    if (!product.active) {
      throw new DomainError(`Product ${product.sku} is inactive`, 400);
    }
    if (product.stock < req.quantity) {
      throw new DomainError(
        `Insufficient stock for ${product.nameEn} (${product.stock} available)`,
        409
      );
    }

    pricedLines.push({
      productId: product.id,
      productNameEs: product.nameEs,
      productNameEn: product.nameEn,
      quantity: req.quantity,
      unitPriceCents: product.priceCents, // Authoritative server-side price!
      lineTotalCents: product.priceCents * req.quantity,
      notes: req.notes,
    });
  }

  const [settings] = await db
    .select()
    .from(storeSettings)
    .where(eq(storeSettings.id, "default"));

  const currency = settings?.currency ?? "USD";
  const taxRateBps = settings?.taxRateBps ?? 800;

  let totals;
  try {
    totals = calculateSaleTotals({
      lines: pricedLines.map((l) => ({
        unitPriceCents: l.unitPriceCents,
        quantity: l.quantity,
      })),
      discountCents: input.discountCents,
      taxRateBps,
      amountPaidCents: input.amountPaidCents,
    });
  } catch (err) {
    throw new DomainError(
      err instanceof Error ? err.message : "Invalid sale calculation",
      400
    );
  }

  // Atomic stock decrement per product with gte(stock, qty) guard
  const decremented: Array<{ productId: string; quantity: number }> = [];
  try {
    for (const line of pricedLines) {
      const updated = await db
        .update(products)
        .set({
          stock: sql`${products.stock} - ${line.quantity}`,
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(products.id, line.productId),
            gte(products.stock, line.quantity)
          )
        )
        .returning({ id: products.id });

      if (updated.length === 0) {
        throw new DomainError(
          `Concurrent stock conflict for ${line.productNameEn}`,
          409
        );
      }
      decremented.push({ productId: line.productId, quantity: line.quantity });
    }
  } catch (err) {
    // Compensate already decremented stock
    for (const d of decremented) {
      await db
        .update(products)
        .set({ stock: sql`${products.stock} + ${d.quantity}` })
        .where(eq(products.id, d.productId));
    }
    throw err;
  }

  const receiptNumber = generateReceiptNumber();
  const [createdSale] = await db
    .insert(sales)
    .values({
      receiptNumber,
      cashierId,
      subtotalCents: totals.subtotalCents,
      discountCents: totals.discountCents,
      taxCents: totals.taxCents,
      totalCents: totals.totalCents,
      amountPaidCents: input.amountPaidCents,
      changeCents: totals.changeCents,
      paymentMethod: input.paymentMethod,
      status: "COMPLETED",
      customerName: sanitizeText(input.customerName ?? ""),
      currency,
      taxRateBps,
    })
    .returning();

  const insertedItems = await db
    .insert(saleItems)
    .values(
      pricedLines.map((l) => ({
        saleId: createdSale.id,
        productId: l.productId,
        productNameEs: l.productNameEs,
        productNameEn: l.productNameEn,
        quantity: l.quantity,
        unitPriceCents: l.unitPriceCents,
        lineTotalCents: l.lineTotalCents,
        notes: l.notes,
      }))
    )
    .returning();

  await logAuditEvent({
    actorId: cashierId,
    actorEmail: cashierEmail,
    action: "SALE_CREATED",
    resource: `sales/${createdSale.id}`,
    status: "SUCCESS",
    ipAddress,
    metadata: {
      receiptNumber: createdSale.receiptNumber,
      totalCents: createdSale.totalCents,
      paymentMethod: createdSale.paymentMethod,
    },
  });

  return { sale: createdSale, items: insertedItems };
}

export async function voidSale(params: {
  saleId: string;
  actorId: string;
  actorEmail: string;
  ipAddress: string;
}) {
  const db = getDb();
  const [existing] = await db
    .select()
    .from(sales)
    .where(eq(sales.id, params.saleId));

  if (!existing) {
    throw new DomainError("Sale not found", 404);
  }
  if (existing.status === "VOIDED") {
    throw new DomainError("Sale is already voided", 400);
  }

  const items = await db
    .select()
    .from(saleItems)
    .where(eq(saleItems.saleId, existing.id));

  const [updatedSale] = await db
    .update(sales)
    .set({ status: "VOIDED" })
    .where(and(eq(sales.id, existing.id), eq(sales.status, "COMPLETED")))
    .returning();

  if (!updatedSale) {
    throw new DomainError("Sale could not be voided", 409);
  }

  // Restore inventory
  for (const item of items) {
    await db
      .update(products)
      .set({
        stock: sql`${products.stock} + ${item.quantity}`,
        updatedAt: new Date(),
      })
      .where(eq(products.id, item.productId));
  }

  await logAuditEvent({
    actorId: params.actorId,
    actorEmail: params.actorEmail,
    action: "SALE_VOIDED",
    resource: `sales/${existing.id}`,
    status: "SUCCESS",
    ipAddress: params.ipAddress,
    metadata: { receiptNumber: existing.receiptNumber },
  });

  return updatedSale;
}
