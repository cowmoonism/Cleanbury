import { discounts, type Line, usd } from "./finance.ts";
import type { InvoiceItem } from "./items.ts";

export const types = [
  "Service",
  "Product",
  "Material",
  "Other approved charge",
];
export const dollars = (n: number) => usd(n).replace(/[$,]/g, "");
export type InputLine = {
  item: string;
  version: string;
  priceRevision?: string;
  name: string;
  type: string;
  price: string;
  qty: string;
  description: string;
  tax: string;
  save: string;
  linePolicy: string;
};
export function newLine(type = "Service", item?: InvoiceItem): InputLine {
  return {
    priceRevision: item?.priceRevision || "",
    item: item?.id ?? "",
    version: item ? String(item.version) : "",
    name: item?.name ?? "",
    type: item?.type ?? type,
    price: item?.cents ? dollars(item.cents) : "",
    qty: "1",
    description: item?.description ?? "",
    tax: item?.tax ?? "",
    save: "",
    linePolicy: "",
  };
}
export type Options = {
  recentCustomerIds?: string[];
  customers: {
    id: string;
    name: string;
    contact: string;
    stamp: string;
    properties: {
      id: string;
      address: string;
      region: string;
      stamp: string;
    }[];
  }[];
  items: InvoiceItem[];
  recent: string[];
  frequent: string[];
  rules: { id: string; region: string; bps: number }[];
  job?: {
    customerStamp: string;
    propertyStamp: string;
    jobStamp: string;
    contact: string;
    serviceDays: {
      visit: string;
      scheduled: string;
      reported: string;
      services: string[];
    }[];
    name: string;
    address: string;
    region: string;
    reference: string;
    revision: number;
    lines: Line[];
    policy: string;
    discount: number;
  };
};

function requireValid(ok: unknown, msg: string): asserts ok {
  if (!ok) throw new Error(msg);
}
export function lineAmount(qty: string, unit: number) {
  requireValid(
    /^(0|[1-9]\d{0,2})(\.\d{1,3})?$/.test(qty),
    "Use a positive quantity with up to three decimal places.",
  );
  const [whole, frac = ""] = qty.split(".");
  const milli = BigInt(whole) * 1000n + BigInt(frac.padEnd(3, "0"));
  requireValid(
    milli > 0n && milli <= 999000n && Number.isSafeInteger(unit) && unit > 0,
    "Check the unit price and quantity (up to 999).",
  );
  const amount = (milli * BigInt(unit) + 500n) / 1000n;
  requireValid(
    amount > 0n && amount <= 999999999n,
    "Line total is outside the supported range.",
  );
  return Number(amount);
}

// Round cumulative allocations so that every displayed cent reconciles.
function allocate(weights: number[], total: number) {
  const sum = BigInt(weights.reduce((a, b) => a + b, 0));
  let basis = 0n,
    previous = 0n;
  return weights.map((w) => {
    basis += BigInt(w);
    const current = sum ? (basis * BigInt(total) + sum / 2n) / sum : 0n;
    const share = current - previous;
    previous = current;
    return Number(share);
  });
}

export function totalLines(
  lines: Line[],
  policy: string,
  fixed: number,
  bps: number | null,
  agreedDiscount?: number,
) {
  requireValid(
    lines.length > 0 && lines.length <= 60,
    "Include between 1 and 60 items.",
  );
  const subtotal = lines.reduce((n, l) => n + l.amount, 0);
  requireValid(
    Number.isSafeInteger(subtotal) && subtotal > 0 && subtotal <= 999999999,
    "Subtotal is outside the supported range.",
  );
  const selected = lines.filter((l) => l.linePolicy);
  requireValid(
    !selected.length || (!policy && selected.length === 1),
    "Apply one discount per document.",
  );
  const applied = policy || selected[0]?.linePolicy || "";
  const eligible = lines.map((l) =>
    l.type === "Service" &&
    l.kind === "STARTING" &&
    l.cents === l.unit &&
    (!selected.length || l.linePolicy)
      ? l.amount
      : 0,
  );
  const basis = eligible.reduce((a, b) => a + b, 0);
  if (applied && agreedDiscount === undefined) {
    requireValid(
      discounts.includes(applied) &&
        basis > 0 &&
        !lines.some((l) => l.code === "fresh-home") &&
        (selected.length ||
          lines.every((l, i) => l.type !== "Service" || eligible[i] > 0)),
      "Choose an eligible standard service. Packages, individual pricing and materials are excluded.",
    );
  }
  const discount =
    agreedDiscount ?? (applied ? Math.floor((basis + 5) / 10) : 0);
  requireValid(
    !fixed || (fixed === discount && !!applied),
    "The fixed amount must match the approved 10% discount.",
  );
  requireValid(
    Number.isInteger(discount) &&
      discount >= 0 &&
      discount < subtotal &&
      discount <= Math.floor((subtotal + 5) / 10) &&
      (!discount || basis > 0),
    "Check the approved discount.",
  );
  const shares = allocate(eligible, discount);
  const taxable = lines.map((l, i) => l.amount - shares[i]);
  const tax =
    bps === null
      ? 0
      : Number((BigInt(subtotal - discount) * BigInt(bps) + 5000n) / 10000n);
  const taxes = allocate(taxable, tax);
  const total = subtotal - discount + tax;
  requireValid(total > 0 && total <= 999999999, "Check the document total.");
  return {
    lines: lines.map((l, i) => ({
      ...l,
      lineDiscount: shares[i],
      lineTax: taxes[i],
    })),
    subtotal,
    discount,
    tax,
    total,
    bps,
    policy: applied,
    fixed,
    fees: 0,
    feeNote: "",
    currency: "USD",
  };
}
