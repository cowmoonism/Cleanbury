import pg from "pg";
import { databaseUrl } from "../prisma/settings.ts";
import { ownerAddresses } from "../src/server/staff/owners.ts";
import { reservePeer } from "./reserve-owner.ts";
// Operator-only, with the migration identity. The original token never reaches this process.
async function invite() {
  const {
    APP_ENV,
    RENDER,
    OWNER_EMAIL: email,
    OWNER_INVITE_SHA256: digest,
  } = process.env;
  if (
    APP_ENV !== "production" ||
    RENDER !== "true" ||
    !email ||
    !/^[a-z0-9._+-]{1,64}@[a-z0-9.-]+\.[a-z]{2,24}$/.test(email) ||
    email.endsWith(".invalid") ||
    !digest ||
    !/^([0-9a-f]{64})$/.test(digest)
  )
    throw Error();
  const db = new pg.Client({
    connectionString: databaseUrl(process.env, "cb_migrate"),
  });
  await db.connect();
  try {
    await db.query("BEGIN");
    await db.query("SELECT pg_advisory_xact_lock(16324057)");
    await db.query(
      'UPDATE "StaffInvite" SET "closedAt"=now() WHERE "closedAt" IS NULL AND "expiresAt"<=now()',
    );
    if (
      (await db.query('SELECT 1 FROM "StaffInvite" WHERE "closedAt" IS NULL'))
        .rowCount
    )
      throw Error();
    if (process.env.CO_OWNER_EMAIL !== undefined) {
      await reservePeer(db, ownerAddresses(process.env), digest);
    } else {
      if ((await db.query('SELECT 1 FROM "User" LIMIT 1')).rowCount)
        throw Error();
      await db.query(
        `WITH invitation AS (
 INSERT INTO "StaffInvite"(id,digest,email,role,"expiresAt") VALUES(gen_random_uuid(),$1,$2,'OWNER',now()+interval '30 minutes') RETURNING id)
 INSERT INTO "SecurityEvent"(action,success,target,"correlationId") SELECT 'bootstrap',true,id,gen_random_uuid() FROM invitation`,
        [digest, email],
      );
    }
    await db.query("COMMIT");
    console.log("One owner invitation reserved for 30 minutes.");
  } finally {
    await db.end();
  }
}
invite().catch(() => {
  console.error("Owner invitation refused.");
  process.exitCode = 1;
});
