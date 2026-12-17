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
  let error =
    !codes.length ||
    selected.some((x) => !x) ||
    new Set(codes).size !== codes.length
      ? "Choose available services once."
      : bundle &&
          (!duct || !dryer || codes.some((c) => ["duct", "dryer"].includes(c)))
        ? "Bundle requires one standard residential HVAC system up to 1,000 sq ft and a standard dryer vent. Remove separate cleaning lines."
        : codes.includes("deodorize") && b.odor !== "yes"
          ? "Confirm permitted non-antimicrobial odor control only."
          : "";
  const lines = selected.flatMap((x) => {
    if (!x) return [];
    const standard =
      x.code === "fresh-home"
        ? x.cents === 27900
        : x.kind === "STARTING" &&
          (x.code === "duct"
            ? duct
            : x.code === "dryer"
              ? dryer
              : x.code === "chimney"
                ? home && b.chimney === "One wood-burning"
                : x.code === "deodorize"
                  ? home && b.hvac === "1"
                  : x.code === "camera" && home && !!b.chimney);
    if (!standard && x.code === "fresh-home")
      error = "Check the package revision.";
    return [{ ...x, amount: standard ? x.cents : null }];
  });
  const manual = lines.some((l) => l.amount === null);
  const subtotal = lines.reduce((n, l) => n + (l.amount || 0), 0);
  const custom =
    manual && /^\d{1,7}(\.\d{1,2})?$/.test(b.custom)
      ? Math.round(+b.custom * 100)
      : 0;
  if (
    manual &&
    (!custom ||
      !b.explanation ||
      custom <
        lines.reduce(
          (n, l) =>
            n +
            (l.amount === null && ["PLUS_PARTS", "STARTING"].includes(l.kind)
              ? l.cents || 0
              : 0),
          0,
        ))
  )
    error ||=
      "Enter the individual quote for nonstandard lines, including parts, and explain it.";
  if (b.policy && (!discounts.includes(b.policy) || bundle || manual))
    error ||= "A discount requires eligible standard starting prices only.";
  const discount = b.policy ? Math.floor((subtotal + 5) / 10) : 0;
  const total = subtotal + custom - discount;
  if (total > 999999999) error = "Check the quote amount.";
  return {
    lines,
    subtotal,
    manual,
    custom,
    explanation: manual ? b.explanation : "",
    discount,
    policy: b.policy || "",
    total,
    error,
  };
}
