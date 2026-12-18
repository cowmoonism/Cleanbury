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
const production = process.argv.includes("--live");
const snapshot = process.argv.includes("--snapshot");
assert(!(snapshot && production));
const enabled = list.filter((s) => s.available),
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
  assert.equal(
    signature(page),
    reference.local[path],
    "Review prototype drift " + path,
  );
  assert(page.includes(controls.intake.consent));
  const selected = [...page.matchAll(/<option value="([^"]+)">/g)].map(
    (m) => m[1],
  );
  assert.deepEqual(selected, [...enabled.map((s) => s.id), "other"]);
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
    if (path === s.url) {
      for (const k of [
        "summary",
        "conditions",
        "excluded",
        "included",
        "discounts",
      ])
        assert(main(page).includes(s[k]), s.id + " " + k);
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
  const service = list.find((s) => s.url === path);
  if (service)
    assert(
      main(html).includes(service.publicName || service.name) &&
        (!service.available || main(html).includes(service.livePriceLabel)),
      path,
    );
}
assert.notEqual(
  signature(render("/").replace("$279", "$280")),
  reference.local["/"],
);
console.log(
  "Commercial checks passed",
  paths.length,
  "pages,",
  enabled.length,
  "offers, one hold.",
  production ? "32 live GETs" : snapshot ? "32 captures" : "Reviewed lock only",
);
