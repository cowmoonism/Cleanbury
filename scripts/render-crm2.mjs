// Temporary private runner only. No HTTP listener, runtime credentials or customer output.
import { strict as assert } from "node:assert";
import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { spawn } from "node:child_process";
import { setInterval, clearInterval } from "node:timers";
import { once } from "node:events";
import pg from "pg";
import { databaseUrl } from "../prisma/settings.ts";

const [mode, revision, until] = process.argv.slice(2);
let phase = "configuration";
const hash = (s) => createHash("sha256").update(s).digest("hex");
const event = (status, extra = {}) =>
  console.info(
    JSON.stringify({ event: "website2." + status, phase, ...extra }),
  );
const migrations = readdirSync("prisma/migrations")
  .filter((n) => /^\d{14}_/.test(n))
  .sort()
  .map((migration_name) => ({
    migration_name,
    checksum: hash(
      readFileSync("prisma/migrations/" + migration_name + "/migration.sql"),
    ),
  }));
// Sorted effective grant inputs on PostgreSQL 17 using the two approved Git trees.
// Membership, ownership and role attributes are independently checked below.
const manual =
  "ffb9d2114f8ea71e0201480349c44f9cc360ac060874794ab903983c3b0b9fb8";
const acl = `WITH objects(k,a) AS (
 SELECT 'schema',nspacl FROM pg_namespace WHERE nspname='public'
 UNION ALL SELECT 'rel:'||relname,relacl FROM pg_class WHERE relnamespace='public'::regnamespace AND relkind IN ('r','v','p','S','m','f')
 UNION ALL SELECT 'col:'||relname||'.'||attname,attacl FROM pg_attribute JOIN pg_class ON attrelid=pg_class.oid WHERE relnamespace='public'::regnamespace AND attnum>0 AND NOT attisdropped
 UNION ALL SELECT 'fn:'||oid::regprocedure,coalesce(proacl,acldefault('f',proowner)) FROM pg_proc WHERE pronamespace='public'::regnamespace
 UNION ALL SELECT 'default:'||defaclobjtype::text||':'||(defaclnamespace=0)::text,defaclacl FROM pg_default_acl WHERE defaclrole=current_user::regrole AND defaclnamespace IN (0,'public'::regnamespace)
)
SELECT k,case when grantee=0 then 'PUBLIC' else pg_get_userbyid(grantee) end AS principal,privilege_type,is_grantable FROM objects CROSS JOIN LATERAL aclexplode(a)
WHERE grantee=0 OR pg_get_userbyid(grantee) IN ('cb_auth','cb_runtime','cb_crm','cb_cms','cb_worker','cb_backup')`;
async function verify(db, stage) {
  phase = stage + ".ledger";
  assert.equal(migrations.length, 21);
  const ledger = await db.query(
    'SELECT migration_name,checksum,finished_at IS NOT NULL AND rolled_back_at IS NULL AS ok FROM "_prisma_migrations" ORDER BY migration_name',
  );
  assert.deepEqual(
    ledger.rows,
    migrations
      .slice(0, stage === "website" ? 21 : 19)
      .map((m) => ({ ...m, ok: true })),
  );
  phase = stage + ".constraints";
  assert.equal(
    (
      await db.query(
        `SELECT FROM pg_constraint WHERE connamespace='public'::regnamespace AND NOT convalidated`,
      )
    ).rowCount,
    0,
  );
  phase = stage + ".acl";
  const entries = (await db.query(acl)).rows
    .map((x) => JSON.stringify(x))
    .sort();
  const added = [
    ...["landingPage", "ctaPage"].map((c) => [
      "col:WebsiteSubmission." + c,
      "cb_runtime",
      "INSERT",
    ]),
    ...[
      "consentAt",
      "consentVersion",
      "utmSource",
      "utmMedium",
      "utmCampaign",
      "utmTerm",
      "utmContent",
    ].map((c) => ["col:Lead." + c, "cb_crm", "SELECT"]),
  ].map(([k, principal, privilege_type]) =>
    JSON.stringify({ k, principal, privilege_type, is_grantable: false }),
  );
  if (stage === "website") {
    assert(added.every((a) => entries.includes(a)));
    const prior = entries.filter((x) => !added.includes(x));
    assert.equal(hash(JSON.stringify(prior)), manual);
  } else assert.equal(hash(JSON.stringify(entries)), manual);
  phase = stage + ".effective";
  const {
    rows: [checks],
  } = await db.query(`SELECT
 has_function_privilege('cb_worker','public.claim_delivery(text,uuid)','EXECUTE') AND
 has_function_privilege('cb_worker','public.finish_delivery(uuid,uuid,text,int,text)','EXECUTE') AND
 NOT has_function_privilege('cb_worker','public.claim_delivery(text)','EXECUTE') AND
 NOT has_any_column_privilege('cb_worker','"Lead"','SELECT') AND
 NOT has_any_column_privilege('cb_auth','"Lead"','SELECT') AND
 NOT has_any_column_privilege('cb_crm','"FinanceDoc"','SELECT,INSERT,UPDATE') AND
 NOT has_any_column_privilege('cb_crm','"FieldPhoto"','SELECT,INSERT,UPDATE') AND
 NOT has_any_column_privilege('cb_crm','"TwoFactor"','SELECT') AND
 has_table_privilege('cb_runtime','"PublishedSite"','SELECT') AND
 has_column_privilege('cb_runtime','"Lead"','reference','INSERT') AND
 NOT has_any_column_privilege('cb_backup','"Job"','INSERT,UPDATE') AS limited`);
  assert(checks.limited);
  if (stage !== "baseline") {
    const {
      rows: [s],
    } = await db.query(`SELECT
 NOT has_function_privilege('cb_worker','public.claim_callback()','EXECUTE') AND
 NOT has_any_column_privilege('cb_runtime','"ContactLog"','SELECT,INSERT,UPDATE') AND
 NOT has_column_privilege('cb_crm','"Visit"','closedSite','INSERT') AS isolated,
 has_column_privilege('cb_crm','"ContactLog"','createdAt','INSERT') AND
 has_column_privilege('cb_crm','"Job"','provisional','UPDATE') AS manual`);
    assert(s.isolated && s.manual);
  }
  phase = "catalog";
  const {
    rows: [r],
  } = await db.query(`SELECT
  (SELECT count(*)::int FROM "PublishedSite" w CROSS JOIN LATERAL jsonb_each(w.content) r JOIN "ServicePrice" p ON r.key='Pricing/'||p."serviceCode" WHERE r.value->>'kind'=p.kind::text AND r.value->>'currency'=p.currency AND r.value->>'cents'=coalesce(p.cents::text,'')) prices,
  (SELECT version FROM "PublishedSite" WHERE id=1) published,
  (SELECT count(*)::int FROM "SiteRevision" WHERE state<>'Published') drafts,
  (SELECT count(*)::int FROM "ServicePrice") revisions,
  (SELECT count(*)::int FROM "Service" WHERE active AND code NOT IN ('other','sanitize')) offers,
  (SELECT count(*)::int FROM "ServicePrice" WHERE "serviceCode"='fresh-home' AND cents=27900 AND kind='FIXED') bundle,
  (SELECT count(*)::int FROM "ServicePrice" WHERE "serviceCode" IN ('blower','chimney-repair','coil','commercial-duct','dryer-install','dryer-repair','duct-repair','fireplace','hvac','inspection','residential-duct','uv') AND kind='QUOTE' AND cents IS NULL AND currency='USD') quotes`);
  event("catalog", r);
  assert(
    r.prices === 12 &&
      r.published === 1 &&
      r.drafts === 0 &&
      r.offers === 23 &&
      r.bundle === 1 &&
      r.revisions === (stage === "website" ? 24 : 12) &&
      r.quotes === (stage === "website" ? 12 : 0),
  );
  event("verified", { stage, ledger: ledger.rowCount, grants: entries.length });
}
async function quiet(db) {
  phase = "operations";
  const {
    rows: [s],
  } = await db.query(`SELECT
 (SELECT count(*)::int FROM "User" WHERE role='OWNER' AND enabled AND "twoFactorEnabled") AS owners,
 (SELECT count(*)::int FROM "Technician") AS profiles,
 (SELECT count(*)::int FROM "Shift" WHERE removed IS NULL) AS shifts,
 (SELECT count(*)::int FROM "Job" WHERE stage IN ('OPEN','IN_PROGRESS')) AS jobs,
 (SELECT count(*)::int FROM "Visit" WHERE stage IN ('IN_PROGRESS','PAUSED')) AS active,
 (SELECT count(*)::int FROM "OutboxEvent" WHERE state='LEASED' OR (type='lead.created' AND state<>'DELIVERED')) AS pending,
 (SELECT count(*)::int FROM "WebsiteSubmission" w WHERE (SELECT count(*) FROM "OutboxEvent" o WHERE o."leadId"=w."leadId" AND o.type='lead.created')<>1) AS orphan,
 (SELECT count(*)::int FROM "Lead") AS leads,
 (SELECT count(*)::int FROM pg_stat_activity WHERE datname=current_database() AND usename IN ('cb_crm','cb_migrate') AND pid<>pg_backend_pid() AND xact_start IS NOT NULL) AS busy`);
  event("counts", s);
  assert(
    s.owners === 1 &&
      !s.active &&
      !s.jobs &&
      !s.pending &&
      !s.orphan &&
      !s.busy,
  );
}
async function access(db, stage, files) {
  phase = stage + ".grants";
  await db.query("BEGIN");
  for (const file of files) {
    const sql = readFileSync("prisma/" + file + "-access.sql", "utf8");
    assert.deepEqual(sql.match(/^(?:BEGIN|COMMIT);$/gm), ["BEGIN;", "COMMIT;"]);
    await db.query(sql.replace(/^(?:BEGIN|COMMIT);$/gm, ""));
  }
  await verify(db, stage);
  await db.query("COMMIT");
}
async function migrate(db, connectionString) {
  // Respect actual intake while briefly deferring new claims. Expiry is crash-safe.
  phase = "drain";
  const {
    rows: [lease],
  } = await db.query(`WITH prior AS (
 SELECT resume FROM "WorkerHealth" WHERE destination='LIVE' AND (resume IS NULL OR resume<=now()) FOR UPDATE)
 UPDATE "WorkerHealth" h SET resume=date_trunc('milliseconds',now())+interval '90 seconds' FROM prior
 WHERE h.destination='LIVE' RETURNING h.resume,prior.resume AS original`);
  assert(lease);
  try {
    await quiet(db);
    phase = "preservation";
    // Compare all historical business rows on their original columns, inside PostgreSQL.
    // Exclude mutable throttles, sessions, heartbeats and the advancing Prisma ledger.
    const { rows: tables } =
      await db.query(`SELECT table_name AS name,string_agg(quote_ident(column_name),',' ORDER BY ordinal_position) AS cols FROM information_schema.columns
 WHERE table_schema='public' AND table_name NOT IN ('_prisma_migrations','Session','Throttle','IntakeWindow','Verification','WorkerHealth') GROUP BY table_name`);
    assert.equal(tables.length, 47);
    for (const { name } of tables) {
      assert(/^[A-Za-z]+$/.test(name));
      await db.query(
        'CREATE TEMP TABLE "prior_' +
          name +
          '" AS SELECT * FROM public."' +
          name +
          '"',
      );
    }
    phase = "prisma";
    const child = spawn("npm", ["run", "db:deploy"], {
      stdio: "ignore",
      timeout: 45000,
      env: {
        PATH: process.env.PATH,
        HOME: process.env.HOME,
        APP_ENV: "production",
        RENDER: "true",
        PG_PRIVATE_HOST: process.env.PG_PRIVATE_HOST,
        MIGRATION_DATABASE_URL: connectionString,
        PGOPTIONS: "-c lock_timeout=5000 -c statement_timeout=30000",
      },
    });
    const watch = setInterval(
      () =>
        db
          .query(
            `SELECT pg_cancel_backend(pid) FROM pg_stat_activity WHERE datname=current_database() AND usename=current_user AND pid<>pg_backend_pid() AND backend_start>=current_timestamp-interval '45 seconds' AND wait_event_type='Lock' AND query_start<now()-interval '5 seconds' AND query ~ '(ALTER TABLE|CREATE TRIGGER|DROP TRIGGER|LOCK TABLE)'`,
          )
          .catch(() => child.kill()),
      500,
    );
    try {
      const [code] = await once(child, "close");
      assert.equal(code, 0);
    } finally {
      clearInterval(watch);
    }
    phase = "compare";
    for (const { name, cols } of tables) {
      assert.equal(
        (
          await db.query(
            'SELECT 1 FROM (SELECT to_jsonb(t) FROM pg_temp."prior_' +
              name +
              '" t EXCEPT ALL SELECT to_jsonb(u) FROM (SELECT ' +
              cols +
              ' FROM public."' +
              name +
              '") u) delta LIMIT 1',
          )
        ).rowCount,
        0,
      );
    }
    event("preserved", { tables: tables.length });
    await access(db, "website", ["website-attribution"]);
  } finally {
    await db.query("ROLLBACK");
    await db.query(
      `UPDATE "WorkerHealth" SET resume=$1 WHERE destination='LIVE' AND resume=$2`,
      [lease.original, lease.resume],
    );
  }
}
async function receipt(db) {
  phase = "receipt";
  const {
    rows: [proof],
  } = await db.query(`WITH sample AS (
 SELECT * FROM "Lead" WHERE email='website2-98109d0-qa@example.invalid')
 SELECT (SELECT count(*) FROM sample)=1 AND
 (SELECT count(*) FROM sample l WHERE l.zip='06033' AND l."requestedCode"='chimney-repair' AND l.source='website'
 AND l."consentAt" IS NOT NULL AND length(l."consentVersion")>0
 AND l.comments LIKE '%TEST%DO NOT CONTACT%' AND l."utmSource"='google' AND l."utmMedium"='cpc' AND l."utmCampaign"='spring-cleaning')=1 AND
 (SELECT count(*) FROM sample l JOIN "WebsiteSubmission" w ON l.id=w."leadId" WHERE w.destination='LIVE' AND w."landingPage"='index.html' AND w."ctaPage"='chimney-repair.html')=1 AND
 (SELECT count(*) FROM sample l JOIN "AuditEvent" a ON l.id=a."leadId")>=1 AND
 (SELECT count(*) FROM sample l JOIN "OutboxEvent" e ON l.id=e."leadId" WHERE e.type='lead.created')=1 AND
 (SELECT count(*) FROM sample l JOIN "OutboxEvent" e ON l.id=e."leadId"
 JOIN "DeliveryAttempt" a ON a."eventId"=e.id WHERE e.type='lead.created' AND e.operation='accept' AND e.state='DELIVERED'
 AND e.attempts=1 AND a.number=1 AND a.outcome='DELIVERED' AND a.finished IS NOT NULL AND a."messageId" IS NOT NULL)=1 AS delivered`);
  assert(proof.delivered);
  event("receipt", { delivered: true });
}
async function run() {
  const env = process.env;
  assert(
    env.RENDER === "true" &&
      env.APP_ENV === "production" &&
      env.RENDER_GIT_BRANCH === "feature/website-release-runner" &&
      !env.CI,
  );
  for (const key of [
    "DATABASE_URL",
    "AUTH_DATABASE_URL",
    "CRM_DATABASE_URL",
    "WORKER_DATABASE_URL",
    "MIGRATION_DATABASE_URL",
    "AUTH_KEYRING",
    "TELEGRAM_BOT_TOKEN",
  ])
    assert(!env[key]);
  const url = new URL(env.CUTOVER_DATABASE_URL);
  delete env.CUTOVER_DATABASE_URL;
  assert(!url.search && !url.hash);
  url.search = "?sslmode=require&uselibpqcompat=true";
  const connectionString = databaseUrl(
    { ...env, MIGRATION_DATABASE_URL: url.href },
    "cb_migrate",
  );
  assert(["inspect", "upgrade", "audit", "verify"].includes(mode));
  if (mode !== "inspect") {
    assert(
      /^[a-f0-9]{40}$/.test(revision) && revision === env.RENDER_GIT_COMMIT,
    );
    const left = Number(until) * 1000 - Date.now();
    assert(left > 0 && left <= 900000);
  }
  const db = new pg.Client({
    connectionString,
    connectionTimeoutMillis: 8000,
    statement_timeout: 15000,
    lock_timeout: 5000,
  });
  phase = "connect";
  await db.connect();
  try {
    const {
      rows: [target],
    } = await db.query(
      `SELECT current_user='cb_migrate' AND current_database()='cleanbury_production' AND datdba=current_user::regrole AND ssl AND current_setting('server_version_num')::int/10000=17 AND pg_try_advisory_lock(16324058) AS ok FROM pg_database,pg_stat_ssl WHERE datname=current_database() AND pid=pg_backend_pid()`,
    );
    assert(target.ok);
    phase = "roles";
    const {
      rows: [roles],
    } =
      await db.query(`SELECT count(*)=6 AND bool_and(NOT(rolsuper OR rolcreaterole OR rolcreatedb OR rolinherit OR rolreplication OR rolbypassrls) AND
 rolcanlogin=(rolname NOT IN ('cb_backup','cb_cms')) AND
 NOT EXISTS(SELECT FROM pg_auth_members WHERE member=r.oid) AND
 NOT has_schema_privilege(oid,'public','CREATE') AND NOT has_database_privilege(oid,current_database(),'CREATE,TEMPORARY')) AS ok
 FROM pg_roles r WHERE rolname IN ('cb_auth','cb_runtime','cb_worker','cb_crm','cb_backup','cb_cms')`);
    assert(roles.ok);
    phase = "ownership";
    assert.equal(
      (
        await db.query(`SELECT FROM pg_class WHERE relnamespace='public'::regnamespace AND relowner<>current_user::regrole
 UNION ALL SELECT FROM pg_proc WHERE pronamespace='public'::regnamespace AND proowner<>current_user::regrole`)
      ).rowCount,
      0,
    );
    await verify(db, ["audit", "verify"].includes(mode) ? "website" : "manual");
    await quiet(db);
    if (mode === "upgrade") await migrate(db, connectionString);
    if (mode === "audit") await receipt(db);
  } finally {
    await db.end();
  }
}
try {
  await run();
  event("complete", { mode });
} catch (err) {
  event("blocked", {
    code:
      err instanceof pg.DatabaseError && /^[A-Z0-9]{5}$/.test(err.code)
        ? err.code
        : "STOP",
  });
}
// Never retry a mutation in a restart loop. Await operator verification and removal.
setInterval(() => {}, 60000);
