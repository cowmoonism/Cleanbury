import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { today, add } from "../../src/crm/time.ts";
import { AxeBuilder } from "@axe-core/playwright";
export async function operatorSuite({ origin, owner, page, query, restart }) {
  const one = async (s, a = []) => (await query(s, a)).rows[0];
  const send = (area, action, data = {}) =>
    owner.post(origin + "/api/crm", {
      headers: { origin },
      data: { area, action, ...data },
    });
  const op = async (area, action, data = {}, code = 200) => {
    const r = await send(area, action, data),
      x = await r.json();
    assert.equal(
      r.status(),
      code,
      area +
        "/" +
        action +
        " " +
        (data.status || "") +
        " " +
        r.status() +
        " " +
        (x.error || ""),
    );
    return x;
  };
  const snap = async (name) => {
    await page.waitForTimeout(160);
    assert.ok(
      await page.evaluate(
        () =>
          document.documentElement.scrollWidth <=
          document.documentElement.clientWidth,
      ),
    );
    await page.screenshot({
      path: "test-results/owner-" + name + ".png",
      fullPage: true,
    });
    const a = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
      .analyze();
    assert.deepEqual(
      a.violations.map((x) => x.id),
      [],
    );
  };
  const day = today();
  const contact = { firstName: "Indigo", email: "indigo@example.invalid" };
  const address = {
    street: "10 Sample Way",
    city: "Glastonbury",
    state: "CT",
    zip: "06033",
    unit: "4B",
  };
  const lost = await op("leads", "create", {
    firstName: "Declined",
    email: "lost@example.invalid",
    requestedCode: "dryer",
    requestKey: randomUUID(),
  });
  await op("leads", "assign", { id: lost.id, version: "0", followUp: day });
  await op("leads", "status", { id: lost.id, status: "LOST" });
  assert.equal(
    (await op("leads", "read", { filter: "FOLLOW_UP", q: "Declined" })).total,
    0,
  );
  const { id } = await op("leads", "create", {
    ...contact,
    requestedCode: "chimney",
    requestKey: randomUUID(),
  });
  const lead = (action, data = {}, status) =>
    op("leads", action, { id, ...data }, status);
  const listed = async () =>
    (await op("leads", "read", { filter: "FOLLOW_UP", q: "Indigo" })).total;
  const detail = async () => (await lead("read")).fields;
  assert.equal((await detail()).addressState, "Address missing");
  const update = { ...contact, phone: "8605550144" };
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(origin + "/admin/crm/leads/" + id);
  await page.getByRole("button", { name: "Edit Lead" }).click();
  const editor = page.getByRole("dialog");
  await editor.getByLabel("Phone").fill(update.phone);
  await snap("edit");
  await editor.getByRole("button", { name: "Save changes" }).click();
  await editor.waitFor({ state: "hidden" });
  assert.equal((await op("leads", "read", { q: update.phone })).total, 1);
  await lead("edit", { ...contact, ...address, version: "0" }, 409);
  assert.equal((await detail()).phone, "+18605550144");
  await lead("edit", { ...update, street: address.street, version: "1" });
  assert.equal((await detail()).addressState, "Address incomplete");
  await lead("edit", { ...update, ...address, version: "2" });
  assert.equal((await detail()).addressState, "Address provided");
  assert.equal(
    (await one('SELECT street FROM "Lead" WHERE id=$1', [id])).street,
    null,
  );
  let n = 3;
  for (const followUp of [add(day, 2), day, add(day, -1), "", day]) {
    await lead("assign", { version: String(n++), followUp });
    assert.equal(await listed(), followUp ? 1 : 0);
  }
  await lead("assign", { version: "3", followUp: day }, 409);
  await lead("status", { status: "CONTACTED" });
  assert.equal(await listed(), 1);
  await lead("status", { status: "QUALIFIED" });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(origin + "/admin/crm/leads/" + id);
  await page.getByText("Working details", { exact: true }).waitFor();
  await snap("lead");
  const conversion = {
    ...update,
    ...address,
    version: String(n),
    confirmed: "yes",
  };
  await lead("convert", { ...conversion, street: "" }, 400);
  await lead("convert", conversion);
  assert.equal(await listed(), 0);
  const { customerId, propertyId } = await detail();
  const create = {
    customerId,
    propertyId,
    requestKey: randomUUID(),
    codes: "chimney",
  };
  const jobs = await Promise.all(
    [1, 2].map(() => op("jobs", "create", create)),
  );
  const jobId = jobs[0].id;
  assert.equal(jobs[1].id, jobId);
  assert.equal((await op("jobs", "create", create)).id, jobId);
  await op("jobs", "create", { ...create, codes: "dryer" }, 409);
  await op(
    "jobs",
    "create",
    { ...create, codes: "duct,fresh-home", requestKey: randomUUID() },
    400,
  );
  assert.notEqual(
    (await op("jobs", "create", { ...create, requestKey: randomUUID() })).id,
    jobId,
  );
  const d = (a, b, c) => op("dispatch", a, b, c);
  const actor = (await one("SELECT id FROM \"User\" WHERE role='OWNER'")).id;
  const profile = { name: "Owner route", active: "yes", userId: actor };
  const who = await d("profile", profile);
  await d("profile", profile, 409);
  await d("hours", {
    id: who.id,
    version: "1",
    kind: "EXTRA",
    day,
    start: "09:00",
    end: "18:00",
  });
  const slot = {
    instructions: "Synthetic access",
    jobId,
    day,
    time: "10:00",
    duration: "60",
    before: "0",
    after: "10",
    team: who.id,
    requestKey: randomUUID(),
  };
  const { id: visit } = await d("book", slot);
  const read = async () => (await d("read", { id: visit })).visits[0];
  const version = async () => ({
    id: visit,
    version: String((await read()).version),
  });
  const step = async (status, c) =>
    d("transition", { ...(await version()), status }, c);
  await step("CONFIRMED");
  const prop = (a, b, c) =>
    op("properties", a, { id: propertyId, customerId, ...b }, c);
  const propVer = async () =>
    (await op("properties", "read", { id: propertyId })).fields.version;
  const editSite = async () =>
    prop("edit", { ...address, version: await propVer() });
  const confirm = async () => prop("confirmSite", { version: await propVer() });
  address.street = "10  SAMPLE Way";
  await editSite();
  assert.equal((await read()).confirmed, true);
  await prop("edit", { ...address, version: "1" }, 409);
  for (const [k, value] of [
    ["street", "12 Sample Lane"],
    ["unit", "5B"],
    ["zip", "06032"],
    ["city", "Farmington"],
    ["state", "MA"],
    ["state", "CT"],
  ]) {
    address[k] = value;
    await editSite();
    assert.equal((await read()).stage, "SCHEDULED");
    assert.equal((await read()).confirmed, false);
    assert.equal(
      (await one('SELECT instructions FROM "Visit" WHERE id=$1', [visit]))
        .instructions,
      "",
    );
    await step("CONFIRMED", 400);
    await confirm();
    await step("CONFIRMED");
  }
  console.log(
    "PASS lead corrections, stale writer, callback dates, standalone intent, address versions and reconfirmation",
  );
  await step("ARRIVED");
  await step("IN_PROGRESS");
  await step("COMPLETED", 400);
  await restart();
  await op("finance", "list", {}, 403);
  await op("field", "detail", { id: visit }, 403);
  assert.equal((await read()).stage, "IN_PROGRESS");
  const board = await d("read", { id: visit });
  const forms = board.checklist;
  assert.ok(forms.length);
  const common = {
    ...(await version()),
    templates: JSON.stringify(forms.map((f) => f.version)),
  };
  const report = {
    serviceDate: day,
    services: ["chimney"],
    notes: "Verified sample work",
    problems: "",
    incomplete: "",
    suggestions: [],
    results: forms.flatMap((f) =>
      f.items.map(() => ({ result: "Done", comment: "", photo: "" })),
    ),
  };
  await d(
    "submitWork",
    { ...common, report: JSON.stringify({ ...report, results: [] }) },
    400,
  );
  await d("approveMyWork", { ...(await version()), confirm: "yes" }, 403);
  const open = async () => {
    await page.goto(origin + "/admin/crm/dispatch");
    await page
      .locator("button.slot")
      .filter({ hasText: "Owner route" })
      .first()
      .click();
  };
  await open();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("heading", { name: "Complete Field Work" }).waitFor();
  await snap("checklist");
  await dialog.locator('[name="done"]').check();
  for (const el of await dialog.locator('select[name^="result"]').all())
    await el.selectOption("Done");
  await dialog.locator('[name="notes"]').fill(report.notes);
  await dialog.locator('[name="serviceDate"]').fill(day);
  if (await dialog.locator('[name="early"]').count())
    await dialog.locator('[name="early"]').check();
  await dialog.getByRole("button", { name: "Submit Report" }).click();
  await dialog.waitFor({ state: "hidden" });
  assert.equal((await read()).stage, "SUBMITTED");
  await d("approveMyWork", { ...(await version()), confirm: "no" }, 403);
  await page.setViewportSize({ width: 1366, height: 900 });
  await open();
  await dialog.getByText(report.notes).waitFor();
  assert.equal(await dialog.locator('[name="done"]').count(), 0);
  await snap("approval");
  await dialog.getByRole("checkbox").check();
  await dialog.getByRole("button", { name: "Approve My Work" }).click();
  await dialog.waitFor({ state: "hidden" });
  assert.equal((await read()).stage, "COMPLETED");
  const event = await one(
    'SELECT actor,payload FROM "FieldEntry" WHERE "visitId"=$1 AND action=\'approve\'',
    [visit],
  );
  assert.equal(event.actor, actor);
  assert.equal(event.payload.selfApproval, true);
  assert.equal(event.payload.from, "SUBMITTED");
  assert.equal(event.payload.to, "COMPLETED");
  assert.equal(
    (await one('SELECT stage FROM "Job" WHERE id=$1', [jobId])).stage,
    "OPEN",
  );
  assert.equal(
    (await one('SELECT count(*) FROM "FinanceDoc" WHERE "jobId"=$1', [jobId]))
      .count,
    "0",
  );
  const again = await d("book", {
    ...slot,
    time: "14:00",
    requestKey: randomUUID(),
  });
  assert.notEqual(again.id, visit);
  await d("transition", {
    id: again.id,
    version: "1",
    status: "CANCELLED",
    reason: "Return slot release for test",
  });
  const followOn = await d("book", {
    ...slot,
    time: "14:00",
    requestKey: randomUUID(),
  });
  assert.notEqual(followOn.id, again.id);
  const latest = async () => ({
    id: followOn.id,
    version: String((await d("read", { id: followOn.id })).visits[0].version),
  });
  for (const status of ["CONFIRMED", "ARRIVED", "IN_PROGRESS"])
    await d("transition", { ...(await latest()), status });
  await d("submitWork", {
    ...(await latest()),
    early: "yes",
    templates: common.templates,
    report: JSON.stringify({ ...report, notes: "Follow-up work" }),
  });
  await d("approveMyWork", { ...(await latest()), confirm: "yes" });
  assert.equal(
    (
      await one(
        `SELECT count(*)::int n FROM "Visit" WHERE "jobId"=$1 AND stage='COMPLETED'`,
        [jobId],
      )
    ).n,
    2,
  );
  console.log("PASS second visit and report approval on the same open order");
  for (const [from, status] of [
    ["OPEN", "IN_PROGRESS"],
    ["IN_PROGRESS", "COMPLETED"],
  ])
    await op("jobs", "status", { id: jobId, from, status });
  address.street = "90 New Place";
  await editSite();
  assert.match((await read()).address, /12 Sample Lane/);
  assert.match(
    (await op("jobs", "read", { id: jobId })).facts[0][1],
    /12 Sample Lane/,
  );
  console.log(
    "PASS Owner assigned, resumed after restart, submitted, explicitly self-approved with audit, immutable completed location, no invoice or payment",
  );
}
