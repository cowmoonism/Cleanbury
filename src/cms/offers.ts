import initial from "../../generated/site/initial.json" with { type: "json" };
const navigation: Record<string, string[]> = {
  duct: ["residential-duct", "hvac", "fresh-home", "duct-repair"],
  "residential-duct": ["duct", "fresh-home", "commercial-duct"],
  "commercial-duct": ["duct", "hvac", "residential-duct"],
  deodorize: ["duct", "residential-duct"],
  "duct-repair": ["duct", "hvac"],
  sanitize: ["duct", "deodorize"],
  dryer: ["deep", "dryer-repair", "fresh-home"],
  deep: ["dryer", "dryer-repair"],
  "dryer-repair": ["dryer-install", "dryer"],
  "dryer-install": ["dryer-repair", "bird-guard"],
  "bird-guard": ["dryer", "dryer-repair"],
  "fresh-home": ["duct", "dryer"],
  chimney: ["inspection", "camera", "fireplace"],
  inspection: ["camera", "chimney", "chimney-repair"],
  camera: ["inspection", "chimney"],
  fireplace: ["chimney", "inspection"],
  "chimney-repair": ["inspection", "cap", "waterproof"],
  cap: ["chimney-repair", "waterproof", "chimney"],
  waterproof: ["cap", "chimney-repair", "inspection"],
  hvac: ["blower", "coil", "filter", "uv"],
  blower: ["hvac", "coil", "filter"],
  coil: ["hvac", "blower", "filter"],
  filter: ["hvac", "coil", "blower"],
  uv: ["hvac", "filter", "duct"],
};
import { keys, visible, money, price, type Site } from "./model.ts";
import { serviceCopy } from "./website2.ts";
import projects from "./projects.json" with { type: "json" };

// These groups are presentation only. Identity, availability, price and order
// come from the current published generation.
function group(code: string, category: string) {
  if (["hvac", "filter", "blower", "coil", "uv"].includes(code)) return "HVAC";
  if (category === "air") return "Air Duct";
  if (category === "dryer") return "Dryer Vent";
  if (category === "chimney") return "Chimney";
  if (category === "packages") return "Bundle";
  throw Error("Unknown public category");
}
function label(site: Site, code: string) {
  if (code === "sanitize") return "";
  if (code === "residential-duct") return "See standard air duct pricing";
  if (code === "commercial-duct") return "Custom quote";
  const row = site["Pricing/" + code];
  if (!row) return "Request a quote";
  if (row.currency !== "USD") throw Error("Unsupported currency");
  const value = () => money(price(site, code));
  switch (row.kind) {
    case "STARTING":
      if (code === "deodorize") return `From ${value()} for the entire system`;
      return (code === "camera" ? "From " : "Starting at ") + value();
    case "FIXED":
      return value();
    case "CONDITION_QUOTE":
      return "Based on condition";
    case "PLUS_PARTS":
      return "From " + value() + " + parts";
    case "PARTS_LABOR":
      return "Filter + labor";
    case "QUOTE":
      return "Custom quote";
    default:
      throw Error("Unknown price kind");
  }
}
export function offers(site: Site) {
  return keys(site, "Services").map((key) => {
    const row = site[key],
      id = key.slice(9);
    if (!/^[a-z0-9-]+$/.test(row.page)) throw Error("Invalid service page");
    return {
      ...serviceCopy(site, id),
      id,
      slug: row.page,
      url: "/" + row.page + ".html",
      name: row.name,
      category: group(id, row.category),
      available: id !== "sanitize" && visible(row),
      price: label(site, id),
      related:
        row.related === (initial as Site)[key].related
          ? navigation[id]
          : (row.related || "").split(",").filter(Boolean),
    };
  });
}
export type Offer = ReturnType<typeof offers>[number];
export function portfolio(site: Site, online: boolean) {
  if (online || !keys(site, "Projects").length) site = projects;
  return keys(site, "Projects")
    .filter((k) => Object.hasOwn(projects, k) && visible(site[k]))
    .map(
      (k) =>
        ({
          ...site[k],
          key: k.slice(9),
        }) as Record<string, string> & { key: string },
    );
}
export type Photo = ReturnType<typeof portfolio>[number];
