import { test } from "node:test";
import assert from "node:assert/strict";
import { requireClean, Blocked, scan } from "../../src/server/scan.ts";
import {
  calculate,
  cents,
  day,
  paymentTiming,
  safe,
  uniqueServices,
} from "../../src/server/crm/money.ts";
import {
  critical,
  status,
  usd,
  methods,
  type Scope,
} from "../../src/crm/finance.ts";
import { lineAmount, totalLines } from "../../src/crm/finance-lines.ts";
import {
  sampleNumber,
  reviewedRecipient,
  mockProvider,
  disabledTransport,
} from "../../src/server/crm/document-delivery.ts";
import { financeEnabled } from "../../src/server/release.ts";
import { previewCollections } from "./historical-collections.ts";
import { jobReview } from "../../src/server/crm/quick-receipt.ts";
import { documentTemplate } from "../../src/server/crm/pdf-template.ts";
import type { DocumentView } from "../../src/crm/finance.ts";
import { confirmServiceDays } from "../../src/server/crm/finance-compose.ts";
import {
  receiptState,
  serviceLabel,
  type Payment,
  pdfFilename,
} from "../../src/crm/finance.ts";
test("Eastern series changes at local midnight, filenames contain only the public number", () => {
  const end = new Date("2027-01-01T04:59:59Z"),
    start = new Date("2027-01-01T05:00:00Z");
  assert.equal(sampleNumber("EST", 10000, end), "EST-2026-10000");
  assert.equal(
    pdfFilename(sampleNumber("INV", 1, start)),
    "Cleanbury-Invoice-2027-0001.pdf",
  );
  assert.equal(
    pdfFilename("RCT-ABCDEF123456"),
    "Cleanbury-Receipt-ABCDEF123456.pdf",
  );
  assert.throws(() => sampleNumber("RCT", 0, start));
  assert.throws(() => sampleNumber("BAD", 1, start));
});
test("only explicit local tests may enable finance, delivery never connects", async () => {
  const e = { APP_ENV: "test", CRM_RELEASE_PROFILE: "finance-test" };
  assert.ok(financeEnabled(e));
  for (const env of [
    { ...e, APP_ENV: "production" },
    { ...e, APP_ENV: "development" },
    { ...e, APP_ENV: "staging" },
    { ...e, TEST_OWNER_SCOPE: "yes" },
    { ...e, CRM_RELEASE_PROFILE: "finance" },
    { APP_ENV: "test" },
  ])
    assert.equal(financeEnabled(env), false);
  assert.equal(reviewedRecipient("555-0100"), "");
  const message = {
    intent: "test",
    document: "test",
    version: 1,
    recipient: reviewedRecipient("555-0100 · sample@example.invalid"),
  };
  assert.equal(message.recipient, "sample@example.invalid");
  assert.equal(await mockProvider(true).submit(message), "RETRY");
  await assert.rejects(disabledTransport.submit(message), /disabled/);
});
const scope: Scope = {
  codes: ["sample", "fresh-home"],
  reference: "fixture",
  offers: [
    {
      code: "sample",
      name: "Test",
      cents: 105,
      kind: "STARTING",
      effectiveFrom: "fixture",
    },
    {
      code: "fresh-home",
      name: "Bundle",
      cents: 27900,
      kind: "FIXED",
      effectiveFrom: "fixture",
    },
  ],
  region: "CT",
  rules: [{ id: "test", bps: 5000 }],
  suggestions: [],
};
test("Exact USD including ties, discount limits, synthetic rate and fees", () => {
  const lines = JSON.stringify([{ code: "sample", qty: "1" }]);
  const q = calculate(
    { lines, fees: "0.01", feeNote: "Test", policy: "Senior", rule: "test" },
    scope,
  );
  assert.deepEqual(
    [q.subtotal, q.discount, q.tax, q.total],
    [105, 11, 48, 143],
  );
  assert.equal(usd(q.total), "$1.43");
  assert.equal(methods.length, 7);
  for (const value of ["NaN", "0", "-10", "1.234", "1e2", "01", "10000000"])
    assert.throws(() => cents(value));
  assert.throws(() => calculate({ lines, rule: "foreign" }, scope));
  assert.throws(() => calculate({ lines, policy: "Other" }, scope));
  assert.throws(() => day("2027-02-29"));
  assert.throws(() => safe("CVV 000"));
  assert.throws(() => safe("0000 0000 0000 0000"));
  assert.throws(() => uniqueServices(["fresh-home", "dryer"]));
  for (const price of ["278.99", "280.00"])
    assert.throws(() =>
      calculate(
        { lines: JSON.stringify([{ code: "fresh-home", qty: "1", price }]) },
        scope,
      ),
    );
  const bundle = JSON.stringify([{ code: "fresh-home", qty: "1" }]);
  assert.equal(calculate({ lines: bundle }, scope).total, 27900);
  assert.throws(() => calculate({ lines: bundle, policy: "Senior" }, scope));
});
test("Due date is inclusive and fully paid beats overdue", () => {
  const d = {
    state: "ISSUED",
    kind: "INVOICE",
    paid: 3,
    total: 4,
    due: "2026-11-01",
  };
  assert.equal(status(d, d.due), "PARTIALLY PAID");
  assert.equal(status(d, "2026-11-02"), "OVERDUE");
  assert.equal(status({ ...d, paid: 4 }, "2026-11-02"), "PAID");
});

test("Quick receipts require step-up and standalone service dates are distinct from historical reports", () => {
  assert.ok(critical.includes("quickReceipt"));
  assert.ok(!critical.includes("receiptOptions"));
  assert.equal(
    serviceLabel({ saleDate: "2026-11-01" }),
    "Service date · 2026-11-01",
  );
  assert.match(serviceLabel({ serviceDate: "2026-11-01" }), /unconfirmed/);
});

test("Job receipts require closure even when a previous estimate already produced an invoice", () => {
  assert.equal(jobReview(null), "");
  assert.equal(jobReview("job", "COMPLETED"), "");
  for (const stage of [undefined, "CANCELLED", "IN_PROGRESS", "SCHEDULED"])
    assert.match(jobReview("job", stage), /close the job/);
});

test("TD-052 keeps the posting window and rejects impossible invoice timelines", () => {
  const now = "2026-12-22",
    prior = "2026-12-21";
  assert.equal(paymentTiming(prior, now, now), "pre-issue");
  assert.equal(paymentTiming(prior, prior, now), "within-window");
  assert.equal(paymentTiming(now, now, now), "within-window");
  assert.equal(paymentTiming("2026-12-23", now, now), "future");
  assert.throws(() => paymentTiming(now, null, now));
  assert.throws(() => paymentTiming(now, now, prior));
  assert.throws(() => paymentTiming("2026-02-29", now, now));
});

test("TD-052 isolated collection preview distinguishes receipts, deposits, closed periods and replay", () => {
  const env = { APP_ENV: "test", CRM_RELEASE_PROFILE: "finance-test" };
  const cash = {
    evidence: "TEST-CASH",
    received: "2026-12-21",
    method: "Cash",
    amount: "220.00",
  };
  const review = {
    service: "2026-12-21",
    invoiceIssued: "2026-12-22",
    balance: "220",
    recordedAt: new Date("2026-12-23T04:59:59Z"),
    observations: [cash],
    reconciledEvidence: new Set<string>(),
    openPeriods: new Set(["2026-12"]),
  };
  const run = (changes: Partial<typeof review>) =>
    previewCollections(env, { ...review, ...changes });
  const [historic] = run({});
  assert.equal(historic.status, "historical review");
  assert.equal(historic.received, cash.received);
  assert.equal(historic.amountCents, 22000n);
  assert.equal(historic.invoiceIssued, "2026-12-22");
  for (const value of [
    historic.accountingPeriod,
    historic.ledgerPosting,
    historic.receiptIssued,
    historic.correctionDate,
  ])
    assert.equal(value, null);
  const first = { ...cash, amount: "80" };
  const second = {
    ...cash,
    amount: "140",
    method: "Credit Card",
    received: "2026-12-22",
    evidence: "TEST-CARD",
  };
  const split = run({ observations: [first, second] });
  assert.deepEqual(
    split.map((r) => r.status),
    ["historical review", "invoice review"],
  );
  assert.equal(split[0].amountCents + split[1].amountCents, 22000n);
  assert.equal(run({ service: "2026-12-22" })[0].status, "deposit review");
  for (const received of ["2026-11-30", "2025-12-31"]) {
    const historical = {
      service: received,
      observations: [{ ...cash, received }],
    };
    assert.equal(run(historical)[0].status, "period review");
    assert.equal(
      run({
        ...historical,
        openPeriods: new Set(["2026-12", received.slice(0, 7)]),
      })[0].status,
      "historical review",
    );
  }
  assert.throws(
    () =>
      run({ observations: [first, { ...second, evidence: " test-cash " }] }),
    /duplicate/,
  );
  assert.throws(
    () => run({ reconciledEvidence: new Set(["TEST-CASH"]) }),
    /duplicate/,
  );
  assert.throws(() => run({ observations: [cash, second] }), /Over-allocation/);
  for (const patch of [
    { received: "2026-12-23" },
    { method: "chargeback" },
    { amount: "-1" },
  ])
    assert.throws(() => run({ observations: [{ ...cash, ...patch }] }));
  for (const override of [
    { APP_ENV: "production" },
    { CRM_RELEASE_PROFILE: "operations" },
    { TEST_OWNER_SCOPE: "yes" },
  ])
    assert.throws(
      () => previewCollections({ ...env, ...override }, review),
      /Finance Test only/,
    );
});
test("Fractional quantities use exact positive decimal input, half up once and bounded totals", () => {
  assert.equal(lineAmount("1.005", 100), 101);
  assert.equal(lineAmount("0.125", 12), 2);
  assert.equal(lineAmount("999", 100), 99900);
  for (const n of [
    "-1",
    "1.0001",
    "0",
    "999.001",
    "0.000",
    "1e3",
    "2.",
    "00.1",
  ])
    assert.throws(() => lineAmount(n, 100));
  assert.throws(() => lineAmount("999", 999999999));
  assert.throws(() => lineAmount("0.001", 1));
  assert.throws(() => lineAmount("1", 1.5));
});
test("Allocate discount to eligible services and synthetic tax after discount, with exact cent reconciliation", () => {
  const service = {
    code: "test",
    name: "Synthetic service",
    qty: 1,
    unit: 105,
    cents: 105,
    amount: 105,
    kind: "STARTING",
    type: "Service",
    effectiveFrom: "",
    description: "",
    recommendation: "",
  };
  const material = { ...service, code: "parts", type: "Material" };
  const lines = [service, { ...service, code: "second" }, material];
  const result = totalLines(lines, "Senior", 21, 5000);
  assert.deepEqual(
    [result.subtotal, result.discount, result.tax, result.total],
    [315, 21, 147, 441],
  );
  assert.deepEqual(
    result.lines.map((l) => l.lineDiscount),
    [11, 10, 0],
  );
  assert.equal(
    result.lines.reduce((sum, l) => sum + l.lineTax, 0),
    147,
  );
  assert.equal(totalLines([service], "", 0, null).bps, null);
  assert.equal(totalLines([service], "", 0, 0).bps, 0);
  assert.equal(
    totalLines([{ ...service, linePolicy: "Senior" }, material], "", 0, null)
      .discount,
    11,
  );
  assert.throws(() => totalLines(lines, "Senior", 22, null));
  assert.throws(() => totalLines(lines, "Senior", 316, null));
  assert.throws(() =>
    totalLines([{ ...service, linePolicy: "Senior" }], "Military", 0, null),
  );
  assert.throws(() => totalLines([material], "Senior", 0, null));
  assert.throws(() =>
    totalLines([{ ...service, amount: 999999999 }], "", 0, 1),
  );
  assert.throws(() =>
    totalLines([{ ...service, code: "fresh-home" }], "Veteran", 0, null),
  );
});
test("Quarantine denies stale, missing, infected, unknown, malformed and oversized inputs", async () => {
  const v = "ClamAV 1.4.7/12345/Sun Dec 13 06:26:32 2026";
  const now = Date.parse("2026-12-14T00:00:00Z");
  requireClean(v, "stream: OK", now);
  for (const result of ["", "stream: Test FOUND", "stream: ERROR", "bad: OK"])
    assert.throws(() => requireClean(v, result, now), Blocked);
  assert.throws(() => requireClean("", "stream: OK", now), Blocked);
  assert.throws(
    () => requireClean(v, "stream: OK", now + 7 * 86400000),
    Blocked,
  );
  await assert.rejects(scan(new Uint8Array(6 * 1024 * 1024 + 1)), Blocked);
});

const payment = (
  id: string,
  amount: number,
  totalPaid: number,
  original: string | null = null,
  kind = original ? "REFUND" : "PAYMENT",
): Payment => ({
  id,
  amount,
  kind,
  totalPaid,
  original,
  number: "RCT-" + id,
  day: "2026-12-21",
  method: "Cash",
  reference: "PRIVATE",
  actor: "PRIVATE",
  note: "PRIVATE",
  at: "2026-12-21T15:00:00Z",
});
test("An earlier payment refund explains a later historical receipt, including repayments and void", () => {
  const a = payment("1", 4900, 4900),
    b = payment("2", 5000, 9900);
  const payments = [a, b, payment("3", 2500, 7400, a.id)];
  const d = { state: "ISSUED", total: 9900, paid: 7400, payments };
  const r = receiptState(d, b);
  assert.equal(r.paid, 9900);
  assert.equal(r.net, 5000);
  assert.equal(r.balance, 2500);
  assert.equal(r.status, "PAYMENT RECEIVED");
  assert.match(r.changes[0], /Refund \$25.00 · against RCT-1/);
  assert.equal(receiptState(d, a).status, "PARTIALLY REFUNDED");
  payments.push(payment("4", 2400, 5000, a.id), payment("5", 5000, 0, b.id));
  d.paid = 0;
  for (const p of [a, b]) {
    const state = receiptState(d, p);
    assert.equal(state.net, 0);
    assert.equal(state.status, "REFUNDED IN FULL");
    assert.equal(state.balance, 9900);
    assert.equal(state.refunded, p.amount);
  }
  const voided = receiptState({ ...d, state: "VOID" }, b);
  assert.equal(voided.balance, 0);
  assert.match(voided.changes.at(-1)!, /voided separately/);
  payments.push(payment("6", 2500, 2500));
  d.paid = 2500;
  assert.equal(receiptState(d, b).balance, 7400);
  payments.push(payment("7", 7400, 9900));
  d.paid = 9900;
  const repaid = receiptState(d, b);
  assert.equal(repaid.balance, 0);
  assert.equal(repaid.paid, 9900);
  assert.equal(repaid.status, "REFUNDED IN FULL");
  assert.doesNotMatch(JSON.stringify(repaid), /PRIVATE/);
});
test("A partial refund followed by a reversal explains both adjustments", () => {
  const a = payment("1", 10000, 10000);
  const d = {
    paid: 0,
    total: 10000,
    state: "ISSUED",
    payments: [
      a,
      payment("2", 1000, 9000, a.id),
      payment("3", 9000, 0, a.id, "REVERSAL"),
    ],
  };
  const r = receiptState(d, a);
  assert.equal(r.status, "REVERSED");
  assert.equal(r.refunded, 1000);
  assert.equal(r.reversed, 9000);
  assert.equal(r.net, 0);
  assert.equal(r.changes.length, 2);
  assert.throws(() => receiptState(d, d.payments[1]));
});

test("SAMPLE reprint keeps original dates, later balance and customer-visible details separate", () => {
  const cash = { ...payment("cash", 8000, 8000), at: "2026-12-23T04:59:59Z" };
  const card = {
    ...payment("card", 14000, 22000),
    method: "Credit Card",
    day: "2026-12-22",
    at: "2026-12-23T05:00:00Z",
  };
  const doc: DocumentView = {
    id: "PRIVATE",
    jobId: "PRIVATE",
    propertyId: null,
    customerId: "PRIVATE",
    version: 4,
    ownerOnly: true,
    number: "INV-2026-0001",
    kind: "INVOICE",
    issued: "2026-12-21",
    due: "2026-12-22",
    created: "2026-12-21T15:00:00Z",
    payments: [cash, card],
    total: 22000,
    paid: 22000,
    state: "ISSUED",
    status: "PAID",
    snapshot: {
      billing: "Sample",
      address: "Sample",
      contact: "00000000-0000-0000-0000-000000000000@example.invalid",
      name: "Test & Guest",
      job: "PRIVATE",
      currency: "USD",
      subtotal: 22000,
      total: 22000,
      discount: 0,
      policy: "",
      fees: 0,
      feeNote: "",
      tax: 0,
      rule: "",
      bps: null,
      terms: "Sample only",
      notes: "",
      saleDate: "2026-12-20",
      lines: [],
    },
    deliveries: [],
    entries: [],
    source: null,
    derived: null,
  };
  const { html } = documentTemplate(doc, "", cash.id);
  for (const value of [
    "SAMPLE",
    "Receipt date 2026-12-22",
    "Payment date</small><b>2026-12-21",
    "Partial payment",
    "$80.00",
    "$140.00",
    "Current invoice balance $0.00",
    "Test &amp; Guest",
    "Not configured",
    "Service date · 2026-12-20",
  ])
    assert.ok(html.includes(value), value);
  assert.doesNotMatch(html, /PRIVATE|@example.invalid/);
  assert.throws(() => documentTemplate(doc, "", "unknown"));
  assert.match(documentTemplate(doc, "").html, /Invoice date 2026-12-21/);
});
test("Service dates stay explicit across DST, separate visits, late reports and historical gaps", () => {
  const visits = [
    {
      visit: "a",
      scheduled: "2026-03-08",
      reported: "2026-03-07",
      services: ["duct"],
    },
    { visit: "b", scheduled: "2026-11-01", reported: "", services: ["dryer"] },
  ];
  const dates = JSON.stringify(["2026-03-07", "2026-11-01"]);
  const now = "2026-12-22";
  assert.throws(() => confirmServiceDays(visits, dates, "", now));
  for (const raw of [
    "[]",
    "bad",
    JSON.stringify(["2026-02-31", "2026-11-01"]),
    JSON.stringify(["2026-03-08", "2027-11-01"]),
  ])
    assert.throws(() => confirmServiceDays(visits, raw, "evidence", now));
  const days = confirmServiceDays(
    visits,
    dates,
    "Owner verified both visits",
    now,
  );
  assert.equal(days[1].reported, "");
  assert.equal(days[1].date, "2026-11-01");
  assert.equal(
    serviceLabel({ serviceDays: days }),
    "Service dates · 2026-03-07, 2026-11-01",
  );
  assert.match(serviceLabel({ serviceDate: "2026-12-21" }), /unconfirmed/);
  const corrected = confirmServiceDays(
    visits,
    JSON.stringify(["2026-03-08", "2026-11-01"]),
    "corrected",
    now,
  );
  assert.equal(corrected[0].reported, "2026-03-07");
  assert.equal(corrected[0].date, "2026-03-08");
});
