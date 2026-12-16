import { expect, test } from "@playwright/test";

test.describe("GelatoPOS Functional & Responsive E2E Flows", () => {
  test("logs in, toggles daylight/nightlight theme and ES/EN language, completes a POS sale, and checks responsive viewports", async ({
    page,
  }) => {
    // 1. Unauthenticated access redirects to /login
    await page.goto("/");
    await expect(page).toHaveURL(/\/login/);

    // 2. Toggle theme Daylight <-> Nightlight on login
    const html = page.locator("html");
    await page.getByTestId("theme-toggle").click();
    await expect(html).toHaveClass(/dark/);
    await page.getByTestId("theme-toggle").click();
    await expect(html).not.toHaveClass(/dark/);

    // 3. Toggle language ES <-> EN
    await expect(page.getByRole("heading", { level: 1 })).toContainText(
      "Iniciar Sesión"
    );
    await page.getByTestId("lang-toggle").click();
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Sign In");
    await page.getByTestId("lang-toggle").click();
    await expect(page.getByRole("heading", { level: 1 })).toContainText(
      "Iniciar Sesión"
    );

    // 4. Sign in as Admin using demo helper
    await page.getByTestId("fill-admin").click();
    await page.getByTestId("login-submit").click();
    await expect(page).toHaveURL("http://127.0.0.1:3000/");

    // 5. Add products to cart and complete sale
    await page.getByTestId("product-card-FLV-STR").click();
    await page.getByTestId("product-card-PRS-WFL").click();
    await expect(page.getByTestId("cart-item-FLV-STR")).toBeVisible();
    await expect(page.getByTestId("cart-item-PRS-WFL")).toBeVisible();

    await page.getByTestId("complete-sale-btn").click();
    await expect(page.getByTestId("receipt-modal")).toBeVisible();
    await page.getByTestId("new-order-btn").click();
    await expect(page.getByTestId("receipt-modal")).toBeHidden();

    // 6. Navigate to Inventory, Sales, and Reports
    await page.goto("/inventory");
    await expect(page.getByTestId("new-product-btn")).toBeVisible();

    await page.goto("/sales");
    await expect(page.locator("table")).toBeVisible();

    await page.goto("/reports");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

    // 7. Responsive check across Mobile (390px), Tablet (820px), Desktop (1440px)
    for (const vp of [
      { width: 390, height: 844 },
      { width: 820, height: 1180 },
      { width: 1440, height: 900 },
    ]) {
      await page.setViewportSize(vp);
      await page.goto("/");
      const overflow = await page.evaluate(() => {
        return (
          document.documentElement.scrollWidth >
          document.documentElement.clientWidth
        );
      });
      expect(overflow).toBe(false);
    }
  });
});
