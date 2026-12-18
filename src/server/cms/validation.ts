import projects from "../../cms/projects.json" with { type: "json" };
import { website2Slots } from "../../cms/website2.ts";
import {
  amounts,
  fixed,
  keys,
  promotion,
  protectedCommercialField,
  settings,
  type Fields,
  type Site,
} from "../../cms/model.ts";

export class Rejected extends Error {
  constructor(
    message: string,
    public status = 400,
  ) {
    super(message);
  }
}
export function ensure(
  ok: unknown,
  message = "Invalid content. Check the required fields.",
  status = 400,
): asserts ok {
  if (!ok) throw new Rejected(message, status);
}
export function plain(v: unknown, max = 2000): asserts v is string {
  ensure(
    typeof v === "string" &&
      v.length <= max &&
      !/[<>\p{Cc}]/u.test(v.replaceAll("\n", "")) &&
      !/(?:javascript|data|vbscript):/i.test(v),
    "Use plain text without markup or executable links.",
  );
}
export const uuid = (id: string) =>
  /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(id);
function date(v: string) {
  return (
    !v ||
    (/^\d{4}-\d\d-\d\d$/.test(v) &&
      Number.isFinite(Date.parse(v)) &&
      new Date(v).toISOString().startsWith(v))
  );
}
export function validate(site: Site, item: string, fields: Fields) {
  const published = site[item];
  ensure(
    published && fields && typeof fields === "object" && !Array.isArray(fields),
  );
  const [type, code] = item.split("/");
  // Old approved revisions have no V2 keys. Only allow the exact optional
  // extensions for this item. Keep the original contract for all other fields.
  const slots = website2Slots()[item] || {};
  for (const [k, v] of Object.entries(fields)) {
    if (!k.startsWith("V2 ")) {
      ensure(Object.hasOwn(published, k));
      continue;
    }
    ensure(Object.hasOwn(slots, k), "Unknown website field.");
    plain(
      v,
      k.endsWith(" estimate")
        ? 60
        : / (?:heading|title|ogTitle)$/.test(k)
          ? 150
          : type === "SEO"
            ? 500
            : 1000,
    );
    if (v === "") continue;
    ensure(
      v.trim() &&
        !/[$£€]|\b(?:USD|dollars?)\b/i.test(v) &&
        JSON.stringify(v.match(/\{\{[a-z-]+\}\}/g)) ===
          JSON.stringify(slots[k].match(/\{\{[a-z-]+\}\}/g)) &&
        !/[{}]/.test(v.replace(/\{\{[a-z-]+\}\}/g, "")),
      "Use editorial text and retain all approved price tokens.",
    );
  }
  for (const [k, old] of Object.entries(published)) {
    if (k.startsWith("V2 ")) continue;
    const v = fields[k];
    plain(v);
    if (
      process.env.WEBSITE_V2 === "enabled" &&
      protectedCommercialField(item, k)
    )
      ensure(old === v, "The approved commercial terms are locked.", 403);
    ensure(
      !old ||
        v.trim() ||
        (type === "Projects" && k === "description") ||
        [
          "related",
          "pages",
          "starts",
          "ends",
          "profile",
          "social",
          "ogTitle",
          "ogDescription",
          "ogImage",
          "image",
          "imageAlt",
          "faq",
        ].includes(k),
      "Complete " + k + ".",
    );
    if (fixed.includes(k)) ensure(old === v, "This reference is fixed.");
    if (old !== v) {
      ensure(
        !v.includes("$") &&
          JSON.stringify(v.match(/\{\{.*?\}\}/g)) ===
            JSON.stringify(old.match(/\{\{.*?\}\}/g)) &&
          !/[{}]/.test(v.replace(/\{\{[a-z-]+\}\}/g, "")),
        "Keep the approved price references. Use Pricing for amounts.",
      );
    }
    if (["active", "featured", "indexing"].includes(k))
      ensure(["yes", "no"].includes(v));
    if (["image", "ogImage"].includes(k) && v)
      ensure(uuid(v), "Choose an approved image.");
    if (k === "order") ensure(/^[1-9]\d{0,3}$/.test(v));
    if (["related", "pages", "faq"].includes(k) && v) {
      const list = v.split(",");
      const prefix =
        k === "related" ? "Services/" : k === "faq" ? "FAQ/" : "Pages/";
      ensure(
        list.length <= 30 &&
          new Set(list).size === list.length &&
          list.every(
            (x) => Object.hasOwn(site, prefix + x) && prefix + x !== item,
          ),
        "Check related references.",
      );
    }
  }
  if (fields.image) ensure(fields.imageAlt.trim(), "Include alternative text.");
  if (type === "SEO") {
    ensure(
      fields.canonical === "/" + code + ".html",
      "Canonical must match this published page.",
    );
    ensure(
      fields.title.length <= 150 &&
        fields.description.length <= 500 &&
        fields.ogTitle.length <= 150 &&
        fields.ogDescription.length <= 500,
    );
  }
  if (type === "Services") {
    if (Object.keys(slots).some((k) => fields[k] !== published[k])) {
      ensure(
        ["active", "name", "category"].every((k) => fields[k] === published[k]),
        "Keep editorial changes separate from the catalog.",
      );
    }
    ensure(
      fields.name.length <= 120 &&
        ["air", "chimney", "dryer", "packages"].includes(fields.category),
    );
    ensure((fields.category === "packages") === (code === "fresh-home"));
    ensure(
      !keys(site, "Services").some(
        (k) =>
          k !== item &&
          site[k].name.toLowerCase() === fields.name.toLowerCase(),
      ),
    );
    if (["duct", "dryer", "fresh-home"].includes(code)) {
      const active = (c: string) =>
        (code === c ? fields : site["Services/" + c]).active === "yes";
      ensure(
        !active("fresh-home") || (active("duct") && active("dryer")),
        "Disable the bundle before retiring a component.",
      );
    }
  }
  if (type === "Pricing") {
    ensure(
      published.cents ? /^[1-9]\d{0,7}$/.test(fields.cents) : !fields.cents,
      "Use positive whole USD cents for priced offers. Quotes have no amount.",
    );
    ensure(
      amounts({ ...site, [item]: fields }).savings > 0n,
      "Savings must remain positive.",
    );
  }
  ensure(
    type !== "Service Areas",
    "Statewide coverage replaces legacy area limits.",
  );
  if (type === "Projects") {
    ensure(
      Object.hasOwn(projects, item) &&
        fields.service === projects[item as keyof typeof projects].service,
    );
    ensure(
      fields.name.trim() &&
        fields.name.length <= 70 &&
        fields.beforeAlt.trim() &&
        fields.afterAlt.trim() &&
        fields.beforeAlt.length <= 180 &&
        fields.afterAlt.length <= 180 &&
        fields.description.length <= 400,
    );
    ensure(
      ["Return duct", "Main duct", "Dryer vent"].includes(fields.category) &&
        (fields.category === "Dryer vent") === (fields.service === "dryer"),
    );
  }
  if (item === settings) {
    ensure(
      /^\(\d{3}\) \d{3}-\d{4}$/.test(fields.phone) &&
        /^[\w.+-]+@[\w.-]+\.[a-z]{2,}$/i.test(fields.email),
      "Check phone and email.",
    );
    for (const url of [fields.profile, fields.social])
      if (url)
        ensure(
          /^https:\/\/(?:www\.)?(?:facebook\.com|instagram\.com|linkedin\.com|g\.page)\/[a-z0-9_.-]+\/?$/i.test(
            url,
          ),
          "Use a direct approved profile URL.",
        );
  }
  if (item === promotion) {
    ensure(
      fields.name === "10% OFF" &&
        date(fields.starts) &&
        date(fields.ends) &&
        (!fields.starts || !fields.ends || fields.starts <= fields.ends),
      "Check approved discount and dates.",
    );
  }
}
