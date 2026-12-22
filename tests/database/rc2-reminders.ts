import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import pg from "pg";
import { instant, local } from "../../src/crm/time.ts";
import {
  mock,
  processOne,
  telegram,
  type Claim,
} from "../../src/server/delivery.ts";
import { demoOrigin } from "../../src/server/origins.ts";

// Run only after the restored fixture's original row counts have been checked.
export async function verifyReminders(
  sql: pg.Client,
  workerUrl: string,
  runWorker: (mode: "temporary" | "success") => void,
) {
  assert.match(
    workerUrl,
    /^postgresql:\/\/cb_worker@127\.0\.0\.1:\d+\/cleanbury_restore_test$/,
  );
  assert.equal(
    (await sql.query("SELECT current_database() AS name")).rows[0].name,
    "cleanbury_restore_test",
  );
  const old = process.env.CRM_V2;
  process.env.CRM_V2 = "enabled";
  const db = new pg.Pool({
    connectionString: workerUrl,
    max: 4,
    statement_timeout: 5000,
  });
  const website = async (destination: "MOCK" | "TEST" = "MOCK") => {
    const result = await sql.query(
      `
      WITH l AS (
        INSERT INTO "Lead"(reference,"requestKey",digest,"firstName",email,"requestedCode",source,"consentAt","consentVersion")
        VALUES ($1,gen_random_uuid(),repeat('a',64),'Synthetic','rc2@example.invalid','duct','website',now(),'service-request-v1')
        RETURNING id
      ), w AS (
        INSERT INTO "WebsiteSubmission"("leadId",page,destination) SELECT id,'index.html',$2 FROM l
      ), a AS (
        INSERT INTO "AuditEvent"("leadId","correlationId") SELECT id,gen_random_uuid() FROM l
      )
      INSERT INTO "OutboxEvent"("leadId","availableAt") SELECT id,now()-interval '1 second' FROM l RETURNING id,"leadId"`,
      ["CB-" + randomBytes(8).toString("hex").toUpperCase(), destination],
    );
    return result.rows[0] as { id: string; leadId: string };
  };
  const state = async (id: string) =>
    (
      await sql.query(
        `SELECT state,attempts,"failureCode","availableAt" FROM "OutboxEvent" WHERE id=$1`,
        [id],
      )
    ).rows[0];
  const advance = (id: string) =>
    sql.query(
      `UPDATE "OutboxEvent" SET "availableAt"=now()-interval '1 second' WHERE id=$1 AND state='RETRY_DUE'`,
      [id],
    );
  const fake = (request: typeof fetch) =>
    telegram(
      {
        APP_ENV: "development",
        AUTH_BASE_URL: demoOrigin,
        CRM_BASE_URL: demoOrigin,
        INTAKE_DESTINATION: "TEST",
        TELEGRAM_NOTIFICATIONS_ENABLED: "true",
        TELEGRAM_BOT_TOKEN: "111111:" + randomBytes(32).toString("hex"),
        TELEGRAM_LEADS_CHAT_ID: "-10000000000",
      },
      request,
    );
  const run = (send = mock("success")) => processOne(db, "MOCK", send);
  const unexpected = async (): Promise<never> =>
    assert.fail("Unexpected delivery");
  try {
    await assert.rejects(db.query('SELECT * FROM "Callback"'), {
      code: "42501",
    });
    const { id, leadId } = await website();
    const start = Date.now();
    assert.ok(
      await run(
        fake(
          async () =>
            new Response(null, {
              status: 429,
              headers: { "Retry-After": "120" },
            }),
        ),
      ),
    );
    const throttled = await state(id);
    assert.equal(throttled.state, "RETRY_DUE");
    assert.equal(throttled.failureCode, "RATE_LIMIT");
    assert.ok(+throttled.availableAt >= start + 115000);
    const other = await website();
    assert.equal(await run(unexpected), false);
    await sql.query(
      `UPDATE "WorkerHealth" SET resume=now()-interval '1 second' WHERE destination='MOCK'`,
    );
    assert.ok(
      await run(
        fake(async () => {
          throw Error("lost acknowledgement");
        }),
      ),
    );
    assert.equal((await state(other.id)).failureCode, "AMBIGUOUS");
    assert.equal(await run(unexpected), false);
    await advance(id);
    assert.ok(
      await run(
        fake(async () => Response.json({ ok: false }, { status: 503 })),
      ),
    );
    assert.equal((await state(id)).state, "RETRY_DUE");
    await advance(id);
    assert.ok(
      await run(
        fake(async () => {
          throw Object.assign(Error(), { cause: { code: "ECONNREFUSED" } });
        }),
      ),
    );
    assert.equal((await state(id)).state, "RETRY_DUE");
    await advance(id);
    assert.ok(
      await run(
        fake(async () =>
          Response.json({
            ok: true,
            result: { message_id: 7, chat: { id: -10000000000 } },
          }),
        ),
      ),
    );
    assert.equal((await state(id)).state, "DELIVERED");
    assert.equal(
      (
        await sql.query(
          `SELECT "messageId" FROM "DeliveryAttempt" WHERE "eventId"=$1 AND outcome='DELIVERED'`,
          [id],
        )
      ).rows[0].messageId,
      "7",
    );
    assert.deepEqual(
      (
        await sql.query(
          `SELECT reason FROM "DeliveryAttempt" WHERE "eventId"=$1 ORDER BY number`,
          [id],
        )
      ).rows.map((x) => x.reason),
      ["RATE_LIMIT", "UNAVAILABLE", "UNAVAILABLE", null],
    );
    const gateway = await website();
    assert.ok(
      await run(fake(async () => new Response("Bad Gateway", { status: 502 }))),
    );
    assert.equal((await state(gateway.id)).failureCode, "AMBIGUOUS");
    assert.equal(await run(unexpected), false);
    const exhausted = await website();
    for (let n = 1; n < 5; n++) {
      assert.ok(await run(async () => ({ code: "UNAVAILABLE" })));
      await advance(exhausted.id);
    }
    assert.ok(
      await run(
        fake(async () =>
          Response.json(
            { ok: false, parameters: { retry_after: 120 } },
            { status: 429 },
          ),
        ),
      ),
    );
    assert.equal((await state(exhausted.id)).state, "FAILED");
    const pause = await sql.query(`
      SELECT resume BETWEEN now()+interval '110 seconds' AND now()+interval '121 seconds' AS bounded
      FROM "WorkerHealth" WHERE destination='MOCK'`);
    assert.equal(
      pause.rows[0].bounded,
      true,
      "The fifth 429 must not silence unrelated leads for a day",
    );
    await sql.query(
      `UPDATE "WorkerHealth" SET resume=now()-interval '1 second' WHERE destination='MOCK'`,
    );
    assert.equal(await run(unexpected), false);
    console.log(
      "PASS synthetic website queue, bounded shared HTTP 429 pause including fifth attempt, explicit 503, connection refusal, confirmed receipt, lost response and opaque gateway failure",
    );

    const past = new Date("2024-01-01T05:00:00Z");
    const future = new Date("2199-01-01T05:00:00Z");
    const add = async (due = past, target = leadId) => {
      const {
        rows: [row],
      } = await sql.query(
        `INSERT INTO "Callback"("leadId",actor,due,note) VALUES($1,'fixture',$2,'Synthetic staff note') RETURNING id,operation`,
        [target, due],
      );
      const {
        rows: [event],
      } = await sql.query(
        `SELECT id,"availableAt" FROM "OutboxEvent" WHERE "leadId"=$1 AND type='lead.followup' AND operation=$2`,
        [target, row.operation],
      );
      assert.deepEqual(event.availableAt, due);
      return { id: row.id as string, event: event.id as string };
    };
    const change = (id: string, due: Date, status: string) =>
      sql.query(
        `UPDATE "Callback" SET state=$1, due=$2,operation=gen_random_uuid(),version=version+1 WHERE id=$3 RETURNING operation`,
        [status, due, id],
      );
    await sql.query("BEGIN");
    const rolledBack = await add();
    await sql.query("ROLLBACK");
    assert.equal(await state(rolledBack.event), undefined);
    const pending = await add(future);
    assert.equal(await run(unexpected), false);
    const scheduled = await add(
      (await sql.query("SELECT now()+interval '1 second' AS due")).rows[0].due,
    );
    await sql.query(
      `SELECT pg_sleep(greatest(0,extract(epoch FROM due-clock_timestamp())+0.01)) FROM "Callback" WHERE id=$1`,
      [scheduled.id],
    );
    delete process.env.CRM_V2;
    assert.equal(await run(unexpected), false);
    process.env.CRM_V2 = "enabled";
    runWorker("temporary");
    assert.equal((await state(scheduled.event)).state, "RETRY_DUE");
    await advance(scheduled.event);
    runWorker("success");
    assert.equal((await state(scheduled.event)).state, "DELIVERED");
    const timings = await sql.query(
      `
      SELECT a.started>=c.due AS eligible,a.outcome FROM "DeliveryAttempt" a
      JOIN "Callback" c ON c.id=$1 WHERE a."eventId"=$2 ORDER BY a.number`,
      [scheduled.id, scheduled.event],
    );
    assert.deepEqual(timings.rows, [
      { eligible: true, outcome: "RETRY_DUE" },
      { eligible: true, outcome: "DELIVERED" },
    ]);
    console.log(
      "PASS database clock reached callback due time, flag off, temporary failure, worker process restart and successful retry",
    );
    await change(pending.id, past, "Open");
    await change(pending.id, future, "Snoozed");
    assert.equal(await run(unexpected), false);
    await change(pending.id, past, "Open");
    await change(pending.id, past, "Cancelled");
    assert.equal(await run(unexpected), false);
    const done = await add();
    await change(done.id, past, "Completed");
    assert.equal(await run(unexpected), false);
    const rescheduled = await add();
    assert.ok(await run(mock("temporary")));
    await change(rescheduled.id, future, "Open");
    await advance(rescheduled.event);
    assert.equal(await run(unexpected), false);
    assert.equal((await state(rescheduled.event)).attempts, 1);

    const active = await add();
    const guarded = async (job: Claim) => {
      assert.equal(job.source, "internal");
      assert.equal(job.event, active.event);
      assert.doesNotMatch(JSON.stringify(job), /staff note|example\.invalid/i);
      // A committed cancellation cannot slip between the claim and local delivery.
      await assert.rejects(
        sql.query('SELECT id FROM "Callback" WHERE id=$1 FOR UPDATE NOWAIT', [
          active.id,
        ]),
        { code: "55P03" },
      );
      return mock("success")(job);
    };
    const attempts = await Promise.all([
      run(guarded),
      run(guarded),
      run(guarded),
    ]);
    assert.equal(attempts.filter(Boolean).length, 1);
    assert.equal((await state(active.event)).attempts, 1);
    assert.equal((await state(active.event)).state, "DELIVERED");
    const locked = await add();
    await sql.query("BEGIN");
    await change(locked.id, past, "Cancelled");
    assert.equal(await run(unexpected), false);
    await sql.query("COMMIT");
    assert.equal(await run(unexpected), false);
    assert.equal((await state(locked.event)).attempts, 0);
    const testOnly = await website("TEST");
    const limited = await add(past, testOnly.leadId);
    assert.ok(await run(async () => ({ code: "RATE_LIMIT", seconds: 120 })));
    assert.equal((await state(limited.event)).state, "RETRY_DUE");
    assert.equal((await state(testOnly.id)).attempts, 0);
    assert.deepEqual(
      (
        await sql.query(
          `SELECT destination FROM "WorkerHealth" WHERE resume>now()`,
        )
      ).rows,
      [{ destination: "MOCK" }],
    );
    await change(limited.id, past, "Cancelled");
    await advance(limited.event);
    await sql.query(
      `UPDATE "WorkerHealth" SET resume=now()-interval '1 second' WHERE destination='MOCK'`,
    );
    assert.equal(await run(unexpected), false);
    console.log(
      "PASS callback rollback, future time, snooze, completion, reschedule before retry, cancellation, destination isolation and concurrent claims in both lock orders",
    );

    const unavailable = await add();
    for (let n = 1; n <= 5; n++) {
      assert.ok(await run(async () => ({ code: "UNAVAILABLE" })));
      const row = await state(unavailable.event);
      assert.equal(row.attempts, n);
      assert.equal(row.state, n === 5 ? "FAILED" : "RETRY_DUE");
      assert.equal(await run(unexpected), false);
      if (n < 5) await advance(unavailable.event);
    }
    const crash = await add();
    const {
      rows: [claim],
    } = await db.query<Claim>("SELECT * FROM public.claim_callback()");
    assert.equal(claim.event, crash.event);
    assert.equal(
      (
        await db.query(
          `SELECT public.finish_delivery($1,gen_random_uuid(),'RATE_LIMIT',120,NULL) AS outcome`,
          [crash.event],
        )
      ).rows[0].outcome,
      "STALE",
    );
    assert.equal(
      (
        await sql.query(
          `SELECT destination FROM "WorkerHealth" WHERE resume>now()`,
        )
      ).rowCount,
      0,
    );
    await sql.query(
      `UPDATE "OutboxEvent" SET "leaseUntil"=now()-interval '1 second' WHERE id=$1`,
      [crash.event],
    );
    const restart = new pg.Pool({ connectionString: workerUrl, max: 1 });
    try {
      assert.equal(await processOne(restart, "MOCK", unexpected), false);
      assert.equal((await state(crash.event)).failureCode, "AMBIGUOUS");
      assert.equal(
        (
          await db.query(
            `SELECT public.finish_delivery($1,$2,'DELIVERED',1,'1') AS outcome`,
            [claim.event, claim.token],
          )
        ).rows[0].outcome,
        "STALE",
      );
      const retry = await add();
      await assert.rejects(
        run(async () => {
          throw Error("interrupted local simulation");
        }),
        /interrupted local simulation/,
      );
      assert.equal((await state(retry.event)).state, "PENDING");
      assert.ok(await processOne(restart, "MOCK", mock("success")));
      assert.equal((await state(retry.event)).state, "DELIVERED");
    } finally {
      await restart.end();
    }
    console.log(
      "PASS callback five-attempt limit, expired committed lease, stale completion, rollback on interrupted local delivery and restart with a fresh worker pool",
    );

    assert.equal(instant("2024-03-10", "02:30"), null);
    assert.equal(instant("2024-11-03", "01:30"), null);
    const before = instant("2023-12-31", "23:59")!;
    const after = instant("2024-01-01", "00:00")!;
    const summer = instant("2024-07-01", "00:00")!;
    assert.equal(+after - +before, 60000);
    assert.equal(after.toISOString(), "2024-01-01T05:00:00.000Z");
    assert.equal(summer.toISOString(), "2024-07-01T04:00:00.000Z");
    assert.equal(local(before), "2023-12-31 23:59");
    const late = await add(summer),
      first = await add(before),
      second = await add(after);
    const seen: string[] = [];
    for (let i = 0; i < 3; i++)
      assert.ok(
        await run(async (job) => {
          seen.push(job.event);
          return mock("success")(job);
        }),
      );
    assert.deepEqual(seen, [first.event, second.event, late.event]);
    const refusal = await add(),
      later = await add(future);
    await sql.query(`UPDATE "Lead" SET status='LOST' WHERE id=$1`, [leadId]);
    assert.equal(
      (
        await sql.query(
          `SELECT id FROM "Callback" WHERE id IN ($1,$2) AND state='Cancelled'`,
          [refusal.id, later.id],
        )
      ).rowCount,
      2,
    );
    assert.equal(await run(unexpected), false);
    assert.equal((await state(refusal.event)).attempts, 0);
    const converted = await add(past, other.leadId);
    await sql.query(
      `
      WITH customer AS (
        INSERT INTO "Customer"("firstName",email) VALUES('Synthetic','conversion@example.invalid') RETURNING id
      ), property AS (
        INSERT INTO "Property"("customerId",street,city,state,zip)
        SELECT id,'10 Example Street','Glastonbury','CT','06033' FROM customer RETURNING "customerId",id
      ) UPDATE "Lead" SET status='CONVERTED',"customerId"=p."customerId","propertyId"=p.id
        FROM property p WHERE "Lead".id=$1`,
      [other.leadId],
    );
    const kept = await sql.query(
      `
      SELECT c.state,c."originalDue",c.due,c."customerId"=l."customerId" AS customer,
        c."propertyId"=l."propertyId" AS site,c.version, o.id AS event
      FROM "Callback" c JOIN "Lead" l ON l.id=c."leadId"
      JOIN "OutboxEvent" o ON o."leadId"=l.id AND o.operation=c.operation::text
      WHERE c.id=$1`,
      [converted.id],
    );
    assert.deepEqual(kept.rows, [
      {
        state: "Open",
        originalDue: past,
        due: past,
        customer: true,
        site: true,
        version: 2,
        event: converted.event,
      },
    ]);
    assert.equal(await run(mock("success")), true);
    assert.equal(await run(unexpected), false);
    assert.equal((await state(converted.event)).attempts, 1);
    const journal = await sql.query(
      `SELECT action FROM "CallbackRevision" WHERE "callbackId"=$1 ORDER BY version`,
      [converted.id],
    );
    assert.deepEqual(
      journal.rows.map((r) => r.action),
      ["Created", "Linked to customer"],
    );
    assert.equal((await state(refusal.event)).attempts, 0);
    console.log(
      "PASS multiple overdue reminders, simulated midnight and year boundary, EST/EDT, gap and fold rejection, final refusal and exactly one preserved MOCK callback after conversion",
    );
  } finally {
    if (old === undefined) delete process.env.CRM_V2;
    else process.env.CRM_V2 = old;
    await db.end();
  }
}
