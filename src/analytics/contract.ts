// Finite vocabulary shared by the browser, container generator and tests.
export const groups = {
  air_duct: [
    "duct",
    "deodorize",
    "duct-repair",
    "residential-duct",
    "commercial-duct",
  ],
  dryer_vent: ["dryer", "dryer-install", "dryer-repair", "bird-guard", "deep"],
  hvac: ["hvac", "uv", "coil", "blower", "filter"],
  chimney: [
    "chimney",
    "chimney-repair",
    "cap",
    "waterproof",
    "camera",
    "inspection",
    "fireplace",
  ],
  bundle: ["fresh-home"],
  other: ["other"],
} as const;
export function service(code: unknown) {
  if (typeof code !== "string") return;
  for (const [category, codes] of Object.entries(groups)) {
    const match = codes.find((item) => item === code);
    if (match)
      return {
        service_code: match,
        service_category: category as keyof typeof groups,
      };
  }
}
const fields = {
  page_type: [
    "home",
    "service",
    "pricing",
    "services",
    "gallery",
    "areas",
    "about",
    "faq",
  ],
  placement: [
    "header",
    "footer",
    "mobile_bar",
    "hero",
    "catalog",
    "bundle",
    "contact",
    "gallery",
    "coverage",
    "service",
    "page",
    "direct",
  ],
  service_code: Object.values(groups).flat(),
  service_category: Object.keys(groups) as (keyof typeof groups)[],
  error_category: [
    "validation",
    "network",
    "server",
    "unavailable",
    "timeout",
    "configuration",
  ],
  coverage_result: [
    "covered",
    "manual_review",
    "invalid_format",
    "unavailable",
  ],
  bundle_code: ["fresh-home"],
  project_category: ["return_duct", "main_duct", "dryer_vent"],
} as const;
const contact = ["placement", "page_type", "service_code"] as const;
export const events = {
  page_view: ["page_type"],
  view_service: ["service_code", "service_category", "page_type"],
  view_pricing: ["page_type"],
  view_bundle: ["bundle_code", "placement"],
  click_call: contact,
  click_sms: contact,
  estimate_open: contact,
  estimate_start: contact,
  service_select: ["service_code"],
  generate_lead: [...contact, "service_category"],
  estimate_error: ["error_category"],
  zip_check: ["coverage_result"],
  gallery_open: ["page_type"],
  view_before_after: ["project_category"],
} as const;
type Name = keyof typeof events;
type Field = keyof typeof fields;
type Value<F extends Field> = (typeof fields)[F][number];
export type Place = Value<"placement">;
export type PageType = Value<"page_type">;
export type Issue = Value<"error_category">;
export type Coverage = Value<"coverage_result">;
export type ParametersFor<N extends Name> = {
  [F in (typeof events)[N][number]]:
    Value<F> | (F extends "service_code" ? undefined : never);
};
export function normalize<N extends Name>(name: N, values: ParametersFor<N>) {
  if (!Object.hasOwn(events, name)) return;
  const result: Record<string, string | undefined> = { event: name };
  for (const field of events[name]) {
    const value = (values as Partial<Record<Field, string>>)[field];
    if (
      value === undefined &&
      field === "service_code" &&
      (events[name] as readonly Field[]).includes("placement") &&
      name !== "generate_lead"
    ) {
      result[field] = undefined;
      continue;
    }
    if (
      typeof value !== "string" ||
      !(fields[field] as readonly string[]).includes(value)
    )
      return;
    result[field] = value;
  }
  return result;
}
