// Private one-shot Operations runner candidate. Never bundle with Web or Worker.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readdirSync, readFileSync, lstatSync } from "node:fs";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { setInterval } from "node:timers";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";

const hash = (v) => createHash("sha256").update(v).digest("hex");
const manifestDigest = "fab83f79f50bae6982f5abc8c23d7879397d3472df9c88bf6efef5bbbb0711b6";
const own = (name) => readFileSync(new URL(name, import.meta.url), "utf8");
let phase = "inputs";
const event = (status, data = {}) =>
  console.log(JSON.stringify({ event: "operations221." + status, phase, at: new Date().toISOString(), ...data }));

export function inspectFiles() {
  const raw = own("manifest.json");
  assert.equal(hash(raw), manifestDigest);
  const m = JSON.parse(raw);
  const sql = {};
  for (const [file, digest] of Object.entries(m.queries)) {
    sql[file] = own(file);
    assert.equal(hash(sql[file]), digest);
  }
  const path = "prisma/migrations";
  const migrations = [];
  const bodies = [];
  const folder = (dir) => {
    assert(lstatSync(dir).isDirectory());
    return readdirSync(dir).sort();
  };
  for (const [file,digest] of Object.entries(m.inputs)) {
    assert(lstatSync(file).isFile());
    const bytes = readFileSync(file);
    assert.equal(hash(bytes),digest);
    if (file.endsWith("/migration.sql")) {
      const name = file.split("/")[2];
      assert.deepEqual(folder(path+"/"+name),["migration.sql"]);
      migrations.push({ migration_name:name, checksum:digest, ok:true });
      if (name.endsWith("_work_resolution") || name.endsWith("_direct_completion")) {
        const body = bytes.toString().split("SET search_path=pg_catalog AS $$")[1].split("$$;")[0];
        assert(body.startsWith("\nBEGIN\n") && body.endsWith("END "));
        bodies.push(body);
      }
    }
  }
  assert.deepEqual(folder(path), [...migrations.map((x)=>x.migration_name),"migration_lock.toml"]);
  assert.equal(migrations.length,29);
  assert.equal(bodies.length,2);
  return {m, sql, migrations, bodies};
}

export function checkLedger(rows, files, n) {
  assert([28,29].includes(n));
  assert.deepEqual(rows,files.migrations.slice(0,n));
}

async function one(db,query,args=[]) {
  const result = await db.query(query,args);
  assert.equal(result.rowCount,1);
  return result.rows[0];
}

const target = `SELECT
 current_user='cb_migrate' AND session_user=current_user AND
 current_database()='cleanbury_production' AND datdba=current_user::regrole AND ssl AND
 current_setting('server_version_num')::int/10000=17 AND NOT pg_is_in_recovery() AND
 NOT EXISTS (SELECT FROM pg_roles WHERE rolname=current_user AND
 (rolsuper OR rolreplication OR rolbypassrls)) AS ok,
 (SELECT rolcreaterole FROM pg_roles WHERE rolname=current_user) AS "createRole",
 (SELECT rolcreatedb FROM pg_roles WHERE rolname=current_user) AS "createDatabase",
 (SELECT count(*)::int FROM pg_extension WHERE extnamespace='public'::regnamespace) AS "publicExtensions"
 FROM pg_database,pg_stat_ssl WHERE datname=current_database() AND pid=pg_backend_pid()`;

const rights = `SELECT
 (SELECT count(*)=6 AND bool_and(NOT (rolsuper OR rolcreaterole OR rolcreatedb OR rolinherit OR rolreplication OR rolbypassrls)
 AND rolcanlogin=(rolname NOT IN ('cb_backup','cb_cms'))
 AND NOT EXISTS (SELECT FROM pg_auth_members WHERE member=r.oid)
 AND NOT has_schema_privilege(oid,'public','CREATE')
 AND NOT has_database_privilege(oid,current_database(),'CREATE,TEMPORARY')
 AND NOT has_function_privilege(oid,'public.check_addition()','EXECUTE'))
 FROM pg_roles r WHERE rolname IN ('cb_auth','cb_runtime','cb_worker','cb_crm','cb_backup','cb_cms')) AS roles,
 NOT EXISTS (SELECT FROM pg_class WHERE relnamespace='public'::regnamespace AND relowner<>current_user::regrole
 UNION ALL SELECT FROM pg_proc WHERE pronamespace='public'::regnamespace AND proowner<>current_user::regrole) AS ownership,
 EXISTS (SELECT FROM pg_trigger WHERE tgrelid='public."WorkAddition"'::regclass
 AND tgname='resolve_work' AND tgfoid='public.check_addition()'::regprocedure AND tgenabled='O') AS linked,
 (SELECT NOT prosecdef AND proowner=current_user::regrole AND prosrc=$1
 AND has_function_privilege(current_user,oid,'EXECUTE') AND
 NOT EXISTS(SELECT FROM aclexplode(coalesce(proacl,acldefault('f',proowner))) WHERE grantee<>proowner)
 FROM pg_proc WHERE oid='public.check_addition()'::regprocedure) AS routine,
 (SELECT count(*)=9 AND bool_and(NOT has_any_column_privilege('cb_crm',oid,'SELECT,INSERT,UPDATE,REFERENCES')
 AND NOT has_table_privilege('cb_crm',oid,'DELETE,TRUNCATE,TRIGGER'))
 FROM pg_class WHERE relnamespace='public'::regnamespace AND relname IN
 ('FinanceDoc','FinanceEvent','PaymentEntry','ServiceReservation','FinanceTax','FinanceDelivery','InvoiceItemRevision','DocumentNumber','DocumentAttempt')) AS finance,
 has_function_privilege('cb_worker','public.claim_delivery(text,uuid)','EXECUTE') AND
 has_function_privilege('cb_worker','public.finish_delivery(uuid,uuid,text,int,text)','EXECUTE') AND
 NOT has_function_privilege('cb_worker','public.claim_callback()','EXECUTE') AND
 NOT has_any_column_privilege('cb_worker','"Lead"','SELECT') AND
 NOT has_any_column_privilege('cb_auth','"Lead"','SELECT') AND
 NOT has_any_column_privilege('cb_crm','"FieldPhoto"','SELECT,INSERT,UPDATE') AND
 NOT has_any_column_privilege('cb_crm','"TwoFactor"','SELECT') AND
 has_table_privilege('cb_runtime','"PublishedSite"','SELECT') AND
 has_column_privilege('cb_runtime','"Lead"','reference','INSERT') AND
 has_column_privilege('cb_crm','"WorkAddition"','performedVisit','UPDATE') AND
 has_table_privilege('cb_crm','"FieldEntry"','SELECT') AND
 has_table_privilege('cb_crm','"FieldEntry"','INSERT') AS effective`;

async function check(db,files,n,quiet) {
  phase = "ledger"+n;
  const ledger = await db.query(`SELECT migration_name,checksum,
  finished_at IS NOT NULL AND rolled_back_at IS NULL AND applied_steps_count=1 AS ok
  FROM public."_prisma_migrations" ORDER BY migration_name`);
  checkLedger(ledger.rows,files,n);
  phase = "permissions"+n;
  const flags = await one(db, rights,[files.bodies[n-28]]);
  assert(Object.values(flags).every((value)=>value===true));
  const acl = (await db.query(files.sql["acl.sql"])).rows.map((r)=>JSON.stringify(r)).sort();
  assert.equal(hash(JSON.stringify(acl)),files.m.acl);
  phase = "schema"+n;
  const schema = await one(db,files.sql["schema.sql"],[files.bodies[0]]);
  assert.equal(schema.fingerprint,files.m.schema);
  assert.match(schema.strict,/^[a-f0-9]{64}$/);
  const tables = (await db.query(`SELECT tablename FROM pg_tables WHERE schemaname='public'`)).rows;
  assert.deepEqual(tables.map((t)=>t.tablename).sort(),[...files.m.tables,"_prisma_migrations"].sort());
  phase = "health"+n;
  const {summary:s} = await one(db,files.sql["metrics.sql"]);
  const more = await one(db,`SELECT
   (SELECT count(*)::int FROM "Assignment") assignments,
   (SELECT count(*)::int FROM "FieldEntry" WHERE action='submit') reports,
   (SELECT count(*)::int FROM "Visit" WHERE stage='SUBMITTED') awaiting,
   (SELECT count(*)::int FROM "TeamNote") teamnotes,
   (SELECT count(*)::int FROM "WorkAddition") additions,
   (SELECT count(*)::int FROM "FinanceDelivery") deliveries,
   (SELECT count(*)::int FROM "DocumentAttempt") attempts,
   (SELECT count(*)::int FROM "ServicePrice" WHERE "serviceCode"='fresh-home' AND cents=27900 AND currency='USD' AND kind='FIXED') bundle,
   (SELECT count(*)::int FROM "ServicePrice") prices,
   (SELECT count(*)::int FROM "Callback" c JOIN "Lead" l ON c."leadId"=l.id WHERE c.state IN ('Open','Snoozed')
     AND (c."customerId",c."propertyId") IS DISTINCT FROM (l."customerId",l."propertyId")) brokenCallbacks,
   (SELECT count(*)::int FROM "PublishedSite" w CROSS JOIN LATERAL jsonb_each(w.content) r JOIN "ServicePrice" p ON
     r.key='Pricing/'||p."serviceCode" WHERE r.value->>'kind'=p.kind::text AND r.value->>'currency'=p.currency AND
     r.value->>'cents'=coalesce(p.cents::text,'')) publishedPrices,
   (SELECT count(*)::int FROM "SiteRevision" WHERE state<>'Published') drafts,
   (SELECT count(*)::int FROM "ServicePrice" WHERE "serviceCode" IN ('blower','chimney-repair','coil','commercial-duct',
     'dryer-install','dryer-repair','duct-repair','fireplace','hvac','inspection','residential-duct','uv')
     AND kind='QUOTE' AND cents IS NULL AND currency='USD') quotes,
   (SELECT count(*)::int FROM "User" WHERE enabled) users,
   (SELECT count(*)::int FROM "User" WHERE enabled AND role<>'OWNER') staff,
   (SELECT count(*)::int FROM "WorkerHealth" WHERE destination='LIVE' AND resume>now()) paused,
   (SELECT count(*)::int FROM pg_stat_activity WHERE datname=current_database() AND pid<>pg_backend_pid()
     AND xact_start<now()-interval '30 seconds') longvisible,
   current_setting('max_connections')::int-(SELECT count(*)::int FROM pg_stat_activity) AS headroom`);
  event("inventory",{ledger:n,aclEntries:acl.length,...s,...more});
  assert([1,2].includes(s.owners) && s.owners===s.ownerMFA && s.ownerOperator>=1);
  assert(s.workerAge!==null && s.workerAge>=0 && s.workerAge<150 && s.activeShifts>0);
  for (const key of ["brokenJobLinks","brokenVisitLinks","activeArchived","missingOrDuplicate",
      "unvalidated","invalidIndexes","disabledTriggers","documents","payments","failed"]) assert.equal(s[key],0);
  assert(s.offers===23 && s.publishing===1 && more.prices===24 && more.bundle===1);
  assert(more.publishedprices===12 && more.quotes===12 && !more.drafts && !more.brokencallbacks);
  assert(more.staff===0 && more.users===s.owners);
  assert(!more.paused && !more.deliveries && !more.attempts);
  if (quiet) {
    for (const key of ["pending","leased","busy","locks"]) assert.equal(s[key],0);
    assert(more.headroom>=2 && !more.longvisible);
  }
  return schema.strict;
}

const transient = new Set(["Session","Throttle","IntakeWindow","Verification","WorkerHealth","SpentCode"]);
const growth = new Set(["Lead","WebsiteSubmission","OutboxEvent","AuditEvent","DeliveryAttempt","SecurityEvent"]);
async function checkpoint(db,tables) {
  const stable=tables.filter((name)=>!transient.has(name)).sort();
  assert(stable.length===53 && stable.every((name)=>/^[A-Za-z]+$/.test(name)));
  await db.query("SET LOCAL TIME ZONE 'UTC'");
  const sql = stable.map((name)=>`SELECT '${name}' AS name,
    encode(sha256(convert_to(coalesce(string_agg(to_jsonb(t)::text,chr(10)
    ORDER BY to_jsonb(t)::text COLLATE "C"),''),'UTF8')),'hex') AS digest
    FROM public."${name}" t`).join(" UNION ALL ");
  const rows=(await db.query(sql)).rows;
  assert.equal(rows.length,stable.length);
  return hash(rows.map((r)=>r.name+"="+r.digest).sort().join("\n"));
}
async function preserve(db,tables,before) {
  await db.query("SET LOCAL TIME ZONE 'UTC'");
  phase = before ? "snapshot" : "compare";
  const delta = {};
  for (const name of tables) {
    if (transient.has(name)) continue;
    assert.match(name,/^[A-Za-z]+$/);
    // Hash in PostgreSQL. No customer data or per-record digests in runner memory.
    const rows = `SELECT sha256(convert_to(to_jsonb(t)::text,'UTF8')) AS h FROM public."${name}" t`;
    if (before) {
      await db.query(`CREATE TEMP TABLE "prior_${name}" AS ${rows}`);
    } else {
      const result = await one(db,`WITH current_rows AS (${rows})
        SELECT NOT EXISTS(SELECT h FROM pg_temp."prior_${name}" EXCEPT ALL SELECT h FROM current_rows) AS preserved,
        (SELECT count(*)::int FROM current_rows)-(SELECT count(*)::int FROM pg_temp."prior_${name}") AS added`);
      assert(result.preserved && result.added>=0);
      if (result.added) {
        assert(growth.has(name));
        delta[name]=result.added;
      }
    }
  }
  if (!before) {
    for (const key of ["WebsiteSubmission","OutboxEvent","AuditEvent"]) assert.equal(delta[key],delta.Lead);
    const {linked} = await one(db,`SELECT NOT EXISTS(
      SELECT FROM public."Lead" l WHERE NOT EXISTS(
        SELECT FROM pg_temp."prior_Lead" p WHERE p.h=sha256(convert_to(to_jsonb(l)::text,'UTF8')))
      AND NOT (EXISTS(SELECT FROM "WebsiteSubmission" w WHERE w."leadId"=l.id AND w.destination='LIVE')
      AND EXISTS(SELECT FROM "OutboxEvent" o WHERE o."leadId"=l.id AND o.type='lead.created' AND o.operation='accept')
      AND EXISTS(SELECT FROM "AuditEvent" a WHERE a."leadId"=l.id))) AS linked`);
    assert(linked);
    event("preserved",{checked:tables.length-transient.size,delta});
  }
}

export function windowOpen(env,revision,expiry,now) {
  assert.equal(env.RENDER,"true");
  assert.equal(env.APP_ENV,"production");
  assert.equal(env.RENDER_GIT_BRANCH,"feature/operations-v221-runner");
  assert.match(revision,/^[a-f0-9]{40}$/);
  assert.equal(revision,env.RENDER_GIT_COMMIT);
  assert.match(expiry,/^[0-9]{10}$/);
  const left = Number(expiry)*1000-now;
  assert(left>0 && left<=900000);
  assert(!env.CI);
  for (const key of Object.keys(env)) {
    if (key==="CUTOVER_DATABASE_URL") continue;
    assert(!env[key] || !/^(?:PG[A-Z]+$|NODE_OPTIONS$|PRISMA_|AUTH_|TELEGRAM_|.*DATABASE_URL$)/.test(key));
  }
}
async function run() {
  const [mode,revision,expiry,...extra] = process.argv.slice(2);
  assert(["inspect","verify","upgrade"].includes(mode) && !extra.length);
  const env = process.env;
  windowOpen(env,revision,expiry,Date.now());
  assert.equal(process.platform,"linux");
  assert(/^24\./.test(process.versions.node));
  const files = inspectFiles();
  assert.equal(JSON.parse(readFileSync("node_modules/prisma/package.json")).version,"7.10.1");
  assert.equal(JSON.parse(readFileSync("node_modules/pg/package.json")).version,"8.23.1");
  const url = new URL(env.CUTOVER_DATABASE_URL);
  delete env.CUTOVER_DATABASE_URL;
  assert(!url.search && !url.hash);
  url.search = "?sslmode=require&uselibpqcompat=true";
  const {databaseUrl} = await import(pathToFileURL(resolve("prisma/settings.ts")));
  const connectionString = databaseUrl({...env,MIGRATION_DATABASE_URL:url.href},"cb_migrate");
  const {default:pg} = await import("pg");
  const db = new pg.Client({connectionString,connectionTimeoutMillis:8000,
    statement_timeout:15000,lock_timeout:5000,application_name:"operations221"});
  let lost = false;
  let child;
  function halt() {
    lost=true;
    if (child?.pid && child.exitCode===null) {
      try { process.kill(-child.pid,"SIGKILL"); } catch { /* Already exited. */ }
    }
  }
  db.on("error",halt);
  process.once("SIGTERM",halt);
  process.once("SIGINT",halt);
  phase="connect";
  await db.connect();
  try {
    await db.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");
    const authority=await one(db,target);
    event("authority",authority);
    assert(authority.ok && authority.publicExtensions===0);
    if (mode!=="upgrade") {
      await check(db,files,mode==="inspect"?28:29,false);
      await db.query("COMMIT");
      return;
    }
    phase="cutover";
    // The original installer required CREATEROLE. Bind to inspected owner capabilities.
    assert.equal(env.OPERATIONS221_AUTHORITY,Number(authority.createRole)+":"+Number(authority.createDatabase));
    // These flags are an operator attestation, not automated proof of the gates.
    assert.equal(env.OPERATIONS221_CLEARANCE,"restore-rehearsed-owner-paused");
    assert.equal(env.OPERATIONS221_RELEASE_TREE,files.m.tree);
    assert.equal(env.OPERATIONS221_RUNNER_COMMIT,revision);
    assert.match(env.OPERATIONS221_BACKUP_SHA256,/^[a-f0-9]{64}$/);
    assert((await one(db,"SELECT pg_try_advisory_lock(16324058) AS ok")).ok);
    assert((await one(db,"SELECT pg_try_advisory_lock(16324057) AS ok")).ok);
    // Start a new snapshot after acquiring both session locks. Only temp digests are written here.
    await db.query("COMMIT");
    await db.query("BEGIN ISOLATION LEVEL REPEATABLE READ");
    const original=await check(db,files,28,true);
    phase="checkpoint";
    assert.equal(await checkpoint(db,files.m.tables),env.OPERATIONS221_CHECKPOINT);
    await preserve(db,files.m.tables,true);
    await db.query("COMMIT");
    phase="deploy";
    inspectFiles();
    windowOpen(env,revision,expiry,Date.now());
    assert(!lost && Number(expiry)*1000-Date.now()>60000);
    const started=Date.now();
    child=spawn("npm",["run","db:deploy"],{
      stdio:"ignore",detached:true,
      env:{PATH:env.PATH,HOME:env.HOME,APP_ENV:"production",RENDER:"true",
        PG_PRIVATE_HOST:env.PG_PRIVATE_HOST,MIGRATION_DATABASE_URL:connectionString,
        PGOPTIONS:"-c lock_timeout=5000 -c statement_timeout=30000",
        CHECKPOINT_DISABLE:"1",PRISMA_HIDE_UPDATE_MESSAGE:"1",npm_config_offline:"true"},
    });
    const deadline=setTimeout(halt,45000);
    try {
      const [code]=await once(child,"close");
      assert(!lost && code===0);
    } finally {
      clearTimeout(deadline);
      child=undefined;
    }
    event("deployReturned",{milliseconds:Date.now()-started});
    await db.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");
    assert.equal(await check(db,files,29,false),original);
    await preserve(db,files.m.tables,false);
    const timing=await one(db,`SELECT round(extract(epoch FROM finished_at-started_at)*1000,3)::text AS ledgerMs
      FROM public."_prisma_migrations" WHERE migration_name=$1`,[files.migrations[28].migration_name]);
    await db.query("COMMIT");
    event("upgradeVerified",timing);
  } finally {
    await db.end();
  }
  assert(!lost);
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href===import.meta.url) {
  try {
    await run();
    event("complete",{mode:process.argv[2]});
  } catch {
    event("blocked",{decision:"STOP"});
    process.exitCode=1;
  }
  // Do not let the service manager retry a failed or successful migration.
  if (process.env.RENDER==="true") setInterval(()=>{},60000);
}
