import { z } from "zod";

export const uuidSchema = z.string().uuid();

export const createProductSchema = z.strictObject({
  categoryId: z.string().uuid(),
  sku: z
    .string()
    .trim()
    .min(2)
    .max(32)
    .regex(/^[A-Z0-9-]+$/i, "SKU must be alphanumeric with hyphens"),
  nameEs: z.string().trim().min(2).max(120),
  nameEn: z.string().trim().min(2).max(120),
  descriptionEs: z.string().trim().max(300).optional().default(""),
  descriptionEn: z.string().trim().max(300).optional().default(""),
  productType: z.enum(["FLAVOR", "PRESENTATION", "TOPPING", "COMBO"]),
  priceCents: z.number().int().min(1).max(10_000_000),
  stock: z.number().int().min(0).max(100_000),
  minStock: z.number().int().min(0).max(10_000).optional().default(10),
  active: z.boolean().optional().default(true),
  emoji: z.string().trim().min(1).max(8).optional().default("🍨"),
  imageUrl: z
    .string()
    .trim()
    .max(500)
    .refine(
      (v) => v === "" || v.startsWith("/") || v.startsWith("https://"),
      "imageUrl must be a relative path or https URL"
    )
    .optional()
    .default(""),
  badgeColor: z
    .string()
    .trim()
    .regex(/^#[0-9a-fA-F]{6}$/)
    .optional()
    .default("#f43f5e"),
});

export const updateProductSchema = createProductSchema.partial().strict();

export const createSaleSchema = z.strictObject({
  items: z
    .array(
      z.strictObject({
        productId: z.string().uuid(),
        quantity: z.number().int().min(1).max(500),
        notes: z.string().trim().max(160).optional().default(""),
      })
    )
    .min(1)
    .max(100),
  discountCents: z.number().int().min(0).max(10_000_000).optional().default(0),
  paymentMethod: z.enum(["CASH", "CARD", "TRANSFER"]),
  amountPaidCents: z.number().int().min(0).max(100_000_000),
  customerName: z.string().trim().max(100).optional().default(""),
});

export const updateSettingsSchema = z.strictObject({
  storeName: z.string().trim().min(2).max(100).optional(),
  currency: z.enum(["USD", "COP"]).optional(),
  taxRateBps: z.number().int().min(0).max(5000).optional(),
});
