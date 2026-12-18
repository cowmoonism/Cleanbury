// Independently reviewed snapshot pairs. No automatic re-baselining.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { render, routes, list, t } from "./site.mjs";
const file = (p) => readFileSync(new URL(p, import.meta.url), "utf8");
const digest = (x) => createHash("sha256").update(x).digest("hex");
const json = (p) => JSON.parse(file(p));
const text = (s) =>
  s
    .replace(/<(script|style)\b[^>]*>.*?<\/\1>/gis, " ")
    .replace(/<[^>]*>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&#x27;|&#39;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
const main = (html) => text(html.match(/<main\b[^>]*>(.*?)<\/main>/s)[1]);
const signature = (html) =>
  digest(
    text(html) +
      JSON.stringify(
        [...html.matchAll(/(?:data-estimate|href|value)="([^"]*)"/g)].map(
          (m) => m[1],
        ),
      ),
  );
const records = json("WEBSITE_COMMERCIAL_BASELINE.json");
const { controls } = records;
const catalog = Object.fromEntries(
  [
    "WEBSITE_COMMERCIAL_BASELINE.json",
    "legal.json",
    "../../src/cms/projects.json",
    "../../src/cms/zips.json",
  ].map((k) => [k, digest(JSON.stringify(json(k)))]),
);
const reference = json("commercial-lock.json");
assert.deepEqual(
  catalog,
  reference.catalog,
  "Review catalog, eligibility, media, ZIP or policy drift",
);
// R1 copy signatures stay recorded in commercial-lock.json. Only the R2
// commercial projection is compared below, independently of its editable prose.
const editorial = json("copy.json");
assert.deepEqual(
  Object.keys(editorial).sort(),
  records.services.map((s) => s.id).sort(),
);
for (const s of records.services) {
  const candidate = list.find((x) => x.id === s.id);
  for (const key of [
    "id",
    "slug",
    "url",
    "name",
    "publicName",
    "category",
    "price",
    "amountCents",
    "available",
    "related",
  ])
    assert.deepEqual(candidate[key], s[key], s.id + " " + key);
  assert.deepEqual(Object.keys(editorial[s.id]).sort(), [
    "compare",
    "conditions",
    "description",
    "excluded",
    "faq",
    "included",
    "next",
    "summary",
  ]);
}
const amounts = (s) =>
  [...s.matchAll(/\$[\d,]+(?:\.\d+)?/g)].map((m) => m[0]).sort();
function verify(path, page) {
  const body = main(page),
    s = records.services.find((x) => x.url === path);
  const exact = (values) =>
    assert.deepEqual(amounts(body), values.sort(), path + " amounts");
  assert(!/EnviroCON|data-estimate="sanitize"|value="sanitize"/i.test(page));
  assert(
    !/\b(?:free|complimentary) (?:camera|chimney) inspection|\b(?:lifetime|unconditional) warranty/i.test(
      body,
    ),
  );
  assert(!/\b(?!10%)\d+(?:\.\d+)?%/.test(body), path + " discount");
  assert(!/\b(?!30[- ]day)\d+[- ]day/i.test(body), path + " warranty");
  for (const val of [
    "tel:" + t.phoneE164,
    "sms:" + t.phoneE164,
    "mailto:" + t.email,
  ])
    assert(page.includes('href="' + val + '"'));
  for (const label of [
    "No travel fees",
    "2389 Main St, Suite 100",
    "Glastonbury, CT 06033",
    "Monday–Saturday, 9 AM–6 PM ET",
  ])
    assert(page.includes(label));
  if (path === "/") {
    exact([
      "$220",
      "$99",
      "$119",
      "$220",
      "$99",
      "$119",
      "$40",
      "$319",
      "$279",
    ]);
    assert(
      body.includes("Save $40 Fresh Home Bundle") &&
        body.includes("No other discounts or promotions."),
    );
    assert(body.includes("Starting at $319 separately $279"));
    for (const item of records.services.filter((x) =>
      ["duct", "dryer", "chimney"].includes(x.id),
    )) {
      const part = page
        .split('class="quick">')[1]
        .split('href="' + item.url + '"')[1]
        .split("</a>")[0];
      assert(
        text(part).includes(item.name + " From $" + item.amountCents / 100),
      );
    }
  } else if (s) {
    const expected = amounts(s.price);
    if (s.id === "fresh-home")
      expected.push(
        "$40",
        "$220",
        "$99",
        "$319",
        "$279",
        "$40",
        "$319",
        "$319",
      );
    if (s.id === "residential-duct") expected.push("$220");
    exact(expected);
    if (!s.available) {
      assert(
        body.includes("unavailable") &&
          !page.split("<main")[1].split("</main>")[0].includes("data-estimate"),
      );
      return;
    }
    assert.equal(text(page.match(/<p class="rate">(.*?)<\/p>/s)[1]), s.price);
    for (const key of [
      "summary",
      "included",
      "excluded",
      "conditions",
      "compare",
      "next",
    ])
      assert(body.includes(editorial[s.id][key]), s.id + " " + key);
    if (["duct", "residential-duct", "fresh-home"].includes(s.id))
      assert(
        body.includes("1,000 sq. ft.") &&
          body.includes("one HVAC system") &&
          /(?:without disassembly|without taking it apart)/.test(body),
      );
    if (["cap", "bird-guard"].includes(s.id))
      assert(/parts? cost|cap costs extra/i.test(body));
    if (s.id === "fresh-home")
      assert(
        /one standard dryer vent/i.test(body) &&
          body.includes("No additional discounts or promotions."),
      );
    if (s.id === "deodorize")
      assert(/after cleaning/i.test(body) && /odor/i.test(body));
    if (s.id === "dryer" || s.id === "fresh-home")
      assert(/roof access/i.test(body) && /separately/i.test(body));
    assert(body.includes("You approve extra work and charges in advance"));
  } else if (["/services.html", "/pricing.html"].includes(path)) {
    const sections = page.split('data-service="').slice(1);
    assert.deepEqual(
      sections.map((x) => x.split('"')[0]).sort(),
      enabled.map((x) => x.id).sort(),
    );
    for (const section of sections) {
      const item = enabled.find((x) => x.id === section.split('"')[0]);
      assert.equal(
        text(section.match(/<strong>(.*?)<\/strong>/s)[1]),
        item.price,
      );
    }
  } else if (path === "/about.html") {
    assert(
      body.includes(t.returning) &&
        body.includes(t.maintenance) &&
        body.includes(t.approval),
    );
  } else if (path === "/faq.html") {
    for (const pair of t.faq)
      for (const line of pair) assert(body.includes(line));
  } else if (["/privacy", "/terms"].includes(path))
    assert(body.includes(text(json("legal.json")[path.slice(1)])));
}
const production = process.argv.includes("--live");
const snapshot = process.argv.includes("--snapshot");
assert(!(snapshot && production));
const enabled = records.services.filter((s) => s.available),
  paths = Object.keys(routes);
assert.equal(enabled.length, 23);
assert.equal(list.length, 24);
assert.equal(new Set(list.map((s) => s.url)).size, 24);
assert.deepEqual(
  list.filter((s) => !s.available).map((s) => s.id),
  ["sanitize"],
);
for (const [id, cents] of Object.entries({
  duct: 22000,
  dryer: 9900,
  chimney: 11900,
  "fresh-home": 27900,
  deodorize: 9900,
})) {
  assert.equal(list.find((s) => s.id === id).amountCents, cents);
}
assert.deepEqual(Object.keys(reference.local), paths);
assert.deepEqual(
  Object.keys(reference.public),
  paths.filter((p) => p !== "/before-after.html"),
);
for (const path of paths) {
  const page = render(path);
  verify(path, page);
  assert(page.includes(controls.intake.consent));
  const selected = [...page.matchAll(/<option value="([^"]+)">/g)].map(
    (m) => m[1],
  );
  assert.deepEqual(selected, ["other", ...enabled.map((s) => s.id)]);
  assert(!page.includes('data-estimate="sanitize"'));
  for (const s of enabled) {
    if ([s.url, "/services.html", "/pricing.html"].includes(path)) {
      const section = page
        .split('data-service="' + s.id + '"')[1]
        ?.split("data-service=")[0];
      assert(
        section &&
          text(section).includes(s.name) &&
          text(section).includes(s.price),
        path + " " + s.id,
      );
    }
  }
  if (path === "/faq.html" || path === "/pricing.html")
    assert(main(page).includes(t.discounts) && main(page).includes(t.warranty));
  if (path === "/air-duct-sanitizing.html")
    assert(!main(page).includes("$") && main(page).includes("unavailable"));
  if (!(snapshot || production) || !Object.hasOwn(reference.public, path))
    continue;
  let html;
  if (snapshot)
    html = file(
      "../../.local/website2/catalog/" + (path.slice(1) || "index.html"),
    );
  else {
    const response = await fetch("https://cleanburycleaning.com" + path, {
      redirect: "error",
      signal: AbortSignal.timeout(15000),
    });
    assert.equal(response.status, 200);
    html = await response.text();
  }
  assert.equal(
    signature(html),
    reference.public[path],
    "Review public drift " + path,
  );
  const service = records.services.find((s) => s.url === path);
  if (service)
    assert(
      main(html).includes(service.publicName || service.name) &&
        (!service.available || main(html).includes(service.livePriceLabel)),
      path,
    );
}
for (const [path, before, after] of [
  ["/", "$279", "$280"],
  ["/", "$220", "$99"],
  ["/pricing.html", "10%", "20%"],
  ["/services.html", "From $79", "From $89"],
  ["/air-duct-cleaning.html", "30-day", "90-day"],
  ["/", 'value="duct"', 'value="sanitize"'],
]) {
  const page = render(path);
  assert(page.includes(before));
  assert.throws(
    () => verify(path, page.replaceAll(before, after)),
    path + " mutation " + before,
  );
}
console.log(
  "Commercial checks passed",
  paths.length,
  "pages,",
  enabled.length,
  "offers, one hold.",
  production ? "32 live GETs" : snapshot ? "32 captures" : "Reviewed lock only",
);
