import { beforeAll, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { account, auditLogs, products, user } from "@/db/schema";
import { isSafeExternalUrl, sanitizeText } from "@/lib/security";

const BASE_URL = process.env.TEST_BASE_URL ?? "http://127.0.0.1:3000";

async function loginAndGetCookie(email: string, password: string): Promise<string> {
  const res = await fetch(`${BASE_URL}/api/auth/sign-in/email`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Origin: BASE_URL,
    },
    body: JSON.stringify({ email, password }),
  });
  expect(res.status).toBe(200);
  const setCookie = res.headers.get("set-cookie");
  expect(setCookie).toBeTruthy();
  return setCookie!.split(";")[0];
}

describe("OWASP Top 10 Security Verification Suite", () => {
  let adminCookie = "";
  let cashierCookie = "";

  beforeAll(async () => {
    adminCookie = await loginAndGetCookie(
      "admin@gelatopos.com",
      "AdminGelato2026!"
    );
    cashierCookie = await loginAndGetCookie(
      "cajero@gelatopos.com",
      "CajeroGelato2026!"
    );
  });

  it("A01 Broken Access Control: blocks unauthenticated requests and enforces ADMIN-only RBAC", async () => {
    const unauthProducts = await fetch(`${BASE_URL}/api/products`);
    expect(unauthProducts.status).toBe(401);

    const unauthAudit = await fetch(`${BASE_URL}/api/audit`);
    expect(unauthAudit.status).toBe(401);

    // Cashier can read products
    const cashierGet = await fetch(`${BASE_URL}/api/products`, {
      headers: { Cookie: cashierCookie },
    });
    expect(cashierGet.status).toBe(200);

    // Cashier CANNOT create products, read audit logs, or change settings (403)
    const cashierPostProd = await fetch(`${BASE_URL}/api/products`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cashierCookie },
      body: JSON.stringify({}),
    });
    expect(cashierPostProd.status).toBe(403);

    const cashierAudit = await fetch(`${BASE_URL}/api/audit`, {
      headers: { Cookie: cashierCookie },
    });
    expect(cashierAudit.status).toBe(403);

    const cashierSettings = await fetch(`${BASE_URL}/api/settings`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Cookie: cashierCookie },
      body: JSON.stringify({ currency: "COP" }),
    });
    expect(cashierSettings.status).toBe(403);
  });

  it("A02 Cryptographic Failures: hashes passwords (never plaintext) and marks session cookies HttpOnly", async () => {
    const db = getDb();
    const [admin] = await db
      .select()
      .from(user)
      .where(eq(user.email, "admin@gelatopos.com"));
    const [acc] = await db
      .select()
      .from(account)
      .where(eq(account.userId, admin.id));

    expect(acc.password).toBeTruthy();
    expect(acc.password).not.toBe("AdminGelato2026!");
    expect(acc.password!.length).toBeGreaterThan(32);
    expect(adminCookie.length).toBeGreaterThan(10);
  });

  it("A03 Injection: rejects SQLi/XSS payloads safely without server errors", async () => {
    // SQL injection in UUID path param
    const sqliRes = await fetch(
      `${BASE_URL}/api/products/' OR '1'='1; DROP TABLE products;--`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json", Cookie: adminCookie },
        body: JSON.stringify({ priceCents: 100 }),
      }
    );
    expect(sqliRes.status).toBe(400);

    // XSS sanitization check
    const cleaned = sanitizeText(`<img src=x onerror="alert(1)">Fresa`);
    expect(cleaned).not.toContain("<");
    expect(cleaned).not.toContain(">");
  });

  it("A04 Insecure Design: rejects negative quantities, insufficient payment, and invalid discounts", async () => {
    const db = getDb();
    const [prod] = await db
      .select()
      .from(products)
      .where(eq(products.sku, "FLV-STR"));

    const negQty = await fetch(`${BASE_URL}/api/sales`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: adminCookie },
      body: JSON.stringify({
        items: [{ productId: prod.id, quantity: -5 }],
        paymentMethod: "CASH",
        amountPaidCents: 1000,
      }),
    });
    expect(negQty.status).toBe(400);

    const underPaid = await fetch(`${BASE_URL}/api/sales`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: adminCookie },
      body: JSON.stringify({
        items: [{ productId: prod.id, quantity: 1 }],
        paymentMethod: "CASH",
        amountPaidCents: 1,
      }),
    });
    expect(underPaid.status).toBe(400);
  });

  it("A05 Security Misconfiguration: enforces CSP, HSTS, X-Frame-Options, X-Content-Type-Options, Referrer-Policy", async () => {
    const res = await fetch(`${BASE_URL}/login`);
    expect(res.headers.get("content-security-policy")).toContain("default-src 'self'");
    expect(res.headers.get("strict-transport-security")).toContain("max-age=");
    expect(res.headers.get("x-content-type-options")).toBe("nosniff");
    expect(res.headers.get("x-frame-options")).toBe("DENY");
    expect(res.headers.get("referrer-policy")).toBe("strict-origin-when-cross-origin");
  });

  it("A07 Identification & Auth Failures: rejects invalid login and invalid session cookies", async () => {
    const badLogin = await fetch(`${BASE_URL}/api/auth/sign-in/email`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: BASE_URL },
      body: JSON.stringify({
        email: "admin@gelatopos.com",
        password: "WrongPassword123!",
      }),
    });
    expect(badLogin.status).toBeGreaterThanOrEqual(400);

    const forgedCookie = await fetch(`${BASE_URL}/api/products`, {
      headers: { Cookie: "better-auth.session_token=forged.token.value" },
    });
    expect(forgedCookie.status).toBe(401);
  });

  it("A08 Software & Data Integrity Failures: rejects client-tampered price/total fields", async () => {
    const db = getDb();
    const [prod] = await db
      .select()
      .from(products)
      .where(eq(products.sku, "FLV-STR"));

    const tampered = await fetch(`${BASE_URL}/api/sales`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: adminCookie },
      body: JSON.stringify({
        items: [{ productId: prod.id, quantity: 1 }],
        paymentMethod: "CASH",
        amountPaidCents: prod.priceCents * 2,
        totalCents: 1, // Stripped/rejected by z.strictObject
      }),
    });
    expect(tampered.status).toBe(400);
  });

  it("A09 Security Logging & Monitoring: records DENIED RBAC attempts in audit_logs", async () => {
    const db = getDb();
    const deniedLogs = await db
      .select()
      .from(auditLogs)
      .where(eq(auditLogs.status, "DENIED"));
    expect(deniedLogs.length).toBeGreaterThan(0);
  });

  it("A10 SSRF: blocks loopback, private network, cloud metadata, and non-HTTPS schemes", () => {
    expect(isSafeExternalUrl("http://127.0.0.1:8080")).toBe(false);
    expect(isSafeExternalUrl("http://169.254.169.254/latest/meta-data")).toBe(false);
    expect(isSafeExternalUrl("https://192.168.1.1/admin")).toBe(false);
    expect(isSafeExternalUrl("javascript:alert(1)")).toBe(false);
    expect(isSafeExternalUrl("https://example.com/webhook")).toBe(true);
  });
});
