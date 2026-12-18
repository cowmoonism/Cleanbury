import assert from "node:assert/strict";
import { website } from "../../src/cms/site-renderer.ts";
import { eligible, extraRoutes, pathFor } from "../../src/cms/website-head.ts";
import { offers } from "../../src/cms/offers.ts";
import { validRoute } from "../../assets/website-attribution.js";

export function publicProjection(site) {
  const slugs = Object.keys(site)
    .filter((k) => k.startsWith("SEO/"))
    .map((k) => k.slice(4))
    .concat(extraRoutes);
  assert.equal(slugs.length, 33);
  const titles = new Set(),
    descriptions = new Set();
  const rows = offers(site);
  assert.equal(rows.filter((s) => s.available).length, 23);
  let eligibleCount = 0;
  const fragments = {
    index: ["pricing", "services", "areas", "about", "faq", "projects"],
    services: ["offers", "air-duct", "dryer-vent", "chimney-fireplace", "hvac"],
    pricing: ["pricing"],
    "service-areas": ["areas"],
    about: ["about", "loyalty", "maintenance"],
    faq: ["faq", "discounts", "warranty"],
    "air-duct-cleaning": ["projects"],
    "dryer-vent-cleaning": ["projects"],
  };
  for (const slug of slugs) {
    const path = pathFor(slug);
    assert.ok(validRoute(slug === "index" ? "index.html" : path.slice(1)));
    const args = { site, slug, online: true, preview: false, legal: "" };
    const output = website({ ...args, index: true });
    const ids = [...output.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
    assert.equal(new Set(ids).size, ids.length, path);
    for (const id of fragments[slug] || [])
      assert.ok(ids.includes(id), path + "#" + id);
    assert.doesNotMatch(
      output,
      /EnviroCON|Preview request|Nothing will be sent|prototype|sample request|local demonstration|simulate=|localhost|127\.0\.0\.1|assets\/main\.js/i,
    );
    assert.ok(
      output.includes('href="https://cleanburycleaning.com' + path + '"'),
    );
    const allowed = eligible(site, slug);
    eligibleCount += Number(allowed);
    assert.ok(
      output.includes(
        'name="robots" content="' +
          (allowed ? "index,follow" : "noindex,nofollow") +
          '"',
      ),
    );
    assert.match(website({ ...args, index: false }), /noindex,nofollow/);
    titles.add(output.match(/<title>([^<]+)<\/title>/)[1]);
    descriptions.add(output.match(/name="description" content="([^"]+)"/)[1]);
    const graph = JSON.parse(
      output.match(/application\/ld\+json">([^<]+)<\/script>/)[1],
    )["@graph"];
    assert.ok(graph.some((x) => x["@type"] === "LocalBusiness"));
    assert.equal(
      graph.some((x) => x["@type"] === "Service"),
      rows.some((x) => x.slug === slug && x.available),
    );
    assert.equal(
      graph.some((x) => x["@type"] === "BreadcrumbList"),
      path !== "/",
    );
    assert.doesNotMatch(output, /value="sanitize"/);
    for (const tag of ["title", "description", "url", "image"])
      assert.ok(output.includes('property="og:' + tag + '"'));
  }
  assert.equal(eligibleCount, 30);
  assert.equal(titles.size, 33);
  assert.equal(descriptions.size, 33);
  console.log("PASS isolated public SEO projection, 33 routes, 30 eligible");
}
