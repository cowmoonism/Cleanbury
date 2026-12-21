import { test } from "node:test";
import assert from "node:assert/strict";
import { requireClean, Blocked, scan } from "../../src/server/scan.ts";
import {
  calculate,
  cents,
  day,
  safe,
  uniqueServices,
} from "../../src/server/crm/money.ts";
import { status, usd, methods, type Scope } from "../../src/crm/finance.ts";
import { lineAmount, totalLines } from "../../src/crm/finance-lines.ts";
import {
  sampleNumber,
  reviewedRecipient,
  mockProvider,
  disabledTransport,
} from "../../src/server/crm/document-delivery.ts";
import { financeEnabled } from "../../src/server/release.ts";
import { pdfFilename } from "../../src/crm/finance.ts";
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
