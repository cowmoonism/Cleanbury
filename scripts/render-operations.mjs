import { setInterval } from "node:timers";
// Temporary private runner only. No HTTP listener, runtime credentials or customer output.
import { strict as assert } from "node:assert";
import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { spawn } from "node:child_process";

import { once } from "node:events";
import pg from "pg";
import { databaseUrl } from "../prisma/settings.ts";

const [mode, revision, until] = process.argv.slice(2);
let phase = "configuration";
const hash = (s) => createHash("sha256").update(s).digest("hex");
const event = (status, extra = {}) =>
  console.info(
    JSON.stringify({ event: "operations220." + status, phase, ...extra }),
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
  const size = ["base", "fenced"].includes(stage) ? 21 : 28;
  phase = stage + ".ledger";
  assert.equal(migrations.length, 28);
  const ledger = await db.query(
    'SELECT migration_name,checksum,finished_at IS NOT NULL AND rolled_back_at IS NULL AS ok FROM "_prisma_migrations" ORDER BY migration_name',
  );
  assert.deepEqual(
    ledger.rows,
    migrations.slice(0, size).map((m) => ({ ...m, ok: true })),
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

  const expected = {
    base: "93922936694d2e86809e21f650479c3fbfe1d8843ea005eec37a4e004e51e74b",
    fenced: "8fd836d59c531857e634f1f9212b06e0848d8de24e4d89312059ffa004219382",
    fencedmid:
      "55f6fbb82d31440d0e24bc54963441ca436e61f91e2e3d2a89f36bf30ba05059",
    rec: "3c60804cad4126978d13fab06997962d528cc07fc3922ffeba92320b3e004584",
    ops: "c107f543e306b08b38d1af9b3b8b2ef43f2ddcb0c05b7105f9a8d6c8f885028d",
  };
  assert.equal(hash(JSON.stringify(entries)), expected[stage]);
  phase = stage + ".schema";
  const fp = (await db.query(readFileSync("infra/ops-schema.sql", "utf8")))
    .rows[0].fingerprint;
  assert.equal(
    fp,
    size === 21
      ? "754794292e2e0947f372df2fe7c355ba"
      : "2cffb759bcf8c265ecb1e42d9d8fb8ef",
  );
  if (size === 28) {
    const {
      rows: [finance],
    } = await db.query(`SELECT
 (select count(*) from "FinanceDelivery")::int AS delivery,
 (select count(*) from "DocumentAttempt")::int AS attempts,
 (select count(*) from "Callback" c JOIN "Lead" l ON c."leadId"=l.id WHERE c.state IN ('Open','Snoozed') AND (c."customerId",c."propertyId") IS DISTINCT FROM (l."customerId",l."propertyId"))::int AS broken,
 (select count(*) from pg_class where relnamespace='public'::regnamespace AND relname in ('FinanceDoc','FinanceEvent','PaymentEntry','ServiceReservation','FinanceTax','FinanceDelivery','InvoiceItemRevision','DocumentNumber','DocumentAttempt')
 AND has_any_column_privilege('cb_crm',oid,'SELECT,INSERT,UPDATE,REFERENCES'))::int AS grants`);
    assert(Object.values(finance).every((v) => v === 0));
  }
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
    assert(s.isolated && s.manual === ["base", "ops"].includes(stage));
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
      r.revisions === 24 &&
      r.quotes === 12,
  );
  event("verified", { stage, ledger: ledger.rowCount, grants: entries.length });
}

async function state(db, quiet = false) {
  phase = "inventory";
  const s = (await db.query(readFileSync("infra/ops-metrics.sql", "utf8")))
    .rows[0].summary;
  event("counts", s);
  const calls = (await db.query(readFileSync("infra/ops-history.sql", "utf8")))
    .rows[0].counts;
  event("callbacks", calls);
  assert.equal(s.owners, 1);
  assert.equal(s.ownerMFA, 1);
  assert.equal(s.ownerOperator, 1);
  assert(
    s.workerAge !== null &&
      s.workerAge >= 0 &&
      s.workerAge < 150 &&
      s.activeShifts > 0,
  );
  for (const k of [
    "brokenJobLinks",
    "brokenVisitLinks",
    "activeArchived",
    "missingOrDuplicate",
    "unvalidated",
    "invalidIndexes",
    "disabledTriggers",
  ])
    assert.equal(s[k], 0);
  if (quiet)
    for (const k of [
      "pending",
      "leased",
      "busy",
      "activeVisits",
      "startedJobs",
      "locks",
    ])
      assert.equal(s[k], 0);
  return s;
}
async function transition(db, from, to, sqls) {
  await db.query("BEGIN");
  try {
    await db.query("SET LOCAL lock_timeout='5s'");
    const emergency = from === "ops" && to === "rec";
    if (!emergency) await verify(db, from);
    else assert.deepEqual(sqls, ["prisma/recovery-access.sql"]);
    if (from === "base" || from === "ops") {
      // Drain prior writers. Abort immediately on contention, including public intake.
      await db.query(
        `LOCK TABLE "Activity","Assignment","BookingReceipt","Callback","ContactLog","CrmIntent","Customer","FieldEntry","Job","JobLine","Lead","LeadWork","Property","RecordNote","ReturnInquiry","Shift","Technician","Visit","WorkAddition" IN SHARE ROW EXCLUSIVE MODE NOWAIT`,
      );
      if (emergency)
        await db.query(
          'LOCK TABLE "TeamNote", "TeamNoteRevision" IN SHARE ROW EXCLUSIVE MODE NOWAIT',
        );
      if (from === "base") await state(db, true);
    }
    for (const file of sqls) {
      const sql = readFileSync(file, "utf8");
      if (file.startsWith("prisma/"))
        assert.deepEqual(sql.match(/^(?:BEGIN|COMMIT);$/gm), [
          "BEGIN;",
          "COMMIT;",
        ]);
      await db.query(sql.replace(/^(?:BEGIN|COMMIT);$/gm, ""));
    }
    // Revocation-only emergency access must survive unexpected business data.
    if (!emergency) await verify(db, to);
    else
      assert(
        !(
          await db.query(
            "SELECT has_function_privilege('cb_crm','public.retry_delivery(uuid,text,uuid,int)','EXECUTE') AS allowed",
          )
        ).rows[0].allowed,
      );
    await db.query("COMMIT");
    event("committed", { from, to });
  } catch (e) {
    await db.query("ROLLBACK");
    throw e;
  }
}
async function migrate(db, connectionString) {
  await state(db, true);
  await transition(db, "base", "fenced", ["prisma/recovery-access.sql"]);
  await state(db, true);

  phase = "preservation";
  await db.query("BEGIN ISOLATION LEVEL REPEATABLE READ");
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
  await db.query("COMMIT");
  phase = "prisma";
  const started = Date.now();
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
  const [code] = await once(child, "close");
  assert.equal(code, 0);
  event("timing", { milliseconds: Date.now() - started });
  phase = "compare";
  await db.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");
  const added = {};
  const arrivals = new Set([
    "Lead",
    "WebsiteSubmission",
    "OutboxEvent",
    "AuditEvent",
    "DeliveryAttempt",
    "SecurityEvent",
    "SpentCode",
  ]);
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
    const increase = (
      await db.query(
        `SELECT (SELECT count(*) FROM public."${name}")-(SELECT count(*) FROM pg_temp."prior_${name}") AS increase`,
      )
    ).rows[0].increase;
    if (+increase) {
      assert(arrivals.has(name));
      added[name] = Number(increase);
    }
  }
  assert.equal(added.Lead, added.WebsiteSubmission);
  assert.equal(added.Lead, added.OutboxEvent);
  const extra = await db.query(
    `SELECT count(*) AS n FROM "OutboxEvent" o LEFT JOIN pg_temp."prior_OutboxEvent" p ON o.id=p.id WHERE p.id IS NULL AND (o.type<>'lead.created' OR o.operation<>'accept')`,
  );
  assert.equal(extra.rows[0].n, "0");
  await db.query("COMMIT");
  event("preserved", { tables: tables.length, added });

  await verify(db, "fencedmid");
  await transition(db, "fencedmid", "rec", [
    "prisma/hosted-operations-access.sql",
    "prisma/operations-access.sql",
    "prisma/recovery-access.sql",
  ]);
  await state(db);
  const times = (
    await db.query(
      'SELECT migration_name,round(extract(epoch FROM finished_at-started_at)*1000)::int ms FROM "_prisma_migrations" ORDER BY migration_name DESC LIMIT 7',
    )
  ).rows;
  event("ledgerTime", { times });
}
async function receipt(db) {
  phase = "receipt";
  const {
    rows: [proof],
  } = await db.query(`WITH sample AS (
 SELECT * FROM "Lead" WHERE email='cleanbury-release-v220@example.invalid')
 SELECT (SELECT max(reference) FROM sample) AS reference,(SELECT count(*) FROM sample)=1 AND
 (SELECT count(*) FROM sample l WHERE l.zip='06033' AND l."requestedCode"='duct' AND l.source='website'
 AND l."consentAt" IS NOT NULL AND length(l."consentVersion")>0
 AND l.comments LIKE '%TEST%DO NOT CONTACT%' AND l."utmSource"='synthetic' AND l."utmMedium"='referral' AND l."utmCampaign"='air-duct-cleaning')=1 AND
 (SELECT count(*) FROM sample l JOIN "WebsiteSubmission" w ON l.id=w."leadId" WHERE w.destination='LIVE' AND w."landingPage"='index.html' AND w."ctaPage"='air-duct-cleaning.html')=1 AND
 (SELECT count(*) FROM sample l JOIN "AuditEvent" a ON l.id=a."leadId")>=1 AND
 (SELECT count(*) FROM sample l JOIN "OutboxEvent" e ON l.id=e."leadId" WHERE e.type='lead.created')=1 AND
 (SELECT count(*) FROM sample l JOIN "OutboxEvent" e ON l.id=e."leadId"
 JOIN "DeliveryAttempt" a ON a."eventId"=e.id WHERE e.type='lead.created' AND e.operation='accept' AND e.state='DELIVERED'
 AND e.attempts=1 AND a.number=1 AND a.outcome='DELIVERED' AND a.finished IS NOT NULL AND a."messageId" IS NOT NULL)=1 AS delivered`);
  assert(proof.delivered);
  assert(/^CB-[A-F0-9]{16}$/.test(proof.reference));
  event("receipt", { delivered: true, reference: proof.reference });
}

async function run() {
  const env = process.env;
  assert(
    env.RENDER === "true" &&
      env.APP_ENV === "production" &&
      env.RENDER_GIT_BRANCH === "feature/operations-v220-runner" &&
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
  assert(
    [
      "inspect",
      "upgrade",
      "resume",
      "recover",
      "verify",
      "audit",
      "restore21",
      "forwardRecovery",
      "verifyRecovery",
      "monitor",
    ].includes(mode),
  );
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

    if (mode === "inspect") {
      await db.query("BEGIN READ ONLY");
      await state(db);
      await verify(db, "base");
      await db.query("COMMIT");
    }
    if (mode === "upgrade") {
      await verify(db, "base");
      await migrate(db, connectionString);
    }
    if (mode === "resume") {
      await state(db, true);
      await transition(db, "rec", "ops", ["infra/ops-resume.sql"]);
    }
    // Only after independent reconciliation of all existing rows following an interruption.
    if (mode === "verifyRecovery") {
      await verify(db, "rec");
      await state(db);
    }
    if (mode === "forwardRecovery") {
      await state(db, true);
      await transition(db, "fencedmid", "rec", [
        "prisma/hosted-operations-access.sql",
        "prisma/operations-access.sql",
        "prisma/recovery-access.sql",
      ]);
    }
    if (mode === "restore21")
      await transition(db, "fenced", "base", ["infra/ops-resume21.sql"]);
    if (mode === "recover")
      await transition(db, "ops", "rec", ["prisma/recovery-access.sql"]);
    if (["audit", "verify", "monitor"].includes(mode)) {
      await verify(db, "ops");
      await state(db);
      if (mode === "audit") await receipt(db);
    }
    if (mode === "resume" || mode === "monitor") {
      assert(
        (await db.query("SELECT pg_advisory_unlock(16324058) AS released"))
          .rows[0].released,
      );
      event("watching", { mode });
      let success = false;
      const t = Date.now();
      for (let index = 0; index < 120; index++) {
        if (index)
          await new Promise((resolve) =>
            setTimeout(resolve, Math.max(0, t + index * 60000 - Date.now())),
          );
        await db.query("BEGIN READ ONLY");
        const {
          rows: [row],
        } = await db.query(`SELECT
         (select floor(extract(epoch from now()-seen))::int from "WorkerHealth" where destination='LIVE') AS age,
         (select count(*)::int from "OutboxEvent" where type='lead.created' and state<>'DELIVERED') AS pending,
         (select count(*)::int from "OutboxEvent" where type='lead.created' and state='FAILED') AS failed,
         (select count(*)::int from "OutboxEvent" where type='lead.created' and state='RETRY_DUE') AS retries,
         (select coalesce(max(extract(epoch from now()-"availableAt"))::int,0) from "OutboxEvent" where type='lead.created' and state in ('PENDING','RETRY_DUE','LEASED')) AS oldest,
         (select count(*)::int from (select "leadId" from "OutboxEvent" where type='lead.created' group by 1 having count(*)>1)d) AS duplicates,
         (select count(*)::int from "FinanceDoc") AS documents,
         (select count(*)::int from "FinanceDelivery") AS delivery,
         (select count(*)::int from "PaymentEntry") AS payments,
         (select count(*)::int from pg_locks where database=(select oid from pg_database where datname=current_database()) and not granted) AS waiting,
         (select count(*)::int from pg_stat_activity where datname=current_database() and xact_start<now()-interval '30 seconds') AS visibleLong,
         (select xact_rollback::text from pg_stat_database where datname=current_database()) AS rollbacks,
         exists(select from "Lead" l join "OutboxEvent" o on l.id=o."leadId" where l.email='cleanbury-release-v220@example.invalid' and o.state='DELIVERED') AS received`);
        event("sample", { index, at: Date.now(), ...row });
        if (row.received && !success) {
          await receipt(db);
          success = true;
        }
        await db.query("COMMIT");
      }
    }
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
