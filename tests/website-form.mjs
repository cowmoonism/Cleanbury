// Local browser contract. The separate staff journey exercises PostgreSQL and MOCK delivery.
// All API requests here are intercepted, including retries after an ambiguous response.
import { chromium, firefox, webkit } from "@playwright/test";
import { AxeBuilder } from "@axe-core/playwright";
import assert from "node:assert/strict";

const url = new URL(process.env.WEB_TEST_URL);
assert.equal(url.hostname, "127.0.0.1");
assert.equal(url.protocol, "http:");
const origin = url.origin;
const campaign =
  "?utm_source=google&utm_medium=cpc&utm_campaign=spring-cleaning&utm_content=hero&utm_term=air-duct-cleaning&unknown=ignored";
const widths = [
  320, 360, 375, 390, 393, 402, 414, 430, 768, 820, 1024, 1280, 1440, 1920,
];
for (const engine of [chromium, firefox, webkit]) {
  const browser = await engine.launch();
  try {
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
      hasTouch: true,
      serviceWorkers: "block",
    });
    const errors = [],
      posts = [];
    const gate = Promise.withResolvers();
    let configCount = 0,
      unavailable = false;
    await context.route("**/*", async (route) => {
      const request = route.request(),
        target = new URL(request.url());
      if (target.origin === origin) {
        if (target.pathname === "/api/leads") {
          if (request.method() === "GET") {
            if (unavailable) return route.fulfill({ status: 503, json: {} });
            configCount++;
            const services = [
              "duct",
              "dryer",
              "fresh-home",
              "other",
              "deep",
            ].map((code) => ({ code, name: code }));
            return route.fulfill({
              json: { services, challenge: "test-" + configCount },
            });
          }
          if (request.method() === "POST") {
            const headers = request.headers();
            posts.push({
              key: headers["idempotency-key"],
              proof: headers["x-request-proof"],
              body: request.postData(),
            });
            if (posts.length === 1)
              return route.fulfill({ status: 403, json: {} });
            if (posts.length === 2)
              return route.fulfill({ status: 503, json: {} });
            if (posts.length === 3) await gate.promise;
            return route.fulfill({
              json: { reference: "CB-0123456789ABCDEF" },
            });
          }
        } else if (request.method() === "GET") return route.continue();
      }
      errors.push(
        "Unexpected request " + request.method() + " " + target.pathname,
      );
      return route.abort();
    });
    const page = await context.newPage();
    page.setDefaultTimeout(9000);
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => {
      if (/content security policy/i.test(m.text())) errors.push("CSP error");
    });
    const go = async (path) => {
      const response = await page.goto(origin + path);
      assert.equal(response.status(), 200, path);
    };
    const el = (selector) => page.locator(selector).first();
    const field = (name) => el('#estimate [name="' + name + '"]');
    const tap = (selector) => el(selector).tap();
    const close = () => page.keyboard.press("Escape");
    const open = () => tap(".mobilebar [data-estimate]");
    const service = field("requestedCode"),
      phone = field("phone"),
      result = el("#result");
    const send = () => tap("#estimate [type=submit]");
    const focused = (locator) =>
      locator.evaluate((item) => document.activeElement === item);
    const axe = async (selector) => {
      const { violations } = await new AxeBuilder({ page })
        .include(selector)
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
        .analyze();
      assert.deepEqual(
        violations.map((v) => [v.id, v.nodes.map((n) => n.target)]),
        [],
        selector,
      );
    };
    await go("/" + campaign);
    await tap(".menu");
    assert(await el("#nav").isVisible());
    await close();
    assert(await focused(el(".menu")));
    // Swallow native actions at the last bubbling listener and verify that
    // page code did not cancel them. Never launch a call or mail application.
    const contacts = await page.evaluate(() => {
      const results = [];
      const capture = (event) => {
        results.push([event.target.protocol, event.defaultPrevented]);
        event.preventDefault();
      };
      globalThis.addEventListener("click", capture);
      for (const protocol of ["tel", "sms", "mailto"])
        document.querySelector('a[href^="' + protocol + ':"]').click();
      globalThis.removeEventListener("click", capture);
      return results;
    });
    assert.deepEqual(contacts, [
      ["tel:", false],
      ["sms:", false],
      ["mailto:", false],
    ]);
    await tap('main a[href="/dryer-vent-cleaning.html"]');
    await page.waitForURL(origin + "/dryer-vent-cleaning.html");
    await open();
    assert.equal(await service.inputValue(), "dryer");
    await service.selectOption("deep");
    await close();
    assert(await focused(el(".mobilebar [data-estimate]")));
    await open();
    assert.equal(await service.inputValue(), "deep");
    await close();

    await go("/before-after.html");
    const filter = (code) => tap('[data-filter][data-service="' + code + '"]');
    await filter("dryer");
    const slider = el("figure:visible input");
    await slider.press("End");
    assert(await el("figure:visible .right").isHidden());
    await slider.press("Home");
    assert(await el("figure:visible .badge").isHidden());
    await tap("figure:visible .enlarge");
    assert.equal(await page.locator("#zoom img").count(), 2);
    await axe("#zoom");
    await close();
    assert(await focused(el("figure:visible .enlarge")));
    await tap("#photoQuote [data-estimate]");
    assert.equal(page.url(), origin + "/before-after.html");
    assert.equal(await service.inputValue(), "dryer");
    assert.equal(await service.locator("option").count(), 25);
    assert.equal(await service.locator('[value="sanitize"]').count(), 0);
    await close();
    assert(await focused(el("#photoQuote [data-estimate]")));
    await open();
    assert.equal(await service.inputValue(), "dryer");
    await field("firstName").fill("Synthetic");
    await field("lastName").fill("Example");
    await field("street").fill("Synthetic address");
    await field("zip").fill("06033");
    await field("comments").fill("Synthetic inquiry");
    await close();
    await filter("duct");
    await tap("#photoQuote [data-estimate]");
    assert.equal(await service.inputValue(), "duct");
    assert.equal(await field("firstName").inputValue(), "Synthetic");
    assert.equal(await field("street").inputValue(), "Synthetic address");
    await send();
    assert.match(await result.innerText(), /phone number or email/);
    assert(await focused(phone));
    await axe("#quote");
    await phone.fill("+44 8605550110");
    await send();
    assert.match(await result.innerText(), /US phone/);
    await phone.fill("");
    await phone.pressSequentially("+18605550110");
    assert.equal(await phone.inputValue(), "(860) 555-0110");
    await phone.evaluate((input) => input.setSelectionRange(10, 10));
    await phone.press("Backspace");
    assert.equal(await phone.inputValue(), "(860) 550-110");
    await phone.press("5");
    assert.equal(await phone.inputValue(), "(860) 555-0110");
    await phone.evaluate((input) => input.setSelectionRange(1, 4));
    await page.keyboard.insertText("203");
    assert.equal(await phone.inputValue(), "(203) 555-0110");
    await phone.fill("");
    await page.keyboard.insertText("+1 (860) 555-0110");
    assert.equal(await phone.inputValue(), "(860) 555-0110");
    await send();
    assert(await focused(field("consent")));
    assert.equal(posts.length, 0);
    await field("consent").check();
    await send();
    await page.getByText(/retry to reconnect/).waitFor();
    await send();
    await page.getByText(/could not confirm receipt/).waitFor();
    await close();
    // Expire the proof while receipt is uncertain, then simulate a failed
    // and a successful reconnect. Neither should change the request.
    await page.evaluate(() => {
      const now = Date.now;
      Date.now = () => now() + 3600000;
    });
    unavailable = true;
    await open();
    await page.getByText(/Online requests are unavailable/).waitFor();
    await close();
    unavailable = false;
    await filter("dryer");
    await tap("#photoQuote [data-estimate]");
    assert.equal(await service.inputValue(), "duct");
    assert(await el("#context").isVisible());
    await el("#estimate [type=submit]:enabled").waitFor();
    assert.match(await el("#context").innerText(), /may have arrived/);
    await el("#estimate").evaluate((form) => {
      form.requestSubmit();
      form.requestSubmit();
    });
    await close();
    gate.resolve();
    await el("#estimate[hidden]").waitFor({ state: "attached" });
    await open();
    assert.match(await result.innerText(), /Request received/);
    assert.equal(posts.length, 3);
    assert.match(posts[0].key, /^[a-f0-9-]{36}$/);
    assert(
      posts.every((p) => p.key === posts[0].key && p.body === posts[0].body),
    );
    assert.notEqual(posts[0].proof, posts[1].proof);
    assert.notEqual(posts[1].proof, posts[2].proof);
    assert.deepEqual(JSON.parse(posts[0].body), {
      requestedCode: "duct",
      firstName: "Synthetic",
      lastName: "Example",
      phone: "(860) 555-0110",
      email: "",
      comments: "Synthetic inquiry",
      street: "Synthetic address",
      zip: "06033",
      company: "",
      consent: true,
      page: "before-after.html",
      ctaPage: "before-after.html",
      landingPage: "index.html",
      utmSource: "google",
      utmMedium: "cpc",
      utmCampaign: "spring-cleaning",
      utmTerm: "air-duct-cleaning",
      utmContent: "hero",
    });
    await close();
    await open();
    assert.equal(await service.inputValue(), "");
    for (const name of [
      "firstName",
      "lastName",
      "phone",
      "email",
      "street",
      "zip",
      "comments",
    ])
      assert.equal(await field(name).inputValue(), "", name);
    assert(!(await field("consent").isChecked()));
    await service.selectOption("other");
    await field("firstName").fill("Synthetic");
    await field("email").fill("synthetic@example.invalid");
    await field("zip").fill("06033");
    await field("consent").check();
    await send();
    await page.getByText(/Request received/).waitFor();
    assert.equal(posts.length, 4);
    assert.notEqual(posts[3].key, posts[0].key);
    assert.equal(JSON.parse(posts[3].body).requestedCode, "other");

    await close();
    await page.evaluate(() => globalThis.sessionStorage.clear());
    await go(
      "/privacy?utm_source=google&utm_source=bing&utm_medium=5555550110&utm_campaign=example%40example.invalid&utm_term=untrusted&utm_content=https%3A%2F%2Fexample.invalid",
    );
    const stored = await page.evaluate(() =>
      JSON.parse(globalThis.sessionStorage.getItem("cleanbury.landing")),
    );
    assert.deepEqual(stored.campaign, {});
    assert.equal(stored.landingPage, "privacy");
    for (const route of ["/privacy", "/terms"]) {
      await go(route);
      await open();
      assert.equal(new URL(page.url()).pathname, route);
      assert.equal(await service.inputValue(), "");
      await close();
    }
    await go("/service-areas.html");
    for (const [zip, state] of [
      ["06033", "CT"],
      ["02108", "MA"],
      ["02903", "RI"],
      ["00000", "confirm"],
    ]) {
      const postal = el("#postal");
      await postal.fill(zip);
      await postal.focus();
      assert(!(await el(".mobilebar").isVisible()));
      await page.setViewportSize({ width: 390, height: 350 });
      const check = el("#coverage-form .btn");
      await check.scrollIntoViewIfNeeded();
      const point = await check.evaluate(async (button) => {
        globalThis.scrollBy({
          top:
            button.getBoundingClientRect().bottom - globalThis.innerHeight + 5,
          behavior: "instant",
        });
        await new Promise((done) =>
          globalThis.requestAnimationFrame(() =>
            globalThis.requestAnimationFrame(done),
          ),
        );
        const r = button.getBoundingClientRect();
        return [r.left + r.width / 2, r.top + r.height / 2];
      });
      await page.touchscreen.tap(...point);
      await el("#coverage-form [data-estimate]").waitFor();
      assert(
        (await el("#coverage-form [role=status]").innerText()).includes(state),
      );
      await page.setViewportSize({ width: 390, height: 844 });
      await postal.blur();
      await tap("#coverage-form [data-estimate]");
      assert.equal(await field("zip").inputValue(), zip);
      await close();
    }

    await tap("#coverage-form [data-estimate]");
    await service.selectOption("other");
    await field("firstName").fill("Synthetic");
    await phone.fill("8605550110 x123");
    await field("consent").check();
    await send();
    assert.match(await result.innerText(), /US phone/);
    await phone.fill("8605550110");
    await send();
    await page.getByText(/Request received/).waitFor();
    await close();
    await tap("#coverage-form [data-estimate]");
    assert.equal(await field("zip").inputValue(), "00000");
    assert.equal(await phone.inputValue(), "");
    await close();

    for (const [query, code] of [
      ["", "duct"],
      ["&service=fresh-home", "fresh-home"],
      ["&service=sanitize", ""],
      ["&service=dryer&service=duct", ""],
    ]) {
      await go("/air-duct-cleaning.html?estimate=1" + query);
      assert(await el("#quote").isVisible());
      assert.equal(await service.inputValue(), code);
      await close();
    }

    await go("/pricing.html");
    const choose = (code) => tap('main [data-estimate="' + code + '"]');
    await choose("dryer");
    await service.selectOption("duct");
    await close();
    await choose("dryer");
    assert.equal(await service.inputValue(), "dryer");
    await close();
    await choose("fresh-home");
    assert.equal(await service.inputValue(), "fresh-home");
    // Simulate a soft keyboard that leaves the layout viewport intact.
    await field("comments").focus();
    const visible = await el("#quote").evaluate(async (dialog) => {
      const viewport = globalThis.visualViewport;
      Object.defineProperty(viewport, "height", {
        configurable: true,
        value: 410,
      });
      viewport.dispatchEvent(new Event("resize"));
      await new Promise((done) =>
        globalThis.requestAnimationFrame(() =>
          globalThis.requestAnimationFrame(done),
        ),
      );
      const rect = dialog.querySelector("textarea").getBoundingClientRect();
      const top = dialog
        .querySelector(".dialogHead")
        .getBoundingClientRect().bottom;
      delete viewport.height;
      viewport.dispatchEvent(new Event("resize"));
      return rect.top >= top - 1 && rect.bottom <= 411;
    });
    assert(visible, engine.name() + " visual viewport");
    for (const width of widths) {
      await page.setViewportSize({ width, height: width < 768 ? 410 : 760 });
      await field("comments").focus();
      const dimensions = await el("#quote").evaluate(async (dialog) => {
        await new Promise((done) =>
          globalThis.requestAnimationFrame(() =>
            globalThis.requestAnimationFrame(done),
          ),
        );
        const rect = dialog.querySelector("textarea").getBoundingClientRect();
        return {
          overflow: dialog.scrollWidth - dialog.clientWidth,
          minSize: Math.min(
            ...Array.from(
              dialog.querySelectorAll("input,select,textarea"),
              (input) =>
                parseFloat(globalThis.getComputedStyle(input).fontSize),
            ),
          ),
          covered:
            rect.top <
              dialog.querySelector(".dialogHead").getBoundingClientRect()
                .bottom -
                1 || rect.bottom > dialog.getBoundingClientRect().bottom + 1,
        };
      });
      assert(
        dimensions.minSize >= 16 &&
          dimensions.overflow <= 1 &&
          !dimensions.covered,
        engine.name() + " " + width + " " + JSON.stringify(dimensions),
      );
    }
    await axe("#quote");
    await close();
    assert.deepEqual(errors, []);
    console.log(
      engine.name(),
      "PASS: estimate, proof renewal, retry, attribution, gallery, ZIP, contacts, keyboard, form axe and geometry at",
      widths.length,
      "widths (intercepted API)",
    );
  } finally {
    await browser.close();
  }
}
