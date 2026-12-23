import { technicianScope } from "../../src/server/crm/completion.ts";
import test from "node:test";
import assert from "node:assert/strict";
import {
  emptyReport,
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
