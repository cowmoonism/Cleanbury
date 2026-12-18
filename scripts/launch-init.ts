import { readFileSync } from "node:fs";
import { connect } from "../src/server/database.ts";
import { initializeCatalog } from "../src/server/catalog.ts";
import { initializeWebsite } from "./website.ts";
import pg from "pg";
import { databaseUrl } from "../prisma/settings.ts";
// Run in a one-off migration environment only. Never import the development database.
async function initialize() {
  const env = process.env;
  if (
    env.APP_ENV !== "production" ||
    env.RENDER !== "true" ||
    env.TELEGRAM_BOT_TOKEN ||
    env.AUTH_KEYRING
  )
    throw Error();
  const sql = new pg.Client({
    connectionString: databaseUrl(env, "cb_migrate"),
  });
  await sql.connect();
  try {
    if (
      !(
        await sql.query(
          "SELECT ssl FROM pg_stat_ssl WHERE pid=pg_backend_pid()",
        )
      ).rows[0].ssl
    )
      throw Error();
    const { rows } = await sql.query(
      `SELECT count(*) n FROM information_schema.tables WHERE table_schema='public' AND table_type='BASE TABLE' AND table_name<>'_prisma_migrations'`,
    );
    if (Number(rows[0].n) < 46) throw Error();
    for (const table of [
      "Lead",
      "Customer",
      "Job",
      "Visit",
      "Property",
      "User",
      "PaymentEntry",
      "FinanceDoc",
      "SiteMedia",
      "FieldPhoto",
      "StaffInvite",
      "OutboxEvent",
      "Service",
      "SiteRevision",
      "WebsiteSubmission",
    ]) {
      if ((await sql.query('SELECT 1 FROM "' + table + '" LIMIT 1')).rowCount)
        throw Error();
    }
    for (const file of [
      "access",
      "staff-access",
      "crm-access",
      "notification-access",
      "cms-access",
      "launch-access",
    ])
      await sql.query(readFileSync("prisma/" + file + ".sql", "utf8"));
  } finally {
    await sql.end();
  }
  const db = connect(env, "cb_migrate");
  try {
    await initializeCatalog(db);
    if (!(await initializeWebsite(db))) throw Error();
    if (
      (await db.servicePrice.count()) !== 24 ||
      (
        await db.servicePrice.findFirst({
          where: { serviceCode: "fresh-home" },
        })
      )?.cents !== 27900
    )
      throw Error();
    console.log(
      "Verified clean installation, approved catalog and initial website.",
    );
  } finally {
    await db.$disconnect();
  }
}
initialize().catch(() => {
  console.error(
    "Initialization blocked. Check isolated target, TLS, grants and migration state.",
  );
  process.exitCode = 1;
});
