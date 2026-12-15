import test from "node:test";
import assert from "node:assert/strict";
import { emptyReport, type Template } from "../../src/crm/field.ts";
import {
  validateItems,
  validateReport,
} from "../../src/server/crm/checklist.ts";
import { openStages, nextStages } from "../../src/crm/time.ts";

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
  r.services.push(t.code);
  r.results[0].result = "Done";
  assert.throws(check);
  r.results[0].photo = "foreign";
  assert.throws(() => check(false));
  r.results[0].photo = "own";
  check();
  r.results[0].result = "Not applicable";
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
