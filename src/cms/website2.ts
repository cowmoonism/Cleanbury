import initial from "../../generated/site/initial.json" with { type: "json" };
import copy from "./service-copy.json" with { type: "json" };
import { expand, keys, travelFAQ, type Fields, type Site } from "./model.ts";

// Server only. This comparison identifies unchanged template slots, never prices.
const imported: Site = initial;
const pages: Site = {
  index: {
    heading: "Air Duct, Dryer Vent & Chimney Cleaning",
    introduction:
      "Every ZIP in Connecticut, Massachusetts and Rhode Island. No travel fees.",
    benefit: "Upfront pricing & approval",
    servicesHeading: "Our cleaning services",
  },
  services: {
    heading: "Find the right service",
    introduction:
      "Choose the part of your home or building that needs attention. The service guide can help if you’re unsure.",
  },
  pricing: {
    heading: "Services & pricing",
    introduction:
      "Larger homes and additional HVAC systems need an individual estimate.",
  },
  faq: {
    heading: "Frequently asked questions",
    introduction: "",
  },
  "service-areas": {
    heading: "Service areas in CT, MA & RI",
    introduction: "",
    planning:
      "Based in Glastonbury, we serve communities from Hartford to Boston and Providence.",
  },
  about: {
    heading: "About Cleanbury",
    introduction: "Cleaner Homes. Safer Systems. Better Air.",
    story:
      "Cleanbury Professional Cleaning Services was founded in Glastonbury, Connecticut, in 2022. Our professional, courteous technicians explain the work and treat your property with care.",
    approval:
      "Written estimates are available upon request. Additional work and charges require your approval before work begins.",
    maintenance:
      "Ask about annual maintenance reminders when you discuss your next visit. How often each system needs service depends on its condition, how you use it and applicable maintenance recommendations.",
    returning: imported["Pages/about"]["Text 12"],
  },
  "before-after": {
    heading: "Before & after",
    introduction:
      "Drag the divider or use the arrow keys. Enlarge for uncropped views of the same section. Angles and lighting can vary.",
  },
};

const extra = ["before-after", "privacy", "terms"];
const estimate = "Get a Free Estimate";
const v2: Site = {};
function slots(item: string, values: Fields, prefix = "") {
  const row = (v2[item] ??= {});
  for (const [key, text] of Object.entries(values))
    row["V2 " + prefix + key] = text;
}
for (const [slug, values] of Object.entries(pages))
  if (slug !== "before-after") slots("Pages/" + slug, { ...values, estimate });
for (const slug of extra) {
  slots(
    "Pages/index",
    { ...pages[slug], estimate: "Get an Estimate" },
    slug + " ",
  );
  slots(
    "SEO/index",
    { title: "", description: "", ogTitle: "", ogDescription: "" },
    slug + " ",
  );
}
for (const [code, { faq, ...text }] of Object.entries(copy)) {
  if (code === "sanitize") continue;
  const item = "Services/" + code;
  slots(item, text);
  faq.forEach(([question, answer], i) =>
    slots(item, { question, answer }, "FAQ " + (i + 1) + " "),
  );
  slots("Pages/" + imported[item].page, { estimate });
}

// The server supplies this allowlist to Studio separately from immutable revisions.
export function website2Slots(): Site {
  return v2;
}

function edited(site: Site, item: string, field: string) {
  const value = site[item]?.[field];
  return value && value !== imported[item]?.[field] ? value : "";
}
function project(
  site: Site,
  item: string,
  defaults: Fields,
  prefix = "",
): Fields {
  return Object.fromEntries(
    Object.entries(defaults).map(([key, value]) => [
      key,
      expand(site, site[item]?.["V2 " + prefix + key] || value),
    ]),
  );
}

type Pair = [string, string];
export function serviceCopy(site: Site, code: string) {
  const item = "Services/" + code;
  const { faq, ...text } = copy[code as keyof typeof copy];
  if (code === "sanitize") return { ...text, faq: faq as Pair[] };
  const legacy = (field: string) => edited(site, item, field);
  const included = Object.keys(imported[item]).filter((k) =>
    k.startsWith("Included work"),
  );
  if (included.some(legacy))
    text.included = included.map((k) => site[item][k]).join(". ");
  text.summary = legacy("short description") || text.summary;
  text.description = legacy("description") || text.description;
  text.excluded = legacy("Conditions and exclusions") || text.excluded;
  return {
    ...text,
    ...project(site, item, text),
    faq: faq.map(([q, a], i): Pair => {
      const { question, answer } = project(
        site,
        item,
        { question: q, answer: a },
        "FAQ " + (i + 1) + " ",
      );
      return [question, answer];
    }),
  };
}

export function pageCopy(site: Site, slug: string): Fields {
  if (extra.includes(slug))
    return project(
      site,
      "Pages/index",
      { ...pages[slug], estimate: "Get an Estimate" },
      slug + " ",
    );
  const item = "Pages/" + slug;
  const legacy = (key: string) => edited(site, item, key);
  const values = {
    ...pages[slug],
    estimate: legacy("Call to action") || estimate,
  } as Fields;
  if (!Object.hasOwn(pages, slug)) {
    const service = keys(site, "Services").find(
      (key) => site[key].page === slug,
    );
    if (!service) throw Error("Unknown website page");
    return {
      heading: site[service].name,
      introduction: serviceCopy(site, service.slice(9)).summary,
      ...project(site, item, values),
    };
  }
  // Radius-era page text stays historical. Coverage policy is always statewide.
  if (slug !== "service-areas") {
    values.heading = legacy("Hero heading") || values.heading;
    values.introduction = legacy("Introduction") || values.introduction;
  }
  if (slug === "pricing" || slug === "faq")
    values.introduction = legacy("Text") || values.introduction;
  if (slug === "index")
    values.servicesHeading =
      legacy("Section heading") || values.servicesHeading;
  if (slug === "about") {
    const paragraph = (a: string, b: string, fallback: string) =>
      legacy(a) || legacy(b)
        ? [site[item][a], site[item][b]].join(" ")
        : fallback;
    values.story = paragraph("Text", "Text 2", values.story);
    values.approval = paragraph("Text 3", "Text 4", values.approval);
    values.maintenance = paragraph("Text 7", "Text 11", values.maintenance);
    values.returning = site[item]["Text 12"];
  }
  return project(site, item, values);
}

export function pageSeo(site: Site, slug: string): Fields {
  if (extra.includes(slug))
    return {
      ...project(
        site,
        "SEO/index",
        { title: "", description: "", ogTitle: "", ogDescription: "" },
        slug + " ",
      ),
      ogImage: "",
      indexing: "yes",
    };
  const item = "SEO/" + slug;
  const row = site[item];
  return {
    title: expand(site, edited(site, item, "title")),
    description: expand(site, edited(site, item, "description")),
    ogTitle: row.ogTitle,
    ogDescription: row.ogDescription,
    ogImage: row.ogImage,
    indexing: slug === "air-duct-sanitizing" ? "no" : row.indexing,
  };
}

function restricted(text: string) {
  return text.replaceAll(
    "Air Duct Sanitizing and Chimney Camera Inspection",
    "Chimney Camera Inspection",
  );
}
export function cmsTerms(site: Site) {
  const row = site["Pages/faq"];
  return {
    warranty: row["Text 3"] + " " + row["Text 4"],
    discounts: restricted(row["Text 5"] + " " + row["Text 6"]),
  };
}
export function cmsFaq(site: Site, slug: string): Pair[] {
  const refs = site["Pages/" + slug]?.faq?.split(",") ?? [];
  const rows = keys(site, "FAQ")
    .filter(
      (key) =>
        site[key].pages.split(",").includes(slug) ||
        refs.includes(key.slice(4)),
    )
    .map((key): Pair => [site[key].question, restricted(site[key].answer)]);
  if (slug === "faq") rows.push([travelFAQ.question, travelFAQ.answer]);
  return rows;
}
