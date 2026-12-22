import { fieldSuite } from "./field.mjs";
import { performance } from "node:perf_hooks";
import assert from "node:assert/strict";
import { AxeBuilder } from "@axe-core/playwright";
import pg from "pg";
import { randomUUID } from "node:crypto";
import { connect } from "../../src/server/database.ts";
import { seed } from "../../scripts/dispatch-fixtures.ts";
import { today, add } from "../../src/crm/time.ts";
export async function scheduling({
  password,
  restart,
  origin,
  owner,
  tech,
  techId,
  guest,
  page,
  browser,
  query,
  url,
  employee,
}) {
  const db = connect(
    { APP_ENV: "test", CRM_DATABASE_URL: url("cb_crm") },
    "cb_crm",
  );
  try {
    assert.equal(await db.$transaction(seed, { timeout: 30000 }), true);
  } finally {
    await db.$disconnect();
  }
  const send = (actor, action, data = {}) =>
    actor.post(origin + "/api/crm", {
      data: {
        area: "dispatch",
        action,
        ...(action === "book" ? { requestKey: randomUUID() } : {}),
        ...data,
      },
      headers: { origin },
    });
  async function op(actor, action, data = {}, expected = 200) {
    const r = await send(actor, action, data);
    const b = await r.json();
    assert.equal(
      r.status(),
      expected,
      action + " " + r.status() + " " + (b.error || ""),
    );
    return b;
  }
  const read = (b = {}) => op(owner, "read", b);
  await op(guest, "read", {}, 403);
  const { team, visits, jobs } = await read();
  assert.equal(team.length, 3);
  const [a, b, c] = ["River", "Taylor", "Casey"].map((s) =>
    team.find((t) => t.name.startsWith(s)),
  );
  const profile = (t) => ({
    id: t.id,
    name: t.name,
    version: String(t.version),
    skills: t.skills,
    regions: t.regions,
    notes: t.notes,
    active: "yes",
  });
  await op(owner, "profile", { ...profile(a), userId: techId });
  const own = visits.find(
    (v) => v.stage === "CONFIRMED" && v.crew.some((t) => t.id === a.id),
  );
  const other = visits.find((v) => v.crew.some((t) => t.id === c.id));
  const mine = await op(tech, "read", { mode: "day" });
  assert.deepEqual(
    mine.visits.map((v) => v.id),
    [own.id],
  );
  assert.ok(mine.visits[0].contact && mine.visits[0].address);
  assert.doesNotMatch(
    JSON.stringify(mine),
    /Example duration|cents|Taylor|Casey/,
  );
  await op(tech, "read", { id: other.id }, 403);
  await op(
    tech,
    "transition",
    { id: other.id, version: String(other.version), status: "ARRIVED" },
    403,
  );
  await op(tech, "move", {}, 403);
  await op(tech, "suggest", {}, 403);
  await op(tech, "jobLookup", {}, 403);
  await op(tech, "read", { tech: b.id }, 400);
  await op(
    tech,
    "transition",
    {
      id: own.id,
      version: String(own.version),
      status: "CANCELLED",
      reason: "x",
    },
    403,
  );
  const day = today();
  const version = (v) => ({ id: v.id, version: String(v.version) });
  await op(
    owner,
    "hours",
    { ...version(b), kind: "BLOCK", day, start: "13:55", end: "14:15" },
    409,
  );
  await op(
    owner,
    "hours",
    { ...version(b), kind: "BLOCK", day, start: "12:45", end: "12:15" },
    400,
  );
  assert.equal(
    (await read()).team.find((t) => t.id === b.id).version,
    b.version,
  );
  const form = {
    day,
    time: "11:00",
    team: a.id,
    before: "0",
    after: "0",
    duration: "45",
    jobId: jobs[0].jobId,
  };
  await op(owner, "book", { ...form, propertyId: randomUUID() }, 400);
  await op(owner, "book", { ...form, duration: "0" }, 400);
  await op(owner, "book", { ...form, team: randomUUID() }, 409);
  await op(owner, "book", { ...form, team: a.id + "," + a.id }, 400);
  for (const time of ["08:00", "10:35", "12:00"])
    await op(owner, "book", { ...form, time }, 409);
  await op(
    owner,
    "book",
    { ...form, time: "09:00", duration: "20", after: "1" },
    409,
  );
  const booking = {
    ...form,
    time: "09:00",
    duration: "20",
    requestKey: randomUUID(),
  };
  await op(owner, "book", { ...booking, requestKey: "" }, 400);
  const totals = async () =>
    (
      await query(
        'SELECT (SELECT count(*) FROM "Visit")::int visits,(SELECT count(*) FROM "Assignment")::int crew,(SELECT count(*) FROM "Activity")::int events,(SELECT count(*) FROM "BookingReceipt")::int receipts',
      )
    ).rows[0];
  const before = await totals();
  await query(
    'ALTER TABLE "BookingReceipt" ADD CONSTRAINT simulate_failure CHECK (false) NOT VALID',
  );
  try {
    await op(owner, "book", booking, 403);
    assert.deepEqual(await totals(), before);
  } finally {
    await query(
      'ALTER TABLE "BookingReceipt" DROP CONSTRAINT simulate_failure',
    );
  }
  const [lost, concurrent] = await Promise.all([
    send(owner, "book", booking),
    send(owner, "book", booking),
  ]);
  assert.equal(lost.status(), 200);
  await lost.dispose();
  await restart();
  const retry = await op(owner, "book", booking);
  assert.deepEqual(await concurrent.json(), retry);
  assert.equal(
    retry.id,
    (
      await query(
        'SELECT "visitId" FROM "BookingReceipt" WHERE "requestKey"=$1',
        [booking.requestKey],
      )
    ).rows[0].visitId,
  );
  await op(owner, "book", { ...booking, notes: "Changed" }, 409);
  await op(tech, "book", booking, 403);
  assert.deepEqual(await totals(), {
    visits: before.visits + 1,
    crew: before.crew + 1,
    events: before.events + 2,
    receipts: before.receipts + 1,
  });
  console.log(
    "PASS booking rollback, discarded response, restart, replay, scope and audit counts",
  );
  console.log(
    "PASS schedule grants, technician object scope, effective hours, overlap, breaks, travel and adjacency",
  );
  const shot = async (name) => {
    await page.screenshot({
      path: "test-results/dispatch-" + name + ".png",
      fullPage: true,
    });
  };
  const btn = (name) => page.getByRole("button", { name, exact: true }).first();
  const modal = page.locator("dialog");
  const open = async (route) => {
    await page.goto(origin + "/admin/crm/" + route);
    await page.locator(".profiles,.lanes").first().waitFor();
  };
  await page.setViewportSize({ width: 1440, height: 990 });
  page.setDefaultTimeout(7000);
  await open("technicians");
  await shot("people");
  await btn("Availability").click();
  await shot("hours");
  await page.keyboard.press("Escape");
  await open("dispatch");
  await shot("day");
  const axe = async (p) => {
    const r = await new AxeBuilder({ page: p })
      .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
      .analyze();
    assert.deepEqual(
      r.violations.map((v) => [v.id, v.nodes[0].target]),
      [],
    );
  };
  await axe(page);
  for (const mode of ["Week", "Month", "Upcoming", "Day"]) {
    await btn(mode).click();
    await page
      .locator(mode === "Day" ? ".lanes" : "." + mode.toLowerCase())
      .waitFor();
    await shot(mode.toLowerCase());
  }
  await btn("Next period").click();
  await page.locator(".lanes").waitFor();
  assert.equal(
    await page.getByLabel("Calendar date").inputValue(),
    add(day, 1),
  );
  await btn("Today").click();
  await page.locator(".lanes").waitFor();
  await page.getByRole("combobox", { name: "Technician" }).selectOption(a.id);
  await page.locator(".lanes").waitFor();
  assert.equal(await page.locator(".lane").count(), 1);
  await page.getByRole("combobox", { name: "Technician" }).selectOption("");
  await page.locator(".jobrow").first().waitFor();
  await btn("Schedule").press("Enter");
  await modal.locator('[name="time"]').fill("09:30");
  await modal.locator('[name="duration"]').fill("45");
  await modal.locator('[value="' + a.id + '"]').check();
  await shot("create");
  await btn("Save visit").click();
  await modal.getByRole("alert").waitFor();
  await shot("conflict");
  await modal.locator('[name="time"]').fill("15:30");
  await btn("Save visit").click();
  await page.getByText("Changes saved.").waitFor();
  await page.locator(".lanes").waitFor();
  const item = page
    .locator(".slot")
    .filter({ hasText: "15:30" })
    .filter({ hasText: "River" })
    .first();
  await item.click();
  await btn("Assign crew").click();
  await shot("assign");
  await modal.locator('[value="' + a.id + '"]').uncheck();
  await modal.locator('[value="' + b.id + '"]').check();
  await modal.locator('[name="reason"]').fill("Demo reassignment");
  await btn("Confirm changes").click();
  await modal.waitFor({ state: "hidden" });
  await page
    .locator(".slot")
    .filter({ hasText: "15:30" })
    .filter({ hasText: "Taylor" })
    .first()
    .click();
  await btn("Reschedule").click();
  await shot("move");
  await modal.locator('[name="time"]').fill("16:00");
  await modal.locator('[name="reason"]').fill("Demo reschedule");
  await btn("Confirm changes").click();
  await modal.waitFor({ state: "hidden" });
  await page.locator(".slot").filter({ hasText: "16:00" }).first().click();
  await modal.getByText("Job scheduling history").waitFor();
  await shot("history");
  await modal.locator('a[href*="/jobs/"]').click();
  await page.getByText("Schedule visit", { exact: true }).waitFor();
  await shot("job");
  await page.getByText("Schedule visit", { exact: true }).click();
  await page.locator(".jobrow").first().waitFor();
  assert.equal(await page.locator(".jobrow").count(), 1);
  await page.getByRole("combobox", { name: "Region" }).selectOption("RI");
  await page.locator(".lanes").waitFor();
  assert.ok(
    (await page.locator(".slot").allTextContents()).every((s) =>
      s.includes("RI"),
    ),
  );
  await page
    .getByRole("combobox", { name: "Status" })
    .selectOption("UNASSIGNED");
  await page.locator(".lanes").waitFor();
  assert.equal(await page.locator(".slot").count(), 0);
  const ctx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    timezoneId: "Asia/Tokyo",
    storageState: await tech.storageState(),
  });
  try {
    const phone = await ctx.newPage();
    await phone.goto(origin + "/admin/crm/schedule");
    await phone.locator(".slot").first().waitFor({ timeout: 7000 });
    assert.equal(await phone.getByLabel("Calendar date").inputValue(), day);
    assert.ok(
      await phone.evaluate(
        () =>
          document.documentElement.scrollWidth <=
          document.documentElement.clientWidth,
      ),
    );
    await phone.screenshot({
      path: "test-results/dispatch-mobile.png",
      fullPage: true,
    });
    await axe(phone);
  } finally {
    await ctx.close();
  }
  console.log(
    "PASS calendar views, keyboard scheduling, assignment, conflict, move, job history and Tokyo mobile",
  );
  await races({
    password,
    browser,
    origin,
    employee,
    send,
    owner,
    tech,
    op,
    read,
    own,
    team: [a, b, c],
    form,
    query,
    url,
  });
}
async function races({
  password,
  browser,
  origin,
  employee,
  send,
  owner,
  tech,
  op,
  read,
  own,
  team: [a, b, c],
  form,
  query,
  url,
}) {
  const dispatch = await employee("DISPATCHER", "dispatch");
  const second = await employee("DISPATCHER", "two");
  const manager = await employee("MANAGER", "management");
  const books = await employee("ACCOUNTANT", "accounts");
  await op(books, "book", form, 403);
  await op(books, "read", {}, 403);
  await op(books, "jobLookup", {}, 403);
  await op(dispatch, "book", { ...form, outside: "yes" }, 403);
  const lookup = await op(dispatch, "jobLookup", { jobId: form.jobId });
  assert.equal(lookup.jobs.length, 1);
  assert.ok(!("amount" in lookup.jobs[0]));
  assert.ok(!("provisional" in lookup.jobs[0]));
  await op(dispatch, "profile", { name: "Unknown", active: "yes" }, 403);
  const extra = await op(manager, "profile", {
    name: "Relief · Demo",
    active: "yes",
  });
  const restrict = async (role, sql) => {
    const client = new pg.Client({ connectionString: url(role) });
    await client.connect();
    try {
      for (const s of sql)
        await assert.rejects(client.query(s), (e) => e.code === "42501");
    } finally {
      await client.end();
    }
  };
  for (const role of ["cb_worker", "cb_runtime", "cb_auth"])
    await restrict(role, [
      'SELECT * FROM "Visit"',
      'SELECT * FROM "Technician"',
      'UPDATE "Assignment" SET released=now()',
    ]);
  await restrict("cb_crm", [
    'DELETE FROM "FieldEntry"',
    'DELETE FROM "FieldPhoto"',
    'UPDATE "FieldTemplate" SET version=2',
    'DELETE FROM "Assignment"',
    'DELETE FROM "Activity"',
    "UPDATE \"RecordNote\" SET body='changed'",
    'UPDATE "Visit" SET "jobId"=gen_random_uuid()',
    "CREATE TABLE public.denied(x int)",
  ]);
  const other = (await read()).jobs[0];
  const slot = { ...form, time: "13:00", duration: "20", team: a.id };
  const pair = async (p, q) => {
    const rs = await Promise.all([p, q]);
    assert.deepEqual(rs.map((x) => x.status()).sort(), [200, 409]);
    return (await rs.find((x) => x.status() === 200).json()).id;
  };
  const id = await pair(
    send(dispatch, "book", slot),
    send(second, "book", { ...slot, jobId: other.jobId }),
  );
  const move = { ...slot, id, version: "1", reason: "Changed time" };
  delete move.jobId;
  await pair(
    send(dispatch, "move", { ...move, time: "13:20" }),
    send(second, "move", { ...move, time: "13:30" }),
  );
  const status = (v, status) => ({
    id: v.id,
    version: String(v.version),
    status,
    reason: "Fixture change",
  });
  await pair(
    send(dispatch, "transition", {
      id,
      version: "2",
      status: "CANCELLED",
      reason: "Test",
    }),
    send(second, "move", { ...move, version: "2", time: "13:15" }),
  );
  const pending = (await read()).visits.find(
    (x) => x.stage === "SCHEDULED" && !x.crew.length,
  );
  const assign = {
    ...move,
    id: pending.id,
    version: String(pending.version),
    team: c.id,
    time: "13:00",
  };
  await op(dispatch, "move", assign);
  await pair(
    send(dispatch, "move", {
      ...assign,
      team: b.id,
      version: String(pending.version + 1),
    }),
    send(second, "transition", {
      id: pending.id,
      version: String(pending.version + 1),
      status: "CONFIRMED",
    }),
  );
  const clash = { ...slot, team: c.id, time: "09:45", duration: "25" };
  await pair(
    send(dispatch, "book", clash),
    send(second, "hours", {
      id: c.id,
      version: String(c.version),
      kind: "BLOCK",
      day: slot.day,
      start: "09:45",
      end: "10:00",
    }),
  );
  const recent = (await read()).visits.find((v) => v.id === pending.id);
  await op(owner, "transition", status(recent, "COMPLETED"), 400);
  await op(owner, "transition", status(recent, "CANCELLED"));
  await op(
    owner,
    "transition",
    status({ ...recent, version: recent.version + 1 }, "ARRIVED"),
    400,
  );
  const moveOwn = {
    ...move,
    id: own.id,
    version: String(own.version),
    time: "10:10",
    team: b.id,
  };
  await fieldSuite({
    password,
    browser,
    origin,
    owner,
    manager,
    dispatch,
    books,
    tech,
    own,
    query,
    op,
    read,
    moveAway: async (version) => {
      await op(dispatch, "move", { ...moveOwn, version: String(version) });
      await op(tech, "read", { id: own.id }, 403);
    },
    moveBack: (version) =>
      op(dispatch, "move", {
        ...moveOwn,
        team: a.id,
        time: own.time,
        version: String(version),
      }),
  });
  const record = (await read({ id: own.id })).visits[0];
  const multi = await op(dispatch, "book", {
    ...form,
    time: "11:30",
    duration: "10",
    team: a.id + "," + b.id,
  });
  assert.equal((await read(multi)).visits[0].crew.length, 2);
  await op(manager, "move", {
    ...move,
    id: multi.id,
    version: "1",
    time: "11:30",
    duration: "10",
    team: "",
  });
  assert.equal((await read(multi)).visits[0].crew.length, 0);
  await op(manager, "transition", {
    ...multi,
    version: "2",
    status: "CANCELLED",
    reason: "End test",
  });
  assert.ok(record.arrived && record.finished);
  await op(manager, "hours", {
    id: extra.id,
    version: "1",
    kind: "EXTRA",
    day: slot.day,
    start: "09:00",
    end: "16:00",
  });
  const test = await op(manager, "book", {
    ...form,
    time: "11:45",
    duration: "10",
    team: extra.id,
  });
  await op(manager, "transition", {
    ...test,
    version: "1",
    status: "CONFIRMED",
  });
  await op(manager, "transition", {
    ...test,
    version: "2",
    status: "NO_SHOW",
    reason: "Customer unavailable",
  });
  await op(manager, "profile", {
    id: extra.id,
    version: "2",
    active: "no",
    name: "Relief · Demo",
  });
  await op(owner, "book", { ...form, team: extra.id }, 409);
  assert.equal((await read({ id: test.id })).visits[0].crew[0].id, extra.id);
  assert.equal(
    (
      await query(
        'SELECT count(*) AS n FROM "Assignment" WHERE "visitId"=$1 AND released IS NOT NULL',
        [own.id],
      )
    ).rows[0].n,
    "2",
  );
  console.log(
    "PASS two dispatchers, five write races, role and SQL denials, stale edits, release, no-show, field completion",
  );
  await loadSample({ query, read, form });
}
async function loadSample({ query, read, form }) {
  const day = add(form.day, 100).slice(0, 8) + "01";
  await query(`INSERT INTO "Technician"(name,skills,regions,notes)
 SELECT 'Load fixture '||i,'','','' FROM generate_series(1,40) i`);
  await query(
    `WITH sample AS (
 INSERT INTO "Visit" ("jobId","start","end","before","after",instructions,notes,"updatedAt")
 SELECT $1,stamp,stamp+interval '30 min',0,0,'','',now()
 FROM (SELECT ($2::date+d+(time '09:00'+h*interval '1 hour')) AT TIME ZONE 'America/New_York' AS stamp FROM generate_series(0,24)d CROSS JOIN generate_series(0,7)h) dates RETURNING id)
 INSERT INTO "Assignment"("visitId","technicianId")
 SELECT v.id,t.id FROM (SELECT id,row_number() OVER()-1 AS n FROM sample)v
 JOIN (SELECT id,row_number() OVER()-1 AS n FROM "Technician" WHERE name LIKE 'Load fixture %')t ON t.n=v.n%40`,
    [form.jobId, day],
  );
  const times = [];
  for (let i = 0; i < 3; i++) {
    const begin = performance.now();
    const rows = await read({ day, mode: "month" });
    times.push(Math.round(performance.now() - begin));
    assert.equal(rows.visits.length, 200);
    assert.equal(rows.team.length, 44);
  }
  await query(
    `INSERT INTO "Visit" ("jobId","start","end","before","after",instructions,notes,"updatedAt")
SELECT $1,t,t+interval '5 minutes',0,0,'','',now()
FROM (SELECT ($2::date+d+time '17:00'+h*interval '10 minutes') AT TIME ZONE 'America/New_York' AS t FROM generate_series(0,24)d CROSS JOIN generate_series(0,12)h)s`,
    [form.jobId, day],
  );
  const capped = await read({ day, mode: "month" });
  assert.equal(capped.limited, true);
  assert.equal(capped.visits.length, 500);
  assert.equal((await read({ day, mode: "day" })).limited, false);
  console.log("PASS monthly API, 44 technicians / 200 visits, ms", times);
}
