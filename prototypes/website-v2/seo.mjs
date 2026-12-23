// Offline head and crawl-policy rehearsal. No server imports this file.
import assert from "node:assert/strict";
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { render, meta, routes, list, t, compare } from "./site.mjs";
const items =
  `/|Choose a regional provider|air duct dryer vent and chimney cleaning|Cleanbury cleaning, home cleaning services for ducts and vents|Where can I compare the three standard cleaning services?
/services.html|Choose the right work|Cleanbury cleaning services|duct and chimney service options, help choosing a cleaning service|Which service should I choose if I only know the symptom?
/pricing.html|Compare prices and limits|Cleanbury cleaning prices|duct and vent cleaning cost, what affects a cleaning estimate|What makes a starting price different from a final quote?
/service-areas.html|Check coverage and travel fees|Cleanbury service areas|ZIP code coverage, travel fees CT MA RI|What if the ZIP lookup does not recognize my postal code?
/faq.html|Check eligibility and policies|Cleanbury discount eligibility|workmanship warranty terms, estimate changes|Can I combine the discount with a bundle?
/about.html|Verify the business and contact options|Cleanbury Glastonbury CT|Cleanbury contact hours, returning customer inquiries|How do I ask about maintenance reminders?
/before-after.html|Inspect project evidence|air duct cleaning before and after|return duct photos, dryer vent cleaning before and after|How do I inspect the entire pair without dragging?
/privacy|Review data handling|Cleanbury privacy policy|service request information, contact correction request|How can I request a correction?
/terms|Review service agreements|Cleanbury terms of service|estimate approval, service concerns|Does sending a request confirm an appointment?
/air-duct-cleaning.html|Check standard coverage and starting rate|air duct cleaning|air duct cleaning cost, supply and return vent cleaning
/residential-air-duct-cleaning.html|Plan a home-specific quote|residential air duct cleaning|duct cleaning over 1,000 sq ft, duct cleaning for two HVAC systems
/commercial-air-duct-cleaning.html|Scope business premises|commercial air duct cleaning|office duct cleaning estimate, tenant space ductwork
/air-duct-deodorizing.html|Assess lingering odor after cleaning|air duct deodorizing|odor in vents after cleaning, whole system deodorizing cost
/air-duct-repair.html|Assess existing duct damage|air duct repair|loose duct connection, damaged HVAC ductwork
/air-duct-sanitizing.html|Answer availability only, exclude from acquisition|Cleanbury air duct sanitizing availability|sanitizing versus deodorizing, treatment availability
/dryer-vent-cleaning.html|Evaluate standard lint removal|dryer vent cleaning|dryer takes two cycles, dryer vent cleaning cost
/dryer-vent-deep-cleaning.html|Compare beyond-standard scope|dryer vent deep cleaning|heavy dryer vent buildup, standard vs deep vent cleaning
/dryer-vent-repair.html|Assess a damaged exhaust run|dryer vent repair|dented dryer duct, loose dryer exhaust connection
/dryer-vent-installation.html|Plan an exhaust path|dryer vent installation|new dryer vent route, replacement dryer vent installation
/dryer-vent-bird-guard-installation.html|Check guard fit and parts|dryer vent bird guard installation|dryer outlet bird guard, bird guard parts cost
/fresh-home-bundle.html|Assess combined savings and limits|Fresh Home Bundle|air duct and dryer vent cleaning bundle, Cleanbury package savings
/chimney-cleaning.html|Price a single flue sweep|chimney cleaning|chimney sweep cost, wood burning chimney sweeping
/chimney-inspection.html|Plan a condition review|chimney inspection|chimney inspection after buying a home, chimney check vs sweep
/chimney-camera-inspection.html|Ask about an interior view|chimney camera inspection|video flue inspection, camera view vs visual chimney check
/fireplace-cleaning.html|Request fireplace-specific work|fireplace cleaning|fireplace soot cleaning, fireplace vs flue cleaning
/chimney-repair.html|Assess visible damage|chimney repair|cracked chimney estimate, damaged chimney assessment
/chimney-cap-replacement.html|Check the cost of a replacement cover|chimney cap replacement|missing chimney cap, chimney cap parts cost
/chimney-waterproofing.html|Discuss moisture protection|chimney waterproofing|chimney surface moisture, waterproofing quote
/hvac-cleaning.html|Identify equipment scope|HVAC cleaning|HVAC equipment cleaning, HVAC vs duct cleaning
/blower-motor-cleaning.html|Request work on a named motor|blower motor cleaning|HVAC blower motor buildup, blower motor cleaning estimate
/evaporator-coil-cleaning.html|Identify the indoor coil|evaporator coil cleaning|indoor AC coil cleaning, coil cleaning vs duct cleaning
/hvac-filter-replacement.html|Plan filter and labor costs|HVAC filter replacement|air filter replacement service, HVAC filter labor cost
/uv-light-installation.html|Check equipment compatibility|HVAC UV light installation|ultraviolet light for HVAC, HVAC UV compatibility`
    .split("\n")
    .map((x) => x.split("|"));

const file = (name) => new URL(name, import.meta.url);
const read = (name) => readFileSync(file(name), "utf8");
const paths = Object.keys(routes);
const site = "https://cleanburycleaning.com";
const gallery = "/before-after.html",
  restricted = "/air-duct-sanitizing.html";
const legal = ["/terms", "/privacy"];
const closed = "noindex,nofollow";
const business = site + "/#business";
const areaServed = ["Connecticut", "Massachusetts", "Rhode Island"].map(
  (name) => ({ "@type": "State", name }),
);
const excluded = new Set([restricted, ...legal]);
const serviceFor = (p) => list.find((s) => s.url === p);
const esc = (s) =>
  s
    .replaceAll("&", "&amp;")
    .replaceAll('"', "&quot;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
const decode = (s) =>
  s
    .replace(/<[^>]+>/g, "")
    .replaceAll("&amp;", "&")
    .replaceAll("&quot;", '"')
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .trim();
const matches = (html, re) =>
  Array.from(html.matchAll(re), (m) => decode(m[1]));
const liveRobots =
  "User-agent: *\nAllow: /\nDisallow: /api/\nDisallow: /admin\nSitemap: " +
  site +
  "/sitemap.xml\n";
const blockedRobots = "User-agent: *\nDisallow: /\n";
const renderings = new Map(paths.map((p) => [p, render(p)]));

function jsonLd(p) {
  const { canonical: url, title: name, desc: description } = meta(p);
  const s = serviceFor(p);
  const page = {
    "@context": "https://schema.org",
    "@type":
      p === "/about.html"
        ? "AboutPage"
        : ["/pricing.html", "/services.html", gallery].includes(p)
          ? "CollectionPage"
          : "WebPage",
    url,
    name,
    description,
    isPartOf: { "@type": "WebSite", url: site + "/", name: "Cleanbury" },
  };
  if (p === "/")
    page.mainEntity = {
      "@type": "LocalBusiness",
      "@id": business,
      name: t.company,
      url: site + "/",
      telephone: t.phone,
      address: t.address,
      image: site + "/assets/cleanbury.webp",
      areaServed,
    };
  if (s?.available) {
    page.mainEntity = {
      "@type": "Service",
      name: s.publicName || s.name,
      url,
      description,
      areaServed,
      provider: { "@id": business },
    };
    page.breadcrumb = {
      "@type": "BreadcrumbList",
      itemListElement: [
        ["Home", "/"],
        ["Services", "/services.html"],
        [page.mainEntity.name, p],
      ].map(([name, path], i) => ({
        "@type": "ListItem",
        name,
        item: site + path,
        position: i + 1,
      })),
    };
  }
  return JSON.stringify(page)
    .replaceAll("<", "\\u003c")
    .replaceAll("&", "\\u0026");
}

// The only optional addition to the original 32 public routes is the review gallery.
function build(index = false, includeGallery = false) {
  const pages = new Map(),
    locations = [];
  for (const [p, source] of renderings) {
    if (p === gallery && !includeGallery) continue;
    const enabled = index && !excluded.has(p);
    const { canonical, title, desc } = meta(p);
    const graph = enabled
      ? '<script type="application/ld+json">' + jsonLd(p) + "</script>"
      : "";
    const og = legal.includes(p)
      ? ""
      : Object.entries({
          url: canonical,
          title,
          description: desc,
          type: "website",
          image: site + "/assets/cleanbury.webp",
        })
          .map(
            ([key, value]) =>
              '<meta property="og:' + key + '" content="' + esc(value) + '">',
          )
          .join("");
    const html = source
      .replace(
        'name="robots" content="' + closed + '"',
        'name="robots" content="' + (enabled ? "index,follow" : closed) + '"',
      )
      .replace("</head>", () => og + graph + "</head>");
    pages.set(p, {
      html,
      headers: enabled ? {} : { "X-Robots-Tag": "noindex, nofollow" },
    });
    if (enabled) locations.push("<url><loc>" + canonical + "</loc></url>");
  }
  return {
    pages,
    robots: index ? liveRobots : blockedRobots,
    sitemap:
      '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
      locations.join("") +
      "</urlset>",
  };
}

function verifyRepository() {
  // Exercise the real robots handler with an empty inherited environment and synthetic launch settings.
  const hosted = "https://cleanbury-live-fixture.onrender.com";
  for (const [mode, index, expected] of [
    ["public", "yes", liveRobots],
    ["public", "no", blockedRobots],
    ["verify", "yes", blockedRobots],
  ]) {
    const origin = mode === "verify" ? hosted : site;
    const env = {
      APP_ENV: "production",
      RENDER: "true",
      LAUNCH_MODE: mode,
      RENDER_EXTERNAL_URL: hosted,
      WEBSITE_BASE_URL: origin,
      AUTH_BASE_URL: origin,
      CRM_BASE_URL: origin,
      PUBLIC_CONTENT_APPROVED: "yes",
      INDEX_PUBLIC: index,
    };
    const code =
      'import {GET} from "./src/app/robots.txt/route.ts";process.stdout.write(await GET().text())';
    assert.equal(
      execFileSync(process.execPath, ["--input-type=module", "-e", code], {
        cwd: file("../../"),
        env,
        encoding: "utf8",
      }),
      expected,
    );
  }
  const publicPage = read("../../src/pages/api/site/[file].ts");
  assert.match(
    publicPage,
    /site\["SEO\/air-duct-sanitizing"\]\.indexing = "no"/,
  );
  assert.match(publicPage, /site\[k\]\.indexing === "yes" && activePage/);
  for (const p of paths) {
    if (p === gallery) continue;
    const saved = read(
      "../../.local/website2/catalog/" +
        (p === "/" ? "index.html" : p.slice(1)),
    );
    assert.deepEqual(
      matches(saved, /<link rel="canonical" href="([^"]+)"/g),
      [site + p],
      p,
    );
    if (legal.includes(p)) continue;
    assert.deepEqual(
      matches(saved, /<meta name="robots" content="([^"]+)"/g),
      [p === restricted ? closed : "index,follow"],
      p,
    );
    const ld = JSON.parse(
      saved.match(/<script type="application\/ld\+json">(.+?)<\/script>/)[1],
    );
    const candidate = JSON.parse(jsonLd(p));
    if (p === "/") assert.deepEqual(candidate.mainEntity, ld.mainEntity);
    if (serviceFor(p)?.available) {
      assert.equal(ld.mainEntity.name, candidate.mainEntity.name);
      assert.equal(ld.mainEntity.provider["@id"], business);
      assert.deepEqual(ld.mainEntity.areaServed, areaServed);
    }
  }
  console.log(
    "Repository fixtures: 32 canonical URLs, 30 CMS directives, provider and service identity, three robots modes.",
  );
}

assert.deepEqual(
  items.map((row) => row[0]),
  paths,
);
assert.equal(paths.length, 33);
if (process.argv.includes("--repository")) {
  const rules = await (await import("../../next.config.ts")).default.headers();
  for (const p of legal)
    assert(
      rules
        .find((rule) => rule.source === p)
        ?.headers.some(
          (h) => h.key === "X-Robots-Tag" && h.value === "noindex, nofollow",
        ),
    );
  verifyRepository();
}
assert.match(
  read("serve.mjs"),
  /"X-Robots-Tag",\s*"noindex, nofollow, noarchive"/,
);
for (const html of [compare(), render("/", true)])
  assert(html.includes('content="' + closed + '"'));
const proposal = build(true, true),
  current = build(true),
  blocked = build();
for (const [model, count] of [
  [proposal, 30],
  [current, 29],
  [blocked, 0],
]) {
  const locations = matches(model.sitemap, /<loc>(.*?)<\/loc>/g);
  assert.equal(model.robots, count ? liveRobots : blockedRobots);
  assert.equal(locations.length, count);
  assert.equal(new Set(locations).size, count);
  for (const [p, { html, headers }] of model.pages) {
    const enabled = !!count && !excluded.has(p);
    assert.equal(
      html.split("</head>")[1],
      renderings.get(p).split("</head>")[1],
    );
    assert.equal(locations.includes(site + p), enabled);
    assert.equal(
      headers["X-Robots-Tag"],
      enabled ? undefined : "noindex, nofollow",
    );
    assert.deepEqual(matches(html, /<meta name="robots" content="(.*?)"/g), [
      enabled ? "index,follow" : closed,
    ]);
    assert.equal(
      matches(html, /<meta property="og:(.*?)"/g).length,
      legal.includes(p) ? 0 : 5,
    );
    const data = Array.from(
      html.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/g),
    );
    assert.equal(data.length, enabled ? 1 : 0);
    if (!enabled) continue;
    const page = JSON.parse(data[0][1]);
    assert.equal(page.url, site + p);
    assert.doesNotMatch(
      data[0][1],
      /aggregateRating|reviewRating|"offers"|"price"|"review"/i,
    );
    if (p === "/") {
      assert.equal(page.mainEntity["@type"], "LocalBusiness");
      for (const v of [
        t.company,
        t.phone,
        t.address,
        ...areaServed.map((a) => a.name),
      ])
        assert(decode(html.replaceAll("<br>", ", ")).includes(v), v);
    }
    if (serviceFor(p)) {
      assert.equal(page.mainEntity["@type"], "Service");
      assert.equal(page.mainEntity.provider["@id"], business);
      const trail = page.breadcrumb.itemListElement;
      assert.equal(trail.length, 3);
      const crumb = html.match(/<nav class="crumb".*?>(.*?)<\/nav>/)[1];
      assert.equal(decode(crumb), trail.map((x) => x.name).join(" / "));
      assert.deepEqual(
        [...matches(crumb, /href="([^"]+)"/g), p].map((path) => site + path),
        trail.map((x) => x.item),
      );
    }
  }
}
const result = [
  "# Cleanbury Website 2.0 search map · Revision 2",
  "",
  "[Search strategy and release rules](WEBSITE_V2_SEO_STRATEGY.md) · [Offline test and map generator](seo.mjs)",
  "",
  "All 33 prototype routes remain noindex. The candidate model assumes separate approval of the gallery and public indexing. The other 32 URLs preserve the existing paths. Query ideas describe US search intent. No traffic or ranking data is implied. The three states share the same routes.",
  "",
  "Headings and internal destinations come from the main content, excluding the shared menu, footer and dialogs. Query strings open a review state and do not identify additional canonical pages. The questions on service pages come from the rendered FAQ. Other questions are editorial prompts.",
  "",
];
const titles = new Set(),
  descs = new Set(),
  h1s = new Set(),
  edges = new Map();
let linksChecked = 0,
  images = 0,
  services = 0;
for (const [p, intent, primary, secondary, faq] of items) {
  const { title, desc, canonical } = meta(p),
    html = renderings.get(p),
    main = html.split("<main")[1].split("</main>")[0];
  const heads = (n) =>
    matches(main, new RegExp("<h" + n + "[^>]*>(.*?)</h" + n + ">", "gs"));
  const h1 = heads(1),
    h2 = heads(2),
    h3 = heads(3);
  assert.equal(h1.length, 1);
  assert.equal(html.match(/<h1\b/g)?.length, 1);
  assert.equal(canonical, site + p);
  assert.deepEqual(matches(html, /<title>(.*?)<\/title>/g), [title]);
  assert.deepEqual(matches(html, /name="description" content="(.*?)"/g), [
    desc,
  ]);
  assert.deepEqual(matches(html, /rel="canonical" href="(.*?)"/g), [canonical]);
  assert.deepEqual(matches(html, /name="robots" content="(.*?)"/g), [closed]);
  assert(!html.includes("application/ld+json"));
  let prev = 0;
  for (const [, level] of html.matchAll(/<h(\d)\b/g)) {
    assert(+level <= prev + 1, p);
    prev = +level;
  }
  for (const img of html.match(/<img [^>]*>/g) || []) {
    assert.match(img, /alt="[^"]+"/);
    assert.match(img, /width="\d+"/);
    assert.match(img, /height="\d+"/);
    images++;
  }
  for (const [, raw] of html.matchAll(
    /\s(?:src|srcset|imagesrcset)="([^"]+)"/g,
  )) {
    for (const entry of raw.split(",")) {
      const src = entry.trim().split(" ")[0];
      assert(
        existsSync(
          file((src.startsWith("/assets/") ? "../../" : "./") + src.slice(1)),
        ),
        src,
      );
    }
  }
  const outgoing = new Set();
  for (const link of matches(html, /<a [^>]*href="([^"]+)"/g)) {
    if (/^(tel|sms|mailto):/.test(link)) continue;
    const u = new URL(link, canonical);
    assert.equal(u.origin, site);
    assert(renderings.has(u.pathname), link);
    if (u.hash)
      assert(
        renderings.get(u.pathname).includes('id="' + u.hash.slice(1) + '"'),
        p + " " + link,
      );
    outgoing.add(u.pathname);
    linksChecked++;
  }
  edges.set(p, outgoing);
  const links = [...new Set(matches(main, /<a [^>]*href="([/#][^"]*)"/g))];
  if (serviceFor(p)?.available) {
    services++;
    const s = serviceFor(p);
    for (const text of [
      s.summary,
      s.description,
      s.included,
      s.excluded,
      s.conditions,
      s.compare,
      s.next,
      s.price,
    ])
      assert(text && decode(main).includes(text), p + " " + text);
    assert(main.includes('data-estimate="' + s.id + '"'));
  }
  const question = faq || matches(main, /<summary>(.*?)<\/summary>/gs)[0];
  assert(question.endsWith("?"));
  titles.add(title);
  descs.add(desc);
  h1s.add(h1[0]);
  const schema = excluded.has(p)
    ? "Noindex, excluded from sitemap, no JSON-LD"
    : p === "/"
      ? "WebPage with WebSite and LocalBusiness"
      : serviceFor(p)
        ? "WebPage with Service and BreadcrumbList"
        : JSON.parse(jsonLd(p))["@type"];
  result.push(
    "## " + h1[0],
    "",
    "**Canonical** [" + p + "](" + canonical + ")",
    "",
    "- **Search intent** " + intent,
    "- **Primary** " + primary,
    "- **Secondary** " + secondary,
    "- **Title** " + title,
    "- **Meta description** " + desc,
    "- **H1** " + h1[0],
    "- **H2** " +
      (h2.join(" → ") || "Gallery with individual project captions"),
    "- **H3** " + (h3.join(" → ") || "None"),
    "- **Internal links** " +
      (links.map((l) => "\x60" + l + "\x60").join(", ") ||
        "No contextual page links"),
    "- **Candidate** " + schema,
    "- **Question** " + question,
    "",
  );
}
assert.equal(titles.size, 33);
assert.equal(descs.size, 33);
assert.equal(h1s.size, 33);
assert.equal(services, 23);
for (const p of ["/pricing.html", "/services.html"])
  for (const s of list) assert.equal(edges.get(p).has(s.url), s.available);
assert.deepEqual(
  paths.filter((p) => p !== restricted && edges.get(p).has(restricted)),
  ["/air-duct-deodorizing.html"],
);
const reachable = new Set(["/"]);
for (const p of reachable) for (const link of edges.get(p)) reachable.add(link);
assert.equal(reachable.size, 33);
const map = "WEBSITE_V2_KEYWORD_MAP.md";
if (process.argv.includes("--write"))
  writeFileSync(file(map), result.join("\n"));
assert.equal(
  read(map).replaceAll("\r\n", "\n") === result.join("\n"),
  true,
  "Regenerate the map with --write",
);
console.log({
  uniqueTitles: titles.size,
  uniqueDescriptions: descs.size,
  uniqueH1s: h1s.size,
  linksChecked,
  images,
  services,
  localIndexable: 0,
  existingSitemap: 29,
  withGallery: 30,
});
