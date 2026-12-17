import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import type pg from "pg";

// Run outside any caller transaction, after the catalog and CRM migrations.
// Exercise the database directly, without the staff advisory lock or API.
export async function verifyVisitGuard(sql: pg.Client) {
  const { rows } = await sql.query<{ isolated: boolean }>(
    `SELECT current_user = 'cb_migrate' AND current_database() IN
      ('cleanbury_domain_test','cleanbury_restore_test','cleanbury_dev') AS isolated`,
  );
  assert.equal(rows[0].isolated, true);

  async function write(statement: string, args: string[]) {
    const result = await sql.query(statement, args);
    assert.equal(result.rowCount, 1);
  }
  async function blocked(change: () => Promise<void>) {
    await sql.query("SAVEPOINT rejected_change");
    await assert.rejects(change, (error: unknown) => {
      const code = (error as { code?: string }).code;
      return code === "23505" || code === "23514" || code === "P0001";
    });
    await sql.query("ROLLBACK TO SAVEPOINT rejected_change");
    await sql.query("RELEASE SAVEPOINT rejected_change");
  }

  const customer = randomUUID();
  const property = randomUUID();
  const first = randomUUID();
  const second = randomUUID();
  const assign = (visit: string, worker: string) =>
    write(
      'INSERT INTO "Assignment" ("visitId","technicianId") VALUES ($1,$2)',
      [visit, worker],
    );
  const stage = (visit: string, value: string) =>
    write('UPDATE "Visit" SET stage=$2, version=version+1 WHERE id=$1', [
      visit,
      value,
    ]);
  async function appointment(worker: string, offsetDays: number) {
    const job = randomUUID();
    const visit = randomUUID();
    await write(
      `INSERT INTO "Job" (id, reference, "customerId", "propertyId")
       VALUES ($1,$2,$3,$4)`,
      [
        job,
        "JB-" + randomBytes(8).toString("hex").toUpperCase(),
        customer,
        property,
      ],
    );
    await write(
      `INSERT INTO "JobLine" ("jobId","serviceCode","effectiveFrom",name,kind,cents,currency)
       SELECT $1,p."serviceCode",p."effectiveFrom",s.name,p.kind,p.cents,p.currency
       FROM "ServicePrice" p JOIN "Service" s ON s.code=p."serviceCode"
       WHERE s.active AND s.code='duct' ORDER BY p."effectiveFrom" DESC LIMIT 1`,
      [job],
    );
    await write(
      `INSERT INTO "Visit" (id,"jobId","start","end","before","after",stage,instructions,notes,"updatedAt")
       SELECT $1,$2,t,t+interval '1 hour',0,0,'ARRIVED','','',now()
       FROM (SELECT ((now() AT TIME ZONE 'America/New_York')::date + $3::int
               + time '10:00') AT TIME ZONE 'America/New_York' AS t) AS slot`,
      [visit, job, String(offsetDays)],
    );
    await assign(visit, worker);
    return visit;
  }

  await sql.query("BEGIN");
  try {
    await write(
      `INSERT INTO "Customer" (id,"firstName",email)
       VALUES ($1,'Synthetic','guard@example.invalid')`,
      [customer],
    );
    await write(
      `INSERT INTO "Property" (id,"customerId",street,city,state,zip)
       VALUES ($1,$2,'10 Sample Lane','Glastonbury','CT','06033')`,
      [property, customer],
    );
    for (const worker of [first, second])
      await write(
        `INSERT INTO "Technician" (id,name,skills,regions,notes)
         VALUES ($1,'Synthetic guard','','','')`,
        [worker],
      );
    const original = await appointment(first, 0);
    const later = await appointment(first, 1);
    const parallel = await appointment(second, 0);
    await sql.query("SET CONSTRAINTS ALL IMMEDIATE");
    await stage(original, "IN_PROGRESS");
    await blocked(() => stage(later, "IN_PROGRESS"));
    await blocked(() => assign(original, second));
    await blocked(() =>
      write('UPDATE "Assignment" SET released=now() WHERE "visitId"=$1', [
        original,
      ]),
    );
    await blocked(() =>
      write('UPDATE "Assignment" SET "technicianId"=$2 WHERE "visitId"=$1', [
        original,
        second,
      ]),
    );
    await blocked(() =>
      write('UPDATE "Assignment" SET "visitId"=$2 WHERE "visitId"=$1', [
        parallel,
        original,
      ]),
    );
    await stage(parallel, "IN_PROGRESS");
    const running = await sql.query<{ id: string }>(
      `SELECT id FROM "Visit" WHERE stage='IN_PROGRESS' AND id=ANY($1::uuid[])`,
      [[original, later, parallel]],
    );
    assert.deepEqual(
      running.rows.map((r) => r.id).sort(),
      [original, parallel].sort(),
    );
    // The same second visit must succeed after release, ruling out a
    // rejection caused only by its date or an unrelated constraint.
    await stage(original, "SUBMITTED");
    await stage(later, "IN_PROGRESS");
    await blocked(() => stage(original, "IN_PROGRESS"));
    await stage(later, "SUBMITTED");
    await stage(original, "IN_PROGRESS");
  } finally {
    await sql.query("ROLLBACK");
  }
  console.log(
    "PASS active visit guard, frozen crew and independent technicians",
  );
}
