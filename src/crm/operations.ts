import { discounts } from "./finance.ts";
import type { Data } from "./shared.ts";
import zips from "../cms/zips.json" with { type: "json" };

export const outcomes = [
  "Reached customer",
  "No answer",
  "Left voicemail",
  "Text sent",
  "Email sent",
  "Call back later",
  "Interested",
  "Declined service",
  "Not interested",
  "Wrong number",
];
export const personKeys =
  "firstName lastName phone email street unit city state zip";
export const specs = "sizeSqFt hvac dryer chimney access";
export const details = personKeys + " " + specs + " kind";
export const selectData = (b: Data, names: string): Data =>
  Object.fromEntries(names.split(" ").map((k) => [k, b[k] || ""]));
export function mask(s: string) {
  const digits = s.replace(/\D/g, "").replace(/^1/, "");
  return /^\d{10}$/.test(digits) && /^[+\d ().-]+$/.test(s)
    ? "(" +
        digits.slice(0, 3) +
        ") " +
        digits.slice(3, 6) +
        "-" +
        digits.slice(6)
    : s;
}
const postalState = new Map(
  Object.entries(zips).flatMap(([state, codes]) =>
    codes.map((code) => [code, state] as const),
  ),
);
export function postal(zip: string, state: string) {
  if (!/^\d{5}(-\d{4})?$/.test(zip)) return "Enter a five-digit ZIP or ZIP+4.";
  const code = zip.slice(0, 5);
  // This Census area intersects both states. A postal city is not a service boundary.
  if (code === "02861" && (state === "MA" || state === "RI"))
    return "Verify this border ZIP and the physical service state manually.";
  const known = postalState.get(code);
  const expected =
    known ||
    (code === "06390"
      ? "NY"
      : /^06/.test(code)
        ? "CT"
        : /^02[89]/.test(code)
          ? "RI"
          : /^0(1|2[0-7]|55)/.test(code)
            ? "MA"
            : "outside CT, MA and RI");
  return expected !== state
    ? "Check ZIP and state. This ZIP appears to be " + expected + "."
    : known
      ? ""
      : "Verify this ZIP manually with the customer.";
}
export type Offer = {
  code: string;
  name: string;
  cents: number | null;
  kind: string;
  revision: string;
};
export const dollars = (n: number) => "$" + (n / 100).toFixed(2);
export const approvalMethods = [
  "In person",
  "Phone",
  "Text message",
  "Email",
  "Signed estimate",
];
export const quoteFields =
  "approvalMethod overrides rates materials materialNote quantities";
export function money(value: string) {
  if (!/^[0-9]{1,7}(?:\.[0-9]{1,2})?$/.test(value)) return 0;
  const [whole, frac = ""] = value.split(".");
  return Number(whole) * 100 + Number(frac.padEnd(2, "0"));
}
export const restrictedWork = (value: string) =>
  /envirocon|sanitiz|sanitis|antimicrobial|disinfect/.test(
    value.toLowerCase().replace(/[^a-z]/g, ""),
  );
export function parseRates(raw: string): Data {
  try {
    const v = JSON.parse(raw || "{}");
    if (
      v &&
      Object.getPrototypeOf(v) === Object.prototype &&
      Object.values(v).every((x) => typeof x === "string")
    )
      return v;
  } catch {}
  return { invalid: "" };
}
export function preliminary(offers: Offer[], b: Data) {
  const codes = b.codes?.split(",").filter(Boolean) || [];
  const selected = codes.map((code) => offers.find((x) => x.code === code));
  const home = b.kind === "Residential";
  const duct =
    home &&
    /^[1-9]\d{0,3}$/.test(b.sizeSqFt) &&
    +b.sizeSqFt <= 1000 &&
    b.hvac === "1";
  const dryer = home && b.dryer === "Standard";
  const bundle = codes.includes("fresh-home");
  const hasDuct = codes.some((c) => ["duct", "residential-duct"].includes(c));
  const overrides = b.overrides?.split(",").filter(Boolean) || [];
  const quantities = parseRates(b.quantities);
  let error = "";
  if (
    !codes.length ||
    codes.length > 12 ||
    selected.some((x) => !x) ||
    new Set(codes).size !== codes.length ||
    codes.some((c) => ["sanitize", "other"].includes(c))
  )
    error = "Choose available services once.";
  else if (
    codes.includes("residential-duct") &&
    (!home || codes.includes("duct"))
  )
    error = "Use one duct cleaning service for a residential property.";
  else if (bundle && (hasDuct || codes.includes("dryer")))
    error =
      "Remove separate cleaning lines. The bundle already includes duct and dryer vent cleaning.";
  else if (bundle && (!duct || !dryer))
    error =
      "Bundle requires one standard residential HVAC system up to 1,000 sq ft and a standard dryer vent. Select individual services for a different scope.";
  else if (codes.includes("deodorize") && b.odor !== "yes")
    error = "Confirm permitted non-antimicrobial odor control only.";
  if (
    Object.entries(quantities).some(
      ([k, v]) =>
        !codes.includes(k) ||
        !/^[1-9]\d{0,2}$/.test(v) ||
        (k === "fresh-home" && v !== "1"),
    )
  )
    error ||= "Enter a quantity from 1 to 999. Packages are limited to one.";
  const lines = selected.flatMap((x) => {
    if (!x) return [];
    const standard =
      x.code === "fresh-home"
        ? x.kind === "FIXED" && x.cents === 27900
        : x.kind === "STARTING" &&
          (["duct", "residential-duct"].includes(x.code)
            ? duct
            : x.code === "dryer"
              ? dryer
              : x.code === "chimney"
                ? home && b.chimney === "One wood-burning"
                : x.code === "deodorize"
                  ? home && b.hvac === "1"
                  : x.code === "camera" && home && !!b.chimney);
    if (x.code === "fresh-home" && !standard)
      error = "Check the package revision.";
    const quantity = Number(quantities[x.code] || 1);
    return [
      {
        ...x,
        quantity,
        amount:
          standard && quantity === 1 && !overrides.includes(x.code)
            ? x.cents
            : null,
        agreed: 0,
      },
    ];
  });
  if (
    overrides.some(
      (code) => !lines.some((x) => x.code === code && x.kind === "STARTING"),
    )
  )
    error ||= "Only starting prices can be adjusted.";
  const individual = lines.filter((x) => x.amount === null);
  const manual = !!individual.length;
  const rates = parseRates(b.rates);
  if (
    Object.keys(rates).some((c) => !individual.some((l) => l.code === c)) ||
    (b.custom && individual.length !== 1)
  )
    error ||= "Review the individual lines.";
  for (const l of lines) {
    const value =
      l.amount ?? money(individual.length === 1 ? b.custom : rates[l.code]);
    if (!value || value < (l.cents ?? 0))
      error ||=
        "Enter the individual quote at or above any applicable starting price.";
    l.agreed = value * l.quantity;
  }
  const explanation = (b.explanation || "").trim();
  if (manual && (!explanation || explanation.length > 400))
    error ||= "Describe the work and explain the individual price.";
  const parts = lines.some((l) =>
    ["PLUS_PARTS", "PARTS_LABOR"].includes(l.kind),
  );
  const materials = money(b.materials);
  const materialNote = (b.materialNote || "").trim();
  if (
    (parts || b.materials || materialNote) &&
    (!materials || !materialNote || materialNote.length > 400)
  )
    error ||=
      "Describe the parts or materials and enter their cost separately.";
  if (restrictedWork(explanation + " " + materialNote))
    error ||= "Restricted treatments cannot be ordered.";
  const subtotal = lines.reduce((n, l) => n + (l.amount ?? 0), 0);
  const custom = individual.reduce((n, l) => n + l.agreed, 0);
  if (b.policy && (!discounts.includes(b.policy) || bundle || manual))
    error ||= "A discount requires eligible standard starting prices only.";
  const discount = b.policy ? Math.floor((subtotal + 5) / 10) : 0;
  const total = subtotal + custom + materials - discount;
  if (total <= 0 || total > 999999999) error ||= "Check the quote amount.";
  return {
    lines,
    subtotal,
    manual,
    custom,
    explanation: manual ? explanation : "",
    materials,
    materialNote,
    discount,
    policy: b.policy || "",
    total,
    error,
  };
}
export type Quote = ReturnType<typeof preliminary> & {
  scope: Data;
  previousJob?: string;
  approval?: string;
  approved?: {
    at: string;
    method: string;
    actor: string;
    actorName?: string;
    actorRole?: string;
  };
};
export type QuoteChange = {
  before: Quote;
  proposed: Quote;
  accepted?: Quote;
  decision: string;
  method: string;
  actor: string;
  actorName?: string;
  actorRole?: string;
  at: string;
  reason: string;
  extras: number;
  visitId: string;
};
// Split only independent additions. A shared labor quote, new materials,
// a replacement or a revised base price requires a separate scope review.
export function independentAdditions(
  before: Quote,
  proposal: ReturnType<typeof preliminary>,
) {
  if (
    proposal.error ||
    proposal.manual ||
    proposal.materials ||
    before.materials ||
    proposal.policy !== before.policy ||
    !before.lines.every((l) =>
      proposal.lines.some(
        (p) =>
          l.code === p.code &&
          l.revision === p.revision &&
          l.agreed === p.agreed &&
          (l.quantity || 1) === p.quantity,
      ),
    )
  )
    return [];
  return proposal.lines.filter(
    (l) => !before.lines.some((b) => b.code === l.code),
  );
}
export function partialPrice(
  offers: Offer[],
  data: Data,
  before: Quote,
  proposal: ReturnType<typeof preliminary>,
) {
  const additions = independentAdditions(before, proposal);
  const declined = data.declinedCodes?.split(",") || [];
  if (
    !declined.length ||
    declined.length >= additions.length ||
    new Set(declined).size !== declined.length ||
    !declined.every((code) => additions.some((l) => l.code === code))
  )
    return;
  const keep = proposal.lines.filter((l) => !declined.includes(l.code));
  const result = preliminary(offers, {
    ...data,
    codes: keep.map((l) => l.code).join(","),
    quantities: JSON.stringify(
      Object.fromEntries(keep.map((l) => [l.code, String(l.quantity)])),
    ),
  });
  if (!result.error) return result;
}
export function agreedItems(job: {
  items: { name: string; serviceCode: string }[];
  provisional: unknown;
}) {
  const q = job.provisional as Quote | null;
  return (
    q?.lines?.map((l) => ({
      name: l.quantity > 1 ? l.name + " × " + l.quantity : l.name,
      serviceCode: l.code,
    })) ?? job.items
  );
}
