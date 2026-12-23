import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { add, today } from "../../src/crm/time.ts";
import { preliminary } from "../../src/crm/operations.ts";

export async function directBooking({ origin, owner, page, query }) {
  assert.equal(origin, "http://127.0.0.1:17848");
  const send = async (area, action, data = {}, status = 200) => {
    const r = await owner.post(origin + "/api/crm", {
      headers: { origin },
      data: { area, action, ...data },
    });
    const body = await r.json();
    assert.equal(
      r.status(),
      status,
      action + " " + r.status() + " " + (body.error || ""),
    );
    return body;
  };
  const crm = (a, b, s) => send("operations", a, b, s);
  const calendar = (a, b, s) => send("dispatch", a, b, s);
  const { offers } = await crm("clients");
  const { ownerProfile: team, team: crew } = await calendar("read");
  assert.ok(team);
  const day = add(today(), 437);
  await calendar("hours", {
    day,
    kind: "EXTRA",
    id: team,
    version: String(crew.find((p) => p.id === team).version),
    start: "09:00",
    end: "18:00",
  });
  const key = randomUUID();
  const person = {
    firstName: "Sample",
    lastName: "Booking",
    email: key + "@example.invalid",
    phone: "8605550176",
    reviewed: "yes",
  };
  const service = {
    ...person,
    street: "18 Example Lane",
    city: "Glastonbury",
    state: "CT",
    zip: "06033",
    codes: "dryer,duct-repair",
    kind: "Residential",
    dryer: "Standard",
    custom: "200",
    quantities: JSON.stringify({ "duct-repair": "2" }),
    explanation: "Two repairs at an agreed synthetic price",
    approvalMethod: "Phone",
    confirmed: "yes",
    review: "yes",
    notes: "Discussed the work by phone",
    preference: "Prefers afternoon visits",
  };
  const price = preliminary(offers, service);
  assert.equal(price.error, "");
  assert.equal(price.custom, 40000);
  const draft = {
    ...service,
    requestKey: key,
    total: String(price.total),
    quote: JSON.stringify(price.lines.map((l) => l.revision)),
  };
  const timing = {
    day,
    time: "09:15",
    team,
    duration: "45",
    before: "15",
    after: "10",
  };
  const slots = await calendar("suggest", timing);
  assert.deepEqual(slots.suggestions[0], { day, time: "09:15", end: "10:00" });
  const count = async () =>
    (
      await query(
        `SELECT (SELECT count(*) FROM "Customer") customers,(SELECT count(*) FROM "Property") properties,(SELECT count(*) FROM "Lead") leads,(SELECT count(*) FROM "Job") jobs,(SELECT count(*) FROM "Visit") visits,(SELECT count(*) FROM "CrmIntent") receipts,(SELECT count(*) FROM "BookingReceipt") bookings,(SELECT count(*) FROM "TeamNote") notes`,
      )
    ).rows[0];
  const start = await count();
  await crm("direct", { ...draft, ...timing, time: "08:30" }, 409);
  await crm("direct", { ...draft, ...timing, total: "1" }, 400);
  await crm(
    "direct",
    { ...draft, ...timing, preference: "Gate code 3456" },
    400,
  );
  assert.deepEqual(await count(), start);
  const request = { ...draft, ...timing };
  const [created, retry] = await Promise.all([
    crm("direct", request),
    crm("direct", request),
  ]);
  assert.deepEqual(retry, created);
  const saved = await count();
  assert.equal(saved.leads, start.leads);
  for (const key of ["customers", "properties", "jobs", "visits", "receipts"])
    assert.equal(Number(saved[key]), Number(start[key]) + 1);
  assert.equal(Number(saved.notes), Number(start.notes) + 2);
  await crm("direct", { ...request, time: "16:00" }, 409);
  await crm(
    "direct",
    {
      ...request,
      requestKey: randomUUID(),
      outside: "yes",
      outsideReason: "Synthetic exception",
    },
    409,
  );
  assert.deepEqual(await count(), saved);
  assert.equal(
    (await calendar("suggest", timing)).suggestions[0].time,
    "10:25",
  );
  const {
    jobs: [job],
  } = await calendar("jobLookup", { jobId: created.jobId });
  assert.equal(job.amount, price.total);
  assert.equal(job.visits[0].stage, "CONFIRMED");
  for (const q of [
    job.ref,
    "Sample Booking",
    "(860) 555-0176",
    "18 Example Lane",
    job.service.split(", ")[0],
  ]) {
    const results = await calendar("jobLookup", { q });
    assert.ok(results.jobs.some((j) => j.jobId === created.jobId));
  }
  assert.deepEqual((await calendar("jobLookup", { q: randomUUID() })).jobs, []);
  const extra = {
    ...timing,
    time: "08:00",
    before: "0",
    after: "0",
    jobId: created.jobId,
    requestKey: randomUUID(),
    outside: "yes",
    outsideReason: "Synthetic owner requested an early appointment",
  };
  await calendar("book", { ...extra, outsideReason: "" }, 400);
  await calendar("book", extra, 409);
  const other = crew.find((t) => t.enabled && t.id !== team);
  if (other)
    await calendar(
      "book",
      { ...extra, team: other.id, expected: job.expected, additional: "yes" },
      403,
    );
  const addition = await calendar("book", {
    ...extra,
    expected: job.expected,
    additional: "yes",
  });
  await calendar(
    "book",
    {
      ...extra,
      expected: job.expected,
      additional: "yes",
      outsideReason: "Changed after submission",
    },
    409,
  );
  await calendar(
    "book",
    {
      ...extra,
      requestKey: randomUUID(),
      expected: job.expected,
      additional: "yes",
      time: "14:00",
    },
    409,
  );
  const updated = await calendar("read", { id: addition.id });
  assert.ok(
    updated.events.some(
      (e) =>
        e.body?.includes("Owner confirmed an exception") &&
        e.body.includes(extra.outsideReason),
    ),
  );
  await calendar("move", {
    ...timing,
    time: "13:00",
    id: addition.id,
    version: "1",
    reason: "Test move",
  });
  await calendar("transition", {
    id: addition.id,
    version: "2",
    status: "CANCELLED",
    reason: "Test cancelled",
  });
  const {
    matches: [existing],
  } = await crm("clients", { customerId: created.customerId });
  const repeat = {
    ...draft,
    customerId: existing.id,
    customerVersion: existing.updatedAt,
  };
  const secondary = await crm("direct", {
    ...repeat,
    street: "25 Example Lane",
    hvac: "1",
    access: "Use the side gate.",
    requestKey: randomUUID(),
  });
  assert.equal(secondary.visitId, "");
  assert.notEqual(secondary.propertyId, created.propertyId);
  assert.equal(secondary.customerId, existing.id);
  const prior = await crm("clients", { repeat: secondary.jobId });
  assert.equal(prior.repeat.customerId, existing.id);
  assert.equal(prior.repeat.propertyId, secondary.propertyId);
  assert.equal(prior.repeat.previousTotal, price.total);
  assert.equal(JSON.parse(prior.repeat.quantities)["duct-repair"], "2");
  assert.equal(prior.repeat.duration, "");
  assert.doesNotMatch(
    JSON.stringify(prior),
    /Use the side gate|Two repairs at an agreed|Phone"|approvalMethod|paymentId|receiptId|invoiceId/,
  );
  await crm(
    "clients",
    { repeat: secondary.jobId, customerId: existing.id },
    400,
  );
  await crm("clients", { repeat: randomUUID() }, 400);
  const next = async () =>
    (await calendar("jobLookup", { jobId: secondary.jobId })).jobs[0];
  const initialSite = await next();
  const firstSlot = {
    ...timing,
    time: "11:00",
    jobId: secondary.jobId,
    requestKey: randomUUID(),
  };
  const firstCounts = await count();
  await calendar("book", firstSlot, 409);
  assert.deepEqual(await count(), firstCounts);
  assert.equal(initialSite.instructions, "Use the side gate.");
  assert.match((await next()).service, /× 2/);
  const scoped = { property: secondary.propertyId };
  const pinned = await send("timeline", "add", {
    ...scoped,
    body: "Meet at the blue door.",
    category: "Property",
    visibility: "Operational Team",
    pin: "yes",
    requestKey: randomUUID(),
  });
  const pins = async () =>
    (await send("timeline", "pins", { job: secondary.jobId })).rows.some(
      (r) => r.noteId === pinned.id,
    );
  assert.equal(await pins(), true);
  // Simulate the version change independently of the address editor.
  await query(
    'UPDATE "Property" SET street=$2,hvac=$3,"addressVersion"="addressVersion"+1,"confirmedVersion"=NULL,"confirmedAt"=NULL,"confirmedBy"=NULL,access=NULL WHERE id=$1',
    [secondary.propertyId, "27 Example Lane", "Single standard HVAC"],
  );
  assert.equal(await pins(), false);
  assert.equal((await next()).instructions, "");
  assert.notEqual((await next()).expected, initialSite.expected);
  const afterPin = await count();
  await calendar("book", { ...firstSlot, expected: initialSite.expected }, 409);
  assert.deepEqual(await count(), afterPin);
  const reviewed = { ...firstSlot, expected: (await next()).expected };
  const scheduled = await calendar("book", reviewed);
  assert.deepEqual(await calendar("book", reviewed), scheduled);
  const afterRetry = await count();
  assert.equal(+afterRetry.visits, +afterPin.visits + 1);
  assert.equal(+afterRetry.bookings, +afterPin.bookings + 1);
  console.log(
    "PASS first visit rejects omitted and stale job review without a visit or receipt",
  );
  assert.ok(
    (await send("timeline", "read", scoped)).rows.some(
      (n) =>
        n.noteId === pinned.id &&
        n.location.includes("25 Example Lane") &&
        !n.pinned,
    ),
  );
  console.log(
    "PASS service quantity, deferred instructions, stale pin suppression and historical address",
  );

  await crm(
    "direct",
    {
      ...repeat,
      propertyId: created.propertyId,
      siteVersion: "0",
      requestKey: randomUUID(),
    },
    409,
  );
  console.log(
    "PASS direct booking, rollback, replay, crew scope, buffers, existing job search, additional visit, stale schedule, move, cancellation and return customer",
  );
  const shot = async (name) => {
    if (process.env.CRM2_SHOTS === "yes")
      await page.screenshot({
        path: "test-results/crm2/direct-" + name + ".png",
      });
  };
  const btn = (name) => page.getByRole("button", { name, exact: true });
  const field = (name) => page.locator('.booking [name="' + name + '"]');
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto(
    origin +
      "/admin/crm/dispatch?day=" +
      day +
      "&customer=" +
      existing.id +
      "&property=" +
      created.propertyId,
  );
  await btn("Change customer").waitFor();
  assert.equal(await field("propertyId").inputValue(), created.propertyId);
  await field("confirmed").check();
  await field("service").selectOption("dryer");
  await field("approvalMethod").selectOption("Phone");
  await field("duration").fill("30");
  await page.waitForFunction(
    () =>
      document.querySelector('.booking [name="time"]')?.value === "09:00" ||
      document.querySelector('.booking [name="time"]')?.value === "10:10",
  );
  await shot("desktop");
  await page.setViewportSize({ width: 375, height: 812 });
  assert.equal(
    await page
      .locator("dialog[open]")
      .evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
    true,
  );
  await shot("mobile");
  await field("time").fill("09:30");
  await field("review").check();
  await btn("Create & Schedule Job").click();
  await page
    .locator(".booking [role=alert]")
    .filter({ hasText: "overlapping" })
    .waitFor();
  assert.equal(await field("propertyId").inputValue(), created.propertyId);
  await field("time").fill("14:30");
  await field("review").check();
  await btn("Create & Schedule Job").click();
  await page
    .getByText(/Job created and visit confirmed.*14:30.*15:00/)
    .waitFor();
  await page.locator('.slot[data-selected="true"]').first().waitFor();
  await shot("done");
  await page.getByRole("button", { name: "View Calendar" }).click();
  assert.ok(await page.locator('.slot[data-selected="true"]:focus').count());
  assert.equal(
    await page
      .getByRole("link", { name: "Open Customer", exact: true })
      .getAttribute("href"),
    "/admin/crm/customers/" + existing.id,
  );
  await page.goto(origin + "/admin/crm/dispatch?repeat=" + secondary.jobId);
  await page.getByText("Book Again · New job").waitFor();
  assert.equal(
    await page.locator(".selected-address").innerText(),
    "27 Example Lane, Glastonbury, CT, 06033",
  );
  await page.getByText(/HVAC count unknown/).waitFor();
  assert.equal(await field("propertyId").inputValue(), secondary.propertyId);
  assert.equal(await field("access").inputValue(), "");
  assert.equal(await field("confirmed").isChecked(), false);
  assert.equal(await field("custom").inputValue(), "");
  assert.equal(
    await page.getByLabel(/Quantity · Air Duct Repair/).inputValue(),
    "2",
  );
  await field("custom").fill("210");
  await field("explanation").fill("Two repairs with current approval");
  await page.getByText(/Change from prior scope \+\$20/).waitFor();
  await field("confirmed").check();
  await field("approvalMethod").selectOption("Phone");
  await field("review").check();
  const repeatCounts = await count();
  const requestAgain = page.waitForResponse(
    (r) =>
      r.url().endsWith("/api/crm") &&
      r.request().postDataJSON()?.action === "direct",
  );
  await btn("Save Job Without Scheduling").click();
  const newJob = await (await requestAgain).json();
  await page.getByText("Job saved without scheduling.").waitFor();
  assert.notEqual(newJob.jobId, secondary.jobId);
  assert.equal(newJob.customerId, existing.id);
  assert.equal(newJob.propertyId, secondary.propertyId);
  const afterRepeat = await count();
  assert.equal(Number(afterRepeat.jobs), Number(repeatCounts.jobs) + 1);
  for (const key of ["customers", "properties", "visits", "leads", "notes"])
    assert.equal(afterRepeat[key], repeatCounts[key]);
  assert.equal(
    (await crm("job", { id: secondary.jobId })).provisional.total,
    price.total,
  );
  assert.equal(
    (await crm("job", { id: newJob.jobId })).provisional.total,
    price.total + 2000,
  );
  console.log(
    "PASS Book Again creates an independent job and preserves the previous price and customer",
  );
  console.log(
    "PASS customer profile to calendar, mobile conflict recovery, confirmation and selected visit",
  );
  await (
    await import("./operations-profile.mjs")
  ).operationsDay({
    send,
    crm,
    page,
    query,
    person,
    team,
    day,
    origin,
    offers,
  });
  await (
    await import("./completion.mjs")
  ).directCompletion({ crm, calendar, query, offers, team, page, origin });
}
