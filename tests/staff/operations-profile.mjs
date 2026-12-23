import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { today, add } from "../../src/crm/time.ts";

// Only the staff harness, after the hosted grant projection and finance denials.
export async function operationsDay({
  send,
  crm,
  page,
  query,
  person,
  team,
  day,
  origin,
  offers,
}) {
  assert.equal(origin, "http://127.0.0.1:17848");
  assert.equal(
    (await query("select current_database() as db")).rows[0].db,
    "cleanbury_domain_test",
  );
  const shot = async (name) => {
    if (process.env.CRM2_SHOTS)
      await page.screenshot({
        path: "test-results/crm2/ops-" + name + ".png",
        fullPage: true,
      });
  };
  const service = offers.find((s) => s.code === "dryer");
  const initial = {
    ...person,
    firstName: "Morgan",
    lastName: "Example",
    email: randomUUID() + "@example.invalid",
    phone: "8605550158",
    city: "Glastonbury",
    state: "CT",
    zip: "06033",
    kind: "Residential",
    dryer: "Standard",
    codes: "dryer",
    review: "yes",
    confirmed: "yes",
    approvalMethod: "Phone",
    quote: JSON.stringify([service.revision]),
    total: String(service.cents),
  };
  const book = (street, extra = {}) =>
    crm("direct", { ...initial, street, requestKey: randomUUID(), ...extra });
  const a = await book("81 Example Street");
  const client = async () =>
    (await crm("clients", { customerId: a.customerId })).matches[0];
  const identity = {
    customerId: a.customerId,
    customerVersion: (await client()).updatedAt,
  };
  const b = await book("95 Sample Road", identity);
  const c = await book("120 Main Street", {
    ...identity,
    team,
    day,
    time: "16:30",
    duration: "45",
    before: "0",
    after: "0",
  });
  const profile = () => send("customers", "read", { id: a.customerId });
  const checkSite = ({ summaries: [s] }) => {
    assert.equal(s.activeSites, 3);
    assert.equal(s.appointment.id, c.visitId);
    assert.equal(s.appointment.jobId, c.jobId);
    assert.match(s.address, /120 Main Street/);
    assert.match(s.appointment.work, /Dryer/);
    assert.equal(s.appointment.verified, true);
    assert.equal(s.finance, undefined);
  };
  checkSite(await profile());
  checkSite(await send("customers", "read", { q: initial.email }));
  for (const [index, site] of [a, b, c].entries())
    await send("timeline", "add", {
      property: site.propertyId,
      body: "Gate number " + (index + 1),
      category: "Property",
      visibility: "Operational Team",
      pin: "yes",
      requestKey: randomUUID(),
    });
  const pins = await send("timeline", "pins", { visit: c.visitId });
  assert.match(JSON.stringify(pins), /Gate number 3/);
  assert.doesNotMatch(JSON.stringify(pins), /Gate number [12]/);
  await page.goto(origin + "/admin/crm/customers/" + a.customerId);
  const block = page.getByRole("region", { name: "Next appointment" });
  await block.getByText(/120 Main Street/).waitFor();
  assert.match(
    await block.getByText("Navigate").getAttribute("href"),
    /120%20Main%20Street/,
  );
  await shot("properties");
  await block.getByText("Open Visit").click();
  const dialog = page.getByRole("dialog");
  await dialog
    .getByText(/120 Main Street/)
    .first()
    .waitFor();
  await shot("visit");
  console.log(
    "PASS three properties, next appointment identity, isolated pins, list, profile, map and dispatch",
  );
  // Advance only this synthetic fixture. Production clock and environment stay untouched.
  await query(
    'UPDATE "Visit" SET start=$2::timestamptz,"end"=$2::timestamptz+interval \'45 minutes\' WHERE id=$1',
    [c.visitId, today() + " 16:30 America/New_York"],
  );
  const visit = async () =>
    (await query('SELECT version,stage FROM "Visit" WHERE id=$1', [c.visitId]))
      .rows[0];
  for (const status of ["EN_ROUTE", "ARRIVED", "IN_PROGRESS"])
    await send("dispatch", "transition", {
      id: c.visitId,
      status,
      version: String((await visit()).version),
    });
  const job = () => crm("job", { id: c.jobId });
  const act = async (action, data) =>
    crm(action, {
      id: c.jobId,
      version: String((await job()).revision),
      requestKey: randomUUID(),
      ...data,
    });
  await act("propose", { body: "Synthetic agreed material", amount: "12" });
  const addition = (await job()).additions[0].id;
  await act("decide", {
    addition,
    decision: "Approved",
    evidence: "Synthetic customer confirmed on site",
  });
  await act("perform", {
    addition,
    visitId: c.visitId,
    visitVersion: String((await visit()).version),
  });
  await page.goto(
    origin + "/admin/crm/dispatch?day=" + today() + "&visit=" + c.visitId,
  );
  await dialog.locator('[name="done"]').first().check();
  for (const sel of await dialog.locator("select[name^=result]").all())
    await sel.selectOption("Done");
  const actual = add(today(), -1);
  await dialog.locator('[name="serviceDate"]').fill(actual);
  await dialog.locator('[name="early"]').check();
  await dialog.locator('[name="dateCorrection"]').check();
  await dialog
    .locator('[name="correctionReason"]')
    .fill("Owner accidentally recorded the prior visit's times today");
  await dialog
    .locator('[name="notes"]')
    .fill("Synthetic prior-day service. Report filed today.");
  await shot("report");
  await dialog.getByRole("button", { name: "Submit Report" }).click();
  await dialog.getByRole("button", { name: "Approve My Work" }).waitFor();
  assert.equal((await visit()).stage, "SUBMITTED");
  await dialog.getByRole("checkbox").check();
  await dialog.getByRole("button", { name: "Approve My Work" }).click();
  await dialog.getByRole("link", { name: "Review & close job" }).waitFor();
  await act("close", { status: "COMPLETED" });
  const summary = await profile();
  assert.equal(summary.summaries[0].last, actual);
  assert.equal(
    summary.visits.find((v) => v.id === c.visitId).serviceDate,
    actual,
  );
  assert.equal(summary.summaries[0].address, "");
  assert.equal((await job()).visits[0].serviceDate, actual);
  assert.match((await job()).visits[0].times.correction, /accidentally/);
  assert.ok((await job()).visits[0].times.start);
  assert.equal((await job()).stage, "COMPLETED");
  console.log(
    "PASS hosted operations-only approval, addition, report, separate close and actual day independent of submission",
  );
  const original = await job();
  const revise = async (cents) => {
    await query(
      'INSERT INTO "ServicePrice" ("serviceCode","effectiveFrom",kind,cents) VALUES (\'dryer\',clock_timestamp(),\'STARTING\',$1)',
      [cents],
    );
    const scope = await crm("clients", { repeat: c.jobId });
    const current = scope.offers.find((o) => o.code === "dryer");
    assert.equal(current.cents, cents);
    assert.equal(scope.repeat.codes, "dryer");
    assert.doesNotMatch(
      JSON.stringify(scope.repeat),
      /approvalMethod|evidence|Synthetic agreed material/,
    );
    const site = scope.matches[0].properties.find((x) => x.id === c.propertyId);
    return {
      ...initial,
      ...identity,
      street: "120 Main Street",
      propertyId: c.propertyId,
      siteVersion: site.version,
      total: String(cents),
      quote: JSON.stringify([current.revision]),
      requestKey: randomUUID(),
    };
  };
  try {
    const higher = await revise(service.cents + 1200);
    await page.goto(origin + "/admin/crm/dispatch?repeat=" + c.jobId);
    await page.locator(".booking [name=propertyId]").waitFor();
    assert.equal(
      await page.locator(".booking [name=review]").isChecked(),
      false,
    );
    await page
      .getByText(/Previous agreed scope.*including approved revisions/)
      .waitFor();
    assert.doesNotMatch(
      await page.locator(".booking").innerText(),
      /before additions/i,
    );
    await shot("price-up");
    const hi = await crm("direct", higher);
    const lower = await revise(service.cents - 100);
    await crm("direct", { ...higher, requestKey: randomUUID() }, 400);
    await page.getByRole("button", { name: "Refresh prices" }).click();
    await page.getByText(/Change from prior scope/).waitFor();
    assert.equal(
      await page.locator(".booking [name=propertyId]").inputValue(),
      c.propertyId,
    );
    await shot("price-down");
    const [one, two] = await Promise.all([
      crm("direct", lower),
      crm("direct", lower),
    ]);
    assert.deepEqual(one, two);
    assert.equal(
      (await crm("job", { id: one.jobId })).provisional.total,
      Number(lower.total),
    );
    assert.equal(
      (await crm("job", { id: hi.jobId })).provisional.total,
      Number(higher.total),
    );
    assert.deepEqual((await job()).provisional, original.provisional);
    console.log(
      "PASS completed job Book Again across activated higher and lower test revisions, stale quote refusal, preserved history, idempotency",
    );
  } finally {
    await revise(service.cents);
  }
}
