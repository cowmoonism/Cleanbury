import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";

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
  assert.ok(summary.jobs > 0 && summary.last);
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
        n.lead === lead && n.body.includes("Confirm access") && n.role === null,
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
  });
  assert.equal(match.rows.length, 1);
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
  const original = (await op("customers", "read", { id: archived })).fields;
  await op("customers", "restore", { id: archived, version: original.version });
  await op(
    "customers",
    "restore",
    { id: archived, version: original.version },
    409,
  );
  await op("customers", "archive", { id: archived });
  // Seed immutable legacy records in the isolated database to exercise deep pages and six-month gaps.
  await query(
    `WITH rows AS (
 INSERT INTO "Activity" (actor,entity,target,action,"correlationId",success,"createdAt")
 SELECT 'demo-seed','customers',$1,'note',gen_random_uuid(),true,now()-interval '6 months' FROM generate_series(1,108)
 RETURNING id)
 INSERT INTO "RecordNote" ("activityId",body) SELECT id,'Synthetic returning contact' FROM rows`,
    [customer],
  );
  const seen = new Set();
  let cursor = {};
  for (let p = 0; p < 5; p++) {
    const page = await api("read", {
      customer,
      q: "Synthetic returning contact",
      ...cursor,
    });
    page.rows.forEach((r) => seen.add(r.key));
    const last = page.rows.at(-1);
    cursor = { at: last.at, cursor: last.key };
    assert.equal(page.more, p < 4);
  }
  assert.equal(seen.size, 108);
  console.log(
    "PASS customer status, lead linkage, scoped pins, restore, edit race, archives and 108 older comments",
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
  console.log(
    "PASS field notes, office privacy, owner privacy, immutable authorship",
  );
  return async () => {
    await api(tech, "read", { visit }, 403);
  };
}
