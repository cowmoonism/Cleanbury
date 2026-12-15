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
