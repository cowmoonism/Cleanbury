import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { setTimeout as delay } from "node:timers/promises";

test(
  "built server serves the original pages, assets and preview script",
  { timeout: 60000 },
  async () => {
    const port = 17841;
    const url = "http://127.0.0.1:" + port;
    const server = spawn(
      process.execPath,
      [
        "node_modules/next/dist/bin/next",
        "start",
        "--hostname",
        "127.0.0.1",
        "--port",
        String(port),
      ],
      { stdio: "inherit" },
    );
    const closed = once(server, "close");
    try {
      let ready = false;
      for (let i = 0; i < 100 && server.exitCode === null; i++) {
        try {
          const response = await fetch(url + "/api/health");
          ready = response.ok && (await response.json()).status === "ok";
        } catch {
          /* Server is still starting. */
        }
        if (ready) break;
        await delay(100);
      }
      assert.ok(ready && server.exitCode === null, "test server started");
      const pages = (await readdir(".")).filter((name) =>
        name.endsWith(".html"),
      );
      for (const name of [
        "",
        ...pages,
        "assets/main.js",
        "assets/styles.css",
        "assets/cleanbury.webp",
        "assets/cleanbury-48.png",
        "assets/cleanbury-180.png",
        "assets/cleanbury-512.png",
      ]) {
        const response = await fetch(url + "/" + name, { redirect: "manual" });
        assert.equal(response.status, 200, name);
        assert.deepEqual(
          Buffer.from(await response.arrayBuffer()),
          await readFile(name || "index.html"),
          name,
        );
      }
      for (const name of [
        "README.md",
        ".env",
        "docs/BUSINESS.md",
        "experiments/auth/fixture.mjs",
        "api/auth/sign-in/email",
        "api/v1/leads",
        "api/crm",
        "api/crm/export",
        "prisma/schema.prisma",
        "src/server/database.ts",
        "missing.html",
      ]) {
        assert.equal((await fetch(url + "/" + name)).status, 404, name);
      }
    } finally {
      server.kill();
      await closed;
    }
  },
);

test("client offer scope, treatment limits and customer policies stay aligned", async () => {
  const page = async (name) =>
    (await readFile(name + ".html", "utf8"))
      .split("<main")[1]
      .split("</main>")[0];
  const home = await page("index");
  const pricing = await page("pricing");
  const faq = await page("faq");
  const care = await page("about");
  for (const source of [home, pricing]) {
    assert.deepEqual(source.match(/\$\d+/g).slice(0, 6), [
      "$220",
      "$99",
      "$119",
      "$40",
      "$279",
      "$319",
    ]);
    assert.ok(source.includes('href="faq.html#discounts"'));
  }
  for (const source of [home, pricing, faq]) {
    for (const rule of [
      "new customers, senior citizens, military members and veterans",
      "One eligible discount per transaction.",
      "Cannot be combined with other promotions.",
      "Excludes bundles, promotional packages and separately charged parts and materials.",
      "Air Duct Sanitizing and Chimney Camera Inspection",
      "10%",
    ])
      assert.ok(source.includes(rule), rule);
  }
  assert.ok(
    faq.includes(
      "does not waive rights or remedies that cannot legally be waived",
    ),
  );
  assert.ok(home.includes('href="about.html#maintenance"'));
  assert.ok(home.includes('href="air-duct-sanitizing.html"'));
  for (const note of [
    "Annual Home Maintenance",
    "annual maintenance reminders",
    "We appreciate customers who recommend Cleanbury to friends and family. Ask us about our referral rewards and returning customer offers.",
    "written estimates upon request",
    "30-Day Workmanship Warranty",
  ])
    assert.ok(care.includes(note), note);
  for (const service of ["air-duct", "dryer-vent", "chimney"])
    assert.ok(care.includes('href="' + service + '-cleaning.html"'));
  const treatment = await page("air-duct-sanitizing");
  for (const note of [
    "EnviroCON®",
    "Kemin Bio Solutions",
    "9804-3",
    "no perfumes or masking agents",
    "pre-cleaned evaporator coils",
    "ductwork use is for deodorizing",
    "local authorization",
    "From $119",
    "get your approval first",
  ])
    assert.ok(treatment.includes(note), note);
  assert.doesNotMatch(
    treatment,
    /EPA[- ]endorsed|eliminates all mold|sterilizes|completely harmless|prevents disease/i,
  );
  assert.match(
    await page("air-duct-deodorizing"),
    /From \$99<\/h2><p>For the entire system, when appropriate after cleaning/,
  );
  assert.ok(
    (await page("chimney-cleaning")).includes(
      "A basic visual inspection is not a substitute for a formal Level 2 chimney inspection.",
    ),
  );
  for (const service of ["chimney-inspection", "chimney-camera-inspection"])
    assert.match(await page(service), /Level 2/);
});

test("published layouts replace legacy footers and retain available service context", async () => {
  const { publicLayout } = await import("./public-layout.mjs");
  const year = new Intl.DateTimeFormat("en-US", {
    year: "numeric",
    timeZone: "America/New_York",
  }).format(new Date());
  for (const file of (await readdir(".")).filter((n) => n.endsWith(".html"))) {
    const html = publicLayout(file.slice(0, -5));
    if (file === "services.html")
      assert.doesNotMatch(html, /Contact Cleanbury to discuss your system/);
    assert.equal(html.match(/property="og:url"/g)?.length, 1, file);
    assert.ok(
      html.includes(
        "© " +
          year +
          " Cleanbury Professional Cleaning Services. All Rights Reserved.",
      ),
      file,
    );
    assert.doesNotMatch(
      html,
      /website concept|prototype|<option[^>]*>Air Duct Sanitizing|data-service="Air Duct Sanitizing/i,
    );
    assert.match(html, /<main id="home"/);
    assert.match(html, /href="\/privacy"/);
    if (file === "air-duct-sanitizing.html") {
      assert.match(html, /Temporarily unavailable/);
      assert.match(html, /hero-visual/);
      for (const name of ["Air Duct Cleaning", "Air Duct Deodorizing"])
        assert.ok(html.includes('data-service="' + name + '"'));
    }
    if (file === "air-duct-deodorizing.html") {
      assert.ok(html.includes("From $99"));
      assert.equal(
        html.match(/data-service="Air Duct Deodorizing"/g)?.length,
        4,
      );
    }
    if (file === "fresh-home-bundle.html")
      assert.match(html, /<div class="catalog"[^>]*><a/);
  }
});
