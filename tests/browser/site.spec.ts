import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { readdir } from "node:fs/promises";

// Each page runs exactly once. Keep the same timeout and assertions for every batch.
for (let part = 0; part < 6; part++)
  test(
    "every page: heading, resources, console, mobile overflow and WCAG rules " +
      (part + 1),
    async ({ page }) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));
      page.on("requestfailed", (request) => errors.push(request.url()));
      page.on("console", (message) => {
        if (message.type() === "error") errors.push(message.text());
      });
      page.on("response", (response) => {
        if (response.status() >= 400)
          errors.push(`${response.status()} ${response.url()}`);
      });
      const files = (await readdir("."))
        .filter((name) => name.endsWith(".html"))
        .sort();
      expect(files.length).toBeGreaterThanOrEqual(30);
      let navigation = 0,
        accessibility = 0;
      for (const file of files.filter((_, i) => i % 6 === part)) {
        const begin = Date.now();
        await page.goto(`/${file}`);
        navigation += Date.now() - begin;
        await expect(page.locator("h1")).toHaveCount(1);
        expect(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
          file,
        ).toBe(true);
        const auditStart = Date.now();
        const results = await new AxeBuilder({ page })
          .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
          .analyze();
        accessibility += Date.now() - auditStart;
        expect(
          results.violations.map(({ id, nodes }) => ({
            id,
            targets: nodes.map((n) => n.target),
          })),
          file,
        ).toEqual([]);
      }
      console.log("Page timing (ms)", { navigation, accessibility });
      expect(errors).toEqual([]);
    },
  );

test("navigation, service pricing and FAQ", async ({ page, isMobile }) => {
  await page.goto("/");
  await page.keyboard.press("Tab");
  await expect(
    page.getByRole("link", { name: "Skip to content" }),
  ).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.locator("main")).toBeFocused();
  const links = await page
    .locator("#nav a")
    .evaluateAll((nodes) =>
      nodes.map((n) => (n as HTMLAnchorElement).getAttribute("href")!),
    );
  expect(links).toEqual([
    "services.html",
    "pricing.html",
    "service-areas.html",
    "about.html",
    "faq.html",
  ]);
  for (const href of links) {
    await page.goto("/");
    if (isMobile)
      await page.getByRole("button", { name: "Toggle menu" }).click();
    await page.locator(`#nav a[href="${href}"]`).click();
    await expect(page).toHaveURL("/" + href);
    await expect(page.locator("main")).toBeVisible();
    if (isMobile) await expect(page.locator("#nav")).not.toHaveClass(/open/);
  }
  for (const [route, price] of [
    ["air-duct-cleaning", "$220"],
    ["dryer-vent-cleaning", "$99"],
    ["chimney-cleaning", "$119"],
    ["fresh-home-bundle", "$279"],
  ]) {
    await page.goto(`/${route}.html`);
    await expect(page.locator("main")).toContainText(price);
  }
  await page.goto("/faq.html");
  const details = page.locator("details").first();
  await details.locator("summary").focus();
  await page.keyboard.press("Enter");
  await expect(details).toHaveAttribute("open", "");
  await page.keyboard.press("Enter");
  await expect(details).not.toHaveAttribute("open");
});

test("dialog keyboard, labels, validity and honest preview", async ({
  page,
  isMobile,
}) => {
  await page.goto("/");
  const trigger = isMobile
    ? page.locator(".mobilebar .quote")
    : page.locator(".header .quote");
  await trigger.focus();
  await page.keyboard.press("Enter");
  const dialog = page.getByRole("dialog", { name: "Request an estimate" });
  await expect(dialog).toBeVisible();
  await expect(page.locator('[name="name"]')).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await expect(dialog.locator(".close")).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await expect(dialog.locator('[type="submit"]')).toBeFocused();
  for (let i = 0; i < 12; i++) {
    await page.keyboard.press("Tab");
    expect(
      await page.evaluate(() => !!document.activeElement?.closest("dialog")),
    ).toBe(true);
  }
  expect(
    (
      await new AxeBuilder({ page })
        .include("dialog")
        .withTags(["wcag2a", "wcag2aa"])
        .analyze()
    ).violations,
  ).toEqual([]);
  await page.keyboard.press("Escape");
  await expect(dialog).not.toBeVisible();
  await expect(trigger).toBeFocused();
  await trigger.click();
  const submissions: string[] = [];
  page.on("request", (request) => submissions.push(request.method()));
  await dialog.locator('[type="submit"]').click();
  await expect(page.locator("#form-status")).toBeEmpty();
  await page.locator('[name="name"]').fill("Synthetic Test");
  await page.locator('[name="phone"]').fill("2025550100");
  await page.locator('[name="email"]').fill("synthetic@example.invalid");
  await page.locator('[name="zip"]').fill("bad");
  await page
    .locator("#service-select")
    .selectOption({ label: "Fresh Home Bundle" });
  await dialog.locator('[type="submit"]').click();
  await expect(page.locator("#form-status")).toBeEmpty();
  await page.locator('[name="zip"]').fill("06033");
  await dialog.locator('[type="submit"]').click();
  await expect(page.locator("#form-status")).toContainText("No data was sent.");
  expect(submissions).toEqual([]);
  await page.getByRole("button", { name: "Close", exact: true }).click();
  await expect(trigger).toBeFocused();
  if (isMobile) {
    const menu = page.getByRole("button", { name: "Toggle menu" });
    await menu.click();
    await expect(menu).toHaveAttribute("aria-expanded", "true");
    await page.keyboard.press("Escape");
    await expect(menu).toHaveAttribute("aria-expanded", "false");
    await expect(menu).toBeFocused();
  }
});

test("reviewed Windows visual baselines", async ({ page }, info) => {
  test.skip(
    process.platform !== "win32" ||
      !["chromium", "mobile"].includes(info.project.name),
    "Baseline rasterization is Windows-specific; functional/axe gates run on every platform.",
  );
  for (const route of ["index", "air-duct-cleaning", "fresh-home-bundle"]) {
    await page.goto(`/${route}.html`);
    await expect(page).toHaveScreenshot(`${route}.png`, {
      fullPage: true,
      animations: "disabled",
    });
  }
});

test("narrow phones and tablets retain navigation and visible service links", async ({
  page,
}) => {
  for (const width of [320, 768, 800]) {
    await page.setViewportSize({ width, height: 844 });
    for (const route of [
      "index",
      "about",
      "service-areas",
      "air-duct-sanitizing",
    ]) {
      await page.goto("/" + route + ".html");
      const marks = page.locator(".brand img");
      await expect(marks).toHaveCount(2);
      expect(
        await marks.evaluateAll((imgs) =>
          imgs.every((img) => {
            const box = img.getBoundingClientRect();
            return (
              (img as HTMLImageElement).naturalWidth === 720 &&
              Math.abs(box.width / box.height - 2.5) < 0.01
            );
          }),
        ),
      ).toBe(true);
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        route + " at " + width,
      ).toBe(true);
    }
    await page.getByRole("button", { name: "Toggle menu" }).click();
    await page.locator('#nav a[href="about.html"]').click();
    await expect(page).toHaveURL("/about.html");
    await page.locator(".care-grid a").last().click();
    await expect(page).toHaveURL("/chimney-cleaning.html");
    await page.locator('a[href="faq.html#warranty"]').click();
    await expect(page).toHaveURL("/faq.html#warranty");
  }
});

test("estimate controls fit a narrow and shortened viewport and restore position", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto("/");
  await expect(page.locator('meta[name="viewport"]')).not.toHaveAttribute(
    "content",
    /maximum-scale|user-scalable/,
  );
  await page.evaluate(() => window.scrollTo({ top: 390, behavior: "instant" }));
  const trigger = page.locator(".mobilebar .quote");
  await trigger.click();
  const modal = page.locator("dialog");
  for (const [width, height] of [
    [320, 568],
    [402, 350],
    [844, 320],
  ]) {
    await page.setViewportSize({ width, height });
    await expect
      .poll(() =>
        modal.evaluate((d) => {
          const r = d.getBoundingClientRect();
          return (
            r.top >= 0 &&
            r.bottom <= innerHeight + 1 &&
            r.left >= 0 &&
            r.right <= innerWidth + 1 &&
            d.scrollWidth <= d.clientWidth &&
            [...d.querySelectorAll("input,textarea,select")].every(
              (c) =>
                parseFloat(getComputedStyle(c).fontSize) >= 16 &&
                c.getBoundingClientRect().right <= r.right + 1,
            )
          );
        }),
      )
      .toBe(true);
    const submit = modal.locator("[type=submit]");
    await submit.focus();
    await expect(submit).toBeInViewport();
    await expect(modal.locator(".close")).toBeInViewport();
  }
  await page.setViewportSize({ width: 320, height: 568 });
  await page.keyboard.press("Escape");
  await expect(trigger).toBeFocused();
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(390);
});
