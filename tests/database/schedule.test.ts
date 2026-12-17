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

import { postal } from "../../src/crm/operations.ts";
test("service ZIP guidance preserves border and non-ZCTA review", () => {
  for (const [zip, state] of [
    ["06033", "CT"],
    ["01001", "MA"],
    ["02903", "RI"],
    ["02108-1234", "MA"],
    ["02891", "RI"],
    ["06379", "CT"],
  ])
    assert.equal(postal(zip, state), "");
  for (const state of ["RI", "MA"])
    assert.match(postal("02861", state), /^Verify/);
  assert.match(postal("05501", "MA"), /^Verify/);
  assert.match(postal("06390", "CT"), /^Check/);
  assert.match(postal("06033", "MA"), /^Check/);
  assert.match(postal("6033", "CT"), /^Enter/);
});

import { complete } from "../../src/server/crm/site.ts";
test("site completeness accepts town variants and units without relaxing service state", () => {
  const site = {
    street: "1 Example Lane",
    unit: "Apt 3",
    city: "Glastonbury",
    state: "CT",
    zip: "06033",
  };
  for (const [city, state, zip] of [
    ["Glastonbury", "CT", "06033"],
    ["Agawam", "MA", "01001"],
    ["Providence", "RI", "02903"],
    ["Storrs", "CT", "06268"],
    ["Storrs Mansfield", "CT", "06268"],
  ]) {
    assert.ok(complete({ ...site, city, state, zip }));
  }
  assert.ok(complete({ ...site, unit: null }));
  for (const k of ["street", "city", "state", "zip"])
    assert.equal(complete({ ...site, [k]: "" }), false);
  assert.equal(complete({ ...site, state: "NY" }), false);
});
