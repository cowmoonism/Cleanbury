import { test, expect } from "@playwright/test";
import { execFileSync } from "node:child_process";

test.use({ hasTouch: true });

test("ZIP checks cannot fall through to the mobile contact bar", async ({
  page,
}) => {
  const html = execFileSync(
    process.execPath,
    [
      "--input-type=module",
      "-e",
      'import {publicLayout} from "./tests/public-layout.mjs"; console.log(publicLayout("service-areas"))',
    ],
    { encoding: "utf8" },
  );
  const origin = "https://cleanbury.test";
  await page.route("**/*", (route) => {
    const request = route.request(),
      url = new URL(request.url());
    if (url.origin !== origin || request.method() !== "GET")
      return route.abort();
    if (url.pathname === "/")
      return route.fulfill({
        body: html,
        contentType: "text/html;charset=utf-8",
      });
    if (url.pathname === "/api/leads")
      return route.fulfill({ json: { challenge: "test", services: [] } });
    if (/^\/assets\/[a-z0-9-]+\.(css|js|webp|png|svg)$/.test(url.pathname))
      return route.fulfill({ path: "." + url.pathname });
    return route.abort();
  });
  await page.setViewportSize({ width: 320, height: 760 });
  await page.goto(origin);
  const check = page.locator("#coverage-form"),
    field = check.locator("input"),
    button = check.getByText("Check Availability"),
    bar = page.locator(".mobilebar");
  for (const width of [
    320, 360, 370, 371, 375, 390, 393, 402, 412, 414, 428, 430, 480, 540, 568,
    640, 667, 720,
  ]) {
    await page.setViewportSize({ width, height: 760 });
    await expect(bar).toBeVisible();
    await expect(bar.locator('a[href="tel:+18608543909"]')).toBeVisible();
    await expect(bar.locator('a[href="sms:+18608543909"]')).toBeVisible();
    await expect(bar.locator(".quote")).toBeVisible();
    for (const [zip, touch] of [
      ["06033", true],
      ["99999", false],
      ["02807", true],
    ] as const) {
      await field.scrollIntoViewIfNeeded();
      await field.fill(zip);
      await expect(bar).toBeHidden();
      await page.setViewportSize({ width, height: 350 });
      // Reproduce a keyboard resize and place the target inside the former bar area.
      await button.tap({ trial: true });
      await button.evaluate(async (el) => {
        const r = el.getBoundingClientRect();
        window.scrollBy({
          top: r.bottom - innerHeight + 5,
          behavior: "instant",
        });
        await new Promise<void>((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
        );
      });
      const point = await button.evaluate((el) => {
        const b = el.getBoundingClientRect();
        return { x: b.left + b.width / 2, y: b.top + b.height / 2 };
      });
      expect(point.y).toBeGreaterThan(290);
      expect(point.y).toBeLessThan(350);
      if (touch) await page.touchscreen.tap(point.x, point.y);
      else {
        await page.mouse.move(point.x, point.y);
        await page.mouse.down();
        await expect(bar).toBeHidden();
        await page.mouse.up();
      }
      await expect(check.getByRole("status")).toContainText(
        zip === "99999" ? "Please contact" : "No travel fees",
        { timeout: 2500 },
      );
      await expect(page.locator("#quote")).toBeHidden();
      await expect(bar).toBeVisible();
    }
    await page.setViewportSize({ width, height: 760 });
    await field.fill("02554");
    await field.press("Enter");
    await expect(check.getByRole("status")).toContainText("No travel fees");
    await page.locator(".zip-card h2").click();
    await expect(bar).toBeVisible();
  }
  await bar.locator(".quote").tap();
  await expect(page.locator("#quote")).toBeVisible();
  await expect(bar).toBeHidden();
  await page.keyboard.press("Escape");
  await expect(bar).toBeVisible();
});
