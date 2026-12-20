import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

import { execFileSync } from "node:child_process";
import { website } from "../../src/cms/site-renderer.ts";
import {
  origin,
  preference,
  framePath,
  container,
} from "../../src/analytics/preferences.ts";
import { normalize, service } from "../../src/analytics/contract.ts";
import nextConfig from "../../next.config.ts";
const site = JSON.parse(
  execFileSync(
    process.execPath,
    ["--conditions=react-server", "tests/analytics-fixture.mjs"],
    { encoding: "utf8" },
  ),
);
const tag = "https://www.googletagmanager.com/gtm.js?id=" + container;
const sink = "https://www.google-analytics.com/g/collect";
// Offline observer, not a GA implementation. Capture the exact queue consumed
// at bootstrap and all later pushes. No request may fall through to the network.
const observer = `
document.cookie="cb_ga=synthetic; Secure; Path=/assets/measurement.html";
const capture=entry=>fetch("${sink}",{method:"POST",body:JSON.stringify(entry)}).catch(()=>{});
dataLayer.forEach(capture);
dataLayer.push=function(...entries){entries.forEach(capture);return Array.prototype.push.apply(this,entries)};`;
type RecordRow = Record<string, string>;
async function lab(page: Page) {
  const transport: RecordRow[] = [],
    posts: RecordRow[] = [],
    keys: string[] = [],
    outgoing: string[] = [],
    unexpected: string[] = [];
  const controls = { block: "", responses: [] as string[] };
  const headers = await nextConfig.headers!();
  const csp = headers
    .find((rule) => rule.source === framePath)!
    .headers.find((h) => h.key === "Content-Security-Policy")!.value;
  await page.context().route("**/*", async (route) => {
    const req = route.request(),
      raw = req.url(),
      url = new URL(raw),
      path = url.pathname;
    if (raw === tag || raw === sink) {
      outgoing.push(
        raw +
          " " +
          (req.headers().referer || "") +
          " " +
          (req.postData() || ""),
      );
      if (raw === tag) {
        if (controls.block === "gtm") return route.abort("blockedbyclient");
        if (controls.block === "down")
          return route.fulfill({ status: 503, body: "" });
        return route.fulfill({
          contentType: "text/javascript",
          body: observer,
        });
      }
      transport.push(JSON.parse(req.postData()!));
      if (controls.block === "ga") return route.abort();
      return route.fulfill({ status: 204 });
    }
    if (
      ![
        origin,
        "https://cleanbury-preview.onrender.com",
        "http://localhost:3000",
      ].includes(url.origin)
    ) {
      unexpected.push(url.origin);
      return route.abort();
    }
    if (path === "/api/leads") {
      if (req.method() === "GET") {
        if (controls.block === "config") return route.abort();
        return route.fulfill({
          json: {
            challenge: "internal-proof",
            services: ["duct", "dryer", "fresh-home", "other"].map((code) => ({
              code,
            })),
          },
        });
      }
      posts.push(req.postDataJSON());
      keys.push(req.headers()["idempotency-key"]);
      const status = controls.responses.shift();
      if (status === "lost") return route.abort();
      if (status === "invalid")
        return route.fulfill({ json: { reference: "invalid" } });
      return route.fulfill({
        status: Number(status || 200),
        json: { reference: "CB-0123456789ABCDEF" },
      });
    }
    if (/^\/assets\/[\w.-]+$/.test(path)) {
      if (controls.block === path) return route.abort();
      return route.fulfill({
        path: "public" + path,
        headers: {
          "referrer-policy": "no-referrer",
          ...(path === framePath ? { "content-security-policy": csp } : {}),
        },
      });
    }
    if (req.resourceType() !== "document") return route.abort();
    const slug = path === "/" ? "index" : path.slice(1).replace(/\.html$/, "");
    const known = [
      "index",
      "pricing",
      "services",
      "before-after",
      "service-areas",
      "air-duct-cleaning",
      "dryer-vent-cleaning",
      "fresh-home-bundle",
      "about",
      "privacy",
      "terms",
      "air-duct-sanitizing",
    ].includes(slug);
    const saved = (await page.context().cookies(origin)).find(
      (c) => c.name === preference,
    )?.value;
    let html = website({
      site,
      slug: known ? slug : "index",
      online: true,
      index: true,
      preview: false,
      analytics: { saved },
      legal: "",
    });
    if (!known)
      html = html.replace(
        'data-public-route="/"',
        'data-public-route="' + path + '"',
      );
    return route.fulfill({
      contentType: "text/html",
      body: html,
      headers: {
        "referrer-policy": "no-referrer",
        "content-security-policy":
          "default-src 'self'; style-src 'self' 'unsafe-inline'; object-src 'none'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'",
      },
    });
  });
  async function visit(path = "/", referer?: string) {
    await page.goto(new URL(path, origin).href, { referer });
    const url = new URL(path, origin);
    if (url.origin === origin && !controls.block.endsWith(".js")) {
      await page.waitForFunction(
        () =>
          !!document.querySelector<HTMLButtonElement>("#analytics-settings")
            ?.onclick,
      );
    }
  }
  const named = (event: string) => transport.filter((x) => x.event === event);
  const choose = async (yes: boolean) => {
    await page
      .locator('#analytics-choice button[value="' + (yes ? "yes" : "no") + '"]')
      .click();
    await expect(page.locator("#analytics-choice")).toBeHidden();
  };
  return {
    visit,
    choose,
    transport,
    posts,
    keys,
    named,
    controls,
    outgoing,
    unexpected,
  };
}
async function open(page: Page) {
  await page
    .locator(
      "header [data-estimate]:visible,.mobilebar [data-estimate]:visible",
    )
    .first()
    .click();
  await expect(page.locator("#quote")).toBeVisible();
}
async function fill(page: Page) {
  const form = page.locator("#estimate");
  await form.locator("select").selectOption("dryer");
  await form.locator("[name=firstName]").fill("ForbiddenName");
  await form.locator("[name=email]").fill("hidden@example.invalid");
  await form.locator("[name=zip]").fill("06033");
  await form.locator("[name=comments]").fill("private-comment");
  await form.locator("[name=consent]").check();
}
const send = (page: Page) => page.locator("#estimate [type=submit]").click();
const close = (page: Page) => page.locator("#quote [data-close]").click();
test("disabled by default, contract and scope", async ({ page }) => {
  execFileSync(process.execPath, ["scripts/analytics-container.ts", "--check"]);
  expect(service("sanitize")).toBeUndefined();
  expect(
    normalize("zip_check", { coverage_result: "06033" as never }),
  ).toBeUndefined();
  expect(normalize("unknown" as never, {})).toBeUndefined();
  expect(
    normalize("click_sms", {
      placement: "header",
      page_type: "home",
      service_code: undefined,
      ...{ phone: "secret" },
    }),
  ).not.toHaveProperty("phone");
  const base = {
    site,
    slug: "index",
    online: true,
    index: true,
    preview: false,
  };
  for (const variant of [
    {},
    { ...base, analytics: {}, preview: true },
    { analytics: {}, online: false },
    { analytics: {}, index: false },
  ]) {
    expect(website({ ...base, ...variant })).not.toContain("analytics-choice");
  }
  const labPage = await lab(page);
  await page
    .context()
    .addCookies([
      { name: preference, value: "yes", url: origin, secure: true },
    ]);
  for (const path of [
    "/admin",
    "/admin/crm/dashboard",
    "/admin/cms",
    "/admin/my-day",
    "/admin/login",
    "/admin/mfa",
    "/admin/recovery",
    "/api/staff/login",
    "/api/leads/private",
    "/invoice.pdf",
    "/privacy",
    "/terms",
    "/air-duct-sanitizing.html",
    "/?preview=1",
    "https://cleanbury-preview.onrender.com/",
    "http://localhost:3000/",
  ]) {
    await page.goto(new URL(path, origin).href);
    await page.waitForLoadState("networkidle");
    expect(page.frames()).toHaveLength(1);
  }
  expect(labPage.outgoing).toEqual([]);
});
test("private by default, equal choice, persistence, withdrawal and navigation", async ({
  page,
}, info) => {
  const l = await lab(page);
  await l.visit();
  const panel = page.locator("#analytics-choice");
  await expect(panel).toBeVisible();
  await expect(page.locator("body")).toHaveJSProperty(
    "scrollWidth",
    await page.evaluate(() => document.documentElement.clientWidth),
  );
  if (info.project.name === "chromium" || info.project.name === "mobile") {
    await page.screenshot({
      path: "test-results/consent-" + info.project.name + ".png",
    });
    const a = await new AxeBuilder({ page })
      .include("#analytics-choice")
      .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
      .analyze();
    expect(a.violations).toEqual([]);
  }
  await open(page);
  await close(page);
  await l.choose(false);
  await l.visit("/pricing.html");
  await expect(panel).toBeHidden();
  await open(page);
  await fill(page);
  await send(page);
  await expect(page.locator("#result")).toContainText("Request received");
  await close(page);
  expect(l.outgoing).toEqual([]);
  await page.locator("#analytics-settings").click();
  await l.choose(true);
  await expect.poll(() => l.named("view_pricing").length).toBe(1);
  expect(l.named("generate_lead")).toHaveLength(0);
  expect(l.named("estimate_open")).toHaveLength(0);
  await l.visit("/air-duct-cleaning.html");
  await expect.poll(() => l.named("view_service").length).toBe(1);
  await expect.poll(() => l.named("page_view").length).toBe(2);
  await page.locator("#analytics-settings").click();
  await l.choose(false);
  expect(page.frames()).toHaveLength(1);
  expect(
    (await page.context().cookies()).filter((c) => c.name.startsWith("cb_ga")),
  ).toEqual([]);
  const n = l.outgoing.length;
  await open(page);
  await close(page);
  await l.visit();
  await expect(panel).toBeHidden();
  expect(l.outgoing.length).toBe(n);
  await page.locator("#analytics-settings").click();
  await l.choose(true);
  await expect.poll(() => l.named("page_view").length).toBe(3);
  await page.goto(origin + "/admin/login");
  await page.waitForLoadState("networkidle");
  expect(l.named("page_view").length).toBe(3);
  expect(l.unexpected).toEqual([]);
});
test("durable receipt only, retries, no automatic fields or identifiers", async ({
  page,
}) => {
  const l = await lab(page);
  await l.visit(
    "/air-duct-cleaning.html?utm_source=google&utm_medium=cpc&utm_campaign=duct&utm_term=ForbiddenName&email=hidden@example.invalid#secret",
    origin + "/admin/mfa?token=private",
  );
  await l.choose(true);
  await expect.poll(() => l.named("view_service").length).toBe(1);
  expect(l.transport.find((row) => row[1] === "default")?.[2]).toEqual({
    analytics_storage: "denied",
    ad_storage: "denied",
    ad_user_data: "denied",
    ad_personalization: "denied",
  });
  expect(l.transport.find((row) => row[1] === "update")?.[2]).toEqual({
    analytics_storage: "granted",
    ad_storage: "denied",
    ad_user_data: "denied",
    ad_personalization: "denied",
  });
  expect(l.transport.find((row) => row.page_location)).toMatchObject({
    page_location: origin + "/air-duct-cleaning.html",
    page_referrer: "",
    campaign_name: "duct",
  });
  await open(page);
  await close(page);
  await open(page);
  expect(l.named("estimate_start")).toHaveLength(0);
  expect(l.named("service_select")).toHaveLength(0);
  await send(page);
  await page.locator("#estimate select").press("ArrowDown");
  await page.locator("#estimate select").press("Tab");
  await fill(page);
  l.controls.responses = ["400", "503", "invalid", "lost", "200"];
  for (let i = 1; i <= 4; i++) {
    await send(page);
    await expect(page.locator("#estimate")).not.toHaveAttribute(
      "aria-busy",
      "true",
    );
    expect(l.posts).toHaveLength(i);
    expect(l.named("generate_lead")).toHaveLength(0);
  }
  await page.locator("#estimate").evaluate((f) => {
    (f as HTMLFormElement).requestSubmit();
    (f as HTMLFormElement).requestSubmit();
  });
  await expect.poll(() => l.named("generate_lead").length).toBe(1);
  await close(page);
  await open(page);
  expect(l.named("estimate_start")).toHaveLength(1);
  expect(l.named("service_select")).toEqual([
    { event: "service_select", service_code: "dryer" },
  ]);
  expect(l.named("generate_lead")[0]).toMatchObject({
    service_code: "dryer",
    service_category: "dryer_vent",
    page_type: "service",
  });
  expect(l.posts).toHaveLength(5);
  expect(new Set(l.keys).size).toBe(1);
  expect(l.named("estimate_error").map((r) => r.error_category)).toEqual(
    expect.arrayContaining(["validation", "server", "network"]),
  );
  expect(l.outgoing.join(" ")).not.toMatch(
    /ForbiddenName|hidden@|06033|CB-|secret|private|internal-proof|admin|link_url|form_destination|value|reference|token|idempotency|firstName|@example/i,
  );
  expect(l.outgoing.join(" ")).not.toContain(l.keys[0]);
  expect(l.outgoing.filter((line) => line.startsWith(tag))).toHaveLength(1);
  await test.info().attach("intercepted-synthetic-layer", {
    body: JSON.stringify(l.transport, null, 2),
    contentType: "application/json",
  });
  expect(l.unexpected).toEqual([]);
});

test("contact intent, bundle impressions, comparisons and ZIP outcomes", async ({
  page,
}) => {
  const l = await lab(page);
  await l.visit("/fresh-home-bundle.html");
  await l.choose(true);
  await expect.poll(() => l.named("view_bundle").length).toBe(1);
  await page.evaluate(() => {
    for (const anchor of document.querySelectorAll<HTMLAnchorElement>(
      'a[href^="tel:"],a[href^="sms:"]',
    )) {
      anchor.addEventListener("click", (e) => {
        if (e.defaultPrevented) throw Error("contact intercepted");
        e.preventDefault();
      });
      anchor.click();
    }
  });
  await expect
    .poll(() => l.named("click_sms").map((x) => x.placement))
    .toEqual(expect.arrayContaining(["header", "footer", "mobile_bar"]));
  await expect
    .poll(() => l.named("click_call").map((x) => x.placement))
    .toEqual(
      expect.arrayContaining(["header", "footer", "mobile_bar", "contact"]),
    );
  await l.visit("/before-after.html");
  await page.locator("figure input").first().press("ArrowLeft");
  await page.locator("figure input").first().press("ArrowRight");
  await page.locator("figure .enlarge").first().click();
  await expect.poll(() => l.named("gallery_open").length).toBe(2);
  expect(l.named("view_before_after")).toHaveLength(1);
  await l.visit("/service-areas.html");
  for (const [zip, result] of [
    ["123", "invalid_format"],
    ["06033", "covered"],
    ["00000", "manual_review"],
    ["99999", "unavailable"],
  ]) {
    if (result === "unavailable") l.controls.block = "/assets/zips.json";
    await page.locator("#postal").fill(zip);
    await page.locator("#postal").press("Enter");
    await expect
      .poll(() => l.named("zip_check").map((x) => x.coverage_result))
      .toContain(result);
  }
  expect(l.outgoing.join(" ")).not.toMatch(
    /06033|99999|18608543909|sms:|tel:|link_url/,
  );
});
test("unavailable optional dependencies cannot stop intake", async ({
  page,
}) => {
  const l = await lab(page);
  for (const block of [
    "gtm",
    "ga",
    "down",
    "/assets/marketing.js",
    "/assets/measurement.html",
  ]) {
    l.controls.block = block;
    await l.visit();
    if (block === "gtm") await l.choose(true);
    await open(page);
    await fill(page);
    await send(page);
    await expect(page.locator("#result")).toContainText("Request received");
  }
  expect(l.posts.length).toBe(5);
  expect(l.unexpected).toEqual([]);
});
test("no cookies or session storage, functional inquiry", async ({ page }) => {
  const l = await lab(page);
  await page.addInitScript(() => {
    Object.defineProperty(window, "sessionStorage", {
      get() {
        throw Error("blocked");
      },
    });
    Object.defineProperty(document, "cookie", {
      get() {
        return "";
      },
      set() {},
    });
  });
  await l.visit("/?utm_source=facebook");
  await l.choose(true);
  await open(page);
  await fill(page);
  await send(page);
  await expect(page.locator("#result")).toContainText("Request received");
  expect(l.posts[0]).toMatchObject({
    landingPage: "index.html",
    utmSource: "facebook",
  });
  expect(l.outgoing).toEqual([]);
});
test("no replay across consent, including lost receipts", async ({ page }) => {
  const l = await lab(page);
  await l.visit();
  l.controls.responses = ["lost", "200"];
  await open(page);
  await fill(page);
  await send(page);
  await expect(page.locator("#result")).toContainText("could not confirm");
  await close(page);
  await l.choose(true);
  await open(page);
  await send(page);
  await expect(page.locator("#result")).toContainText("Request received");
  await expect.poll(() => l.named("page_view").length).toBe(1);
  expect(l.named("generate_lead")).toHaveLength(0);
  expect(l.named("estimate_start")).toHaveLength(0);
  expect(new Set(l.keys).size).toBe(1);
});
test("five synthetic acquisition journeys keep CRM first touch", async ({
  page,
}) => {
  const l = await lab(page);
  const journeys = [
    ["/", "/air-duct-cleaning.html", "", ""],
    ["/air-duct-cleaning.html", "", "google", "organic"],
    ["/", "/pricing.html", "google", "cpc"],
    ["/before-after.html", "", "facebook", "social"],
    ["/dryer-vent-cleaning.html", "", "", ""],
  ];
  for (const [i, [landing, next, from, medium]] of journeys.entries()) {
    if (i) await page.evaluate(() => sessionStorage.clear());
    const suffix = from
      ? "?utm_source=" + from + "&utm_medium=" + medium + "&utm_campaign=local"
      : "";
    await l.visit(
      landing + suffix,
      i === 0 ? "https://www.google.com/search?q=private" : undefined,
    );
    if (!i) await l.choose(true);
    await expect
      .poll(() => l.named("page_view").length)
      .toBe(i + 1 + journeys.slice(0, i).filter((x) => x[1]).length);
    if (next) await l.visit(next);
    await open(page);
    await fill(page);
    await send(page);
    await expect.poll(() => l.named("generate_lead").length).toBe(i + 1);
    expect(l.posts[i]).toMatchObject({
      landingPage: landing.slice(1) || "index.html",
      ctaPage: (next || landing).slice(1),
      page: (next || landing).slice(1),
    });
    expect(l.posts[i].utmSource).toBe(from || undefined);
    if (from)
      expect(
        l.transport.find(
          (x) => x.campaign_source === from && x.campaign_medium === medium,
        ),
      ).toBeTruthy();
  }
  await expect.poll(() => l.named("page_view").length).toBe(7);
  expect(l.outgoing.join(" ")).not.toContain("private");
  expect(l.unexpected).toEqual([]);
});

test("preselection, configuration failure and same-document exclusion", async ({
  page,
}) => {
  const l = await lab(page);
  await l.visit();
  await l.choose(true);
  await expect.poll(() => l.named("page_view").length).toBe(1);
  l.controls.block = "config";
  await l.visit("/?estimate=1&service=duct");
  await expect(page.locator("#quote")).toBeVisible();
  await expect(page.locator("#context")).toContainText("unavailable");
  await expect.poll(() => l.named("estimate_open").length).toBe(1);
  expect(l.named("estimate_start")).toHaveLength(0);
  expect(l.named("service_select")).toHaveLength(0);
  await close(page);
  l.controls.block = "";
  await open(page);
  await expect(page.locator("#estimate [type=submit]")).toBeEnabled();
  await close(page);
  await expect.poll(() => l.named("page_view").length).toBe(2);
  await page.evaluate(() => {
    history.pushState(null, "", "/admin/crm/dashboard");
    const link = document.querySelector<HTMLAnchorElement>(
      "footer a[href^='tel:']",
    )!;
    link.addEventListener("click", (e) => e.preventDefault());
    link.click();
  });
  expect(page.frames()).toHaveLength(1);
  expect(l.named("click_call")).toHaveLength(0);
  expect(l.outgoing.join(" ")).not.toContain("admin");
});
