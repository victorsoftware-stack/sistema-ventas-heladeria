import { describe, expect, it } from "vitest";
import { calculateSaleTotals, generateReceiptNumber } from "@/domain/pricing";
import { createProductSchema, createSaleSchema } from "@/domain/schemas";
import { checkRateLimit, clearRateLimitStore } from "@/lib/rate-limit";
import { isSafeExternalUrl, sanitizeText } from "@/lib/security";

describe("Domain Pricing & Validation Integration", () => {
  it("calculates exact cents, tax, and change without floating-point drift", () => {
    const res = calculateSaleTotals({
      lines: [
        { unitPriceCents: 350, quantity: 2 },
        { unitPriceCents: 125, quantity: 1 },
      ],
      discountCents: 25,
      taxRateBps: 800, // 8%
      amountPaidCents: 1000,
    });

    expect(res.subtotalCents).toBe(825);
    expect(res.discountCents).toBe(25);
    expect(res.taxableCents).toBe(800);
    expect(res.taxCents).toBe(64);
    expect(res.totalCents).toBe(864);
    expect(res.changeCents).toBe(136);
  });

  it("rejects discount exceeding subtotal and insufficient payment", () => {
    expect(() =>
      calculateSaleTotals({
        lines: [{ unitPriceCents: 300, quantity: 1 }],
        discountCents: 500,
        taxRateBps: 800,
        amountPaidCents: 500,
      })
    ).toThrow("Discount cannot exceed subtotal");

    expect(() =>
      calculateSaleTotals({
        lines: [{ unitPriceCents: 500, quantity: 1 }],
        discountCents: 0,
        taxRateBps: 800,
        amountPaidCents: 400,
      })
    ).toThrow("Insufficient payment amount");
  });

  it("generates unique receipt numbers with GL-YYYYMMDD-XXXXXX format", () => {
    const r = generateReceiptNumber(new Date("2026-12-16T10:00:00Z"));
    expect(r).toMatch(/^GL-20261216-\d{6}$/);
  });

  it("enforces strict Zod schemas rejecting extra tampered fields", () => {
    const tampered = createSaleSchema.safeParse({
      items: [
        {
          productId: "550e8400-e29b-41d4-a716-446655440000",
          quantity: 1,
        },
      ],
      paymentMethod: "CASH",
      amountPaidCents: 500,
      totalCents: 1, // Attacker trying to inject price
    });
    expect(tampered.success).toBe(false);

    const invalidProd = createProductSchema.safeParse({
      categoryId: "550e8400-e29b-41d4-a716-446655440000",
      sku: "BAD SKU!",
      nameEs: "X",
      nameEn: "Y",
      productType: "FLAVOR",
      priceCents: -100,
      stock: 5,
    });
    expect(invalidProd.success).toBe(false);
  });

  it("sanitizes XSS/control chars, enforces rate limit, and blocks SSRF URLs", () => {
    expect(sanitizeText("<script>alert(1)</script>Hola\x00")).toBe(
      "scriptalert(1)/scriptHola"
    );

    clearRateLimitStore();
    expect(checkRateLimit("test-ip", 2, 1000).allowed).toBe(true);
    expect(checkRateLimit("test-ip", 2, 1000).allowed).toBe(true);
    expect(checkRateLimit("test-ip", 2, 1000).allowed).toBe(false);

    expect(isSafeExternalUrl("https://api.github.com/repos")).toBe(true);
    expect(isSafeExternalUrl("http://127.0.0.1:3000/api")).toBe(false);
    expect(isSafeExternalUrl("https://169.254.169.254/latest/meta-data")).toBe(false);
    expect(isSafeExternalUrl("file:///etc/passwd")).toBe(false);
  });
});
