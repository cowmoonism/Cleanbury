import { chromium } from "@playwright/test";
import { createServer } from "node:http";
import { readFileSync, mkdirSync } from "node:fs";
import assert from "node:assert/strict";

const files = Object.keys(
  JSON.parse(readFileSync("docs/foundation-baseline.json", "utf8")).files,
);
const headers = Object.fromEntries(
  [
    ...readFileSync("render.yaml", "utf8").matchAll(
      /name: (.+)\r?\n +value: (.+)/g,
    ),
  ].map(([, key, value]) => [key, value.replaceAll('"', "")]),
);
assert.equal(Object.keys(headers).length, 6);
const server = createServer((req, res) => {
  const name = req.url === "/" ? "index.html" : req.url.slice(1);
  if (!files.includes(name)) return res.writeHead(404).end();
  res.writeHead(200, {
    ...headers,
    "Content-Type": name.endsWith(".webp")
      ? "image/webp"
      : name.endsWith(".png")
        ? "image/png"
        : name.endsWith(".js")
          ? "application/javascript"
          : name.endsWith(".css")
            ? "text/css"
            : "text/html; charset=utf-8",
  });
  res.end(readFileSync("dist/" + name));
});
const remote = process.env.PREVIEW_URL;
if (!remote)
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
else
  assert.match(
    remote,
    /^https:\/\/cleanbury-preview[-a-z0-9]*\.onrender\.com$/,
  );
const origin = remote || "http://127.0.0.1:" + server.address().port;
const browser = await chromium.launch();
try {
  mkdirSync(".local/evidence", { recursive: true });
  for (const width of [1440, 768, 390]) {
    const page = await browser.newPage({
      viewport: { width, height: width === 390 ? 844 : 960 },
    });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text());
    });
    page.on("requestfailed", (r) => errors.push(r.url()));
    page.on("response", (r) => {
      if (r.status() >= 400) errors.push(r.url());
    });
    page.on("request", (r) => {
      if (
        new URL(r.url()).origin !== origin ||
        r.method() !== "GET" ||
        new URL(r.url()).search
      )
        errors.push("unexpected request");
    });
    const ids = new Map(),
      links = [];
    for (const file of files.filter((f) => f.endsWith(".html"))) {
      const r = await page.goto(origin + "/" + file);
      assert.ok(r.ok());
      assert.equal(await page.locator(".brand img").count(), 2);
      assert.ok(
        await page
          .locator(".brand img")
          .evaluateAll((images) => images.every((i) => i.naturalWidth === 720)),
      );
      assert.equal(await page.locator('link[rel="icon"]').count(), 2);
      for (const [k, v] of Object.entries(headers))
        assert.equal(r.headers()[k.toLowerCase()], v);
      assert.match(
        await page.locator('meta[name="robots"]').getAttribute("content"),
        /noindex/,
      );
      assert.ok(await page.locator(".preview-note").isVisible());
      assert.ok(
        await page.evaluate(
          () =>
            document.documentElement.scrollWidth <=
            document.documentElement.clientWidth,
        ),
      );
      ids.set(
        file,
        await page
          .locator("[id]")
          .evaluateAll((nodes) => nodes.map((n) => n.id)),
      );
      for (const href of await page
        .locator("a[href]")
        .evaluateAll((nodes) => nodes.map((n) => n.getAttribute("href")))) {
        const [target, hash] = href.split("#");
        links.push([target || file, hash]);
      }
      const price = {
        "air-duct-cleaning.html": "$220",
        "dryer-vent-cleaning.html": "$99",
        "chimney-cleaning.html": "$119",
        "fresh-home-bundle.html": "$279",
      }[file];
      if (price)
        assert.ok((await page.locator("main").innerText()).includes(price));
    }
    for (const [f, id] of links)
      assert.ok(ids.has(f) && (!id || ids.get(f).includes(id)), f + "#" + id);
    await page.goto(origin + "/");
    await page.screenshot({
      path: ".local/evidence/preview-" + width + ".png",
    });
    if (width === 390) {
      await page.locator(".menu").click();
      assert.ok(await page.locator("#nav").isVisible());
      await page.keyboard.press("Escape");
    }
    await page.locator(".quote:visible").first().click();
    assert.ok(await page.locator(".preview-warning").isVisible());
    const requests = [];
    page.on("request", (r) => requests.push(r.method()));
    await page.fill('[name="name"]', "Demo");
    await page.fill('[name="phone"]', "2025550112");
    await page.fill('[name="zip"]', "06033");
    await page.selectOption("#service-select", { label: "Fresh Home Bundle" });
    await page.click("button[type=submit]");
    assert.match(
      await page.locator("#form-status").innerText(),
      /No data was sent/,
    );
    await page.keyboard.press("Escape");
    await page.locator("#quote").waitFor({ state: "hidden" });
    assert.deepEqual(requests, []);
    await page.goto(origin + "/faq.html");
    await page.locator("summary").first().click();
    assert.ok(
      await page
        .locator("details")
        .first()
        .evaluate((n) => n.open),
    );
    assert.deepEqual(errors, []);
    console.log(
      "PASS",
      width,
      links.length,
      "links, pages, resources, headers, interactions and no submission",
    );
    await page.close();
  }
  for (const name of files) {
    const response = await fetch(origin + "/" + name, { redirect: "error" });
    assert.equal(response.status, 200, name);
    assert.ok(
      Buffer.from(await response.arrayBuffer()).equals(
        readFileSync("dist/" + name),
      ),
      "Served file differs from reviewed artifact: " + name,
    );
  }
  console.log("PASS byte comparison of all 36 published files");
  for (const path of [
    "/.env",
    "/.git/config",
    "/admin",
    "/api/crm",
    "/api/leads",
    "/admin/crm/dashboard",
    "/admin/login",
    "/api/staff/login",
    "/docs/CONTENT_COVERAGE.md",
    "/api/health",
    "/api/auth/sign-in/email",
    "/prisma/schema.prisma",
    "/docs/BUSINESS.md",
    "/assets/main.js.map",
  ])
    assert.equal((await fetch(origin + path)).status, 404);
} finally {
  await browser.close();
  server.close();
}
