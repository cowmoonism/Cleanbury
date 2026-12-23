import { check, fields } from "./mutations.ts";
import { discounts, type Scope, type Line } from "../../crm/finance.ts";
import type { Data } from "../../crm/shared.ts";

// Reserved for a future verified provider adapter. There is no live implementation.
export interface PaymentProvider {
  verifySettlement(
    signedEvent: Uint8Array,
    signature: string,
  ): Promise<{
    externalId: string;
    invoiceId: string;
    currency: "USD";
    cents: bigint;
  }>;
}
export function day(value: string) {
  check(
    /^\d{4}-\d\d-\d\d$/.test(value) &&
      Number.isFinite(Date.parse(value)) &&
      new Date(value).toISOString().startsWith(value),
    "Use a valid calendar date.",
  );
  return value;
}

// TD-052. Classification is separate from authorization. No pre-issue
// collection can be posted through the current invoice ledger.
export function paymentTiming(
  received: string,
  issued: string | null,
  now: string,
) {
  check(issued && day(issued) <= day(now), "Review the invoice issue date.");
  if (day(received) > now) return "future";
  return received >= issued ? "within-window" : "pre-issue";
}
export function safe(value = "", max = 500) {
  check(
    typeof value === "string" &&
      value.length <= max &&
      !/[\u0000-\u0008\u000b-\u001f]|(?:\d[ -]*){12}|\b(?:cvv|cvc|pin|password|iban|routing|token|card number|account number)\b/i.test(
        value,
      ),
    "Remove sensitive data, control characters or excessive text.",
  );
  return value.trim();
}
export function cents(value: string) {
  check(
    typeof value === "string" && /^(0|[1-9]\d{0,6})(\.\d{1,2})?$/.test(value),
    "Use positive USD amounts with up to two decimal places.",
  );
  const [whole, frac = ""] = value.split(".");
  const n = BigInt(whole) * 100n + BigInt(frac.padEnd(2, "0"));
  check(n > 0n);
  return n;
}
export function uniqueServices(codes: string[]) {
  check(
    codes.length === new Set(codes).size &&
      !(codes.includes("duct") && codes.includes("residential-duct")) &&
      !(
        codes.includes("fresh-home") &&
        codes.some((c) => ["dryer", "duct", "residential-duct"].includes(c))
      ),
    "Duplicate service or package component.",
  );
}
export function calculate(b: Data, options: Scope) {
  const input: Data[] = JSON.parse(b.lines);
  check(Array.isArray(input) && input.length > 0 && input.length <= 12);
  const policy = b.policy || "",
    rule = b.rule || "",
    fees = b.fees ? cents(b.fees) : 0n,
    feeNote = safe(b.feeNote, 120);
  check(!fees || feeNote, "Explain additional fees.");
  let subtotal = 0n;
  const lines: Line[] = input.map((x) => {
    check(
      x &&
        Object.getPrototypeOf(x) === Object.prototype &&
        Object.values(x).every((v) => typeof v === "string"),
    );
    fields(x, "code qty price description recommendation");
    const offer = options.offers.find((o) => o.code === x.code);
    check(offer && /^[1-9]\d{0,2}$/.test(x.qty), "Check service and quantity.");
    const recommendation = x.recommendation || "";
    check(
      recommendation
        ? !options.codes.includes(x.code) &&
            options.suggestions.some((s) => s.key === recommendation)
        : options.codes.includes(x.code),
      "Use job lines or a reviewed recommendation.",
    );
    const unit = x.price ? cents(x.price) : BigInt(offer.cents ?? 0),
      qty = BigInt(x.qty);
    check(
      unit > 0n && unit >= BigInt(offer.cents ?? 0),
      "Enter the agreed quote at or above the catalog minimum.",
    );
    if (offer.kind === "FIXED")
      check(
        unit === BigInt(offer.cents ?? 0) &&
          qty === 1n &&
          (!offer.code.includes("fresh-home") || unit === 27900n),
        "Package prices and quantities are fixed.",
      );
    const amount = unit * qty;
    subtotal += amount;
    check(subtotal <= 999999999n);
    return {
      ...offer,
      unit: Number(unit),
      qty: Number(qty),
      amount: Number(amount),
      description: safe(x.description, 1000),
      recommendation,
    };
  });
  uniqueServices(lines.map((l) => l.code));
  const refs = lines.map((l) => l.recommendation).filter(Boolean);
  check(new Set(refs).size === refs.length);
  check(
    !policy ||
      (discounts.includes(policy) &&
        lines.every((l) => l.kind === "STARTING" && l.unit === l.cents)),
    "One eligible 10% discount only. Exclude packages, parts and custom prices.",
  );
  const discount = policy ? (subtotal + 5n) / 10n : 0n;
  const rate = options.rules.find((r) => r.id === rule);
  check(!rule || rate);
  const tax = rate
    ? ((subtotal - discount + fees) * BigInt(rate.bps) + 5000n) / 10000n
    : 0n;
  const total = subtotal - discount + fees + tax;
  check(total <= 999999999n);
  return {
    lines,
    currency: "USD",
    fees: Number(fees),
    feeNote,
    subtotal: Number(subtotal),
    discount: Number(discount),
    policy,
    rule,
    bps: rate?.bps ?? null,
    tax: Number(tax),
    total: Number(total),
  };
}
