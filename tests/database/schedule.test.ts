import test from "node:test";
import assert from "node:assert/strict";
import { instant, period, local, hours } from "../../src/crm/time.ts";
test("New York civil dates reject gaps and folds on any device", () => {
  assert.equal(instant("2026-03-08", "02:30"), null);
  assert.equal(instant("2026-11-01", "01:15"), null);
  assert.equal(instant("2026-02-29", "12:00"), null);
  for (const [date, h] of [
    ["2026-03-08", 23],
    ["2026-11-01", 25],
  ] as const) {
    const start = instant(date, "00:00")!;
    assert.equal(
      (+instant(period(date, "day").end, "00:00")! - +start) / 3600000,
      h,
    );
    assert.equal(local(start), date + " 00:00");
  }
  assert.deepEqual(period("2027-01-01", "week"), {
    start: "2026-12-28",
    end: "2027-01-04",
  });
  assert.deepEqual(period("2028-02-18", "month"), {
    start: "2028-02-01",
    end: "2028-03-01",
  });
});
test("effective days off, temporary hours and breaks", () => {
  const a = {
    kind: "WEEKLY",
    weekday: 1,
    start: 600,
    end: 720,
    day: "2026-01-01",
    id: "1",
  };
  const rules = [a, { ...a, kind: "OFF", day: "2026-01-12" }];
  assert.equal(hours(rules, "2026-01-05").shift, a);
  assert.equal(hours(rules, "2026-01-12").shift, undefined);
  rules.push(
    { ...a, kind: "EXTRA", day: "2026-01-12" },
    { ...a, kind: "BLOCK", day: "2026-01-12" },
  );
  assert.equal(hours(rules, "2026-01-12").shift?.kind, "EXTRA");
  assert.equal(hours(rules, "2026-01-12").blocks.length, 1);
});
