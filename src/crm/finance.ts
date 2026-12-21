export const methods = [
  "Cash",
  "Check",
  "Credit Card",
  "Debit Card",
  "ACH",
  "Zelle",
  "Other",
];
export const discounts = ["New customer", "Senior", "Military", "Veteran"];
export function contactLabel(contact: string) {
  return contact.replace(
    /\b[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}@example\.invalid\b/gi,
    "Test email",
  );
}
export const critical = [
  "approve",
  "sent",
  "accept",
  "decline",
  "convert",
  "issue",
  "issuePay",
  "void",
  "correct",
  "pay",
  "refund",
  "reverse",
  "tax",
  "cancel",
];
export function access(role: string) {
  return ["OWNER", "ACCOUNTANT", "MANAGER"].includes(role);
}
export function pdfFilename(number: string) {
  const label = number
    .replace(/^INV-/, "Invoice-")
    .replace(/^RCT-/, "Receipt-")
    .replace(/^EST-/, "Estimate-");
  return "Cleanbury-" + label + ".pdf";
}
export function usd(value: number | string | bigint): string {
  const n = BigInt(value);
  if (n < 0n) return "-" + usd(-n);
  return (
    "$" +
    (n / 100n).toLocaleString("en-US") +
    "." +
    (n % 100n).toString().padStart(2, "0")
  );
}
export type Offer = {
  code: string;
  name: string;
  kind: string;
  cents: number | null;
  effectiveFrom: string;
};
export type Scope = {
  reference: string;
  codes: string[];
  offers: Offer[];
  suggestions: { key: string; service: string }[];
  region: string;
  rules: { id: string; bps: number }[];
};
export type Line = Offer & {
  unit: number;
  qty: number;
  amount: number;
  description: string;
  recommendation: string;
  item?: string;
  version?: number;
  type?: string;
  tax?: string;
  lineDiscount?: number;
  lineTax?: number;
  linePolicy?: string;
};
export type Snapshot = {
  serviceDate?: string;
  reviewRequired?: boolean;
  company?: {
    name: string;
    address: string;
    phone: string;
    email: string;
    website: string;
    instructions: string;
    thanks: string;
  };
  region?: string;
  fixed?: number;
  revision?: number;
  lines: Line[];
  name: string;
  contact: string;
  address: string;
  billing: string;
  job: string;
  currency: string;
  subtotal: number;
  discount: number;
  policy: string;
  fees: number;
  feeNote: string;
  tax: number;
  rule: string;
  bps: number | null;
  total: number;
  terms: string;
  notes: string;
};
export type Payment = {
  totalPaid?: number | null;
  id: string;
  number: string;
  day: string;
  method: string;
  kind: string;
  amount: number;
  reference: string;
  actor: string;
  original: string | null;
  note: string;
  at: string;
};
export function refundable(payments: Payment[], payment: Payment) {
  return (
    payment.amount -
    payments.reduce(
      (sum, p) => (p.original === payment.id ? sum + p.amount : sum),
      0,
    )
  );
}
export type DocumentView = {
  id: string;
  number: string;
  kind: string;
  jobId: string | null;
  ownerOnly: boolean;
  propertyId: string | null;
  deliveries: {
    requestKey: string;
    attempts: { attempt: number; state: string; at: string }[];
    document: string;
    attempt: number;
    version: number;
    actor: string;
    at: string;
  }[];
  customerId: string;
  state: string;
  status: string;
  created: string;
  due: string;
  issued: string | null;
  version: number;
  total: number;
  paid: number;
  snapshot: Snapshot;
  payments: Payment[];
  source: { id: string; number: string } | null;
  derived: { id: string; number: string } | null;
  entries: {
    transaction?: Pick<Payment, "number" | "amount" | "method" | "kind">;
    actor: string;
    operation: string;
    reason: string;
    at: string;
    version: number;
    snapshot: { snapshot: Snapshot; state: string; paid: number; due: string };
  }[];
};
// Payment timestamps come from the application and event timestamps from
// PostgreSQL. Match the two ordered ledgers only when the whole chain reconciles.
export function transactionHistory({
  payments,
  entries,
}: Pick<DocumentView, "payments" | "entries">) {
  const kinds: Record<string, string> = {
    pay: "PAYMENT",
    refund: "REFUND",
    reverse: "REVERSAL",
  };
  const matches = new Map<number, Payment>();
  let index = 0;
  for (let i = entries.length - 1; i >= 0; i--) {
    const e = entries[i],
      previous = entries[i + 1];
    const delta = e.snapshot.paid - (previous?.snapshot.paid ?? 0);
    const kind = kinds[e.operation];
    if (e.version !== entries.length - i || (!kind && delta !== 0)) return;
    if (!kind) continue;
    const p = payments[index];
    if (
      !p ||
      p.actor !== e.actor ||
      p.kind !== kind ||
      p.amount !== (kind === "PAYMENT" ? delta : -delta) ||
      p.totalPaid !== e.snapshot.paid ||
      (index > 0 && !(new Date(p.at) > new Date(payments[index - 1].at)))
    )
      return;
    matches.set(e.version, p);
    index++;
  }
  return index === payments.length ? matches : undefined;
}
export type Row = {
  parent: string;
  due: string;
  issued: string | null;
  paid: number;
  actor: string | null;
  receipt: string | null;
  id: string;
  number: string;
  name: string;
  job: string;
  status: string;
  day: string;
  amount: number;
  balance: number | null;
  method: string | null;
  paymentState: string | null;
  address: string;
};
export type Report = {
  jobAction?: { estimate: boolean; accepted?: string; invoice?: string };
  rows: Row[];
  metrics: Record<string, string>;
  today: string;
  more: boolean;
  partial?: string;
  services?: { name: string; amount: string }[];
  byMethod?: { name: string; amount: string }[];
};
export function status(
  d: { state: string; kind: string; total: number; paid: number; due: string },
  today: string,
) {
  if (
    d.kind === "ESTIMATE" &&
    ["DRAFT", "PENDING", "APPROVED", "SENT"].includes(d.state) &&
    d.due < today
  )
    return "EXPIRED";
  if (d.state !== "ISSUED") return d.state;
  return d.total === d.paid
    ? "PAID"
    : d.due < today
      ? "OVERDUE"
      : d.paid
        ? "PARTIALLY PAID"
        : "ISSUED";
}
