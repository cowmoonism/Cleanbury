// Opt-in synthetic acceptance against an isolated loopback build with a fake delivery worker.
// Intercept every browser request. Never resolve or contact a hosted service.
import { chromium, webkit } from "@playwright/test";
import { AxeBuilder } from "@axe-core/playwright";
import assert from "node:assert/strict";
import { request } from "node:http";
import { randomUUID } from "node:crypto";
import { readdirSync } from "node:fs";
const host = "cleanbury-live-bench.onrender.com";
const origin = "https://" + host;
const pages = readdirSync(".").filter((p) => p.endsWith(".html"));
assert.equal(pages.length, 30);
for (const [engine, width] of [
  [chromium, 1440],
  [webkit, 390],
]) {
  const browser = await engine.launch();
  try {
    const context = await browser.newContext({
      viewport: { width, height: 844 },
      serviceWorkers: "block",
    });
    const page = await context.newPage();
    page.setDefaultTimeout(9000);
    const errors = [];
    let sent = 0;
    page.on("pageerror", (e) => errors.push(e.name));
    await context.route("**/*", async (route) => {
      const req = route.request(),
        url = new URL(req.url());
      if (url.origin !== origin) return route.abort();
      const headers = {
        ...req.headers(),
        host,
        "x-forwarded-proto": "https",
        "accept-encoding": "identity",
      };
      if (req.method() === "POST") {
        assert.equal(url.pathname, "/api/leads");
        assert.equal(headers.origin, origin);
        headers["sec-fetch-site"] = "same-origin";
        sent++;
      }
      const res = await new Promise((resolve, reject) => {
        const r = request(
          {
            hostname: "127.0.0.1",
            port: 18749,
            path: url.pathname + url.search,
            method: req.method(),
            headers,
          },
          (resp) => {
            const parts = [];
            resp.on("data", (v) => parts.push(v));
            resp.on("end", () =>
              resolve({
                status: resp.statusCode,
                body: Buffer.concat(parts),
                headers: Object.fromEntries(
                  Object.entries(resp.headers).filter(
                    ([k]) =>
                      ![
                        "connection",
                        "content-length",
                        "transfer-encoding",
                        "keep-alive",
                      ].includes(k),
                  ),
                ),
              }),
            );
          },
        );
        r.on("error", reject);
        r.end(req.postDataBuffer());
      });
      if (res.status >= 400) errors.push(url.pathname + " " + res.status);
      await route.fulfill(res);
    });
    for (const file of [...pages, "privacy", "terms", ""]) {
      const response = await page.goto(origin + "/" + file);
      assert.equal(response.status(), 200, file);
      assert.equal(await page.locator("h1").count(), 1, file);
      assert.ok(
        await page.evaluate(
          () =>
            document.documentElement.scrollWidth <=
            document.documentElement.clientWidth + 1,
        ),
        file,
      );
      if (file.endsWith(".html") || !file) {
        await page.locator('[name="consent"]').waitFor({ state: "attached" });
        assert.equal(await page.locator('option[value="sanitize"]').count(), 0);
        assert.equal(
          await page.locator('option[value="deodorize"]').count(),
          1,
        );
        assert.equal(
          await page.locator("link[rel=canonical]").getAttribute("href"),
          origin + "/" + (file === "index.html" ? "" : file),
        );
        assert.ok(
          await page
            .locator('script[type="application/ld+json"]')
            .evaluate((n) => JSON.parse(n.textContent)),
        );
        assert.doesNotMatch(
          await page.locator("body").innerText(),
          /EnviroCON|sanitizing \(from/i,
          file,
        );
      }
    }
    await page.locator(".quote:visible").first().click();
    const button = page.getByRole("button", { name: "Get My Free Estimate" });
    await page.locator('[name="name"]').fill("Synthetic");
    await page
      .locator('[name="email"]')
      .fill(randomUUID().slice(0, 12) + "@example.invalid");
    await page.locator('[name="zip"]').fill("06033");
    await page.locator("#service-select").selectOption("deodorize");
    await page.locator('[name="consent"]').check();
    const scan = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
      .analyze();
    assert.deepEqual(
      scan.violations.map((v) => v.id),
      [],
    );
    await new Promise((resolve) => setTimeout(resolve, 1700));
    await button.click();
    await page.getByText(/Reference CB-/).waitFor();
    assert.equal(sent, 1);
    assert.deepEqual(errors, []);
    console.log(
      "PASS",
      engine.name(),
      width,
      "30 pages, policies, form, accessibility and receipt",
    );
  } finally {
    await browser.close();
  }
}
