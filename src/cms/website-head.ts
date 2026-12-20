import { settings, expand, type Site } from "./model.ts";
import { pageSeo } from "./website2.ts";
import type { Offer } from "./offers.ts";
import { production } from "../server/origins.ts";
export function esc(s: string) {
  return s
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}
export const heroSizes =
  "(max-width:850px) 90vw, (max-width:1440px) 43vw, 612px";
export const heroSources = (side: string) =>
  [400, 720, 960].map((n) => `/assets/hero-${side}-${n}.webp ${n}w`).join(",");
export const extraRoutes = ["privacy", "terms", "before-after"];
export function pathFor(slug: string) {
  return slug === "index"
    ? "/"
    : ["privacy", "terms"].includes(slug)
      ? "/" + slug
      : "/" + slug + ".html";
}
export function eligible(site: Site, slug: string) {
  if (["privacy", "terms", "air-duct-sanitizing"].includes(slug)) return false;
  return slug === "before-after" || site["SEO/" + slug]?.indexing === "yes";
}
export function media(id: string, preview: boolean) {
  if (!/^[a-f0-9-]{36}$/i.test(id)) throw Error("Bad image reference");
  return (preview ? "/api/cms?image=" : "/api/images/") + id;
}
const options: Record<string, [string, string]> = {
  "/dryer-vent-cleaning.html": [
    "Dryer Vent Cleaning in CT, MA & RI",
    "Starting at {{dryer}} for a standard configuration. See what the inspection covers, how roof access affects pricing and when to consider deep cleaning.",
  ],
  "/chimney-cleaning.html": [
    "Chimney Cleaning in CT, MA & RI",
    "Starting at {{chimney}} for one standard wood-burning fireplace or stove with one flue. Compare sweeping, fireplace cleaning and separate inspections.",
  ],
  "/air-duct-cleaning.html": [
    "Air Duct Cleaning in CT, MA & RI",
    "Starting at {{duct}} for up to 1,000 sq. ft. and one HVAC system. See what’s included, exclusions and real duct photos.",
  ],
  "/fresh-home-bundle.html": [
    "Fresh Home Bundle – Air Duct & Dryer Vent Cleaning",
    "See the {{fresh-home}} Fresh Home Bundle scope, limits and {{savings}} savings for one HVAC system and one standard dryer vent in homes up to 1,000 sq. ft.",
  ],
  "/air-duct-sanitizing.html": [
    "Air Duct Sanitizing availability",
    "Air Duct Sanitizing is currently unavailable. Learn how it differs from Air Duct Deodorizing.",
  ],
  "/": [
    "Air Duct, Dryer Vent & Chimney Cleaning in CT, MA & RI",
    "See starting prices and real projects from Cleanbury. Every ZIP in Connecticut, Massachusetts and Rhode Island is covered with no travel fees.",
  ],
  "/pricing.html": [
    "Cleaning Prices & What’s Included",
    "Compare duct cleaning from {{duct}}, dryer vent cleaning from {{dryer}} and chimney cleaning from {{chimney}}. See package limits and eligible discounts.",
  ],
  "/services.html": [
    "Cleaning, Repair & Inspection Services",
    "Choose a service for your ducts, dryer vent, chimney or HVAC system. Compare related options, scope, costs and availability.",
  ],
  "/service-areas.html": [
    "Service Areas & ZIP Lookup | CT, MA & RI",
    "Check your ZIP code. Cleanbury serves every ZIP in Connecticut, Massachusetts and Rhode Island with no travel fees.",
  ],
  "/about.html": [
    "About Cleanbury in Glastonbury, CT",
    "Learn about our Connecticut roots, written estimates, project photos and how we handle additional work.",
  ],
  "/before-after.html": [
    "Duct & Dryer Vent Cleaning Before and After",
    "Compare Cleanbury projects. Inspect return ducts, main ductwork and dryer vents in close-up photos taken on the job.",
  ],
  "/faq.html": [
    "Cleaning FAQ, Discounts & Workmanship Warranty",
    "Read the 30-day warranty conditions, eligibility for the 10% discount and how Cleanbury handles changes to an estimate.",
  ],
  "/terms": [
    "Terms of Service",
    "Read how service requests, estimates, approval of additional work and concerns about service are handled.",
  ],
  "/privacy": [
    "Privacy Policy",
    "Read how Cleanbury processes, protects and retains service request information and how to request a correction.",
  ],
};
export function head(
  site: Site,
  slug: string,
  s: Offer | undefined,
  index: boolean,
  preload: boolean,
  preview: boolean,
  analytics = false,
) {
  const p = pathFor(slug),
    base = production.website,
    url = base + p,
    biz = site[settings];
  const seo = pageSeo(site, slug);
  const [name, desc] = options[p] || [s?.name, s?.summary];
  if (!name || !desc) throw Error("Missing page identity");
  const title = seo.title || name + (p === "/about.html" ? "" : " | Cleanbury");
  const description = seo.description || expand(site, desc);
  const image =
    base +
    (seo.ogImage ? media(seo.ogImage, preview) : "/assets/cleanbury.webp");
  const areaServed = ["Connecticut", "Massachusetts", "Rhode Island"].map(
    (name) => ({ "@type": "State", name }),
  );
  const provider = {
    "@type": "LocalBusiness",
    "@id": base + "/#business",
    name: biz.company,
    url: base + "/",
    image: base + "/assets/cleanbury.webp",
    telephone: biz.phone,
    address: biz.street + ", " + biz.city,
    areaServed,
  };
  const graph: object[] = [
    { "@type": "WebPage", name: title, description, url },
    provider,
  ];
  if (s?.available) {
    graph.push({
      "@type": "Service",
      name: s.name,
      provider: { "@id": provider["@id"] },
      url,
      description,
      areaServed,
    });
  }
  if (p !== "/") {
    graph.push({
      "@type": "BreadcrumbList",
      itemListElement: [
        ["Home", "/"],
        ...(s ? [["Services", "/services.html"]] : []),
        [s?.name || name, p],
      ].map(([name, path], i) => ({
        "@type": "ListItem",
        position: i + 1,
        name,
        item: base + path,
      })),
    });
  }
  const schema = JSON.stringify({
    "@context": "https://schema.org",
    "@graph": graph,
  })
    .replaceAll("<", "\\u003c")
    .replaceAll(">", "\\u003e")
    .replaceAll("&", "\\u0026");
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
 <title>${esc(title)}</title><meta name="description" content="${esc(description)}">
 <meta name="robots" content="${index && !preview && eligible(site, slug) ? "index,follow" : "noindex,nofollow"}">
 <link rel="canonical" href="${url}"><meta property="og:url" content="${url}"><meta property="og:type" content="website"><meta property="og:title" content="${esc(seo.ogTitle || title)}"><meta property="og:description" content="${esc(seo.ogDescription || description)}"><meta property="og:image" content="${esc(image)}">
 <link rel="icon" href="/assets/cleanbury-48.png"><link rel="stylesheet" href="/assets/website.css">${analytics ? '<link rel="stylesheet" href="/assets/choice.css">' : ""}
 ${preload ? `<link rel="preload" as="image" imagesrcset="${heroSources("after")}" imagesizes="${heroSizes}" fetchpriority="high">` : ""}
 <script type="application/ld+json">${schema}</script></head>`;
}
