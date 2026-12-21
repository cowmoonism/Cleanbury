import { publicProjection } from "./website-seo.mjs";
import assert from "node:assert/strict";
import { performance } from "node:perf_hooks";
import { readFileSync, readdirSync } from "node:fs";
import { AxeBuilder } from "@axe-core/playwright";
import pg from "pg";
import sharp from "sharp";
import { website } from "../../src/cms/site-renderer.ts";
import {
  cmsFaq,
  cmsTerms,
  pageCopy,
  pageSeo,
  serviceCopy,
} from "../../src/cms/website2.ts";

function checkLegacyProjection(content) {
  const before = globalThis.structuredClone(content);
  const services = Object.keys(content).filter((k) =>
    k.startsWith("Services/"),
  );
  assert.equal(services.length, 24);
  for (const item of services) {
    const row = serviceCopy(content, item.slice(9));
    assert.equal(row.faq.length, 2);
    assert.doesNotMatch(JSON.stringify(row), /\{\{|\}\}/);
    assert.equal(
      pageCopy(content, content[item].page).introduction,
      row.summary,
    );
  }
  const bundle = serviceCopy(content, "fresh-home");
  assert.match(bundle.description, /\$319.*\$279.*\$40/);
  assert.match(bundle.faq[0][1], /\$220.*\$99.*\$319/);
  assert.equal(pageSeo(content, "air-duct-sanitizing").indexing, "no");
  assert.doesNotMatch(cmsTerms(content).discounts, /Sanitizing/);
  assert.doesNotMatch(JSON.stringify(cmsFaq(content, "faq")), /Sanitizing/);
  assert.deepEqual(content, before);

  const legacy = globalThis.structuredClone(content);
  legacy["Pages/about"]["Hero heading"] = "Previously published heading";
  legacy["Pages/service-areas"]["Hero heading"] = "Retired radius copy";
  legacy["Services/duct"]["short description"] = "Previously published summary";
  legacy["SEO/about"].title = "Previously published title";
  assert.equal(
    pageCopy(legacy, "about").heading,
    "Previously published heading",
  );
  assert.doesNotMatch(pageCopy(legacy, "service-areas").heading, /radius/);
  assert.equal(
    serviceCopy(legacy, "duct").summary,
    "Previously published summary",
  );
  assert.equal(pageSeo(legacy, "about").title, "Previously published title");
}

function checkWebsiteFields(initial) {
  const site = globalThis.structuredClone(initial.content);
  const markers = new Map();
  for (const [item, fields] of Object.entries(initial.website2)) {
    for (const [key, template] of Object.entries(fields)) {
      const marker = "Synthetic-" + markers.size + "-field";
      markers.set(marker, item + " " + key);
      site[item][key] = [
        marker,
        ...(template.match(/\{\{[a-z-]+\}\}/g) || []),
      ].join(" ");
    }
  }
  const slugs = Object.keys(site)
    .filter((key) => key.startsWith("Pages/"))
    .map((key) => key.slice(6))
    .concat("before-after", "privacy", "terms");
  assert.equal(slugs.length, 33);
  const output = slugs
    .map((slug) =>
      website({
        site,
        slug,
        index: false,
        online: false,
        preview: true,
        legal: "",
      }),
    )
    .join("");
  assert.doesNotMatch(output, /undefined|\{\{[a-z-]+\}\}/);
  assert.ok(markers.size > 0);
  for (const [marker, label] of markers)
    assert.ok(output.includes(marker), label);
  console.log("PASS Website 2.0 CMS editorial fields rendered", markers.size);
}

export async function cmsWebsite2({ owner, guest, origin }) {
  const api = async (data, expected = 200) => {
    const res = await owner.post(origin + "/api/cms", {
      headers: { origin },
      data,
    });
    const message = await res.json();
    assert.equal(
      res.status(),
      expected,
      [data.item, data.action, message.error].join(" "),
    );
    return message;
  };
  const initial = await api({ action: "read" });
  assert.ok(initial.sandbox && initial.website2Enabled);
  checkLegacyProjection(initial.content);
  checkWebsiteFields(initial);
  publicProjection(initial.content);
  const current = (item) => initial.revisions.find((r) => r.item === item);
  for (const [item, changes] of [
    ["Pricing/duct", { cents: "22100" }],
    ["Services/duct", { name: "Renamed" }],
    ["Services/duct", { active: "no" }],
    ["Services/duct", { category: "dryer" }],
    ["Promotions/discount", { active: "no" }],
    ["Pages/faq", { "Text 3": "Changed warranty" }],
    ["FAQ/3", { answer: "Changed discount" }],
    ["SEO/air-duct-sanitizing", { indexing: "no" }],
  ]) {
    const row = current(item);
    await api(
      {
        action: "save",
        item,
        fields: { ...row.fields, ...changes },
        base: initial.base,
        version: row.version,
        summary: "Rejected commercial edit",
      },
      403,
    );
  }
  const page = async (path, ctx = guest) => {
    const res = await ctx.get(origin + path);
    assert.equal(res.status(), 200, path);
    return res.text();
  };
  let base = initial.base;
  for (const [item, path, changes] of [
    [
      "Services/duct",
      "/air-duct-cleaning.html",
      {
        "V2 summary": "Synthetic service summary",
        "V2 FAQ 1 question": "Synthetic service question?",
      },
    ],
    [
      "Pages/about",
      "/about.html",
      {
        "V2 heading": "Synthetic About heading",
        "V2 maintenance": "Synthetic reminder copy",
      },
    ],
    [
      "Pages/index",
      "/before-after.html",
      { "V2 before-after heading": "Synthetic project heading" },
    ],
    [
      "SEO/index",
      "/before-after.html",
      { "V2 before-after title": "Synthetic gallery title" },
    ],
  ]) {
    const original = current(item);
    let version = original.version;
    const step = async (action, body = {}) => {
      const row = await api({
        action,
        item,
        version,
        base,
        confirmation: "content",
        summary: "Synthetic editorial rehearsal",
        ...body,
      });
      assert.equal(row.version, ++version);
      base = row.base;
      return row;
    };
    const publish = async () => {
      await step("submit");
      await step("approve");
      return step("publish");
    };
    const html = await page(path);
    await step("save", { fields: { ...original.fields, ...changes } });
    assert.equal(await page(path), html);
    const preview =
      path +
      "?preview=" +
      encodeURIComponent(item) +
      "&version=" +
      version +
      "&base=" +
      base;
    assert.equal((await guest.get(origin + preview)).status(), 403);
    const draft = await page(preview, owner);
    for (const value of Object.values(changes))
      assert.ok(draft.includes(value), value);
    assert.equal((await publish()).state, "Published");
    const published = await page(path);
    for (const value of Object.values(changes))
      assert.ok(published.includes(value), value);
    await step("restore", { source: original.id });
    const restored = await publish();
    assert.equal(restored.state, "Restored");
    assert.deepEqual(restored.fields, original.fields);
    assert.equal(await page(path), html);
  }
  assert.deepEqual((await api({ action: "read" })).content, initial.content);
  console.log(
    "PASS Website 2.0 CMS commercial locks, private previews, editorial publication and exact legacy restoration",
  );
}
export async function cms({
  owner,
  guest,
  tech,
  origin,
  page,
  browser,
  query,
  url,
}) {
  const api = origin + "/api/cms";
  const send = (ctx, data) => ctx.post(api, { headers: { origin }, data });
  const op = async (data, status = 200, ctx = owner) => {
    const res = await send(ctx, data);
    const out = await res.json();
    assert.equal(
      res.status(),
      status,
      data.action +
        " " +
        data.item +
        " " +
        res.status() +
        " " +
        (out.error || ""),
    );
    return out;
  };
  const read = () => op({ action: "read" });
  await op({ action: "read" }, 403, guest);
  await op({ action: "read" }, 403, tech);
  for (const [role, statements] of Object.entries({
    cb_runtime: [
      'SELECT * FROM "SiteRevision"',
      'SELECT * FROM "SiteMedia"',
      'UPDATE "PublishedSite" SET version=version',
    ],
    cb_crm: [
      'SELECT * FROM "SiteMedia"',
      'INSERT INTO "ServicePrice" DEFAULT VALUES',
    ],
    cb_cms: [
      'SELECT * FROM "Lead"',
      'UPDATE "SiteRevision" SET actor=actor',
      'DELETE FROM "SiteAudit"',
      'UPDATE "ServicePrice" SET cents=1',
    ],
    cb_worker: ['SELECT * FROM "PublishedSite"'],
    cb_auth: ['SELECT * FROM "SiteRevision"'],
  })) {
    const db = new pg.Client({ connectionString: url(role) });
    await db.connect();
    try {
      for (const statement of statements)
        await assert.rejects(db.query(statement), { code: "42501" });
    } finally {
      await db.end();
    }
  }
  const start = performance.now();
  const initial = await read();
  checkLegacyProjection(initial.content);
  const pages = readdirSync(".").filter((f) => f.endsWith(".html"));
  const publicPage = await browser.newPage({ javaScriptEnabled: false });
  const copy = () =>
    publicPage.evaluate(() =>
      Array.from(document.querySelectorAll("body > :not(svg,dialog,script)"))
        .map((el) => {
          const copy = el.cloneNode(true);
          copy.querySelector("#projects")?.remove();
          return copy.textContent;
        })
        .join("")
        .replaceAll(/\s+/g, " ")
        .trim(),
    );
  const published = async (path) => {
    const r = await guest.get(origin + path);
    assert.equal(r.status(), 200, path);
    assert.match(r.headers()["cache-control"], /no-store/);
    return r.text();
  };
  const robots = await guest.get(origin + "/robots.txt");
  assert.equal(robots.status(), 200);
  assert.match(await robots.text(), /Disallow: \/\s*$/);
  const baseline = {};
  try {
    for (const f of pages) {
      await publicPage.setContent(readFileSync(f, "utf8"));
      const original = await copy();
      const r = await publicPage.goto(origin + "/" + f);
      assert.equal(r.status(), 200, f);
      assert.equal(await copy(), original, f);
      baseline[f] = await r.text();
      assert.match(r.headers()["x-robots-tag"], /noindex/);
      assert.equal(
        await publicPage
          .locator('meta[property="og:url"]')
          .getAttribute("content"),
        origin + "/" + f,
      );
      assert.equal(
        JSON.parse(
          await publicPage
            .locator('script[type="application/ld+json"]')
            .textContent(),
        ).url,
        origin + "/" + f,
      );
      assert.equal(
        await publicPage.locator("link[rel=canonical]").getAttribute("href"),
        origin + "/" + f,
      );
    }
  } finally {
    await publicPage.close();
  }
  assert.equal(pages.length, 30);
  console.log(
    "PASS CMS grants and 30 rendered body text comparisons, ms",
    Math.round(performance.now() - start),
  );
  const state = async (item) => {
    const d = await read();
    const row = d.revisions.find((r) => r.item === item);
    return {
      item,
      base: d.base,
      version: row.version,
      revision: row.id,
      fields: row.fields,
      summary: "Synthetic isolated change",
      confirmation: item.startsWith("Pricing/") ? "price" : "content",
    };
  };
  const step = async (item, action, extra = {}, expected = 200) =>
    op({ ...(await state(item)), action, ...extra }, expected);
  const draft = async (item, patch, status = 200) => {
    const row = await state(item);
    return op(
      { ...row, action: "save", fields: { ...row.fields, ...patch } },
      status,
    );
  };
  const approve = async (item) => {
    await step(item, "submit");
    await op({ ...(await state(item)), action: "approve" }, 403, tech);
    await step(item, "approve", { confirmation: "" }, 409);
    await step(item, "approve");
  };
  const publish = async (item) => {
    await approve(item);
    await step(item, "publish");
  };
  await draft("Services/duct", { "V2 summary": "<script>" }, 400);
  await draft("Services/duct", { "V2 cents": "22222" }, 400);
  await draft("Services/duct", { "V2 summary": "Only $5" }, 400);
  await draft("Services/duct", { "V2 summary": "Only {{dryer}}" }, 400);
  await draft(
    "Services/fresh-home",
    { "V2 description": "Missing tokens" },
    400,
  );
  await draft("Services/sanitize", { "V2 description": "Available" }, 400);
  await draft("SEO/index", { "V2 privacy title": "x".repeat(151) }, 400);
  const pair = "Projects/return-1";
  const originalPair = await state(pair);
  const picture = /project-return-1-before-360/;
  assert.match(await published("/index.html"), picture);
  await draft(pair, { beforeAlt: "<script>" }, 400);
  await draft(pair, { service: "dryer" }, 400);
  await draft(pair, { active: "no" });
  assert.match(await published("/index.html"), picture);
  const hidden = await state(pair);
  const view = await owner.get(
    origin +
      "/index.html?preview=" +
      encodeURIComponent(pair) +
      "&version=" +
      hidden.version +
      "&base=" +
      hidden.base,
  );
  assert.equal(view.status(), 200);
  assert.doesNotMatch(await view.text(), picture);
  await publish(pair);
  assert.doesNotMatch(await published("/index.html"), picture);
  await step(pair, "restore", { source: originalPair.revision });
  await publish(pair);
  assert.match(await published("/index.html"), picture);
  const about = "Pages/about",
    price = "Pricing/duct",
    seo = "SEO/about";
  await draft(about, { "Hero heading": "<script>alert(1)</script>" }, 400);
  await draft(about, { invalid: "untrusted" }, 400);
  await draft(seo, { canonical: "https://example.invalid" }, 400);
  await draft(
    "Promotions/discount",
    { restrictions: "Combine with bundles" },
    400,
  );
  await draft(
    "Business Settings/company",
    { social: "javascript:alert(1)" },
    400,
  );
  await draft("FAQ/1", { answer: "<iframe>" }, 400);
  await query('REVOKE SELECT ON "PublishedSite" FROM cb_runtime');
  try {
    assert.equal((await guest.get(origin + "/about.html")).status(), 503);
  } finally {
    await query('GRANT SELECT ON "PublishedSite" TO cb_runtime');
  }
  const first = await state(about);
  await draft(about, { "Hero heading": "Private test heading" });
  await op({ ...first, action: "save" }, 409);
  await draft(about, { "Hero heading": "Revised test heading" });
  const saved = await state(about);
  const preview =
    origin +
    "/about.html?preview=" +
    encodeURIComponent(about) +
    "&version=" +
    saved.version +
    "&base=" +
    saved.base;
  assert.equal((await guest.get(preview)).status(), 403);
  const r = await owner.get(preview);
  assert.equal(r.status(), 200);
  assert.match(r.headers()["x-robots-tag"], /noindex/);
  const body = await r.text();
  assert.match(body, /Revised test heading/);
  assert.doesNotMatch(body, /quoteform|assets\/main.js/);
  assert.equal(await published("/about.html"), baseline["about.html"]);
  await approve(about);
  const go = { ...(await state(about)), action: "publish" };
  await op(go, 403, tech);
  const responses = await Promise.all([send(owner, go), send(owner, go)]);
  assert.deepEqual(responses.map((x) => x.status()).sort(), [200, 409]);
  assert.match(await published("/about.html"), /Revised test heading/);
  const jobLines = async () =>
    (await query('SELECT * FROM "JobLine" ORDER BY "jobId", "serviceCode"'))
      .rows;
  const lines = await jobLines();
  assert.ok(lines.length);
  const catalog = async () =>
    (
      await (
        await owner.post(origin + "/api/crm", {
          headers: { origin },
          data: { area: "catalog", action: "read" },
        })
      ).json()
    ).rows.find((r) => r.id === "duct").cells[3];
  assert.match(await catalog(), /220/);
  const invoiceBeforePublish = async () =>
    (
      await query(
        `SELECT number,total,paid,snapshot FROM "FinanceDoc" WHERE paid=19800 AND snapshot->'lines'->0->>'code'='duct' ORDER BY number`,
      )
    ).rows;
  const priorInvoices = await invoiceBeforePublish();
  assert.ok(priorInvoices.length);
  assert.equal(priorInvoices[0].total, 19800);
  await draft(price, { cents: "0" }, 400);
  await draft(price, { cents: "100" }, 400);
  await draft(price, { cents: "22123" });
  assert.match(await catalog(), /220/);
  assert.equal(await published("/"), baseline["index.html"]);
  await approve(price);
  await query(
    'ALTER TABLE "PublishedSite" ADD CONSTRAINT simulate_failure CHECK(false) NOT VALID',
  );
  try {
    await step(price, "publish", {}, 403);
    assert.match(await catalog(), /220/);
    assert.equal(await published("/"), baseline["index.html"]);
  } finally {
    await query('ALTER TABLE "PublishedSite" DROP CONSTRAINT simulate_failure');
  }
  await step(price, "publish");
  assert.deepEqual(await invoiceBeforePublish(), priorInvoices);
  assert.match(await catalog(), /221.23/);
  for (const f of pages) {
    const expected = (
      f === "about.html"
        ? baseline[f].replace(
            first.fields["Hero heading"],
            "Revised test heading",
          )
        : baseline[f]
    )
      .replaceAll("$220", "$221.23")
      .replaceAll("$319", "$320.23")
      .replaceAll("$40", "$41.23");
    assert.equal(
      (await published("/" + f)) === expected,
      true,
      "price references " + f,
    );
  }
  assert.deepEqual(await jobLines(), lines);
  assert.equal(
    (
      await query(
        'SELECT count(*) n FROM "ServicePrice" WHERE "serviceCode"=\'duct\' AND cents=22000',
      )
    ).rows[0].n,
    "1",
  );
  await step(
    about,
    "restore",
    { source: initial.revisions.find((r) => r.item === price).id },
    400,
  );
  await step(about, "restore", { source: first.revision });
  await publish(about);
  assert.equal(await published("/about.html"), baseline["about.html"]);
  assert.match(await catalog(), /221.23/);
  await step(price, "restore", {
    source: initial.revisions.find((r) => r.item === price).id,
  });
  await publish(price);
  assert.match(await catalog(), /220/);
  const map = await published("/sitemap.xml");
  assert.equal(map.match(/<loc>/g).length, 30);
  assert.doesNotMatch(map, /admin|preview|api\//);
  await draft(seo, { indexing: "no", ogTitle: "Synthetic social title" });
  await publish(seo);
  assert.doesNotMatch(await published("/sitemap.xml"), /about\.html/);
  assert.match(await published("/about.html"), /Synthetic social title/);
  console.log(
    "PASS stale edits, authorized preview, concurrent publication, price failure rollback, exact cents, 30 price comparisons, historical lines and selective restoration",
  );
  const image = await sharp({
    create: { width: 100, height: 70, channels: 3, background: "#237956" },
  })
    .png()
    .toBuffer();
  async function upload(ctx, name, data, status) {
    const r = await ctx.post(api + "?upload=1", {
      headers: {
        origin,
        "Content-Type": "image/png",
        "x-filename": encodeURIComponent(name),
        "x-alt": "Synthetic",
        "x-category": "Website%20images",
      },
      data,
    });
    assert.equal(r.status(), status, "image " + name);
    return r.json();
  }
  await upload(tech, "test.png", image, 403);
  await upload(owner, "../test.png", image, 400);
  await upload(owner, "test.svg", image, 400);
  await upload(owner, "test.png", Buffer.from("<svg/>"), 400);
  await upload(owner, "test.png", Buffer.alloc(4194305), 413);
  const { id } = await upload(owner, "test.png", image, 200);
  const asset = origin + "/api/images/" + id;
  assert.equal((await guest.get(asset)).status(), 404);
  assert.equal((await tech.get(api + "?image=" + id)).status(), 403);
  const patch = { image: id, imageAlt: "Approved synthetic" };
  await draft(about, patch, 409);
  await op({ action: "rights", item: id, confirmation: "rights" });
  await draft(about, patch);
  assert.equal((await guest.get(asset)).status(), 404);
  await publish(about);
  assert.match(await published("/about.html"), new RegExp(id));
  assert.equal(
    (await guest.get(asset)).headers()["content-type"],
    "image/webp",
  );
  await op({ action: "archive", item: id }, 409);
  const shot = async (name, tab = "", item = "", width = 1440) => {
    await page.setViewportSize({ width, height: 960 });
    await page.goto(
      origin +
        "/admin/crm/website?tab=" +
        encodeURIComponent(tab) +
        "&item=" +
        encodeURIComponent(item),
    );
    await page.locator(".studio .sheet").first().waitFor();
    assert.ok(
      await page.evaluate(
        () =>
          document.documentElement.scrollWidth <=
          document.documentElement.clientWidth,
      ),
    );
    const scan = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
      .analyze();
    assert.deepEqual(
      scan.violations.map((v) => [v.id, v.nodes[0].target]),
      [],
      name,
    );
    await page.screenshot({
      path: "test-results/cms-" + name + ".png",
      fullPage: true,
    });
  };
  await shot("overview");
  await shot("mobile", "Overview", "", 390);
  await shot("pricing", "Pricing");
  await shot("media", "Media Library");
  await shot("history", "Revision History", about);
  await shot("faq", "FAQ", "FAQ/1", 390);
  await shot("seo", "SEO", seo);
  await shot("projects", "Projects", pair);
  await shot("edit", "Pages", about);
  await page
    .getByRole("textbox", { name: "Hero heading", exact: true })
    .fill("Local editorial demonstration");
  await page.getByLabel("Change summary").fill("Review the heading");
  await page.getByRole("button", { name: "Save draft" }).click();
  await page.getByText("Draft saved.", { exact: false }).waitFor();
  await page.getByRole("button", { name: "Submit for review" }).click();
  await page.getByRole("button", { name: "Approve content" }).click();
  await page.getByRole("button", { name: "Publish content" }).click();
  await page.getByText("Published locally.").waitFor();
  assert.match(await published("/about.html"), /Local editorial demonstration/);
  await draft(about, { image: "", imageAlt: "" });
  await publish(about);
  await op({ action: "archive", item: id });
  assert.equal((await guest.get(asset)).status(), 404);
  const service = "Services/coil";
  await draft(service, { active: "no" });
  await publish(service);
  assert.equal(
    (await guest.get(origin + "/evaporator-coil-cleaning.html")).status(),
    404,
  );
  assert.ok(
    !(await (await guest.get(origin + "/api/leads")).json()).services.some(
      (s) => s.code === "coil",
    ),
  );
  assert.ok(
    (await query('SELECT count(*)::int n FROM "SiteAudit" WHERE success=false'))
      .rows[0].n >= 5,
  );
  for (const item of [service, about, seo]) {
    await step(item, "restore", {
      source: initial.revisions.find((r) => r.item === item).id,
    });
    await publish(item);
  }
  const restored = await read();
  for (const key of [service, about, seo])
    assert.deepEqual(restored.content[key], initial.content[key]);
  console.log(
    "PASS CMS media, SEO, archive, CRM editor, browser publication, axe, mobile layout and service visibility",
  );
}
