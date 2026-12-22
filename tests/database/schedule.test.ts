import test from "node:test";
import assert from "node:assert/strict";
import { instant, period, local, hours } from "../../src/crm/time.ts";
import { reminderChange, reviewDecisions } from "../../src/crm/reminders.ts";
test("Conversion keeps each open promise unless the entire reviewed set is current", () => {
  const rows = [
    { id: "first", version: 4 },
    { id: "second", version: 2 },
  ];
  const defaults = rows.map((c) => ({ ...c, mode: "Keep" }));
  assert.deepEqual(reviewDecisions(undefined, rows), defaults);
  const next = [
    { ...rows[1], mode: "Complete" },
    { ...rows[0], mode: "Reschedule", day: "2028-06-06", time: "10:00" },
  ];
  assert.deepEqual(reviewDecisions(JSON.stringify(next), rows), next);
  for (const list of [
    [],
    [next[1], next[1]],
    [next[1], { ...next[0], version: 1 }],
    [next[1], { ...next[0], id: "other" }],
    [next[1], { ...next[0], mode: "Snooze" }],
    [next[1], { ...next[0], actor: "fake" }],
  ])
    assert.equal(reviewDecisions(JSON.stringify(list), rows), null);
  assert.equal(reviewDecisions("bad", rows), null);
});
test("Reminder dates reject DST gaps, folds, invalid and past times while snoozing uses elapsed time", () => {
  const now = Date.parse("2026-02-01T14:00Z");
  const due = new Date("2026-03-08T06:55Z");
  for (const [day, time] of [
    ["2026-03-08", "02:30"],
    ["2026-11-01", "01:15"],
    ["2026-02-29", "12:00"],
    ["2026-02-01", "09:00"],
  ])
    assert.equal(reminderChange("Reschedule", due, day, time, now), null);
  assert.deepEqual(reminderChange("Keep", due, "", "", now), {});
  assert.deepEqual(reminderChange("Cancel", due, "", "", now), {
    state: "Cancelled",
  });
  assert.deepEqual(reminderChange("Complete", due, "", "", now), {
    state: "Completed",
  });
  assert.deepEqual(reminderChange("Snooze", due, "", "", now), {
    state: "Snoozed",
    due: new Date("2026-03-08T07:10Z"),
  });
  assert.deepEqual(
    reminderChange("Reschedule", due, "2026-12-22", "11:00", now),
    { state: "Open", due: new Date("2026-12-22T16:00Z") },
  );
});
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

import { postal, preliminary } from "../../src/crm/operations.ts";
import { openings } from "../../src/server/crm/availability.ts";
import { visitStamp } from "../../src/server/crm/schedule.ts";
test("direct booking proposes common shifts around days off, travel, breaks and occupied windows", () => {
  const day = "2027-01-03";
  const shift = {
    id: "9",
    day: "2027-01-01",
    kind: "WEEKLY",
    weekday: 1,
    start: 540,
    end: 1080,
  };
  const absence = {
    ...shift,
    day: "2027-01-04",
    kind: "BLOCK",
    start: 660,
    end: 720,
  };
  const request = {
    day,
    time: "08:00",
    duration: "60",
    before: "10",
    after: "10",
  };
  const now = new Date("2027-01-02T12:00Z");
  const busy = [{ day: "2027-01-04", start: 570, end: 610 }];
  const team = [[shift], [{ ...shift, start: 555 }, absence]];
  const result = openings(request, team, busy, now);
  assert.equal(result.off, true);
  assert.deepEqual(result.suggestions[0], {
    day: "2027-01-04",
    time: "12:10",
    end: "13:10",
  });
  assert.equal(
    openings({ ...request, day: "2027-01-04", time: "11:00" }, team, busy, now)
      .blocked,
    true,
  );
  assert.equal(
    openings({ ...request, day: "2027-01-04", time: "09:45" }, team, busy, now)
      .overlap,
    true,
  );
  assert.equal(openings(request, [[]], busy, now).suggestions.length, 0);
  assert.throws(() => openings({ ...request, duration: "0" }, team, busy, now));
});
test("suggestions skip ambiguous and nonexistent times on both Eastern transitions", () => {
  for (const [day, time, first] of [
    ["2027-03-14", "01:30", "03:00"],
    ["2027-11-07", "01:00", "02:00"],
  ]) {
    const shift = {
      id: "7",
      day,
      kind: "EXTRA",
      weekday: 0,
      start: 60,
      end: 330,
    };
    const openingsForDay = openings(
      { day, time, duration: "60", before: "0", after: "0" },
      [[shift]],
      [],
      new Date("2027-01-02T12:00Z"),
    );
    assert.equal(openingsForDay.suggestions[0].time, first);
  }
});
test("schedule reviews bind to active visit versions, independently of row order", () => {
  const a = { id: "a", version: 1 },
    b = { id: "b", version: 7 };
  const job = { property: { addressVersion: 1 }, provisional: { revision: 1 } };
  assert.equal(visitStamp([a, b], job), visitStamp([b, a], job));
  assert.notEqual(visitStamp([a, b], job), visitStamp([a], job));
  assert.notEqual(
    visitStamp([a], job),
    visitStamp([{ ...a, version: 2 }], job),
  );
  assert.notEqual(
    visitStamp([], job),
    visitStamp([], { ...job, property: { addressVersion: 2 } }),
  );
  assert.notEqual(
    visitStamp([], job),
    visitStamp([], { ...job, provisional: { revision: 2 } }),
  );
});
test("multiple units require an individual quote per unit, preserve floors and forbid stacking a bundle", () => {
  const catalog = [
    {
      code: "dryer",
      kind: "STARTING",
      cents: 9900,
      revision: "A",
      name: "Synthetic dryer",
    },
    {
      code: "fresh-home",
      kind: "FIXED",
      cents: 27900,
      revision: "A",
      name: "Synthetic bundle",
    },
  ];
  const data = {
    codes: "dryer",
    dryer: "Standard",
    kind: "Residential",
    quantities: JSON.stringify({ dryer: "2" }),
    custom: "120.25",
    explanation: "Two synthetic vents",
  };
  const price = preliminary(catalog, data);
  assert.equal(price.error, "");
  assert.equal(price.total, 24050);
  assert.equal(price.lines[0].quantity, 2);
  for (const custom of ["", "-10", "98", "99.999"])
    assert.ok(preliminary(catalog, { ...data, custom }).error);
  for (const dryer of ["0", "1.5", "1000", "bad"])
    assert.ok(
      preliminary(catalog, { ...data, quantities: JSON.stringify({ dryer }) })
        .error,
    );
  assert.ok(
    preliminary(catalog, {
      ...data,
      codes: "fresh-home",
      hvac: "1",
      sizeSqFt: "700",
      quantities: JSON.stringify({ "fresh-home": "2" }),
    }).error,
  );
});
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
