import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import pg from "pg";
import { AxeBuilder } from "@axe-core/playwright";
import { customerTimeline } from "./timeline.mjs";

export async function crmSuite({
  origin,
  url,
  owner,
  guest,
  tech,
  query,
  page,
  pageStatus,
}) {
  const send = (c, area, action, data = {}, from = origin) =>
    c.post(origin + "/api/crm", {
      data: { area, action, ...data },
      headers: { origin: from },
    });
  async function op(area, action, data = {}, status = 200, c = owner) {
    const r = await send(c, area, action, data);
    assert.equal(
      r.status(),
      status,
      area + "/" + action + " expected " + status + ", got " + r.status(),
    );
    return r.json();
  }
  const count = async (table) =>
    Number((await query('SELECT count(*) n FROM "' + table + '"')).rows[0].n);
  const events = await count("OutboxEvent");
  const conn = new pg.Client({ connectionString: url("cb_crm") });
  await conn.connect();
  try {
    for (const statement of [
      'SELECT token FROM "Session"',
      'SELECT * FROM "Account"',
      'SELECT * FROM "OutboxEvent"',
      'SELECT digest FROM "Lead"',
      'UPDATE "Lead" SET email=null',
      'UPDATE "Activity" SET success=true',
      'UPDATE "TeamNoteRevision" SET body=null',
      'DELETE FROM "TeamNote"',
      'DELETE FROM "JobLine"',
      'UPDATE "ServicePrice" SET cents=1',
      "CREATE TABLE bad(id int)",
      "SET ROLE cb_migrate",
    ])
      await assert.rejects(conn.query(statement), { code: "42501" });
  } finally {
    await conn.end();
  }
  await pageStatus(guest, "/admin/crm/dashboard", 307);
  await pageStatus(tech, "/admin/crm/customers", 404);
  await op("dashboard", "read", {}, 403, guest);
  await op("customers", "read", {}, 403, tech);
  assert.equal(
    (await send(owner, "leads", "read", {}, "https://other.invalid")).status(),
    403,
  );
  await op("customers", "create", { role: "OWNER" }, 400);
  await op("leads", "read", { page: "-1" }, 400);
  await op("customers", "create", { firstName: "Test", email: "invalid" }, 400);
  assert.equal(
    (await op("leads", "read", { q: "does-not-exist-9245" })).total,
    0,
  );
  console.log("PASS CRM grants, role, CSRF, fields, input and empty results");
  const address = {
    street: "100 Sample Lane",
    city: "Glastonbury",
    state: "CT",
    zip: "06033",
  };
  const lead = {
    firstName: "Avery",
    lastName: "Example",
    email: "ci-avery@example.invalid",
    ...address,
    requestedCode: "fresh-home",
    preferredDate: "2030-09-10",
    preferredStart: "09:00",
    preferredEnd: "12:00",
    requestKey: randomUUID(),
  };
  const { id } = await op("leads", "create", lead);
  await op("leads", "create", lead, 403);
  await op("leads", "read", { id }, 403, tech);
  await op("leads", "status", { id, status: "CONVERTED" }, 400);
  await op("leads", "status", { id, status: "CONTACTED" });
  await op("leads", "status", { id, status: "QUALIFIED" });
  await op("leads", "note", { id, body: "Confirm access before the visit." });
  const team = (await op("leads", "read", { id })).team;
  await op("leads", "assign", {
    id,
    version: "0",
    followUp: "2030-09-08",
    assigneeId: team[0].id,
  });
  const match = await op("leads", "read", { q: "Avery", filter: "QUALIFIED" });
  assert.equal(match.total, 1);
  const convert = {
    version: "1",
    id,
    confirmed: "yes",
    firstName: "Avery",
    lastName: "Example",
    email: lead.email,
    ...address,
    makeJob: "yes",
  };
  const prior = await count("Customer");
  await op("leads", "convert", { ...convert, zip: "broken" }, 400);
  assert.equal(await count("Customer"), prior);
  const parallel = await Promise.all([
    send(owner, "leads", "convert", convert),
    send(owner, "leads", "convert", convert),
  ]);
  assert.deepEqual(parallel.map((r) => r.status()).sort(), [200, 403]);
  assert.equal(await count("Customer"), prior + 1);
  const detail = await op("leads", "read", { id });
  const { customerId, propertyId } = detail.fields;
  assert.ok(detail.history.some((h) => h.action === "converted"));
  const other = {
    firstName: "Robin",
    lastName: "Sample",
    email: "ci-robin@example.invalid",
  };
  const propertiesBefore = await count("Property");
  const second = await op("customers", "create", other);
  assert.equal(await count("Property"), propertiesBefore);
  await op("customers", "create", other, 400);
  await op(
    "properties",
    "create",
    { customerId, ...address, state: "ZZ" },
    400,
  );
  const returning = await op("leads", "create", {
    ...lead,
    requestKey: randomUUID(),
  });
  await op("leads", "status", { id: returning.id, status: "CONTACTED" });
  await op("leads", "status", { id: returning.id, status: "QUALIFIED" });
  const existing = {
    version: "0",
    id: returning.id,
    customerId,
    propertyId,
    confirmed: "yes",
  };
  await op("leads", "convert", { ...existing, customerId: second.id }, 403);
  const lookupStart = Date.now();
  const choices = await op("leads", "read", {
    id: returning.id,
    options: "yes",
    q: lead.email,
  });
  console.log("Customer lookup ms", Date.now() - lookupStart);
  assert.deepEqual(
    choices.people.map((p) => p.id),
    [customerId],
  );
  const jobsBefore = await count("Job");
  await op("leads", "convert", existing);
  assert.equal(await count("Job"), jobsBefore);
  assert.equal(await count("Customer"), prior + 2);
  assert.equal(
    (await op("leads", "read", { id: returning.id })).fields.customerId,
    customerId,
  );
  await assert.rejects(
    query(
      `INSERT INTO "Job" (reference,"customerId","propertyId","updatedAt") VALUES ('JB-0000000000000001',$1,$2,now())`,
      [second.id, propertyId],
    ),
    { code: "23503" },
  );
  await op("properties", "create", {
    customerId,
    ...address,
    street: "200 Sample Lane",
    hvac: "One system",
  });
  await op("properties", "edit", {
    id: propertyId,
    version: "1",
    customerId,
    ...address,
    sizeSqFt: "900",
  });
  await op(
    "properties",
    "edit",
    { id: propertyId, version: "1", customerId: second.id, ...address },
    403,
  );
  await op(
    "jobs",
    "create",
    {
      customerId: second.id,
      propertyId,
      requestKey: randomUUID(),
      codes: "duct",
    },
    403,
  );
  const contactEdit = {
    id: customerId,
    version: (await op("customers", "read", { id: customerId })).fields.version,
    firstName: "Avery",
    lastName: "Example",
    email: "updated@example.invalid",
  };
  await op("customers", "edit", contactEdit);
  await op("customers", "edit", { ...contactEdit, firstName: "Stale" }, 409);
  assert.equal(
    (await op("customers", "read", { id: customerId })).fields.firstName,
    "Avery",
  );
  assert.equal((await op("leads", "read", { id })).fields.email, lead.email);
  const jobId = detail.related.find((r) => r.area === "jobs").id;
  const before = await op("jobs", "read", { id: jobId });
  assert.match(before.prices[0].price, /279/);
  await op(
    "jobs",
    "status",
    { id: jobId, from: "IN_PROGRESS", status: "COMPLETED" },
    400,
  );
  await op("jobs", "status", {
    id: jobId,
    from: "OPEN",
    status: "IN_PROGRESS",
  });
  await op("customers", "archive", { id: customerId }, 400);
  await op("jobs", "status", {
    id: jobId,
    from: "IN_PROGRESS",
    status: "COMPLETED",
  });
  const manual = await op("jobs", "create", {
    customerId,
    propertyId,
    requestKey: randomUUID(),
    codes: "dryer,waterproof",
  });
  await op("jobs", "status", {
    id: manual.id,
    from: "OPEN",
    status: "CANCELLED",
  });
  await op("customers", "archive", { id: second.id });
  await op("properties", "create", { customerId: second.id, ...address }, 403);
  await customerTimeline({
    op,
    send,
    owner,
    tech,
    customer: customerId,
    property: propertyId,
    job: jobId,
    lead: id,
    archived: second.id,
    query,
  });
  await assert.rejects(
    query('UPDATE "JobLine" SET cents=1 WHERE "jobId"=$1', [jobId]),
    { code: "23514" },
  );
  const outId = (
    await op("jobs", "create", {
      customerId,
      propertyId,
      requestKey: randomUUID(),
      codes: "bird-guard",
    })
  ).id;
  const first = await op("jobs", "read", { id: outId });
  await query(
    `INSERT INTO "ServicePrice" ("serviceCode","effectiveFrom",kind,cents) VALUES ('bird-guard',now(),'PLUS_PARTS',8100)`,
  );
  assert.deepEqual(
    (await op("jobs", "read", { id: outId })).prices,
    first.prices,
  );
  for (let i = 0; i < 11; i++) {
    const label = [
      "Sam",
      "Jesse",
      "Morgan",
      "Harper",
      "Reese",
      "Alex",
      "Cameron",
      "Jordan",
      "Kai",
      "Parker",
      "Casey",
    ][i];
    await op("leads", "create", {
      firstName: label,
      lastName: "Demo",
      email: label + "@example.invalid",
      requestedCode: ["dryer", "chimney", "duct"][i % 3],
      requestKey: randomUUID(),
    });
  }
  const page2 = await op("leads", "read", {
    q: "Demo",
    filter: "NEW",
    page: "2",
  });
  assert.ok(page2.rows.length >= 1);
  const { metrics } = await op("dashboard", "read");
  assert.equal(metrics.length, 8);
  assert.equal(metrics[0].count, await count("Customer"));
  assert.equal(await count("OutboxEvent"), events);
  assert.equal(
    (
      await query(
        `SELECT count(*) n FROM "Activity" WHERE target=$1 AND action='converted'`,
        [id],
      )
    ).rows[0].n,
    "1",
  );
  console.log(
    "PASS CRM conversion race, rollback, associations, history, immutable snapshots, pagination and outbox isolation",
  );
  await page.setViewportSize({ width: 1440, height: 980 });
  const base = origin + "/admin/crm/";
  const open = async (route) => {
    await page.goto(base + route);
    await page.locator(".crm .sheet").first().waitFor();
    await page.locator(".crm-brand img").evaluate(async (img) => {
      await img.decode();
      if (
        img.naturalWidth === 0 ||
        img.clientWidth > img.parentElement.clientWidth
      )
        throw Error("Brand image is missing or overflows navigation");
    });
  };
  await open("leads");
  await page.getByRole("button", { name: "+ New lead", exact: true }).click();
  const editor = page.getByRole("dialog");
  await editor.locator('[name="requestedCode"]').selectOption("duct");
  for (const [k, v] of Object.entries({
    firstName: "Blair",
    lastName: "Sample",
    email: "ci-blair@example.invalid",
    ...address,
  }))
    await editor.locator('[name="' + k + '"]').fill(v);
  await editor.getByRole("button", { name: "Create lead" }).click();
  await page.getByText("Original submission").waitFor();
  page.on("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "Mark contacted" }).click();
  await page.getByRole("button", { name: "Mark qualified" }).click();
  await page.getByRole("button", { name: "Convert lead" }).click();
  await editor.locator('[name="confirmed"]').check();
  await editor.getByRole("button", { name: "Confirm conversion" }).click();
  await page.getByRole("button", { name: "Create linked job" }).click();
  await page.locator('a.related[href*="/jobs/"]').waitFor();
  assert.equal(await count("OutboxEvent"), events);
  console.log(
    "PASS browser creates, qualifies, converts without a job and adds a linked job later",
  );
  for (const [label, route] of Object.entries({
    dashboard: "dashboard",
    leads: "leads",
    customers: "customers",
    properties: "properties",
    jobs: "jobs",
    catalog: "catalog",
    lead: "leads/" + id,
    customer: "customers/" + customerId,
    property: "properties/" + propertyId,
    job: "jobs/" + jobId,
  })) {
    const started = Date.now();
    await open(route);
    console.log("CRM ready ms", label, Date.now() - started);
    const result = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
      .analyze();
    assert.deepEqual(
      result.violations.map((v) => [v.id, v.nodes.map((n) => n.target)]),
      [],
      label,
    );
    await page.screenshot({
      path: "test-results/crm-" + label + ".png",
      fullPage: true,
    });
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await open("dashboard");
  assert.ok(
    await page.evaluate(
      () =>
        document.documentElement.scrollWidth <=
        document.documentElement.clientWidth,
    ),
  );
  await page.screenshot({
    path: "test-results/crm-mobile.png",
    fullPage: true,
  });
  console.log("PASS CRM browser views and axe checks");
  await open("customers/" + customerId);
  await page.getByRole("button", { name: "+ Add Note", exact: true }).click();
  await page.locator("#new-note").fill("Call before arrival.");
  await page.locator('.cb-feed [name="pin"]').check();
  await page.getByRole("button", { name: "Save note", exact: true }).click();
  await page.locator(".cb-pins").getByText("Call before arrival.").waitFor();
  await page.getByRole("button", { name: /View all notes \(\d+\)/ }).click();
  await page
    .locator(".cb-feed")
    .getByText("Call before arrival.", { exact: true })
    .waitFor();
  assert.ok(
    await page.evaluate(
      () =>
        document.documentElement.scrollWidth <=
        document.documentElement.clientWidth,
    ),
  );
  await page.screenshot({ path: "test-results/crm-timeline-mobile.png" });
  await open("customers");
  await page.getByText("Important notes", { exact: false }).first().waitFor();
  await page.screenshot({ path: "test-results/crm-customers-mobile.png" });
  const later = await op("customers", "create", {
    ...other,
    email: "ci-later@example.invalid",
  });
  const previous = await count("Property");
  await op("properties", "create", {
    customerId: later.id,
    ...address,
    street: "300 Sample Lane",
  });
  assert.equal(await count("Property"), previous + 1);
  const saved = await query(
    'SELECT zip FROM "Property" WHERE "customerId"=$1',
    [later.id],
  );
  assert.deepEqual(saved.rows, [{ zip: "06033" }]);
  console.log("PASS address added later, no placeholder or ZIP conversion");
}
