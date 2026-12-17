import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { today, add, local } from "../../src/crm/time.ts";
import { checkLayout } from "./operations-layout.mjs";
import { probeOperations } from "../../scripts/operations-load.mjs";
import { mock, processOne } from "../../src/server/delivery.ts";
import pg from "pg";
export async function operationsSuite({ origin, page, owner, query, pid }) {
  assert.equal(origin, "http://127.0.0.1:17848");
  const api = async (area, action, data = {}, status = 200) => {
    const r = await owner.post(origin + "/api/crm", {
      headers: { origin },
      data: { area, action, ...data },
    });
    const result = await r.json();
    assert.equal(
      r.status(),
      status,
      area + "/" + action + " " + r.status() + " " + (result.error || ""),
    );
    return result;
  };
  const op = (a, b, c) => api("operations", a, b, c);
  const one = async (s, ...args) => (await query(s, args)).rows[0];
  let crew = await one(
    'SELECT t.id,t.version FROM "Technician" t JOIN "User" u ON t."userId"=u.id WHERE u.role=\'OWNER\'',
  );
  if (!crew) {
    const { id } = await one(`SELECT id FROM "User" WHERE role='OWNER'`);
    const res = await api("dispatch", "profile", {
      name: "Owner route",
      active: "yes",
      userId: id,
    });
    crew = { id: res.id, version: 1 };
  }
  const day = add(today(), 1),
    slug = randomUUID().slice(0, 7);
  const create = async (firstName, requestedCode = "dryer") =>
    (
      await api("leads", "create", {
        firstName,
        requestedCode,
        requestKey: randomUUID(),
        email: slug + "@example.invalid",
      })
    ).id;
  const goto = async (url) => {
    await page.goto(origin + "/admin/crm/" + url);
    await page.locator("main h1").first().waitFor();
  };
  const btn = (name, p = page) => p.getByRole("button", { name, exact: true });
  const input = (name, p = page) => p.locator('[name="' + name + '"]');
  // The save renders its result before Closeout reloads the job document.
  const closeJob = async (name) => {
    const [frame] = await Promise.all([
      page.waitForEvent("framenavigated", (f) => f === page.mainFrame()),
      btn(name).click(),
    ]);
    await frame.waitForLoadState();
    await page.getByRole("heading", { name: "Job progress" }).waitFor();
    assert.equal(await input("amount").count(), 0);
  };
  const snap = async (name) => {
    if (process.env.CRM2_SHOTS === "yes")
      await page.screenshot({
        path: "test-results/crm2/" + name + ".png",
        fullPage: true,
      });
  };
  const ops = await op("overview");
  assert.equal(ops.day, today());
  const contact = async (outcome = "Reached customer", callback = false) => {
    await page.getByLabel("Contact result").selectOption(outcome);
    await input("nextStep").fill(callback ? "Call back" : "Confirm scope");
    if (callback) {
      await btn("Tomorrow").click();
      await page.getByLabel("Time (ET)").fill("09:30");
    }
    await btn("Log contact").click();
    await page
      .locator(".item strong")
      .getByText(outcome, { exact: true })
      .or(page.locator(".item strong").filter({ hasText: outcome }))
      .first()
      .waitFor();
  };
  const layoutId = await create("Morgan", "fresh-home");
  page.on("dialog", (d) => d.accept());
  await page.setViewportSize({ width: 390, height: 844 });
  await goto("leads/" + layoutId);
  await contact("No answer", true);
  const follow = await one(
    'SELECT * FROM "Callback" WHERE "leadId"=$1',
    layoutId,
  );
  assert.equal(local(follow.due), day + " 09:30");
  await btn("Snooze 15 min").click();
  await page
    .getByText(/09:45 ET/)
    .first()
    .waitFor();
  const worker = new pg.Pool({
    connectionString:
      "postgresql://cb_worker@127.0.0.1:55432/cleanbury_domain_test",
  });
  try {
    process.env.CRM_V2 = "enabled";
    await query(
      `UPDATE "Callback" SET due=now()-interval '5 minute',operation=gen_random_uuid(),version=version+1 WHERE id=$1`,
      [follow.id],
    );
    for (
      let i = 0;
      i < 30 && (await processOne(worker, "MOCK", mock("success")));
      i++
    ) {
      /* Drain only eligible MOCK events. */
    }
    const count = await one(
      `SELECT count(*)::int AS n FROM "OutboxEvent" WHERE "leadId"=$1 AND type='lead.followup' AND state='DELIVERED'`,
      layoutId,
    );
    assert.equal(count.n, 1);
  } finally {
    await worker.end();
    delete process.env.CRM_V2;
  }
  await page.reload();
  await btn("Complete").click();
  await page.getByText(/^Completed ·/).waitFor();
  await contact();
  await snap("lead-390");
  console.log(
    "PASS B structured contact, exact ET callback, snooze, due simulation, one MOCK delivery and successful conversation",
  );

  await api("dispatch", "hours", {
    id: crew.id,
    version: String(crew.version),
    kind: "EXTRA",
    day,
    start: "08:00",
    end: "19:00",
  });
  const guest = await page
    .context()
    .browser()
    .newContext({ viewport: { width: 390, height: 844 } });
  const customer = await guest.newPage();
  await customer.goto(origin);
  await customer.locator(".mobilebar .quote").click();
  await input("name", customer).fill("Taylor");
  await input("email", customer).fill("taylor" + slug + "@example.invalid");
  await input("zip", customer).fill("06033");
  await customer.locator("#service-select").selectOption("fresh-home");
  await input("consent", customer).check();
  await btn("Get My Free Estimate", customer).click();
  await customer.getByText(/Thank you!/).waitFor({ timeout: 10000 });
  await guest.close();
  const { id } = await one(
    'SELECT id FROM "Lead" WHERE email=$1',
    "taylor" + slug + "@example.invalid",
  );
  await goto("leads/" + id);
  await contact();
  await page.getByRole("link", { name: "Book job" }).click();
  const form = page.locator(".editor");
  const height = async () =>
    page.evaluate(() => [
      document.documentElement.scrollHeight,
      document.documentElement.scrollHeight - globalThis.innerHeight,
    ]);
  await input("street").waitFor();
  console.log("Booking initial", await height());
  await input("street").fill("22 Sample Lane");
  await input("city").fill("Glastonbury");
  await input("state").selectOption("CT");
  await input("kind").selectOption("Residential");
  await input("sizeSqFt").fill("950");
  await input("hvac").fill("1");
  await input("dryer").selectOption("Standard");
  await page.getByLabel("I verified").check();
  assert.equal(await input("team").inputValue(), crew.id);
  await input("day").fill(day);
  await input("time").fill("12:00");
  await page.getByLabel("I reviewed").check();
  await form.getByText(/Preliminary · \$279.00/).waitFor();
  console.log("Booking filled", await height());
  await snap("filled-390");
  // A failed late scheduling guard must roll back conversion and all new records.
  const counts = async () =>
    one(
      `SELECT (SELECT count(*) FROM "Customer") customers,(SELECT count(*) FROM "Property") properties,(SELECT count(*) FROM "Job") jobs,(SELECT count(*) FROM "Visit") visits,(SELECT count(*) FROM "CrmIntent") intents`,
    );
  const baseCounts = await counts();
  await input("day").fill(add(today(), -2));
  await page.getByLabel("I reviewed").check();
  await btn("Confirm booking").click();
  await page
    .locator("#crm2 [role=alert]")
    .filter({ hasText: "future visit" })
    .waitFor();
  assert.deepEqual(await counts(), baseCounts);
  await input("day").fill(day);
  await page.getByLabel("I reviewed").check();
  let duplicate;
  await page.route("**/api/crm", async (route) => {
    const data = route.request().postDataJSON();
    if (data.action !== "book" || duplicate) return route.continue();
    duplicate = data;
    const res = await route.fetch();
    if (res.status() !== 200) return route.fulfill({ response: res });
    await route.abort("connectionfailed");
  });
  await btn("Confirm booking").click();
  await page
    .locator("#crm2 [role=alert]")
    .filter({ hasText: "Connection lost" })
    .waitFor();
  assert.equal(await input("city").inputValue(), "Glastonbury");
  await btn("Confirm booking").click();
  await page.waitForURL("**/dispatch?day=**");
  const dialog = page.getByRole("dialog");
  await dialog.waitFor();
  await page.unroute("**/api/crm");
  const { jobId, visitId } = await op("book", duplicate);
  assert.equal(
    (await one('SELECT count(*)::int n FROM "Job" WHERE "leadId"=$1', id)).n,
    1,
  );
  assert.equal(
    (await one('SELECT count(*)::int n FROM "Visit" WHERE "jobId"=$1', jobId))
      .n,
    1,
  );
  assert.equal(
    (await one('SELECT street FROM "Lead" WHERE id=$1', id)).street,
    null,
  );
  await snap("visit-390");
  console.log(
    "PASS D J L original address, customer and property creation, package, lost response and assigned visit replay",
  );
  const status = async (label) => {
    await btn(label, dialog).click();
    if (label === "Cancel visit")
      await input("reason", dialog).fill("Customer requested a new slot");
    await btn("Confirm status", dialog).click();
    await dialog.waitFor({ state: "hidden" });
  };
  const current = async () =>
    (await one('SELECT stage FROM "Visit" WHERE id=$1', visitId)).stage;
  // Advance only the synthetic fixture's calendar date, never the server clock.
  await query(
    `UPDATE "Visit" SET start=$2::timestamptz,"end"=$2::timestamptz+interval '90 minutes' WHERE id=$1`,
    [visitId, today() + " 12:00 America/New_York"],
  );
  const visit = async () => {
    await goto("dispatch?day=" + today() + "&visit=" + visitId);
    await dialog.waitFor();
  };
  await visit();
  await status("Arrived");
  await visit();
  await status("Start Visit");
  assert.equal(await current(), "IN_PROGRESS");
  await goto("jobs/" + jobId);
  await input("body", page.locator(".actions")).fill("Extra cleaning pass");
  await input("amount").fill("35");
  const other = await page.context().newPage();
  await other.goto(page.url());
  await btn("Propose work", other).waitFor();
  await btn("Propose work").click();
  await input("evidence").fill("Customer agreed in person");
  await btn("Approve addition").click();
  await page.getByText(/Extra cleaning pass.*Approved/).waitFor();
  await other.locator("[name=body]").first().fill("Outdated proposal");
  await input("amount", other).fill("40");
  await btn("Propose work", other).click();
  await other
    .locator("#crm2 [role=alert]")
    .filter({ hasText: "Job changed" })
    .waitFor();
  await other.close();
  const activeInfo = await op("job", { id: jobId });
  await op(
    "perform",
    {
      id: jobId,
      version: String(activeInfo.revision),
      addition: activeInfo.additions[0].id,
      requestKey: randomUUID(),
      visitId,
      visitVersion: "0",
    },
    400,
  );
  await btn("Record performed work").click();
  await page.getByText(/Performed · IN_PROGRESS/).waitFor();

  await query(
    `UPDATE "Visit" SET start=start-interval '1 day',"end"="end"-interval '1 day' WHERE id=$1`,
    [visitId],
  );
  await goto("day");
  await page.getByRole("link", { name: "Continue visit" }).first().click();
  await dialog.waitFor();
  await page.reload();
  await dialog.waitFor();
  await dialog.locator('[name="done"]').first().check();
  for (const sel of await dialog.locator("select[name^=result]").all())
    await sel.selectOption("Done");
  await input("notes", dialog).fill("Synthetic work complete");
  await snap("checklist-390");
  await btn("Complete Field Work", dialog).click();
  await dialog.waitFor({ state: "hidden" });
  assert.equal(await current(), "SUBMITTED");
  await goto("dispatch?day=" + add(today(), -1) + "&visit=" + visitId);
  await dialog.getByRole("checkbox").check();
  await btn("Approve My Work", dialog).click();
  await dialog.waitFor({ state: "hidden" });
  assert.equal(await current(), "COMPLETED");
  await goto("jobs/" + jobId);
  await closeJob("Complete job");
  assert.equal(
    (await api("dispatch", "read", { id: visitId })).visits[0].amount,
    31400,
  );
  const info = await op("job", { id: jobId });
  assert.equal(info.stage, "COMPLETED");
  assert.equal(info.completed.length, 1);
  assert.equal(
    (
      await one(
        'SELECT count(*)::int n FROM "FinanceDoc" WHERE "jobId"=$1',
        jobId,
      )
    ).n,
    0,
  );
  console.log(
    "PASS A H I K mobile lead-to-close, reload, explicit self-approval, addition, stale tab, no invoice. Date advancement SIMULATED",
  );

  // Existing customer, distinct site, individual price and no date.
  const another = await create("Jamie", "duct");
  await goto("leads/" + another);
  await contact();
  await page.getByRole("link", { name: "Book job" }).click();
  await input("street").fill("33 Second Street");
  if (!(await page.getByLabel("Search by name").isVisible()))
    await page.getByText(/Find existing customer/).click();
  await page.getByLabel("Search by name").fill("taylor" + slug);
  await page.getByRole("button", { name: /Link Taylor/ }).click();

  assert.equal(await input("street").inputValue(), "33 Second Street");
  await input("city").fill("Springfield");
  await input("state").selectOption("MA");
  await input("zip").fill("06033");
  await page.getByText(/Check ZIP and state/).waitFor();
  await input("zip").fill("01103");
  await input("kind").selectOption("Commercial");
  await input("sizeSqFt").fill("3200");
  await input("hvac").fill("3");
  await input("custom").fill("650");
  await input("explanation").fill("Synthetic nonstandard scope");
  await page.getByLabel("I verified").check();
  await page.getByLabel("I reviewed").check();
  await btn("Confirm booking").click();
  await page.waitForURL("**/crm/jobs/*");
  const second = page.url().split("/").pop();
  const extra = await op("job", { id: second });
  assert.equal(extra.provisional.total, 65000);
  assert.equal(extra.visits.length, 0);
  assert.equal(
    (
      await one(
        'SELECT count(DISTINCT "propertyId")::int AS sites,count(DISTINCT "customerId")::int AS clients FROM "Job" WHERE id IN ($1,$2)',
        second,
        jobId,
      )
    ).sites,
    2,
  );
  assert.equal(
    (
      await one(
        'SELECT count(DISTINCT "customerId")::int AS n FROM "Job" WHERE id IN ($1,$2)',
        second,
        jobId,
      )
    ).n,
    1,
  );
  const schedule = async (time) => {
    await goto("dispatch?filter=" + second);
    await btn("Schedule").first().click();
    await input("day", dialog).fill(day);
    await input("time", dialog).fill(time);
    await input("duration", dialog).fill("45");
    await dialog.locator('[name=team][value="' + crew.id + '"]').check();
    await btn("Save visit", dialog).click();
    await dialog.waitFor({ state: "hidden" });
    return (
      await one(
        'SELECT id FROM "Visit" WHERE "jobId"=$1 AND stage=\'SCHEDULED\'',
        second,
      )
    ).id;
  };
  const newVisit = await schedule("15:30");
  await goto("dispatch?filter=" + second);
  await btn("Schedule").first().click();
  await input("day", dialog).fill(day);
  await input("time", dialog).fill("15:35");
  await input("duration", dialog).fill("45");
  await dialog.locator('[name=team][value="' + crew.id + '"]').check();
  await btn("Save visit", dialog).click();
  await dialog.getByText(/overlapping visit/).waitFor();
  assert.equal(await input("time", dialog).inputValue(), "15:35");
  await btn("Close", dialog).click();
  await goto("dispatch?day=" + day + "&visit=" + newVisit);
  await status("Cancel visit");
  const again = await schedule("15:30");
  assert.notEqual(newVisit, again);
  await goto("dispatch?day=" + day + "&visit=" + again);
  await btn("Reschedule", dialog).click();
  await input("time", dialog).fill("16:45");
  await input("reason", dialog).fill("New availability");
  await btn("Confirm changes", dialog).click();
  await dialog.waitFor({ state: "hidden" });
  assert.equal(
    local((await one('SELECT start FROM "Visit" WHERE id=$1', again)).start),
    day + " 16:45",
  );
  await goto("dispatch?day=" + day + "&visit=" + again);
  await status("Cancel visit");
  await goto("jobs/" + second);
  await input("body", page.locator(".actions")).fill("Optional extra pass");
  await input("amount").fill("45");
  await btn("Propose work").click();
  await input("evidence").fill("Customer agreed by phone");
  await btn("Approve addition").click();
  await page.getByText("Customer withdrew approval").click();
  await page
    .getByLabel("Withdrawal reason")
    .fill("Customer cancelled before the visit");
  await btn("Record withdrawal").click();
  await page.getByText(/Withdrawn · Customer/).waitFor();
  await page.getByLabel(/Cancellation reason/).fill("Customer cancelled");
  await closeJob("Cancel job");
  assert.equal((await op("job", { id: second })).stage, "CANCELLED");
  console.log(
    "PASS C E G linked customer, independent property, manual quote, undated job, cancellation, rebooking, move and close",
  );

  await goto("leads/" + another);
  await btn("Return to qualification").click();
  await page.waitForURL(
    (url) =>
      url.pathname.includes("/leads/") && !url.pathname.endsWith(another),
  );
  const successor = page.url().split("/").pop();
  assert.equal(
    (await op("detail", { id: successor })).view.fields.street,
    "33 Second Street",
  );
  assert.equal((await op("detail", { id: another })).successor, successor);
  await contact("Call back later", true);
  await page.getByLabel("Contact result").selectOption("Declined service");
  await page.getByLabel("Refusal scope").selectOption("Partial");
  await input("note").fill("Declined only dryer service");
  await input("nextStep").fill("Discuss alternative");
  await btn("Log contact").click();
  await page
    .getByText("Declined service · Partial", { exact: true })
    .first()
    .waitFor();
  const partial = await op("detail", { id: successor });
  assert.equal(partial.calls[0].state, "Open");
  await page.getByLabel("Contact result").selectOption("Not interested");
  await page.getByLabel("Refusal scope").selectOption("Final");
  await input("note").fill("Declined entire scope");
  await input("nextStep").fill("Close");
  await btn("Close lead").click();
  await page
    .getByText("Not interested · Final", { exact: true })
    .first()
    .waitFor();
  const final = await op("detail", { id: successor });
  assert.equal(final.view.fields.status, "LOST");
  assert.equal(final.calls[0].state, "Cancelled");
  console.log(
    "PASS linked requalification after cancelled job, partial and final refusal with callback cancellation",
  );
  const household = { firstName: "Sam", phone: "+1 (860) 555-0149" };
  const first = await api("customers", "create", {
    ...household,
    reviewed: "yes",
  });
  await api("customers", "create", { ...household, firstName: "Lane" }, 400);
  const family = await api("customers", "create", {
    ...household,
    firstName: "Lane",
    reviewed: "yes",
  });
  assert.notEqual(first.id, family.id);
  const phoneOnly = await api("leads", "create", {
    ...household,
    requestedCode: "dryer",
    requestKey: randomUUID(),
  });
  const inbound = await op("detail", phoneOnly);
  assert.equal(inbound.view.fields.phone, "+18605550149");
  for (const via of ["Inbound call", "Inbound SMS"]) {
    const lead = await op("detail", phoneOnly);
    await op("contact", {
      ...phoneOnly,
      requestKey: randomUUID(),
      version: lead.view.fields.version,
      outcome: "Reached customer",
      note: via,
      nextStep: "Arrange follow-up",
      day: add(today(), 365),
      time: "10:15",
    });
  }
  const history = await op("detail", phoneOnly);
  assert.equal(history.calls.length, 2);
  assert.equal(history.contacts.length, 2);
  console.log(
    "PASS distinct household contacts, phone-only lead, two next-year reminders, simulated inbound notes",
  );
  await checkLayout(page, layoutId);
  const samples = await probeOperations(owner, pid);
  assert.ok(samples.every((x) => x.errors === 0));
}
