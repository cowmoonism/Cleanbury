import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { performance } from "node:perf_hooks";

export async function customerTimeline({
  op,
  send,
  owner,
  tech,
  customer,
  lead,
  property,
  job,
  archived,
  query,
}) {
  const api = (a, b, status = 200, ctx = owner) =>
    op("timeline", a, b, status, ctx);
  const summary = (await op("customers", "read", { id: customer }))
    .summaries[0];
  assert.equal(summary.properties, 2);
  assert.ok(summary.jobs > 0 && summary.completed);
  assert.equal(
    summary.last,
    null,
    "A manual close without a field service date cannot supply a last visit date.",
  );
  assert.equal(summary.finance.status, "No Invoices");
  const secondary = (
    await query('SELECT id FROM "Property" WHERE "customerId"=$1 AND id<>$2', [
      customer,
      property,
    ])
  ).rows[0].id;
  const prior = await api("read", { customer });
  assert.ok(
    prior.rows.some(
      (n) =>
        n.lead === lead &&
        n.body.includes("Confirm access") &&
        n.role === "OWNER" &&
        n.author,
    ),
  );
  const input = {
    property,
    body: "Park behind the house.",
    visibility: "Operational Team",
    pin: "yes",
    category: "Property",
    requestKey: randomUUID(),
  };
  const { id } = await api("add", input);
  assert.equal((await api("add", input)).id, id);
  await api("add", { ...input, body: "Different instructions." }, 409);
  await api(
    "add",
    { ...input, requestKey: randomUUID(), body: "door code 0000" },
    400,
  );
  await api("add", { ...input, requestKey: randomUUID(), customer }, 400);
  await api("pins", { property, customer: archived }, 403);
  await api("read", { customer }, 403, tech);
  assert.ok((await api("pins", { job })).rows.some((n) => n.noteId === id));
  assert.equal(
    (await api("pins", { customer, property: secondary })).rows.length,
    0,
  );
  assert.equal((await api("pins", { customer })).rows.length, 0);
  assert.ok(
    (await api("pins", { customer, profile: "yes" })).rows.some(
      (n) => n.noteId === id,
    ),
  );
  const match = await api("read", {
    customer,
    site: property,
    q: "BEHIND",
    category: "Property",
    role: "OWNER",
  });
  assert.equal(match.rows.length, 1);
  assert.equal(match.total, 1);
  assert.equal(
    (await api("read", { customer, q: "BEHIND", role: "DISPATCHER" })).total,
    0,
  );
  await api("read", { customer, role: "NOT_A_ROLE" }, 400);
  await api("read", { customer, preview: "yes", mode: "archived" }, 400);
  assert.equal(match.rows[0].role, "OWNER");
  assert.equal(
    (await api("read", { customer, site: secondary, q: "behind" })).rows.length,
    0,
  );
  const race = await Promise.all(
    ["Park beside the house.", "Use front parking."].map((body) =>
      send(owner, "timeline", "edit", {
        id,
        version: "1",
        body,
        requestKey: randomUUID(),
      }),
    ),
  );
  assert.deepEqual(race.map((r) => r.status()).sort(), [200, 409]);
  await api("unpin", { id, version: "2", requestKey: randomUUID() });
  assert.equal((await api("pins", { job })).rows.length, 0);
  await api("pin", { id, version: "3", requestKey: randomUUID() });
  await api("archive", { id, version: "4", requestKey: randomUUID() });
  assert.equal((await api("pins", { job })).rows.length, 0);
  assert.ok(
    (await api("read", { customer, mode: "archived" })).rows.some(
      (n) => n.noteId === id && n.edited,
    ),
  );
  const changes = (await api("history", { id })).changes;
  assert.deepEqual(
    changes.map((c) => c.action),
    ["archive", "pin", "unpin", "edit", "add"],
  );
  assert.equal(changes.at(-1).body, input.body);
  assert.ok(
    changes.every((c) => c.role === "OWNER" && c.author === changes[0].author),
  );
  const {
    rows: [writer],
  } = await query(
    `SELECT u.id,u.name FROM "User" u JOIN "TeamNoteRevision" r ON r.actor=u.id WHERE r."noteId"=$1 AND r.version=1`,
    [id],
  );
  try {
    await query(
      `UPDATE "User" SET name='Synthetic renamed staff member' WHERE id=$1`,
      [writer.id],
    );
    assert.deepEqual((await api("history", { id })).changes, changes);
    const renamed = await api("read", { customer, q: "Confirm access" });
    assert.ok(
      renamed.rows.some(
        (row) =>
          row.lead === lead &&
          row.author === writer.name &&
          row.role === "OWNER",
      ),
    );
  } finally {
    await query(`UPDATE "User" SET name=$2 WHERE id=$1`, [
      writer.id,
      writer.name,
    ]);
  }
  console.log(
    "PASS archived team notes and record notes retain original author and role after rename",
  );
  const original = (await op("customers", "read", { id: archived })).fields;
  await op("customers", "restore", { id: archived, version: original.version });
  await op(
    "customers",
    "restore",
    { id: archived, version: original.version },
    409,
  );
  await op("customers", "archive", { id: archived });
  // Add same-millisecond cohorts, then walk every tied cursor in the authenticated API.
  let priorSize = 0;
  for (const size of [10, 100, 108, 1000]) {
    await query(
      `WITH rows AS (
 INSERT INTO "Activity" (actor,entity,target,action,"correlationId",success,"createdAt")
 SELECT 'demo-seed','customers',$1,'note',gen_random_uuid(),true,'2020-01-01 12:00:00.123+00'::timestamptz FROM generate_series(1,$2::integer)
 RETURNING id)
 INSERT INTO "RecordNote" ("activityId",body) SELECT id,'Synthetic returning contact' FROM rows`,
      [customer, size - priorSize],
    );
    priorSize = size;
    const started = performance.now();
    const profile = await api("read", { customer, preview: "yes" });
    assert.ok(profile.total >= size);
    assert.equal(profile.rows.length, 3);
    const previewMs = Math.round(performance.now() - started);
    const seen = [];
    let maxPageMs = 0;
    let cursor = {};
    const pages = Math.ceil(size / 25);
    for (let p = 0; p < pages; p++) {
      const pageStart = performance.now();
      const page = await api("read", {
        customer,
        q: "Synthetic returning contact",
        role: "unknown",
        ...cursor,
      });
      maxPageMs = Math.max(
        maxPageMs,
        Math.round(performance.now() - pageStart),
      );
      if (!p) assert.equal(page.total, size);
      assert.equal(page.rows.length, Math.min(25, size - p * 25));
      page.rows.forEach((r) => seen.push(r.key));
      const last = page.rows.at(-1);
      cursor = { at: last.at, cursor: last.key };
      assert.equal(page.more, p < pages - 1);
    }
    assert.equal(new Set(seen).size, size);
    assert.deepEqual(seen, [...seen].sort().reverse());
    console.log("PASS timeline paging", { size, pages, previewMs, maxPageMs });
  }
  console.log(
    "PASS customer status, lead linkage, scoped pins, restore, edit race, archives and 1000 older comments",
  );
}

export async function fieldNotes({
  origin,
  owner,
  dispatch,
  tech,
  books,
  visit,
  query,
}) {
  const api = async (ctx, action, b, status = 200) => {
    const r = await ctx.post(origin + "/api/crm", {
      headers: { origin },
      data: { area: "timeline", action, ...b },
    });
    assert.equal(r.status(), status, "timeline/" + action + " " + r.status());
    return r.json();
  };
  const { customer, job, property } = (
    await query(
      'SELECT j."customerId" AS customer,j.id AS job,j."propertyId" AS property FROM "Visit" v JOIN "Job" j ON j.id=v."jobId" WHERE v.id=$1',
      [visit],
    )
  ).rows[0];
  const add = (ctx, b, status) =>
    api(
      ctx,
      "add",
      {
        category: "General",
        visibility: "Office Only",
        requestKey: randomUUID(),
        ...b,
      },
      status,
    );
  const lead = (
    await api(dispatch, "create", {
      area: "leads",
      firstName: "Returned",
      email: "returned-note@example.invalid",
      requestedCode: "dryer",
      requestKey: randomUUID(),
    })
  ).id;
  const linked = await add(dispatch, {
    lead,
    body: "Call before returning to the second location.",
  });
  assert.equal(
    (await api(owner, "read", { customer, q: "second location" })).rows.length,
    0,
  );
  for (const status of ["CONTACTED", "QUALIFIED"])
    await api(dispatch, "status", { area: "leads", id: lead, status });
  await api(dispatch, "convert", {
    area: "leads",
    id: lead,
    customerId: customer,
    propertyId: property,
    confirmed: "yes",
    version: "0",
  });
  const result = (await api(owner, "read", { customer, q: "second location" }))
    .rows;
  assert.deepEqual(
    result.map((n) => [n.noteId, n.role, n.lead, n.property]),
    [[linked.id, "DISPATCHER", lead, property]],
  );
  const secret = await add(owner, {
    visit,
    visibility: "Owner Only",
    body: "Owner private fixture",
    pin: "yes",
  });
  const office = await add(dispatch, {
    visit,
    body: "Office private fixture",
    pin: "yes",
  });
  await add(owner, {
    job,
    visibility: "Operational Team",
    body: "Hose at rear entrance",
    pin: "yes",
  });
  await add(tech, {
    visit,
    category: "Technician",
    visibility: "Operational Team",
    body: "Rear entrance checked.",
  });
  await add(tech, { visit, body: "Restricted" }, 403);
  await add(
    dispatch,
    { visit, visibility: "Owner Only", body: "Restricted" },
    403,
  );
  await api(dispatch, "history", { id: secret.id }, 403);
  await api(dispatch, "read", { job }, 403);
  await api(tech, "history", { id: office.id }, 403);
  await api(tech, "read", { customer }, 403);
  await api(books, "read", { customer }, 403);
  await api(
    owner,
    "edit",
    {
      id: office.id,
      body: "Cannot rewrite another author's note.",
      version: "1",
      requestKey: randomUUID(),
    },
    403,
  );
  const technician = await api(tech, "read", { visit });
  assert.ok(technician.rows.some((n) => n.body === "Hose at rear entrance"));
  assert.ok(technician.rows.some((n) => n.role === "TECHNICIAN"));
  assert.doesNotMatch(
    JSON.stringify(technician),
    /private fixture|Office Only|Owner Only/,
  );
  const dispatcher = await api(dispatch, "read", { customer });
  const dispatchPreview = await api(dispatch, "read", {
    customer,
    preview: "yes",
  });
  assert.equal(dispatchPreview.total, dispatcher.total);
  assert.doesNotMatch(
    JSON.stringify(dispatchPreview),
    /Owner private fixture|Owner Only/,
  );
  const officeRole = await api(owner, "read", {
    customer,
    role: "DISPATCHER",
    q: "Office private fixture",
  });
  assert.equal(officeRole.total, 1);
  assert.equal(officeRole.rows[0].noteId, office.id);
  const technicianRole = await api(owner, "read", {
    customer,
    role: "TECHNICIAN",
    q: "Rear entrance checked.",
  });
  assert.equal(technicianRole.total, 1);
  assert.equal(technicianRole.rows[0].visit, visit);
  assert.equal(
    (
      await api(dispatch, "read", {
        customer,
        role: "OWNER",
        q: "Owner private fixture",
      })
    ).total,
    0,
  );
  assert.ok(
    dispatcher.rows.some(
      (n) => n.noteId === office.id && n.role === "DISPATCHER",
    ),
  );
  assert.ok(!dispatcher.rows.some((n) => n.noteId === secret.id));
  assert.ok(
    (await api(owner, "read", { customer })).rows.some(
      (n) => n.noteId === secret.id,
    ),
  );
  const {
    rows: [employee],
  } = await query(
    `SELECT u.id,u.name,u.role,u.enabled FROM "User" u JOIN "TeamNoteRevision" r ON u.id=r.actor WHERE r."noteId"=$1 AND r.version=1`,
    [office.id],
  );
  try {
    await query(
      `UPDATE "User" SET name='Renamed synthetic dispatcher',role='MANAGER',enabled=false WHERE id=$1`,
      [employee.id],
    );
    const historical = await api(owner, "read", {
      customer,
      q: "Office private fixture",
      role: "DISPATCHER",
    });
    assert.equal(historical.rows[0].author, employee.name);
    assert.equal(historical.rows[0].role, employee.role);
  } finally {
    await query(`UPDATE "User" SET name=$2,role=$3,enabled=$4 WHERE id=$1`, [
      employee.id,
      employee.name,
      employee.role,
      employee.enabled,
    ]);
  }
  assert.equal(
    (await api(owner, "history", { id: office.id })).changes[0].author,
    employee.name,
  );
  console.log(
    "PASS field notes, office privacy, owner privacy, immutable authorship through rename, role change, deactivation and reactivation",
  );
  return async () => {
    await api(tech, "read", { visit }, 403);
  };
}
