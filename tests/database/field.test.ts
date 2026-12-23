import {
  checkPendingDate,
  completionEvidence,
  technicianScope,
} from "../../src/server/crm/completion.ts";
import type { Tx } from "../../src/server/staff/runtime.ts";
import { portal } from "../../src/server/crm/portal.ts";
import type { Board } from "../../src/crm/field.ts";
import test from "node:test";
import assert from "node:assert/strict";
import {
  emptyReport,
  unfinishedCodes,
  outstandingTasks,
  type Template,
} from "../../src/crm/field.ts";
import {
  sameChecklist,
  validateItems,
  validateReport,
} from "../../src/server/crm/checklist.ts";
import { openStages, nextStages, today, add } from "../../src/crm/time.ts";
import {
  partialPrice,
  preliminary,
  independentAdditions,
} from "../../src/crm/operations.ts";

test("RC2 rejects contradictory starts, preserves original evidence and requires an assigned Owner correction", async () => {
  const visit = {
    id: "synthetic",
    stage: "IN_PROGRESS",
    start: new Date("2026-01-09T16:00:00Z"),
    end: new Date("2026-01-09T17:00:00Z"),
    arrived: null,
  };
  const transition = {
    at: new Date("2026-01-10T16:00:00Z"),
    stage: "IN_PROGRESS",
    payload: { from: "CONFIRMED" },
  };
  const log = [transition];
  const tx = { fieldEntry: { findMany: async () => log } } as unknown as Tx;
  const report = { ...emptyReport([]), serviceDate: "2026-01-09" };
  const override = {
    dateCorrection: "yes",
    correctionReason: "Recorded start after leaving the site.",
  };
  const invalid: Record<string, string>[] = [
    {},
    { early: "yes" },
    { dateCorrection: "yes" },
    { correctionReason: "Reason" },
    { ...override, correctionReason: "  " },
    { ...override, correctionReason: "\u200b\u200e" },
    { ...override, correctionReason: "\u3164" },
    { ...override, correctionReason: "x".repeat(501) },
  ];
  for (const b of invalid)
    await assert.rejects(
      completionEvidence(tx, visit, report, b, "OWNER"),
      /precedes/,
    );
  await assert.rejects(
    completionEvidence(
      tx,
      visit,
      report,
      { ...override, correctionReason: "card number" },
      "OWNER",
    ),
    /payment details/,
  );
  for (const role of ["TECHNICIAN", "DISPATCHER"])
    await assert.rejects(
      completionEvidence(tx, visit, report, override, role),
      /contact the office/,
    );
  const saved = await completionEvidence(tx, visit, report, override, "OWNER");
  assert.equal(saved.actualStart, null);
  assert.equal(saved.actualFinish, null);
  assert.equal(saved.startRecordedAt, "2026-01-10T16:00:00.000Z");
  assert.equal(saved.early, false);
  assert.deepEqual(saved.dateCorrection, {
    reason: override.correctionReason,
    serviceDate: "2026-01-09",
  });
  await assert.rejects(checkPendingDate(tx, visit, { report }), /correction/);
  await checkPendingDate(tx, visit, { report, operator: true, ...saved });
  await assert.rejects(
    checkPendingDate(tx, visit, {
      report,
      operator: true,
      dateCorrection: { serviceDate: report.serviceDate, reason: "\u200b" },
    }),
    /correction/,
  );
  await assert.rejects(
    checkPendingDate(tx, visit, { report, operator: false, ...saved }),
    /correction/,
  );
  log.length = 0;
  await assert.rejects(
    completionEvidence(
      tx,
      { ...visit, stage: "ARRIVED", arrived: transition.at },
      report,
      {},
      "OWNER",
    ),
    /precedes/,
  );
  log.push({ ...transition, stage: "ARRIVED" });
  await assert.rejects(
    completionEvidence(tx, visit, report, {}, "TECHNICIAN"),
    /precedes/,
  );
  log.length = 0;
  const historical = await completionEvidence(
    tx,
    { ...visit, stage: "CONFIRMED" },
    report,
    {},
    "OWNER",
  );
  assert.deepEqual(historical.skipped, ["EN_ROUTE", "ARRIVED", "IN_PROGRESS"]);
  assert.equal(historical.arrivalRecordedAt, null);
  assert.equal(historical.actualStart, null);
  await assert.rejects(
    completionEvidence(tx, visit, report, override, "OWNER"),
    /No time correction/,
  );
  await assert.rejects(
    completionEvidence(
      tx,
      visit,
      { ...report, serviceDate: add(today(), 1) },
      override,
      "OWNER",
    ),
    /Eastern date/,
  );
});

test("ET service days allow late and multi-day reports across midnight, calendar changes, DST gaps and folds", async () => {
  for (const [at, day] of [
    ["2024-03-01T04:59:00Z", "2024-02-29"],
    ["2025-03-09T07:00:00Z", "2025-03-09"],
    ["2025-11-02T05:30:00Z", "2025-11-02"],
    ["2025-11-02T06:30:00Z", "2025-11-02"],
    ["2026-01-01T04:59:00Z", "2025-12-31"],
    ["2026-01-01T05:00:00Z", "2026-01-01"],
  ]) {
    const start = new Date(at);
    const v = {
      id: "synthetic",
      start,
      end: new Date(+start + 30 * 60000),
      arrived: null,
      stage: "IN_PROGRESS",
    };
    const tx = {
      fieldEntry: {
        findMany: async () => [
          { stage: "IN_PROGRESS", at: start, payload: { from: "ARRIVED" } },
          {
            stage: "IN_PROGRESS",
            at: new Date(+start + 86400000),
            payload: { from: "PAUSED" },
          },
        ],
      },
    } as unknown as Tx;
    const record = (serviceDate: string) =>
      completionEvidence(
        tx,
        v,
        { ...emptyReport([]), serviceDate },
        { early: "yes" },
        "TECHNICIAN",
      );
    await assert.rejects(record(add(day, -1)), /precedes/);
    for (const serviceDate of [day, add(day, 1), add(day, 3)]) {
      const saved = await record(serviceDate);
      assert.equal(saved.actualStart, start.toISOString());
      assert.equal(saved.serviceDate, serviceDate);
      assert.equal(saved.actualFinish, null);
    }
  }
});

test("The field board can reach visit 251 and uses identical assignment scope for the total", async () => {
  const rows = Array.from({ length: 251 }, (_, n) => ({
    id: String(n + 1),
    stage: "IN_PROGRESS",
    version: 2,
    start: new Date("2026-01-02T16:00:00Z"),
    end: new Date("2026-01-02T17:00:00Z"),
    assignments: [],
    job: { reference: "test", items: [], property: {} },
  }));
  let scope: unknown;
  const tx = {
    assignment: { findMany: async () => [] },
    visit: {
      findMany: async (q: {
        where: { assignments: unknown };
        skip: number;
        take: number;
        orderBy: unknown;
      }) => {
        assert.deepEqual(q.where.assignments, {
          some: {
            released: null,
            technician: { active: true, userId: "test" },
          },
        });
        assert.deepEqual(q.orderBy, [{ start: "asc" }, { id: "asc" }]);
        scope = q.where;
        return rows.slice(q.skip, q.skip + q.take);
      },
      count: async ({ where }: { where: unknown }) => {
        assert.deepEqual(where, scope);
        return rows.length;
      },
    },
  } as unknown as Tx;
  const page = async (n: string) =>
    (await portal(tx, "test", "session", "TECHNICIAN", "board", {
      mode: "home",
      page: n,
    })) as Board;
  const first = await page("1");
  assert.equal(first.total, 251);
  assert.equal(first.truncated, true);
  assert.equal(first.visits.length, 250);
  const second = await page("2");
  assert.equal(second.total, 251);
  assert.equal(second.truncated, false);
  assert.deepEqual(
    second.visits.map((v) => v.id),
    ["251"],
  );
  await assert.rejects(page("-1"));
  await assert.rejects(page("0.5"));
});

test("partial consent keeps the existing lines and never reprices a replacement or splits shared materials", () => {
  const offers = [
    ["duct", 22000],
    ["chimney", 11900],
    ["camera", 9900],
  ].map(([name, cents]) => ({
    code: String(name),
    name: String(name),
    cents: Number(cents),
    kind: "STARTING",
    revision: "fixture",
  }));
  const scope = {
    codes: "duct",
    kind: "Residential",
    hvac: "1",
    sizeSqFt: "950",
    chimney: "One wood-burning",
  };
  const original = { ...preliminary(offers, scope), scope };
  const data = {
    ...scope,
    codes: "duct,chimney,camera",
    declinedCodes: "camera",
  };
  const proposal = preliminary(offers, data);
  assert.equal(proposal.total, 43800);
  const chosen = partialPrice(offers, data, original, proposal);
  assert.equal(chosen?.total, 33900);
  assert.deepEqual(
    chosen?.lines.map((l) => l.code),
    ["duct", "chimney"],
  );
  assert.equal(original.total, 22000);
  for (const declinedCodes of [
    "",
    "duct",
    "chimney,chimney",
    "chimney,camera",
    "other",
  ])
    assert.equal(
      partialPrice(offers, { ...data, declinedCodes }, original, proposal),
      undefined,
    );
  assert.deepEqual(
    independentAdditions(original, { ...proposal, materials: 4000 }),
    [],
  );
  assert.deepEqual(
    independentAdditions(original, { ...proposal, manual: true }),
    [],
  );
  assert.deepEqual(
    independentAdditions(original, {
      ...proposal,
      lines: proposal.lines.slice(1),
    }),
    [],
  );
  assert.deepEqual(
    independentAdditions(original, {
      ...proposal,
      lines: proposal.lines.map((l) => ({ ...l, revision: "changed" })),
    }),
    [],
  );
});

test("review is open work and no generic transition can bypass approval", () => {
  for (const list of Object.values(nextStages)) {
    assert.ok(!list.includes("COMPLETED") && !list.includes("SUBMITTED"));
  }
  for (const s of ["PAUSED", "SUBMITTED"]) assert.ok(openStages.includes(s));
  assert.deepEqual(nextStages.PAUSED, ["IN_PROGRESS"]);
});
test("draft, required responses, evidence, omissions and unauthorized billing keys", () => {
  const t: Template = {
    code: "duct",
    name: "Example",
    version: 2,
    items: [{ label: "Evidence", required: true, photo: true }],
  };
  const r = emptyReport([t]);
  const check = (final = true) => validateReport(r, [t], ["own"], final);
  check(false);
  assert.throws(check);
  assert.equal(outstandingTasks([t], r).length, 1);
  r.serviceDate = today();
  r.services.push(t.code);
  r.results[0].result = "Done";
  assert.throws(check);
  r.results[0].photo = "foreign";
  assert.throws(() => check(false));
  r.results[0].photo = "own";
  assert.equal(outstandingTasks([t], r).length, 0);
  check();
  delete r.serviceDate;
  assert.throws(check);
  r.serviceDate = "2025-02-29";
  assert.throws(check);
  r.serviceDate = add(today(), 1);
  assert.throws(check);
  for (const day of [add(today(), -1), "2025-03-09", "2025-11-02"]) {
    r.serviceDate = day;
    check();
  }
  r.results[0].result = "Not applicable";
  assert.equal(outstandingTasks([t], r).length, 1);
  assert.throws(check);
  r.results[0].comment = "Out of scope";
  check();
  r.results[0].result = "Not done";
  assert.throws(check);
  r.incomplete = "Pending follow-up";
  assert.throws(check, /Uncheck/);
  r.services = [];
  check();
  r.suggestions.push({
    service: "Review",
    issue: "Sample",
    comment: "Review only",
    photo: "own",
  });
  check();
  Object.assign(r.suggestions[0], { price: 30 });
  assert.throws(check);
  validateItems(t.items);
  assert.throws(() => validateItems([]));
  assert.throws(() => validateItems([...Array(17)].map(() => t.items[0])));
});

test("A required unfinished item excludes only its own service from coverage", () => {
  const task = { label: "Check", required: true, photo: false };
  const templates = [
    {
      code: "duct",
      name: "Duct",
      version: 1,
      items: [task, { ...task, required: false }],
    },
    { code: "dryer", name: "Dryer", version: 1, items: [task] },
  ];
  const report = emptyReport(templates);
  report.services = ["duct", "dryer"];
  report.results[0].result = "Done";
  report.results[1].result = "Not done";
  report.results[2].result = "Not done";
  assert.deepEqual([...unfinishedCodes(templates, report)], ["dryer"]);
});

test("A corrected report never verifies an added unit or a different service", () => {
  const line = { serviceCode: "dryer", name: "Dryer Vent Cleaning" };
  const before = [
    { code: line.serviceCode, name: line.name, version: 1, items: [] },
  ];
  assert.ok(sameChecklist(before, [line]));
  assert.equal(
    sameChecklist(before, [{ ...line, name: line.name + " × 2" }]),
    false,
  );
  assert.equal(
    sameChecklist(before, [{ ...line, serviceCode: "other" }]),
    false,
  );
  assert.equal(sameChecklist(before, [line, line]), false);
});

test("technician reports retain the agreed job total and only the additions performed here", () => {
  const part = {
    id: "part",
    decision: "Approved",
    withdrawal: null,
    performedVisit: "here",
    cents: 2500,
  };
  const withdrawn = {
    ...part,
    id: "other",
    withdrawal: "Cancelled",
    performedVisit: null,
  };
  assert.deepEqual(technicianScope("here", 9900, [part, withdrawn]), {
    agreedCents: 12400,
    additions: [{ id: "part", cents: 2500 }],
    performedAdditions: ["part"],
  });
  assert.deepEqual(
    technicianScope("return", undefined, [part]).performedAdditions,
    [],
  );
  assert.equal(technicianScope("return", undefined, [part]).agreedCents, null);
  for (const decision of ["Proposed", "Approved"])
    assert.throws(() =>
      technicianScope("here", 9900, [
        { ...part, decision, performedVisit: null },
      ]),
    );
});
