import { test, expect } from "@playwright/test";
import { execFileSync } from "node:child_process";
import AxeBuilder from "@axe-core/playwright";

test("statewide estimate, consent, retry and gallery on isolated published layouts", async ({
  page,
}) => {
  const html = JSON.parse(
    execFileSync(
      process.execPath,
      [
        "--input-type=module",
        "-e",
        'import {publicLayout} from "./tests/public-layout.mjs";console.log(JSON.stringify(["service-areas","dryer-vent-cleaning"].map(publicLayout)))',
      ],
      { encoding: "utf8" },
    ),
  ) as string[];
  const origin = "https://cleanbury.test";
  let challenges = 0;
  const receipt = Promise.withResolvers<void>();
  let failConfig = false;
  const attempts: string[] = [];
  const submissions: Record<string, string>[] = [];
  await page.route("**/*", async (route) => {
    const request = route.request(),
      url = new URL(request.url());
    if (url.origin !== origin) return route.abort();
    if (url.pathname === "/api/leads") {
      if (request.method() === "GET" && failConfig) {
        failConfig = false;
        return route.abort();
      }
      if (request.method() === "GET")
        return route.fulfill({
          json: {
            challenge: String(++challenges),
            services: [
              { name: "Dryer Vent Cleaning", code: "dryer" },
              { name: "Other service", code: "other" },
            ],
          },
        });
      attempts.push(request.headers()["idempotency-key"]);
      submissions.push(request.postDataJSON());
      if (attempts.length === 4) await receipt.promise;
      const status = [503, 403, 200][attempts.length - 1] || 200;
      return route.fulfill({
        status,
        json: status === 200 ? { reference: "CB-0000000000000001" } : {},
      });
    }
    if (/^\/assets\/[a-z0-9-]+\.(css|js|webp|png|svg)$/.test(url.pathname))
      return route.fulfill({ path: "." + url.pathname });
    return route.fulfill({
      body: html[url.pathname === "/" ? 0 : 1],
      contentType: "text/html;charset=utf-8",
    });
  });
  await page.goto(origin);
  const check = page.locator("#coverage-form");
  await expect(page.locator(".mobilebar a").nth(1)).toHaveAttribute(
    "href",
    "sms:+18608543909",
  );
  for (const zip of ["06033", "02807", "02554", "99999"]) {
    await check.locator("input").fill(zip);
    await check.getByText("Check Availability").click();
    await expect(check.getByRole("status")).toContainText(
      zip === "99999" ? "Please contact" : "No travel fees",
    );
  }
  await check.locator(".quote").click();
  const form = page.locator("#quoteform");
  const field = (name: string) => form.locator('[name="' + name + '"]');
  await expect(field("zip")).toHaveValue("99999");
  await expect(field("consent")).not.toBeChecked();
  await expect(field("phone")).toHaveAttribute("placeholder", "(555) 123-4567");
  await expect(
    form.locator("label:has([name=street])+label [name=zip]"),
  ).toHaveCount(1);
  await expect(
    form.locator(
      "[name=lastName],[name=city],[name=state],[name=property],[name=preferredDate]",
    ),
  ).toHaveCount(0);
  await field("name").fill("Synthetic");
  await field("service").selectOption("other");
  await field("consent").check();
  const send = form.locator("[type=submit]");
  await send.click();
  await expect(page.locator("#form-status")).toContainText("Enter an email");
  await field("phone").fill("860-555-0123");
  await field("zip").fill("001");
  await send.click();
  expect(attempts).toHaveLength(0);
  await field("zip").fill("02807");
  await send.click();
  await expect(page.locator("#form-status")).toContainText("could not confirm");
  await expect(field("phone")).toHaveValue("860-555-0123");
  await page.keyboard.press("Escape");
  await check.locator(".quote").click();
  await expect(field("service")).toHaveValue("other");
  await expect(field("zip")).toHaveValue("02807");
  await expect(field("consent")).toBeChecked();
  await expect(page.locator("#form-status")).toContainText("could not confirm");
  await send.click();
  await expect(page.locator("#form-status")).toContainText("reconnect");
  await send.click();
  await expect(page.locator("#form-status")).toContainText("Reference CB-");
  expect(challenges).toBe(2);
  expect(attempts).toHaveLength(3);
  expect(new Set(attempts).size).toBe(1);
  expect(submissions[0]).toMatchObject({
    zip: "02807",
    street: "",
    requestedCode: "other",
    phone: "860-555-0123",
    email: "",
    comments: "",
  });
  await page.keyboard.press("Escape");
  await expect(check.locator(".quote")).toBeFocused();

  failConfig = true;
  await page.goto(origin + "/dryer-vent-cleaning.html");
  await expect(page.locator("#form-status")).toContainText("Reopen");
  const link = page.locator(".pair a").first();
  await link.click();
  const viewer = page.locator("#viewer");
  await expect(viewer).toBeVisible();
  await expect(page.locator(".mobilebar")).toBeHidden();
  await page.keyboard.press("ArrowRight");
  await expect(viewer.locator("p")).toContainText("After");
  await expect(viewer.locator("img")).toHaveAttribute("src", /after-960.webp/);
  await page.keyboard.press("Escape");
  await expect(link).toBeFocused();
  await page.locator(".quote:visible").first().click();
  await expect(field("service")).toHaveValue("dryer");
  const result = await new AxeBuilder({ page })
    .include("#quote")
    .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(result.violations.map((v) => v.id)).toEqual([]);
  await field("name").fill("Synthetic");
  await field("phone").fill("860-555-0123");
  await field("email").fill("test@example.invalid");
  await field("street").fill("123 Example Street, Suite 4B");
  await field("zip").fill("06033");
  await field("message").fill("x".repeat(2000));
  await field("consent").check();
  await send.click();
  await expect(send).toBeDisabled();
  await page.keyboard.press("Escape");
  await expect(page.locator("#quote")).toBeHidden();
  receipt.resolve();
  await expect(page.locator("#form-status")).toContainText("Reference CB-");
  await page.locator(".quote:visible").first().click();
  await expect(page.locator("#form-status")).toBeVisible();
  await expect(form).toBeHidden();
  await page.keyboard.press("Escape");
  await page.locator(".quote:visible").first().click();
  await expect(field("name")).toHaveValue("");
  expect(attempts).toHaveLength(4);
  expect(submissions[3]).toMatchObject({
    zip: "06033",
    street: "123 Example Street, Suite 4B",
    email: "test@example.invalid",
    comments: "x".repeat(2000),
  });
});
