// Only for a new, private Render database. No service or owner credentials here.
import pg from "pg";
import { spawnSync } from "node:child_process";
import { strict as assert } from "node:assert";
import { databaseUrl } from "../prisma/settings.ts";
import { readFileSync } from "node:fs";

let phase = "configuration";
async function install() {
  const env = process.env;
  assert(
    env.APP_ENV === "production" &&
      env.RENDER === "true" &&
      !env.CI &&
      !env.AUTH_KEYRING &&
      !env.TELEGRAM_BOT_TOKEN &&
      !env.DATABASE_URL &&
      !env.WORKER_DATABASE_URL &&
      !env.MIGRATION_DATABASE_URL,
  );
  const url = new URL(env.INSTALL_DATABASE_URL ?? "");
  assert(!url.hash && !url.search && url.hostname === env.PG_PRIVATE_HOST);
  url.search = "?sslmode=require&uselibpqcompat=true";
  const connectionString = databaseUrl(
    { ...env, MIGRATION_DATABASE_URL: url.href },
    "cb_migrate",
  );
  const verifiers = JSON.parse(env.ROLE_VERIFIERS ?? "");
  delete env.INSTALL_DATABASE_URL;
  delete env.ROLE_VERIFIERS;
  const roles = ["cb_runtime", "cb_auth", "cb_crm", "cb_worker"];
  const hashes = roles.map((role) => verifiers[role]);
  assert(
    new Set(hashes).size === 4 &&
      hashes.every(
        (h) =>
          typeof h === "string" &&
          /^SCRAM-SHA-256\$16384:[A-Za-z0-9+/]{22}==\$[A-Za-z0-9+/]{43}=:[A-Za-z0-9+/]{43}=$/.test(
            h,
          ),
      ),
  );
  const db = new pg.Client({
    connectionString,
    connectionTimeoutMillis: 10000,
  });
  phase = "connect";
  await db.connect();
  try {
    phase = "isolation";
    const {
      rows: [info],
    } =
      await db.query(`SELECT current_user AS actor, current_database() AS target,
 pg_get_userbyid(datdba) AS owner,ssl,rolcreaterole AS can_create,
 pg_try_advisory_lock(16324058) AS locked
 FROM pg_database,pg_stat_ssl,pg_roles WHERE datname=current_database()
 AND pid=pg_backend_pid() AND rolname=current_user`);
    assert(
      info.actor === "cb_migrate" &&
        info.target === "cleanbury_production" &&
        info.ssl &&
        info.locked,
    );
    phase = "role_authority";
    assert(info.can_create && info.owner === info.actor);
    phase = "empty";
    assert(
      !(
        await db.query(
          "SELECT 1 FROM pg_tables WHERE schemaname='public' LIMIT 1",
        )
      ).rowCount,
    );
    const policy = readFileSync("infra/launch-roles.sql", "utf8");
    // Use the same reviewed role definitions as the interactive installer.
    const statements = policy
      .split("\n")
      .filter((l) =>
        /^(REVOKE ALL ON DATABASE|CREATE ROLE|GRANT CONNECT ON DATABASE)/.test(
          l,
        ),
      );
    assert.equal(statements.length, 8);
    phase = "roles";
    await db.query("BEGIN");
    for (const q of statements) await db.query(q);
    for (const [i, role] of roles.entries()) {
      // Role is constant and the verifier has a closed alphabet. No plaintext passwords in SQL.
      await db.query("ALTER ROLE " + role + " PASSWORD '" + hashes[i] + "'");
    }
    await db.query("COMMIT");
    for (const [step, args] of [
      ["schema", ["node_modules/prisma/build/index.js", "migrate", "deploy"]],
      ["projection", ["--conditions=react-server", "scripts/launch-init.ts"]],
    ] as const) {
      phase = step;
      const child = spawnSync(process.execPath, args, {
        stdio: "pipe",
        timeout: 150000,
        env: { ...env, MIGRATION_DATABASE_URL: connectionString },
      });
      if (child.status !== 0) {
        const summary = child.stderr?.toString().match(/\bP[0-9]{4}\b/)?.[0];
        if (summary) console.error("install.database_code", summary);
        throw Error();
      }
    }
    phase = "verify";
    const {
      rows: [result],
    } = await db.query(`SELECT
 (SELECT count(*)::int FROM "ServicePrice") AS prices,
 (SELECT count(*)::int FROM "SiteRevision" WHERE item LIKE 'Pages/%') AS pages,
 (SELECT count(*)::int FROM "PublishedSite") AS sites,
 (SELECT count(*)::int FROM "_prisma_migrations" WHERE finished_at IS NULL) AS incomplete,
 has_table_privilege('cb_runtime','"PublishedSite"','SELECT') AND
 NOT has_table_privilege('cb_worker','"Lead"','SELECT') AND
 NOT has_table_privilege('cb_crm','"PaymentEntry"','SELECT') AND
 NOT has_table_privilege('cb_auth','"StaffInvite"','INSERT') AS scoped`);
    assert(
      result.prices === 24 &&
        result.pages === 30 &&
        result.sites === 1 &&
        !result.incomplete &&
        result.scoped,
    );
    for (const table of [
      "Lead",
      "WebsiteSubmission",
      "OutboxEvent",
      "User",
      "Customer",
      "Job",
      "Visit",
      "PaymentEntry",
      "FieldPhoto",
      "StaffInvite",
    ]) {
      assert(
        !(await db.query('SELECT 1 FROM "' + table + '" LIMIT 1')).rowCount,
      );
    }
    console.info(
      JSON.stringify({
        event: "install.verified",
        ...result,
        emptyBusinessTables: true,
      }),
    );
  } finally {
    await db.end();
  }
}
install().catch((err: unknown) => {
  const code =
    err instanceof pg.DatabaseError && /^[0-9A-Z]{5}$/.test(err.code ?? "")
      ? err.code
      : undefined;
  console.error(JSON.stringify({ event: "install.blocked", phase, code }));
  process.exitCode = 1;
});
