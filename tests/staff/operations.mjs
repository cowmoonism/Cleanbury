import { changeOrders } from "./change-orders.mjs";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { today, add, local } from "../../src/crm/time.ts";
import {
  checkLayout,
  bookingReview,
  contactReview,
  dayReview,
  dialogReview,
} from "./operations-layout.mjs";
import { probeOperations } from "../../scripts/operations-load.mjs";
import { mock, processOne } from "../../src/server/delivery.ts";
import pg from "pg";
export async function operationsSuite({
  password,
  origin,
  page,
  owner,
  query,
  pid,
  bundle,
}) {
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
    // The #closeout fragment can emit a same-document navigation before the reload.
    const [write] = await Promise.all([
      page.waitForResponse(
        (r) =>
          r.url() === origin + "/api/crm" &&
          r.request().method() === "POST" &&
          r.request().postDataJSON()?.action === "close",
      ),
      page.waitForEvent("load"),
      btn(name).click(),
    ]);
    assert.equal(write.status(), 200);
    await input("amount").waitFor({ state: "detached" });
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
  await goto("leads");
  await page
    .locator('td a[href="/admin/crm/leads/' + layoutId + '"]')
    .filter({ hasText: "Morgan" })
    .click();
  await page.getByRole("heading", { name: "Contact history" }).waitFor();
  await contact("No answer", true);
  await contactReview(page, false);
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
      "postgresql://cb_worker@127.0.0.1:" +
      (process.env.CB_TEST_PORT === "15432" ? "15432" : "55432") +
      "/cleanbury_domain_test",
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
  await contactReview(page, true);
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
  // Continue the actual mobile Website 2.0 inquiry through closeout.
  const { id } = bundle;
  await goto("leads/" + id);
  const originalSubmission = page.locator("section.tile").filter({
    has: page.getByRole("heading", { name: "Original submission" }),
  });
  await originalSubmission
    .locator(".item")
    .filter({ hasText: "Fresh Home Bundle" })
    .waitFor();
  await originalSubmission
    .locator(".item")
    .filter({ hasText: "service-request-v2" })
    .waitFor();
  await originalSubmission
    .locator(".item")
    .filter({ hasText: "Delivered" })
    .waitFor();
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
  await page.locator('[name="approvalMethod"]').selectOption("Phone");
  await page.getByLabel("I reviewed").check();
  await form.getByText(/Preliminary · \$279.00/).waitFor();
  console.log("Booking filled", await height());
  await snap("filled-390");
  await bookingReview(page, day, crew.id);
  // A failed late scheduling guard must roll back conversion and all new records.
  const counts = async () =>
    one(
      `SELECT (SELECT count(*) FROM "Customer") customers,(SELECT count(*) FROM "Property") properties,(SELECT count(*) FROM "Job") jobs,(SELECT count(*) FROM "Visit") visits,(SELECT count(*) FROM "CrmIntent") intents`,
    );
  const baseCounts = await counts();
  await input("day").fill(add(today(), -2));
  await page.locator('[name="approvalMethod"]').selectOption("Phone");
  await page.getByLabel("I reviewed").check();
  await btn("Confirm booking").click();
  await page
    .locator("#crm2 [role=alert]")
    .filter({ hasText: "future visit" })
    .waitFor();
  assert.deepEqual(await counts(), baseCounts);
  await input("day").fill(day);
  await page.locator('[name="approvalMethod"]').selectOption("Phone");
  await page.getByLabel("I reviewed").check();
  await input("time").fill("07:45");
  await page.locator('[name="approvalMethod"]').selectOption("Phone");
  await page.getByLabel("I reviewed").check();
  await btn("Confirm booking").click();
  const conflict = page
    .locator("#crm2 [role=alert]")
    .filter({ hasText: "outside working hours" });
  await conflict.waitFor();
  assert.deepEqual(await counts(), baseCounts);
  await input("time").fill("12:00");
  await conflict.waitFor({ state: "hidden" });
  await page.locator('[name="approvalMethod"]').selectOption("Phone");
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
    if (label === "Cancel visit") await dialog.waitFor({ state: "hidden" });
    else {
      await dialog.getByText("Visit updated.", { exact: true }).waitFor();
      await dialog
        .locator(
          ".state." +
            {
              "On my way": "EN_ROUTE",
              Arrived: "ARRIVED",
              "Start work": "IN_PROGRESS",
            }[label],
        )
        .waitFor();
    }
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
  await status("On my way");
  await status("Arrived");
  await status("Start work");
  assert.equal(await btn("+ Add Service / Edit Pricing", dialog).count(), 1);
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
  await op(
    "perform",
    {
      id: jobId,
      version: String(activeInfo.revision),
      addition: activeInfo.additions[0].id,
      requestKey: randomUUID(),
      visitId: randomUUID(),
      visitVersion: String(
        activeInfo.visits.find((v) => v.id === visitId).version,
      ),
    },
    400,
  );
  await btn("Record performed work").click();
  await page.getByText(/Performed · In progress/).waitFor();

  await query(
    `UPDATE "Visit" SET start=start-interval '1 day',"end"="end"-interval '1 day' WHERE id=$1`,
    [visitId],
  );
  await goto("day");
  await dayReview(page);
  await page.getByRole("link", { name: "Continue visit" }).first().click();
  await dialog.waitFor();
  await page.reload();
  await dialog.waitFor();
  await dialog.locator('[name="done"]').first().check();
  for (const sel of await dialog.locator("select[name^=result]").all())
    await sel.selectOption("Done");
  await input("notes", dialog).fill("Synthetic work complete");
  await input("serviceDate", dialog).fill(today());
  if (await input("early", dialog).count())
    await input("early", dialog).check();
  await snap("checklist-390");
  await dialogReview(page);
  await btn("Submit Report", dialog).click();
  await btn("Approve My Work", dialog).waitFor();
  assert.equal(await current(), "SUBMITTED");
  const submission = await api("field", "detail", { id: visitId });
  assert.equal(submission.ownSubmission, true);
  const pinned = submission.templates[0];
  const publish = (version, items) =>
    api("field", "publish", {
      code: pinned.code,
      version: String(version),
      items: JSON.stringify(items),
    });
  await publish(pinned.version, [
    { label: "For future work only", required: true, photo: true },
  ]);
  await api(
    "field",
    "approve",
    {
      id: visitId,
      reason: "",
      version: String(submission.version),
      requestKey: randomUUID(),
    },
    403,
  );
  await page.goto(origin + "/admin/field?item=" + visitId);
  await page.getByRole("link", { name: "Review my visit" }).click();
  await dialog.waitFor();
  await dialog.getByText("Correct my report before approval").click();
  await input("reason", dialog).fill("Add missing details");
  await btn("Return to field work", dialog).click();
  await btn("Submit Report", dialog).waitFor();
  assert.equal(
    await input("serviceDate", dialog).inputValue(),
    submission.report.serviceDate,
  );
  assert.equal(await current(), "IN_PROGRESS");
  assert.equal(
    await input("notes", dialog).inputValue(),
    "Synthetic work complete",
  );
  await input("notes", dialog).fill("Synthetic work complete with corrections");
  if (await input("early", dialog).count())
    await input("early", dialog).check();
  await btn("Submit Report", dialog).click();
  await btn("Approve My Work", dialog).waitFor();
  await dialog.getByRole("checkbox").check();
  await btn("Approve My Work", dialog).click();
  await dialog.getByRole("link", { name: "Review & close job" }).waitFor();
  assert.equal(await current(), "COMPLETED");
  const revised = await api("field", "detail", { id: visitId });
  assert.deepEqual(revised.templates, submission.templates);
  assert.deepEqual(revised.revisions[1].templates, submission.templates);
  await publish(pinned.version + 1, pinned.items);
  assert.deepEqual(
    revised.revisions.map((r) => r.decision),
    ["changes", "approve"],
  );
  await api(
    "dispatch",
    "correctMyWork",
    { id: visitId, version: String(revised.version), reason: "After approval" },
    403,
  );
  console.log(
    "PASS manager path routes own report to explicit correction, history and separate approval",
  );
  await dialog.getByRole("link", { name: "Review & close job" }).click();
  await closeJob("Complete job");
  assert.equal(
    (await api("dispatch", "read", { id: visitId })).visits[0].amount,
    31400,
  );
  const info = await op("job", { id: jobId });
  assert.equal(info.stage, "COMPLETED");
  await page.getByRole("link", { name: "Book Again", exact: true }).click();
  await dialog.getByText("Book Again · New job").waitFor();
  assert.equal(await input("duration", dialog).inputValue(), "90");
  assert.equal(await input("review", dialog).isChecked(), false);
  assert.equal(await input("confirmed", dialog).isChecked(), false);
  assert.equal(await input("approvalMethod", dialog).inputValue(), "");
  assert.equal(await input("access", dialog).inputValue(), "");
  assert.equal(await input("notes", dialog).inputValue(), "");
  await dialog.getByText(/Fresh Home Bundle · \$279/).waitFor();
  await btn("Close", dialog).click();
  console.log(
    "PASS completed job repeat uses approved service and duration without reusing approval, notes or additions",
  );
  const finalLead = await op("detail", { id });
  assert.equal(finalLead.view.fields.status, "CONVERTED");
  assert.equal(finalLead.job.id, jobId);
  assert.equal(finalLead.contacts.length, 1);
  assert.equal(
    Object.fromEntries(finalLead.view.facts)["Form page"],
    "pricing.html",
  );
  assert.equal(
    (
      await one(
        `SELECT count(*)::int AS n FROM "Job" j
     JOIN "Lead" l ON l.id=j."leadId" AND l."customerId"=j."customerId" AND l."propertyId"=j."propertyId"
     JOIN "Property" p ON p.id=j."propertyId" AND p."confirmedVersion"=p."addressVersion"
     JOIN "Visit" v ON v."jobId"=j.id
     JOIN "Assignment" a ON a."visitId"=v.id AND a."technicianId"=$3
     JOIN "OutboxEvent" o ON o."leadId"=l.id AND o.type='lead.created' AND o.state='DELIVERED'
     WHERE l.id=$1 AND v.id=$2 AND v.stage='COMPLETED' AND j.stage='COMPLETED'`,
        id,
        visitId,
        crew.id,
      )
    ).n,
    1,
  );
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
  await page.getByLabel("Search by name").fill(bundle.email.split("@")[0]);
  await page.getByRole("button", { name: /Link Taylor/ }).click();

  assert.equal(await input("street").inputValue(), "33 Second Street");
  await input("access").evaluate((el) =>
    el.closest("details")?.setAttribute("open", ""),
  );
  await input("access").fill("Synthetic instruction");
  await input("city").fill("Springfield");
  assert.equal(await input("access").inputValue(), "");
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
  await page.locator('[name="approvalMethod"]').selectOption("Phone");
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
    await dialog.waitFor();
    assert.equal(
      await btn("Existing Job", dialog).getAttribute("aria-pressed"),
      "true",
    );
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
  await btn("View Visit", dialog).waitFor();
  await btn("Reschedule", dialog).waitFor();
  await btn("Add Additional Visit", dialog).click();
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
  const decision = page.waitForResponse(
    (r) =>
      r.request().method() === "POST" &&
      r.request().postDataJSON()?.action === "decide",
  );
  await input("evidence").blur();
  assert.equal(
    await input("evidence").inputValue(),
    "Customer agreed by phone",
  );
  await btn("Approve addition").press("Enter");
  assert.equal((await decision).status(), 200);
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
  const returned = page.waitForResponse(
    (r) =>
      r.request().method() === "POST" &&
      r.request().postDataJSON()?.action === "return",
  );
  await btn("Return to qualification").press("Enter");
  assert.equal((await returned).status(), 200);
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
  // Replace an approved, unstarted quote without changing the original snapshot.
  const revisionLead = await create("Review", "fresh-home");
  const identify = async () =>
    (await op("detail", { id: revisionLead })).view.fields.version;
  await op("contact", {
    id: revisionLead,
    version: await identify(),
    requestKey: randomUUID(),
    outcome: "Reached customer",
    note: "Review scope",
    nextStep: "Book",
  });
  const addReminder = (scope, time) => ({
    mode: "Add",
    ...scope,
    reason: "Confirm access",
    day: add(today(), 3),
    time,
    requestKey: randomUUID(),
  });
  const promises = [];
  for (const [i, mode] of [
    "Keep",
    "Complete",
    "Cancel",
    "Reschedule",
  ].entries()) {
    const b = addReminder({ lead: revisionLead }, "10:0" + i);
    const { id } = await op("remind", b);
    assert.equal((await op("remind", b)).id, id);
    if (i === 0) {
      const scope = { lead: revisionLead };
      const before = await op("reminders", scope);
      await op(
        "remind",
        {
          id,
          mode: "Reassign",
          version: "1",
          assignee: before.staff.find((s) => s.self).id,
          requestKey: randomUUID(),
        },
        400,
      );
      assert.deepEqual(await op("reminders", scope), before);
    }
    promises.push({
      id,
      version: 1,
      mode,
      ...(mode === "Reschedule" ? { day: add(today(), 7), time: "14:30" } : {}),
    });
  }
  await goto("booking/" + revisionLead);
  const controls = page.locator(".reminder-review select");
  await controls.first().waitFor();
  assert.equal(await controls.count(), 4);
  for (const c of await controls.all())
    assert.equal(await c.inputValue(), "Keep");
  await controls.nth(3).selectOption("Reschedule");
  await page.getByLabel("Reminder date").fill(add(today(), 7));
  await page.getByLabel("Reminder time (ET)").fill("14:30");
  await snap("conversion-reminders-390");
  const newBooking = {
    ...duplicate,
    id: revisionLead,
    version: await identify(),
    firstName: "Review",
    odor: "yes",
    email: "review" + slug + "@example.invalid",
    time: "14:00",
    requestKey: randomUUID(),
    reviewed: "yes",
    reminders: JSON.stringify(promises),
  };
  await op("remind", {
    mode: "Snooze",
    id: promises[0].id,
    version: "1",
    requestKey: randomUUID(),
  });
  await op("book", newBooking, 409);
  promises[0].version = 2;
  newBooking.reminders = JSON.stringify(promises);
  await op("book", { ...newBooking, day: add(today(), -2) }, 400);
  assert.equal((await op("reminders", { lead: revisionLead })).rows.length, 4);
  const initial = await op("book", newBooking);
  assert.deepEqual(await op("book", newBooking), initial);
  const pendingReminders = await op("reminders", { job: initial.jobId });
  assert.equal(pendingReminders.rows.length, 2);
  const [keep, moved] = pendingReminders.rows;
  assert.equal(keep.id, promises[0].id);
  assert.equal(keep.state, "Snoozed");
  assert.equal(keep.originalDue, add(today(), 3) + " 10:00");
  assert.equal(keep.due, add(today(), 3) + " 10:15");
  assert.equal(keep.visitId, initial.visitId);
  assert.equal(keep.leadId, revisionLead);
  assert.equal(moved.id, promises[3].id);
  assert.equal(moved.due, add(today(), 7) + " 14:30");
  for (const scope of [
    { customer: keep.customerId },
    { property: keep.propertyId },
    { visit: initial.visitId },
    { lead: revisionLead },
  ]) {
    const visible = (await op("reminders", scope)).rows;
    assert.ok(visible.some((r) => r.id === keep.id));
    assert.ok(visible.some((r) => r.id === moved.id));
  }
  for (const [index, bucket] of [
    [1, "Completed"],
    [2, "Cancelled"],
  ]) {
    const closed = (await op("reminders", { job: initial.jobId, bucket })).rows;
    assert.equal(closed.length, 1);
    assert.equal(closed[0].id, promises[index].id);
    assert.equal(closed[0].history[0].action, bucket);
  }
  assert.equal(
    (
      await one(
        `SELECT count(*)::int n FROM "OutboxEvent" WHERE "leadId"=$1 AND type='lead.followup'`,
        revisionLead,
      )
    ).n,
    6,
  );
  console.log(
    "PASS reviewed reminders, stale conversion rejected, late rollback, idempotent booking, preserved snooze and separate completion, reschedule and cancellation",
  );
  const original = await op("job", { id: initial.jobId });
  const offer = (code) => original.choices.find((x) => x.code === code);
  const revision = {
    id: initial.jobId,
    requestKey: randomUUID(),
    version: String(original.revision),
    siteVersion: String(original.property.version),
    slots: JSON.stringify(original.visits.map((v) => [v.id, v.version])),
    codes: "duct,dryer",
    total: "31900",
    quote: JSON.stringify([offer("duct").revision, offer("dryer").revision]),
    reason: "Customer selected separate services",
    approvalMethod: "Phone",
    consent: "yes",
  };
  if (offer("deodorize")) {
    const r = await op(
      "revise",
      {
        ...revision,
        codes: "deodorize",
        quote: JSON.stringify([offer("deodorize").revision]),
      },
      400,
    );
    assert.match(r.error, /odor control/i);
  }
  await op("revise", { ...revision, total: "1" }, 400);
  await op("revise", { ...revision, slots: "[]" }, 409);
  await op("revise", { ...revision, consent: "" }, 400);
  assert.equal((await op("job", { id: initial.jobId })).stage, "OPEN");
  await goto("jobs/" + initial.jobId);
  await page.getByText("Change services before work").click();
  const changes = page
    .locator("details")
    .filter({ hasText: "Change services before work" });
  await changes.getByLabel(offer("fresh-home").name, { exact: true }).uncheck();
  for (const c of ["duct", "dryer"])
    await changes.getByLabel(offer(c).name, { exact: true }).check();
  await changes.getByText(/Revised preliminary price.*319/).waitFor();
  await changes.getByLabel("Reason and approval details").fill(revision.reason);
  await changes.locator('[name="approvalMethod"]').selectOption("Text message");
  await changes.getByLabel(/Customer approved the revised/).check();
  await snap("revision-390");
  const replace = btn("Replace job", changes);
  await replace.evaluate((el) =>
    el.scrollIntoView({ block: "center", behavior: "instant" }),
  );
  assert.ok(await replace.evaluate((el) => el.form.checkValidity()));
  const [replacement] = await Promise.all([
    page.waitForResponse(
      (r) =>
        r.url() === origin + "/api/crm" &&
        r.request().method() === "POST" &&
        r.request().postDataJSON()?.action === "revise",
    ),
    replace.click(),
  ]);
  assert.equal(replacement.status(), 200);
  await page.waitForURL(
    (u) => u.pathname.includes("/jobs/") && !u.pathname.endsWith(initial.jobId),
  );
  const updated = await op("job", { id: page.url().split("/").pop() });
  assert.equal(updated.provisional.total, 31900);
  assert.equal(updated.provisional.previousJob, initial.jobId);
  assert.equal(updated.items.length, 2);
  assert.equal(updated.visits.length, 1);
  assert.equal(updated.visits[0].start, day + " 14:00");
  assert.equal(updated.visits[0].stage, "CONFIRMED");
  const prior = await op("job", { id: initial.jobId });
  assert.equal(prior.provisional.total, 27900);
  assert.equal(prior.stage, "CANCELLED");
  assert.equal(prior.canReturn, false);
  assert.equal((await op("reminders", { job: initial.jobId })).rows.length, 2);
  const note = await api("timeline", "add", {
    customer: keep.customerId,
    visibility: "Office Only",
    category: "General",
    body: "Confirm access after service.",
    requestKey: randomUUID(),
  });
  const privateNote = await api("timeline", "add", {
    customer: keep.customerId,
    visibility: "Owner Only",
    category: "General",
    body: "Owner review.",
    requestKey: randomUUID(),
  });
  await op("remind", addReminder({ teamNote: privateNote.id }, "11:00"), 403);
  await op(
    "remind",
    addReminder({ job: jobId, property: keep.propertyId }, "11:00"),
    400,
  );
  for (const scope of [
    { teamNote: note.id },
    { customer: keep.customerId },
    { property: keep.propertyId },
    { job: jobId },
    { visit: visitId },
  ]) {
    const task = await op("remind", addReminder(scope, "11:00"));
    const target = scope.teamNote ? { customer: keep.customerId } : scope;
    const originalTask = (await op("reminders", target)).rows.find(
      (r) => r.id === task.id,
    );
    assert.ok(originalTask);
    await op("remind", {
      id: task.id,
      mode: "Complete",
      version: "1",
      requestKey: randomUUID(),
    });
    await op(
      "remind",
      { id: task.id, mode: "Cancel", version: "1", requestKey: randomUUID() },
      409,
    );
  }
  console.log(
    "PASS cancelled and completed job reminders, customer, property, visit, office note, stale save and private note denial",
  );
  assert.equal(prior.visits[0].stage, "CANCELLED");
  await op(
    "return",
    { id: revisionLead, version: await identify(), requestKey: randomUUID() },
    400,
  );
  await op("revise", revision, 409);
  const agreed = await changeOrders(op, updated.id, query);
  await goto("jobs/" + updated.id);
  await btn("+ Add Service / Edit Pricing").click();
  const editor = page.locator('.price-tools[data-editing="true"]');
  const addService = editor.getByRole("combobox", { name: "+ Add Service" });
  await addService.selectOption("chimney");
  await addService.selectOption("camera");
  await editor
    .getByLabel("Reason for change")
    .fill("Synthetic review of new work");
  await editor.getByRole("button", { name: /Review Updated Total/ }).click();
  await editor.getByLabel("Customer decision").selectOption("Partial");
  await editor.getByLabel(/Decline .*Camera/i).check();
  await btn("Show customer summary", editor).click();
  const summary = page.getByRole("dialog", { name: "Customer summary" });
  await summary.getByText("New approved total $438.00").waitFor();
  assert.doesNotMatch(
    await summary.innerText(),
    /Synthetic review|[0-9a-f-]{36}/i,
  );
  await snap("partial-approval");
  await btn("Return to Owner", summary).click();
  await btn("Cancel change", editor).click();
  assert.equal((await op("job", { id: updated.id })).revision, agreed.revision);
  await api("dispatch", "transition", {
    id: agreed.visits[0].id,
    version: String(agreed.visits[0].version),
    status: "CANCELLED",
    reason: "Release test slot",
  });
  await op("close", {
    id: updated.id,
    version: String(agreed.revision),
    status: "CANCELLED",
    body: "Customer cancelled",
    requestKey: randomUUID(),
  });
  assert.equal((await op("job", { id: initial.jobId })).canReturn, true);
  console.log(
    "PASS approved service change, separate duct and dryer, preserved quote, slot and customer history",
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
  assert.equal(
    (await op("customers", { q: "nonexistent860@example.invalid" })).matches
      .length,
    0,
  );
  assert.ok(
    (await op("customers", { q: "(860) 555-0149" })).matches.length >= 2,
  );
  const history = await op("detail", phoneOnly);
  assert.equal(history.calls.length, 2);
  assert.equal(history.contacts.length, 2);
  console.log(
    "PASS distinct household contacts, phone-only lead, two next-year reminders, simulated inbound notes",
  );
  await goto("leads/" + phoneOnly.id);
  await btn("Cancel callback").first().click();
  await page
    .getByText(/^Cancelled ·/)
    .first()
    .waitFor();
  const remaining = await op("detail", phoneOnly);
  assert.deepEqual(remaining.calls.map((x) => x.state).sort(), [
    "Cancelled",
    "Open",
  ]);
  // A generic website inquiry must never turn into a different service by default.
  const inquiry = await one(
    `SELECT l.id FROM "Lead" l JOIN "WebsiteSubmission" w ON w."leadId"=l.id WHERE w.page='privacy' AND l."requestedCode"='other' AND w.destination='MOCK' LIMIT 1`,
  );
  await goto("leads/" + inquiry.id);
  await contact();
  await page.getByRole("link", { name: "Book job" }).click();
  await page
    .getByRole("note")
    .filter({ hasText: "no approved booking price" })
    .waitFor();
  assert.equal(
    await page
      .locator('.editor details input[type="checkbox"][value]:checked')
      .count(),
    0,
  );
  console.log(
    "PASS inquiry-only booking explains the restriction and keeps the service selection empty",
  );
  await checkLayout(page, layoutId);
  await (
    await import("./settlement.mjs")
  ).settlement({ owner, origin, job: jobId, password, page });
  const samples = await probeOperations(owner, pid);
  assert.ok(samples.every((x) => x.errors === 0));
}
