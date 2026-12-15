export type Fields = Record<string, string>;
export type Site = Record<string, Fields>;
export type Revision = {
  id: string;
  item: string;
  version: number;
  base: number;
  state: string;
  summary: string;
  actor: string;
  createdAt: string;
  fields: Fields;
  restoredFrom?: string | null;
};
export const settings = "Business Settings/company";
export const promotion = "Promotions/discount";
export const mediaCategories = [
  "Brand assets",
  "Website images",
  "Service images",
  "Equipment photographs",
  "Team photographs",
  "Before and after",
];
export const keys = (site: Site, type: string) =>
  Object.keys(site)
    .filter((k) => k.startsWith(type + "/"))
    .sort((a, b) => Number(site[a].order || 0) - Number(site[b].order || 0));
export const visible = (r: Fields) => r.active === "yes";
export const fixed = [
  "page",
  "components",
  "timezone",
  "country",
  "established",
  "company",
  "kind",
  "currency",
  "effectiveFrom",
  "restrictions",
  "eligibility",
  "additional",
];
export const special = (key: string) =>
  key.startsWith("Pricing/")
    ? "price"
    : key === promotion
      ? "promotion"
      : key === settings
        ? "settings"
        : "content";
export function price(site: Site, code: string): bigint {
  const cents = site["Pricing/" + code]?.cents;
  if (!cents) throw Error("No amount");
  return BigInt(cents);
}
export function amounts(site: Site) {
  const combined = price(site, "duct") + price(site, "dryer");
  return { combined, savings: combined - price(site, "fresh-home") };
}
export function money(cents: bigint) {
  const v = cents.toString().padStart(3, "0");
  return "$" + v.slice(0, -2) + (v.endsWith("00") ? "" : "." + v.slice(-2));
}
export function expand(site: Site, value: string) {
  return value.replace(/\{\{([a-z-]+)\}\}/g, (_, code: string) =>
    money(
      code === "combined" || code === "savings"
        ? amounts(site)[code]
        : price(site, code),
    ),
  );
}
export function references(site: Site, id: string) {
  return Object.keys(site).filter(
    (k) => site[k].image === id || site[k].ogImage === id,
  );
}
