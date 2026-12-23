import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { add, today } from "../../src/crm/time.ts";
import { preliminary } from "../../src/crm/operations.ts";

export async function directCompletion({
  crm,
  calendar,
  query,
  team,
  page,
  origin,
}) {
  const day = add(today(), 462),
    prior = add(today(), -1);
  const { team: crew } = await calendar("read");
  await calendar("hours", {
    day,
    kind: "EXTRA",
    id: team,
    version: String(crew.find((t) => t.id === team).version),
    start: "07:00",
    end: "19:00",
  });
  const b = {
    firstName: "Sample",
    lastName: "Return",
    email: randomUUID() + "@example.invalid",
    reviewed: "yes",
    street: "220 Fictional Lane",
    city: "Glastonbury",
    state: "CT",
    zip: "06033",
    kind: "Residential",
    // The technician suite deliberately publishes a photo-only duct checklist.
    // A solo Owner cannot bypass that requirement. Exercise the standard dryer template.
    codes: "dryer",
    dryer: "Standard",
    sizeSqFt: "900",
    hvac: "1",
    requestKey: randomUUID(),
    review: "yes",
    confirmed: "yes",
    approvalMethod: "Phone",
  };
  // The preceding price-change test restores the amount with a new revision.
  const { offers } = await crm("clients");
  const q = preliminary(offers, b);
  const { jobId, visitId: id } = await crm("direct", {
    ...b,
    quote: JSON.stringify(q.lines.map((x) => x.revision)),
    total: String(q.total),
    day,
    time: "10:00",
    team,
    duration: "45",
    before: "0",
    after: "0",
  });
  const job = () => crm("job", { id: jobId });
  const prep = async () => {
    const {
        visits: [visit],
        checklist,
      } = await calendar("read", { id }),
      j = await job();
    const report = {
      serviceDate: prior,
      results: checklist.flatMap((t) =>
        t.items.map((i) => ({
          result: i.required ? "Done" : "",
          comment: "",
          photo: "",
        })),
      ),
      notes: "",
      problems: "",
      incomplete: "",
      suggestions: [],
      services: checklist.map((t) => t.code),
    };
    return {
      id,
      jobVersion: String(j.revision),
      version: String(visit.version),
      requestKey: randomUUID(),
      stamp: j.stamp,
      confirm: "yes",
      templates: JSON.stringify(checklist.map((t) => t.version)),
      report: JSON.stringify(report),
      outcome: "complete",
      additions: "[]",
    };
  };
  const early = await prep();
  await crm("complete", early, 400);
  await crm(
    "complete",
    {
      ...early,
      early: "yes",
      report: JSON.stringify({
        ...JSON.parse(early.report),
        serviceDate: add(today(), 1),
      }),
    },
    400,
  );
  // Only change a synthetic fixture in the isolated staff database.
  await query(
    `UPDATE "Visit" SET start=$2::timestamptz,"end"=$2::timestamptz+interval '45 minutes',stage='SCHEDULED' WHERE id=$1`,
    [id, prior + " 10:00 America/New_York"],
  );
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(origin + "/admin/crm/jobs/" + jobId);
  const launch = page
    .getByRole("button", { name: "Complete Job", exact: true })
    .first();
  await launch.click();
  const dialog = page.locator("dialog.completion[open]");
  await dialog.locator(".service-line").first().waitFor();
  assert.equal(await dialog.locator("button[hidden]:visible").count(), 0);
  assert.equal(
    await dialog.locator("input[name=assignment]").isChecked(),
    false,
  );
  assert.equal(
    await dialog.locator("input[name=serviceDate]").inputValue(),
    prior,
  );
  await dialog.locator("input[name=assignment]").check();
  await dialog.locator(".service-line input[type=checkbox]").first().check();
  await dialog.locator("input[name=serviceDate]").press("Enter");
  assert.equal(await dialog.locator("button[type=submit]").count(), 0);
  assert.equal((await job()).stage, "OPEN");
  // The full staff suite already accepts the discard prompt.
  if (!page.listeners("dialog").length)
    page.once("dialog", (d) => void d.accept());
  await page.keyboard.press("Escape");
  await dialog.waitFor({ state: "hidden" });
  const missing = await prep();
  await crm("complete", missing, 400);
  await crm("propose", {
    id: jobId,
    version: missing.jobVersion,
    requestKey: randomUUID(),
    body: "Sample fitting",
    amount: "25",
  });
  await crm("complete", { ...missing, assignment: "yes" }, 409);
  const pending = await job(),
    addition = pending.additions[0].id;
  await crm("complete", { ...(await prep()), assignment: "yes" }, 400);
  await crm("decide", {
    id: jobId,
    version: String(pending.revision),
    requestKey: randomUUID(),
    addition,
    decision: "Approved",
    evidence: "Synthetic acceptance",
  });
  const ready = { ...(await prep()), assignment: "yes" };
  await crm("complete", ready, 400);
  const request = { ...ready, additions: JSON.stringify([addition]) };
  await crm("complete", { ...request, confirm: "" }, 400);
  const [left, right] = await Promise.all([
    crm("complete", request),
    crm("complete", request),
  ]);
  assert.equal(left.closed, "yes");
  assert.deepEqual(left, right);
  const final = await job();
  assert.equal(final.stage, "COMPLETED");
  assert.equal(final.additions[0].performedVisit, id);
  const {
    rows: [saved],
  } = await query(
    `SELECT v.arrived,v.stage,f.payload, f."actorRole",
 (SELECT count(*)::int FROM "Activity" a WHERE a.target::text=$2 AND a.action='visit_status') AS events
 FROM "Visit" v JOIN "FieldEntry" f ON f."visitId"=v.id AND f.action='submit' WHERE v.id=$1`,
    [id, jobId],
  );
  assert.equal(saved.actorRole, "OWNER");
  assert.equal(saved.arrived, null);
  assert.equal(saved.stage, "COMPLETED");
  assert.equal(saved.payload.serviceDate, prior);
  assert.deepEqual(saved.payload.skipped, [
    "EN_ROUTE",
    "ARRIVED",
    "IN_PROGRESS",
  ]);
  assert.equal(saved.payload.actualStart, null);
  assert.equal(saved.payload.actualFinish, null);
  assert.equal(saved.payload.agreedCents, q.total + 2500);
  assert.ok(saved.events >= 2);
  console.log(
    "PASS direct completion, dated evidence, explicit assignment and performed addition, atomic replay",
  );
}
