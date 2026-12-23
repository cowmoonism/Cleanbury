// Loaded by backend-contract.mjs --browser. Intercept every browser request.
/* global key, body */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { chromium } from "playwright";
import { render, routes } from "./site.mjs";

const origin = "http://127.0.0.1:4177";
const read = (file) => readFileSync(new URL(file, import.meta.url));
const ui = read("ui.js"),
  style = read("style.css"),
  zips = read("../../src/cms/zips.json");
const query =
  "?estimate=1&utm_source=test&utm_campaign=sample&utm_content=photo&utm_term=duct&utm_medium=email&untrusted=x";

export async function exercise(cases, ids, via) {
  const browser = await chromium.launch();
  const errors = [],
    requests = [];
  try {
    const page = await browser.newPage({
      viewport: { width: 390, height: 700 },
      isMobile: true,
      hasTouch: true,
      serviceWorkers: "block",
    });
    page.setDefaultTimeout(4000);
    page.on("pageerror", (error) => errors.push(error.message));
    await page.route("**/*", (route) => {
      const request = route.request();
      const url = new URL(request.url());
      const path = url.pathname;
      const serve = (contentType, body) => route.fulfill({ contentType, body });
      if (request.method() === "GET" && url.origin === origin) {
        if (Object.hasOwn(routes, path))
          return serve("text/html; charset=utf-8", render(path));
        if (path === "/ui.js") return serve("text/javascript", ui);
        if (path === "/style.css") return serve("text/css", style);
        if (path === "/zips.json") return serve("application/json", zips);
        if (request.resourceType() === "image")
          return route.fulfill({ status: 204 });
      }
      errors.push(request.method() + " " + path);
      return route.abort();
    });
    const el = (name) => page.locator("#estimate [name=" + name + "]");
    const status = page.locator("#result");
    const service = el("requestedCode");
    const submit = () =>
      page.locator("#estimate").evaluate((form) => form.requestSubmit());
    const close = () => page.keyboard.press("Escape");
    const open = () => page.locator(".mobilebar [data-estimate]").tap();
    const fill = async () => {
      await el("firstName").fill("Sample");
      await el("zip").fill("06033");
      await el("consent").check();
    };
    const capture = () =>
      page.evaluate(() => {
        // Read the current in-memory preview only while it is busy.
        if (!document.querySelector("#estimate[aria-busy=true]"))
          throw Error("Expected a pending preview");
        return { key, data: JSON.parse(body) };
      });
    for (const { path, data } of cases) {
      await page.goto(origin + path + query);
      if (via.includes(path)) {
        assert.equal(
          await page.locator("#quote[open], [data-estimate]").count(),
          0,
        );
        if (path === "/before-after.html") {
          await page.locator('[data-filter^="Dryer"]').tap();
          await page.locator("#photoQuote a").tap();
          assert.equal(await service.inputValue(), "dryer");
          data.requestedCode = "dryer";
        } else {
          await page.locator('.mobilebar a[href*="estimate=1"]').tap();
        }
        await page.waitForURL("**/services.html?*");
      }
      await page.locator("#quote[open]").waitFor();
      assert.deepEqual(
        await service.locator("option").evaluateAll((rows) =>
          rows
            .map((r) => r.value)
            .filter(Boolean)
            .sort(),
        ),
        [...ids, "other"].sort(),
      );
      if (data.requestedCode === "other") await service.selectOption("other");
      assert.equal(await service.inputValue(), data.requestedCode, path);
      // Populate fields without input events, like a password manager or autofill.
      const details = {
        ...data,
        ...(requests.length % 2
          ? {
              email: "",
              phone: "+1 (860) 555-0110",
              street: "Sample street",
              lastName: "Example",
              comments: "Test\nLine two",
            }
          : {}),
      };
      await page.locator("#estimate").evaluate((f, values) => {
        for (const [key, value] of Object.entries(values)) {
          if (key === "page" || key === "requestedCode") continue;
          if (key === "consent") f.elements[key].checked = value;
          else f.elements[key].value = value;
        }
        f.requestSubmit();
      }, details);
      const payload = await capture();
      assert.deepEqual(payload.data, {
        ...details,
        utmSource: "test",
        utmCampaign: "sample",
        utmContent: "photo",
        utmTerm: "duct",
        utmMedium: "email",
      });
      requests.push({ path, ...payload });
    }
    await page.goto(
      origin +
        "/services.html?estimate=1&service=sanitize&simulate=lost&utm_source=bad%40example.com&utm_term=" +
        "x".repeat(101),
    );
    assert.equal(await service.inputValue(), "");
    await service.selectOption("fresh-home");
    await fill();
    const phone = el("phone");
    await phone.fill("+44 8605550110");
    await submit();
    assert.match(await status.innerText(), /US phone/);
    await phone.fill("");
    await phone.pressSequentially("+18605550110");
    assert.equal(await phone.inputValue(), "(860) 555-0110");
    await el("company").evaluate((e) => (e.value = " "));
    await submit();
    assert.match(await status.innerText(), /Unable/);
    await el("company").evaluate((e) => (e.value = ""));
    await submit();
    const lost = await capture();
    assert.equal(lost.data.utmSource, undefined);
    assert.equal(lost.data.utmTerm, undefined);
    await close();
    await open();
    assert.deepEqual(await capture(), lost);
    await page.getByText(/Simulated connection/).waitFor();
    await submit();
    await submit();
    assert.deepEqual(await capture(), lost);
    await close();
    await page.waitForFunction(
      () => document.querySelector("#estimate").hidden,
    );
    await open();
    assert.match(await status.innerText(), /Original preview recovered/);
    await close();
    await open();
    assert.equal(await el("firstName").inputValue(), "");
    assert.equal(await el("consent").isChecked(), false);
    await page.goto(origin + "/pricing.html?estimate=1&simulate=proof");
    await service.selectOption("dryer");
    await fill();
    await phone.focus();
    await page.keyboard.insertText("+1 860-555-0110");
    assert.equal(await phone.inputValue(), "(860) 555-0110");
    await submit();
    const original = await capture();
    await page.getByText(/verification expired/).waitFor();
    await close();
    await page.locator('main [data-estimate="duct"]').first().tap();
    assert.equal(await service.inputValue(), "dryer");
    await service.selectOption("duct");
    await submit();
    assert.notEqual((await capture()).key, original.key);
    await page.getByText(/Preview complete for Air Duct Cleaning/).waitFor();
    assert.deepEqual(errors, []);
    console.log(
      "Chromium passed. Captured 33 synthetic form payloads for in-process validation.",
    );
    return requests;
  } finally {
    await browser.close();
  }
}
