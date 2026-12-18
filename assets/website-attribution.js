// Shared by the public form and intake. Route identifiers never include
// origins, query strings, fragments or private routes.
const routes = new Set([
  "index.html",
  "about.html",
  "air-duct-cleaning.html",
  "air-duct-deodorizing.html",
  "air-duct-repair.html",
  "air-duct-sanitizing.html",
  "before-after.html",
  "blower-motor-cleaning.html",
  "chimney-camera-inspection.html",
  "chimney-cap-replacement.html",
  "chimney-cleaning.html",
  "chimney-inspection.html",
  "chimney-repair.html",
  "chimney-waterproofing.html",
  "commercial-air-duct-cleaning.html",
  "dryer-vent-bird-guard-installation.html",
  "dryer-vent-cleaning.html",
  "dryer-vent-deep-cleaning.html",
  "dryer-vent-installation.html",
  "dryer-vent-repair.html",
  "evaporator-coil-cleaning.html",
  "faq.html",
  "fireplace-cleaning.html",
  "fresh-home-bundle.html",
  "hvac-cleaning.html",
  "hvac-filter-replacement.html",
  "pricing.html",
  "privacy",
  "residential-air-duct-cleaning.html",
  "service-areas.html",
  "services.html",
  "terms",
  "uv-light-installation.html",
]);

export function validRoute(value) {
  return routes.has(value);
}

// Finite labels only. A character pattern alone would accept identifiers,
// personal names, telephone numbers and credentials as campaign information.
const topics = [
  "duct",
  "air-duct",
  "air-duct-cleaning",
  "dryer",
  "dryer-vent",
  "dryer-vent-cleaning",
  "chimney",
  "chimney-cleaning",
  "bundle",
  "fresh-home",
  "fresh-home-bundle",
  "cleaning",
  "maintenance",
];
const labels = {
  utmSource: [
    "google",
    "bing",
    "facebook",
    "instagram",
    "yelp",
    "nextdoor",
    "newsletter",
    "synthetic",
  ],
  utmMedium: [
    "cpc",
    "ppc",
    "paid",
    "paid-search",
    "organic",
    "social",
    "referral",
    "email",
    "display",
  ],
  utmCampaign: [
    ...topics,
    "brand",
    "search",
    "local",
    "spring",
    "summer",
    "fall",
    "winter",
    "spring-cleaning",
    "summer-cleaning",
    "fall-cleaning",
    "winter-cleaning",
  ],
  utmTerm: topics,
  utmContent: [
    "hero",
    "banner",
    "gallery",
    "pricing",
    "cta",
    "search",
    "text",
    "video",
    "image",
    "mobile",
    "desktop",
  ],
};

export function campaignValue(key, value) {
  if (Object.hasOwn(labels, key) && typeof value === "string") {
    const normalized = value.toLowerCase();
    if (labels[key].includes(normalized)) return normalized;
  }
}

export function campaignFields(query) {
  const fields = {};
  for (const key of Object.keys(labels)) {
    const values = query.getAll("utm_" + key.slice(3).toLowerCase());
    if (values.length !== 1) continue;
    const value = campaignValue(key, values[0]);
    if (value) fields[key] = value;
  }
  return fields;
}
