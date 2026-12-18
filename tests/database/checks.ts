import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import pg from "pg";
import { ready, type Database } from "../../src/server/database.ts";
import { acceptLead } from "../../src/server/lead.ts";
import {
  quotedServices,
  initializeCatalog,
  currentPrice,
} from "../../src/server/catalog.ts";
import { sample, demonstration } from "./fixtures.ts";

async function denied(client: pg.Client, sql: string, code = "42501") {
  await assert.rejects(client.query(sql), { code });
}

export async function privileges(url: string) {
  const app = new pg.Client({ connectionString: url });
  await app.connect();
  try {
    for (const sql of [
      "CREATE TABLE rogue (id int)",
      "CREATE TEMP TABLE temp_rogue(id int)",
      "CREATE ROLE rogue",
      "CREATE DATABASE rogue",
      'ALTER TABLE "Lead" ADD COLUMN leaked text',
      'DELETE FROM "Lead"',
      "INSERT INTO \"Lead\" (status) VALUES ('QUALIFIED')",
      "INSERT INTO \"OutboxEvent\" (state) VALUES ('DELIVERED')",
      'UPDATE "Service" SET active=false',
      'SELECT email FROM "Lead"',
      'SELECT * FROM "Customer"',
      'SELECT * FROM "_prisma_migrations"',
      'UPDATE "OutboxEvent" SET attempts=999',
      'DELETE FROM "AuditEvent"',
      "SET ROLE cb_migrate",
    ])
      await denied(app, sql);
    assert.equal(
      (
        await app.query(
          "SELECT rolsuper OR rolcreatedb OR rolcreaterole OR rolbypassrls AS privileged FROM pg_roles WHERE rolname=current_user",
        )
      ).rows[0].privileged,
      false,
    );
  } finally {
    await app.end();
  }
  console.log(
    "PASS runtime denies schema, administration, PII, catalog mutation and role switching",
  );
}

const date = new Date("2026-12-20T00:00:00Z");
export async function pricing(owner: Database, app: Database, sql: pg.Client) {
  const expected: Record<string, number | null> = {
    duct: 22000,
    dryer: 9900,
    chimney: 11900,
    "fresh-home": 27900,
    sanitize: 11900,
    deodorize: 9900,
    deep: null,
    "bird-guard": 7900,
    camera: 9900,
    cap: 14900,
    filter: null,
    waterproof: null,
  };
  const rows = await app.servicePrice.findMany({
    select: { serviceCode: true, cents: true, currency: true, kind: true },
  });
  assert.equal(rows.length, 24);
  assert.equal(
    rows.filter(
      (r) =>
        quotedServices.has(r.serviceCode) &&
        r.kind === "QUOTE" &&
        r.cents === null,
    ).length,
    12,
  );
  assert.ok(
    rows.every(
      (r) =>
        r.currency === "USD" &&
        r.cents ===
          (quotedServices.has(r.serviceCode) ? null : expected[r.serviceCode]),
    ),
  );
  const parts = await app.packageComponent.findMany({
    select: { componentCode: true },
  });
  assert.deepEqual(parts.map((p) => p.componentCode).sort(), ["dryer", "duct"]);
  assert.equal(
    parts.reduce((total, p) => total + expected[p.componentCode]!, 0),
    31900,
  );
  assert.equal((await currentPrice(app, "fresh-home", date))?.cents, 27900);
  for (const values of [
    "'FIXED',-1,'USD'",
    "'FIXED',NULL,'USD'",
    "'FIXED',1,'EUR'",
    "'QUOTE',0,'USD'",
  ]) {
    await denied(
      sql,
      `INSERT INTO "ServicePrice" ("serviceCode","effectiveFrom",kind,cents,currency) VALUES ('dryer',now(),${values})`,
      "23514",
    );
  }
  await denied(
    sql,
    `UPDATE "ServicePrice" SET cents=1 WHERE "serviceCode"='duct'`,
    "23514",
  );
  await denied(
    sql,
    `INSERT INTO "PackageComponent" ("packageCode","componentCode") VALUES ('dryer','duct')`,
    "23503",
  );
  await denied(sql, `DELETE FROM "Service" WHERE code='duct'`, "23503");
  // Use a synthetic revision to exercise history without revising an approved offer.
  await owner.service.create({
    data: {
      code: "demo-only",
      categoryCode: "air",
      name: "DEMO ONLY",
      prices: {
        create: [
          { effectiveFrom: date, cents: 101, kind: "FIXED" },
          { effectiveFrom: new Date("2027-01-01Z"), cents: 102, kind: "FIXED" },
        ],
      },
    },
  });
  assert.equal((await currentPrice(app, "demo-only", date))?.cents, 101);
  assert.equal(
    (await currentPrice(app, "demo-only", new Date("2027-02-01Z")))?.cents,
    102,
  );
  await owner.service.update({
    where: { code: "camera" },
    data: { active: false },
  });
  await initializeCatalog(owner);
  assert.equal(await currentPrice(app, "camera", date), null);
  assert.equal(await app.servicePrice.count(), 26);
  console.log(
    "PASS 12 public pricing records and 12 individual quote revisions, USD, package 27900 vs 31900, revisions and non-overwriting seed",
  );
}

async function counts(owner: Database) {
  return Promise.all([
    owner.lead.count(),
    owner.outboxEvent.count(),
    owner.auditEvent.count(),
  ]);
}
export async function intake(owner: Database, app: Database, sql: pg.Client) {
  const customer = await demonstration(owner, app);
  const second = await owner.customer.create({
    data: { firstName: "Synthetic", email: "demo@example.invalid" },
    select: { id: true },
  });
  await assert.rejects(
    owner.lead.updateMany({ data: { customerId: second.id } }),
    { code: "P2003" },
  );
  await denied(sql, `UPDATE "Lead" SET "customerId"=NULL`, "23514");
  await denied(
    sql,
    `UPDATE "Lead" SET email='edited@example.invalid'`,
    "23514",
  );
  await denied(sql, `DELETE FROM "Customer" WHERE "firstName"='DEMO'`, "23503");
  await denied(
    sql,
    `INSERT INTO "Customer" (email) VALUES ('missing@example.invalid')`,
    "23502",
  );
  assert.equal(customer.properties.length, 2);
  const ctx = { requestKey: randomUUID(), source: "test" as const };
  assert.equal(
    (await acceptLead(app, { ...sample, requestedCode: "camera" }, ctx)).status,
    "invalid",
  );
  assert.equal(
    (await acceptLead(app, { ...sample, requestedCode: "unknown" }, ctx))
      .status,
    "invalid",
  );
  assert.deepEqual(await counts(owner), [1, 1, 1]);
  for (const table of ["Lead", "OutboxEvent", "AuditEvent"]) {
    const column = table === "Lead" ? "reference" : "leadId";
    await sql.query(
      `REVOKE INSERT ("${column}") ON "${table}" FROM cb_runtime`,
    );
    try {
      assert.equal((await acceptLead(app, sample, ctx)).status, "unavailable");
      assert.deepEqual(await counts(owner), [1, 1, 1]);
    } finally {
      await sql.query(`GRANT INSERT ("${column}") ON "${table}" TO cb_runtime`);
    }
  }
  const attempts = await Promise.all(
    Array.from({ length: 5 }, () => acceptLead(app, sample, ctx)),
  );
  const refs = attempts.map((r) => {
    assert.equal(r.status, "accepted");
    return r.reference;
  });
  assert.equal(new Set(refs).size, 1);
  assert.equal((await acceptLead(app, sample, ctx)).status, "accepted");
  assert.equal(
    (await acceptLead(app, { ...sample, comments: "different" }, ctx)).status,
    "conflict",
  );
  assert.deepEqual(await counts(owner), [2, 2, 2]);
  const lead = await owner.lead.findUniqueOrThrow({
    where: { requestKey: ctx.requestKey },
    select: {
      id: true,
      customerId: true,
      preferredDate: true,
      events: { select: { state: true } },
    },
  });
  assert.equal(lead.customerId, null);
  assert.equal(
    lead.preferredDate?.toISOString().slice(0, 10),
    sample.preferredDate,
  );
  assert.equal(lead.events.length, 1);
  assert.equal(lead.events[0].state, "PENDING");
  assert.doesNotMatch(
    JSON.stringify(
      (
        await sql.query('SELECT * FROM "OutboxEvent" WHERE "leadId"=$1', [
          lead.id,
        ])
      ).rows,
    ),
    /EXAMPLE|PRIVATE_FIXTURE|Synthetic|email|phone|street|comments/i,
  );
  await denied(
    sql,
    `INSERT INTO "OutboxEvent" ("leadId") SELECT id FROM "Lead" LIMIT 1`,
    "23505",
  );
  await denied(sql, `UPDATE "OutboxEvent" SET state='LEASED'`, "23514");
  await denied(
    sql,
    `INSERT INTO "Lead" ("requestKey",reference,digest,"firstName",phone,"requestedCode",source) VALUES(gen_random_uuid(),'CB-0000000000000000',repeat('a',64),'Test','+12025550112','duct','test')`,
    "23514",
  );
  await owner.outboxEvent.updateMany({
    where: { leadId: lead.id },
    data: {
      state: "FAILED",
      failureCode: "DENIED",
      attempts: 1,
      completedAt: new Date(),
    },
  });
  await verifyBusiness(owner, app);
  console.log(
    "PASS FK, null, immutable submissions, delete, rollback x3, deferred acceptance, 5 concurrent requests, conflict and independent delivery failure",
  );
}

export async function verifyBusiness(
  owner: Database,
  app: Database,
  withWebsite = false,
) {
  assert.ok(await ready(app));
  assert.deepEqual(await counts(owner), withWebsite ? [3, 3, 3] : [2, 2, 2]);
  assert.equal(await owner.customer.count(), 2);
  assert.equal(await owner.property.count(), 2);
  assert.equal(
    await app.service.count({ where: { prices: { some: {} } } }),
    25,
  );
  assert.equal(await app.service.count({ where: { prices: { none: {} } } }), 1);
  assert.equal(await app.service.count(), 26);
  assert.equal(await app.servicePrice.count(), 26);
  const demo = await owner.lead.findFirstOrThrow({
    where: { source: "demo" },
    select: {
      customerId: true,
      property: { select: { customerId: true } },
      events: { select: { state: true } },
    },
  });
  assert.equal(demo.property?.customerId, demo.customerId);
  assert.equal(demo.events[0].state, "PENDING");
  const failed = await owner.lead.findFirstOrThrow({
    where: { source: "test" },
    select: {
      status: true,
      events: { select: { state: true } },
      audit: { select: { action: true } },
    },
  });
  assert.equal(failed.status, "NEW");
  assert.equal(failed.events[0].state, "FAILED");
  assert.equal(failed.audit[0].action, "lead.accepted");
  assert.equal((await currentPrice(app, "fresh-home", date))?.cents, 27900);
}
