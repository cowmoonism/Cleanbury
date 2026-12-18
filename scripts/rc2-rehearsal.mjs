// Disposable migration and application rollback drill. Never accepts a DB URL.
import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import { randomBytes, randomUUID, createHash, createHmac } from "node:crypto";
import { once } from "node:events";
import { createServer } from "node:net";
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  writeFileSync,
} from "node:fs";
import { resolve, join } from "node:path";
import { setTimeout as wait } from "node:timers/promises";
import { performance } from "node:perf_hooks";
import { request } from "@playwright/test";
import pg from "pg";

const baseline = "28c7b89decefe8f93556e641a2e124a5b2738e62";
const candidate = execFileSync("git", ["rev-parse", "HEAD"], {
  encoding: "utf8",
}).trim();
const root = resolve(".local/rc2-migration");
const prisma = resolve("node_modules/prisma/build/index.js");
const next = resolve("node_modules/next/dist/bin/next");
const env = Object.fromEntries(
  Object.entries(process.env).filter(([k]) =>
    /^(path|home|userprofile|appdata|localappdata|temp|tmp|systemroot|comspec|pathext|windir|programfiles|processor_architecture)$/i.test(
      k,
    ),
  ),
);
env.NEXT_TELEMETRY_DISABLED = "1";
env.DOCKER_CONTEXT = "default";
const sqlPort = "55678";
const run = (cwd, args, extra = {}) =>
  execFileSync(process.execPath, args, {
    cwd,
    env: { ...env, ...extra },
    stdio: "pipe",
  });
function build(sha) {
  mkdirSync(root, { recursive: true });
  const cwd = mkdtempSync(join(root, "app-"));
  const file = join(cwd, "snapshot.tar");
  execFileSync("git", ["archive", "--output", file, sha]);
  execFileSync("tar", ["-xf", file, "-C", cwd]);
  assert.ok(
    readFileSync(join(cwd, "package-lock.json")).equals(
      readFileSync("package-lock.json"),
    ),
  );
  const path = join(cwd, "prisma/settings.ts");
  const source = readFileSync(path, "utf8");
  assert.equal(source.split('"55432"').length, 2);
  writeFileSync(path, source.replace('"55432"', JSON.stringify(sqlPort)));
  for (const args of [
    [prisma, "generate"],
    ["scripts/prepare-site.mjs"],
    [next, "build", "--webpack"],
  ]) {
    console.log("Building", sha.slice(0, 7), args.at(-1));
    execFileSync(process.execPath, args, { cwd, env, stdio: "inherit" });
  }
  return cwd;
}
const snapshots = join(root, "builds.json");
if (process.argv[2] === "build") {
  writeFileSync(
    snapshots,
    JSON.stringify({
      baseline,
      candidate,
      old: build(baseline),
      current: build(candidate),
    }),
  );
  process.exit(0);
}

const {
  old,
  current,
  baseline: oldSha,
  candidate: newSha,
} = JSON.parse(readFileSync(snapshots, "utf8"));
assert.equal(oldSha, baseline);
assert.equal(newSha, candidate);
for (const path of [old, current])
  assert.ok(path.startsWith(join(root, "app-")) && resolve(path) === path);
const fresh = () => randomBytes(48).toString("base64url");
const digest = (data) => createHash("sha256").update(data).digest("hex");
const image =
  "postgres:17@sha256:97fb53376be3e4fb1a8a61421daa69dcc3bf2fa39bda3259f5245f9a455af1a9";
const secret = fresh(),
  credentials = { postgres: secret };
const dbUrl = (role, database = "cleanbury_dev") =>
  "postgresql://" +
  role +
  ":" +
  credentials[role] +
  "@127.0.0.1:" +
  sqlPort +
  "/" +
  database;
const name = "rc2-rehearsal-" + randomUUID();
function docker(...args) {
  return execFileSync("docker", args, {
    env: { ...env, POSTGRES_PASSWORD: secret },
    encoding: "utf8",
  }).trim();
}
const origin = "http://127.0.0.1:17878";
const email = "rehearsal@example.invalid",
  password = fresh();
const { port } = new URL(origin);
const web = {
  APP_ENV: "development",
  AUTH_BASE_URL: origin,
  AUTH_KEYRING: JSON.stringify([{ version: 1, value: fresh() }]),
  AUTH_REPLAY_KEY: fresh(),
  OWNER_TEST_MAILBOX: email,
  INTAKE_DESTINATION: "MOCK",
  INTAKE_KEY: fresh(),
};
let sql, server, owner, guest;
const query = (statement, values) => sql.query(statement, values);
const rows = async (statement, values) => (await query(statement, values)).rows;
const elapsed = (start) => Math.round(performance.now() - start);
const metrics = {};
async function start(cwd, enabled = false) {
  // Fail before any HTTP call if a different process already owns the port.
  const probe = createServer().listen(Number(port), "127.0.0.1");
  await once(probe, "listening");
  const closed = once(probe, "close");
  probe.close();
  await closed;
  server = spawn(
    process.execPath,
    [next, "start", "--hostname", "127.0.0.1", "--port", port],
    {
      cwd,
      env: {
        ...env,
        ...web,
        ...(enabled ? { CRM_V2: "enabled", OWNER_OPERATOR: "enabled" } : {}),
      },
      stdio: "ignore",
    },
  );
  for (let i = 0; i < 120; i++) {
    assert.equal(server.exitCode, null);
    try {
      if ((await fetch(origin + "/api/health")).ok) return;
    } catch {
      /* starting */
    }
    await wait(100);
  }
  throw Error("Web startup timed out");
}
async function stop() {
  if (server && server.exitCode === null) {
    const stopped = once(server, "exit");
    server.kill();
    await stopped;
  }
}
function worker(cwd, enabled = false) {
  run(cwd, ["--conditions=react-server", "scripts/worker.ts", "--once"], {
    APP_ENV: "development",
    INTAKE_DESTINATION: "MOCK",
    WORKER_DATABASE_URL: dbUrl("cb_worker"),
    ...(enabled ? { CRM_V2: "enabled" } : {}),
  });
}
async function post(path, data, status = 200, key) {
  const result = await (key ? guest : owner).post(path, {
    data,
    headers: { origin, ...(key ? { "idempotency-key": key } : {}) },
  });
  assert.equal(
    result.status(),
    status,
    path + " " + (data.action || "") + " HTTP " + result.status(),
  );
  return result.json();
}
const crm = (area, action, data = {}, status = 200) =>
  post("/api/crm", { area, action, ...data }, status);
const staff = (action, data) => post("/api/staff/" + action, data);
function payload(tag) {
  const contact =
    tag === "pending"
      ? { phone: "(860) 555-0143" }
      : { email: tag + "@example.invalid" };
  return {
    firstName: "Synthetic",
    ...contact,
    zip: "06033",
    page: "index.html",
    requestedCode: "duct",
    consent: true,
    company: "",
  };
}
async function accept(tag, key = randomUUID()) {
  const { reference } = await post("/api/leads", payload(tag), 200, key);
  assert.ok(reference);
  const accepted = await rows(
    `SELECT l.id FROM "Lead" l JOIN "WebsiteSubmission" w ON w."leadId"=l.id AND w.destination='MOCK'
    JOIN "OutboxEvent" e ON e."leadId"=l.id AND e.type='lead.created' AND e.operation='accept'
    JOIN "AuditEvent" a ON a."leadId"=l.id WHERE l.reference=$1 AND l."requestKey"=$2`,
    [reference, key],
  );
  assert.equal(accepted.length, 1);
  if (tag === "pending") {
    assert.equal(
      (
        await rows(
          `SELECT FROM "Lead" WHERE "requestKey"=$1 AND phone='+18605550143' AND email IS NULL AND zip='06033'`,
          [key],
        )
      ).length,
      1,
    );
  }
  return { id: accepted[0].id, key };
}
async function interruptIntake() {
  // This server and role were created by provision() for this drill alone.
  const db = new pg.Client({ connectionString: dbUrl("postgres", "postgres") });
  const key = randomUUID();
  await db.connect();
  try {
    await db.query("ALTER ROLE cb_runtime NOLOGIN");
    await db.query(
      "SELECT pg_terminate_backend(pid,3000) FROM pg_stat_activity WHERE datname='cleanbury_dev' AND usename='cb_runtime'",
    );
    await post("/api/leads", payload("retry"), 503, key);
    assert.equal(
      (await rows('SELECT FROM "Lead" WHERE "requestKey"=$1', [key])).length,
      0,
    );
  } finally {
    await db.query("ALTER ROLE cb_runtime LOGIN");
    await db.end();
  }
  const lead = await accept("retry", key);
  assert.equal((await accept("retry", key)).id, lead.id);
  console.log(
    "PASS isolated runtime disconnect, HTTP 503, zero committed lead, same-key recovery and replay",
  );
}
// Simulate earlier customer relationships without backdating any catalog price.
async function seedReturning(months) {
  const email = "prior" + months + "@example.invalid";
  const [record] = await rows(
    `
    WITH customer AS (
      INSERT INTO "Customer" ("firstName",email,"createdAt","updatedAt")
      VALUES ('Synthetic',$1,now()-make_interval(months=>$2),now()-make_interval(months=>$2))
      RETURNING *
    ), site AS (
      INSERT INTO "Property" ("customerId",street,unit,city,state,zip,"sizeSqFt",hvac,"createdAt","updatedAt")
      SELECT id,'20 Sample Street','Unit 3','Glastonbury','CT','06033',950,'1',"createdAt","createdAt" FROM customer
      RETURNING *
    ), prior AS (
      INSERT INTO "Lead" (reference,"requestKey",digest,"firstName",email,"requestedCode",source,status,
                          "customerId","propertyId","createdAt","updatedAt")
      SELECT $3,gen_random_uuid(),$4,c."firstName",c.email,'duct','test','CONVERTED',
             c.id,p.id,c."createdAt",c."createdAt" FROM customer c CROSS JOIN site p RETURNING *
    ), audit AS (
      INSERT INTO "AuditEvent" ("leadId","correlationId","createdAt")
      SELECT id,gen_random_uuid(),"createdAt" FROM prior
    ), envelope AS (
      INSERT INTO "OutboxEvent" ("leadId","createdAt","availableAt")
      SELECT id,"createdAt","createdAt" FROM prior
    ) SELECT id,email,"customerId","propertyId" FROM prior`,
    [
      email,
      months,
      "CB-" + randomBytes(8).toString("hex").toUpperCase(),
      digest(email),
    ],
  );
  return { ...record, months };
}
async function interruptBooking(body) {
  // Target only this drill's own CRM transaction, blocked on the line insert.
  const data = (await columns()).filter(({ name }) =>
    [
      "Lead",
      "LeadWork",
      "Activity",
      "Customer",
      "Property",
      "Job",
      "JobLine",
      "CrmIntent",
    ].includes(name),
  );
  const before = await snapshot(data);
  const db = new pg.Client({ connectionString: dbUrl("postgres") });
  await db.connect();
  try {
    await db.query("BEGIN");
    await db.query('LOCK TABLE "JobLine" IN SHARE MODE');
    const pending = Promise.allSettled([crm("operations", "book", body, 503)]);
    let stopped = false;
    for (let i = 0; i < 100 && !stopped; i++) {
      await wait(25);
      await db.query("SELECT pg_stat_clear_snapshot()");
      const result =
        await db.query(`SELECT pg_terminate_backend(s.pid,2000) AS stopped FROM pg_stat_activity s
        JOIN pg_locks l ON l.pid=s.pid AND l.relation='public."JobLine"'::regclass
        WHERE s.datname=current_database() AND s.usename='cb_crm'
        AND pg_backend_pid()=ANY(pg_blocking_pids(s.pid)) AND NOT l.granted AND l.mode='RowExclusiveLock'`);
      stopped = result.rows[0]?.stopped === true;
    }
    await db.query("ROLLBACK");
    const [response] = await pending;
    if (response.status === "rejected") throw response.reason;
    assert.ok(
      stopped,
      "The test booking did not reach its blocked line insert",
    );
    assert.equal(
      response.value.error,
      "Connection interrupted. Review the record and retry the same action.",
    );
    assert.deepEqual(await snapshot(data), before);
    console.log(
      "PASS interrupted CRM database connection during JobLine insert, HTTP 503, unchanged business records",
    );
  } finally {
    await db.end();
  }
}
async function repeatCustomer(prior) {
  const { id } = await crm("leads", "create", {
    firstName: "Synthetic",
    email: prior.email,
    requestedCode: "duct",
    requestKey: randomUUID(),
  });
  const info = () => crm("operations", "detail", { id });
  await crm("operations", "contact", {
    id,
    version: (await info()).view.fields.version,
    requestKey: randomUUID(),
    outcome: "Reached customer",
    note: "Synthetic return",
    nextStep: "Book another service",
  });
  const { matches } = await crm("operations", "customers", {
    email: prior.email,
  });
  assert.equal(matches.length, 1);
  const [customer] = matches;
  const [site] = customer.properties;
  assert.equal(customer.id, prior.customerId);
  assert.equal(site.id, prior.propertyId);
  assert.equal(site.verified, "");
  const detail = await info();
  const body = {
    id,
    version: detail.view.fields.version,
    requestKey: randomUUID(),
    firstName: "Synthetic",
    email: prior.email,
    customerId: customer.id,
    customerVersion: customer.updatedAt,
    propertyId: site.id,
    siteVersion: site.version,
    street: site.street,
    unit: site.unit,
    city: site.city,
    state: site.state,
    zip: site.zip,
    kind: "Residential",
    sizeSqFt: "950",
    hvac: "1",
    review: "yes",
    approvalMethod: "Phone",
    confirmed: "yes",
    codes: "duct",
    total: "22000",
    quote: JSON.stringify([
      detail.catalog.find((s) => s.code === "duct").revision,
    ]),
  };
  if (prior.months === 1) await interruptBooking(body);
  const booked = await crm("operations", "book", body);
  assert.ok(booked.jobId);
  assert.equal((await crm("operations", "book", body)).jobId, booked.jobId);
  assert.equal(
    (
      await rows(
        `
      SELECT FROM "Lead" l JOIN "Lead" old ON old.id=$1 AND old.status='CONVERTED' AND old.id<>l.id
        AND old."customerId"=l."customerId" AND old."propertyId"=l."propertyId"
      JOIN "Property" p ON p.id=l."propertyId" AND p."confirmedVersion"=p."addressVersion" AND p.unit='Unit 3'
      JOIN "Job" j ON j."leadId"=l.id AND j.id=$3 AND j.stage='OPEN'
      WHERE l.id=$2 AND l.status='CONVERTED' AND old."createdAt"<=l."createdAt"-make_interval(months=>$4)`,
        [prior.id, id, booked.jobId, prior.months],
      )
    ).length,
    1,
  );
  console.log(
    "PASS returning customer and site, reconfirmation, booking and replay after simulated months",
    prior.months,
  );
  return booked.jobId;
}
function otp(seed) {
  const bits = [...seed]
    .map((c) =>
      "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567"
        .indexOf(c)
        .toString(2)
        .padStart(5, "0"),
    )
    .join("");
  const bytes = Buffer.from(bits.match(/.{8}/g).map((b) => parseInt(b, 2)));
  const clock = Buffer.alloc(8);
  clock.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30000)));
  const result = createHmac("sha1", bytes).update(clock).digest();
  return String(
    (result.readUInt32BE(result[19] & 15) & 0x7fffffff) % 1000000,
  ).padStart(6, "0");
}
async function enroll() {
  run(old, ["--conditions=react-server", "scripts/bootstrap.ts"], web);
  const file = join(old, ".local/mail", digest(email + "|invite") + ".json");
  const token = new URL(JSON.parse(readFileSync(file, "utf8")).link).hash.slice(
    1,
  );
  await staff("accept", { email, password, name: "Synthetic Owner", token });
  await staff("login", { email, password });
  const setup = await staff("enroll", { password });
  await staff("totp", { code: otp(setup.secret) });
  return setup.secret;
}
async function checkWebsite() {
  const home = await guest.get("/");
  assert.equal(home.status(), 200);
  assert.ok((await home.text()).includes("Cleanbury"));
  const services = (await (await guest.get("/api/leads")).json()).services;
  assert.ok(services.length > 0);
}
async function checkCRM(lead) {
  assert.equal((await owner.get("/admin", { maxRedirects: 0 })).status(), 200);
  await crm("leads", "read", { id: lead });
  await crm("customers", "read");
  await crm("jobs", "read");
  await crm("properties", "read");
  await crm("catalog", "read");
  await crm("notifications", "read");
}
async function grants(cwd, limited = false) {
  for (const key of [
    "access",
    "staff-access",
    "crm-access",
    "notification-access",
    "cms-access",
    ...(limited ? ["launch-access"] : []),
  ])
    await query(readFileSync(join(cwd, "prisma", key + ".sql"), "utf8"));
}
// Only used in the disposable rehearsal. Rebuild the restricted grants after
// an emergency freeze without exposing intermediate local privileges.
async function resumeManual(current) {
  const sql = [
    "crm-access",
    "notification-access",
    "launch-access",
    "owner-compat-access",
    "owner-desk-access",
  ].map((key) => {
    const source = readFileSync(join(current, "prisma", key + ".sql"), "utf8");
    assert.equal(source.match(/^(?:BEGIN|COMMIT);$/gm)?.length, 2);
    return source.replace(/^(?:BEGIN|COMMIT);$/gm, "");
  });
  await query(
    ["BEGIN;", "SET LOCAL lock_timeout='5s';", ...sql, "COMMIT;"].join("\n"),
  );
}
async function checkManualGrants() {
  const [scope] = await rows(`
 SELECT
   has_column_privilege('cb_crm','"ContactLog"','createdAt','INSERT') AND
   has_column_privilege('cb_crm','"Job"','provisional','UPDATE') AND
   has_function_privilege('cb_worker','public.claim_delivery(text,uuid)','EXECUTE') AND
   has_function_privilege('cb_worker','public.finish_delivery(uuid,uuid,text,int,text)','EXECUTE') AND
   NOT has_function_privilege('cb_worker','public.claim_callback()','EXECUTE') AND
   NOT has_function_privilege('cb_worker','public.claim_delivery(text)','EXECUTE') AND
   NOT has_any_column_privilege('cb_worker','"Lead"','SELECT') AND
   NOT has_any_column_privilege('cb_auth','"Lead"','SELECT') AND
   NOT has_any_column_privilege('cb_runtime','"ContactLog"','SELECT,INSERT,UPDATE') AND
   NOT has_any_column_privilege('cb_crm','"FinanceDoc"','SELECT,INSERT,UPDATE') AND
   NOT has_any_column_privilege('cb_crm','"FieldPhoto"','SELECT,INSERT,UPDATE') AND
   NOT has_any_column_privilege('cb_crm','"TwoFactor"','SELECT') AND
   NOT has_column_privilege('cb_crm','"Visit"','closedSite','INSERT') AND
   NOT has_any_column_privilege('cb_backup','"Job"','INSERT,UPDATE') AND
   NOT EXISTS(SELECT FROM pg_roles WHERE rolname IN ('cb_runtime','cb_worker','cb_auth','cb_crm','cb_backup') AND (rolsuper OR rolcreaterole OR rolcreatedb))
 AS limited`);
  assert.equal(scope.limited, true);
}
async function migrate(cwd) {
  run(cwd, [prisma, "migrate", "deploy"], {
    APP_ENV: "development",
    MIGRATION_DATABASE_URL: dbUrl("cb_migrate"),
  });
  const path = join(cwd, "prisma/migrations");
  const expected = readdirSync(path)
    .filter((s) => /^\d{14}_/.test(s))
    .sort()
    .map((migration_name) => ({
      migration_name,
      checksum: digest(
        readFileSync(join(path, migration_name, "migration.sql")),
      ),
    }));
  const ledger = await rows(
    'SELECT migration_name,checksum FROM "_prisma_migrations" WHERE finished_at IS NOT NULL AND rolled_back_at IS NULL ORDER BY migration_name',
  );
  assert.deepEqual(ledger, expected);
  assert.equal(
    (await rows('SELECT * FROM "_prisma_migrations" WHERE finished_at IS NULL'))
      .length,
    0,
  );
  return expected.length;
}
const quote = (identifier) => '"' + identifier.replaceAll('"', '""') + '"';
async function columns() {
  return rows(`SELECT table_name AS name, array_agg(column_name::text ORDER BY ordinal_position) AS cols
    FROM information_schema.columns WHERE table_schema='public' AND table_name<>'_prisma_migrations' GROUP BY table_name ORDER BY table_name`);
}
async function snapshot(tables) {
  const result = {};
  for (const { name, cols } of tables) {
    const [record] =
      await rows(`SELECT count(*)::int n, encode(sha256(convert_to(coalesce(string_agg(s,'' ORDER BY s COLLATE "C"),''),'UTF8')),'hex') AS hash
      FROM (SELECT to_jsonb(t)::text s FROM (SELECT ${cols.map(quote).join(",")} FROM ${quote(name)}) t) data`);
    result[name] = record;
  }
  return result;
}
async function fks() {
  const keys =
    await rows(`SELECT convalidated AS valid, conrelid::regclass::text AS child, confrelid::regclass::text AS parent,
      array_agg(a.attname::text ORDER BY ord) AS childkeys,array_agg(b.attname::text ORDER BY ord) AS parentkeys
    FROM pg_constraint c CROSS JOIN LATERAL unnest(c.conkey,c.confkey) WITH ORDINALITY t(x,y,ord)
    JOIN pg_attribute a ON a.attrelid=c.conrelid AND a.attnum=t.x
    JOIN pg_attribute b ON b.attrelid=c.confrelid AND b.attnum=t.y
    WHERE c.contype='f' AND c.connamespace='public'::regnamespace GROUP BY c.oid`);
  assert.ok(keys.length > 0);
  for (const { valid, child, parent, childkeys, parentkeys } of keys) {
    assert.ok(valid);
    const present = childkeys
      .map((k) => "c." + quote(k) + " IS NOT NULL")
      .join(" AND ");
    const join = childkeys
      .map((k, i) => "p." + quote(parentkeys[i]) + "=c." + quote(k))
      .join(" AND ");
    assert.equal(
      (
        await rows(
          "SELECT FROM " +
            child +
            " c WHERE " +
            present +
            " AND NOT EXISTS (SELECT FROM " +
            parent +
            " p WHERE " +
            join +
            ") LIMIT 1",
        )
      ).length,
      0,
    );
  }
  return keys.length;
}

async function provision() {
  for (let i = 0; i < 80; i++) {
    try {
      if (
        docker(
          "exec",
          name,
          "pg_isready",
          "-U",
          "postgres",
          "-h",
          "127.0.0.1",
        ).endsWith("accepting connections")
      )
        break;
    } catch {
      /* postgres is still starting */
    }
    await wait(300);
  }
  const db = new pg.Client({ connectionString: dbUrl("postgres", "postgres") });
  await db.connect();
  try {
    metrics.pg = (await db.query("SHOW server_version")).rows[0].server_version;
    assert.match(metrics.pg, /^17\./);
    const roles = [
      "cb_migrate",
      "cb_auth",
      "cb_runtime",
      "cb_crm",
      "cb_cms",
      "cb_worker",
      "cb_backup",
    ];
    for (const role of roles) {
      credentials[role] = fresh();
      await db.query(
        "CREATE ROLE " + role + " LOGIN PASSWORD '" + credentials[role] + "'",
      );
    }
    for (const database of ["cleanbury_dev", "cleanbury_restore_test"]) {
      await db.query("CREATE DATABASE " + database + " OWNER cb_migrate");
      await db.query("REVOKE ALL ON DATABASE " + database + " FROM PUBLIC");
      await db.query(
        "GRANT CONNECT ON DATABASE " + database + " TO " + roles.join(","),
      );
    }
  } finally {
    await db.end();
  }
  Object.assign(web, {
    AUTH_DATABASE_URL: dbUrl("cb_auth"),
    DATABASE_URL: dbUrl("cb_runtime"),
    CRM_DATABASE_URL: dbUrl("cb_crm"),
  });
  sql = new pg.Client({ connectionString: dbUrl("cb_migrate") });
  await sql.connect();
}
async function archiveCheck(tables, expected) {
  const began = performance.now();
  // Synthetic data only. The archive stays in memory.
  const buf = execFileSync(
    "docker",
    ["exec", name, "pg_dump", "-U", "cb_migrate", "-Fc", "cleanbury_dev"],
    { env, maxBuffer: 16000000 },
  );
  execFileSync(
    "docker",
    [
      "exec",
      "-i",
      name,
      "pg_restore",
      "-U",
      "cb_migrate",
      "-d",
      "cleanbury_restore_test",
      "--exit-on-error",
    ],
    { env, input: buf },
  );
  const main = sql;
  sql = new pg.Client({
    connectionString: dbUrl("cb_migrate", "cleanbury_restore_test"),
  });
  await sql.connect();
  try {
    assert.deepEqual(await snapshot(tables), expected);
    assert.equal(await fks(), metrics.legacyFks);
    metrics.dumpRestoreVerifyMs = elapsed(began);
    const migration = (tag) =>
      readFileSync(
        join(current, "prisma/migrations", tag, "migration.sql"),
        "utf8",
      );
    await query(migration("20261217010000_owner_workflow"));
    const crews = migration("20261218010000_operations");
    await query(
      `UPDATE "Visit" SET stage='IN_PROGRESS' WHERE stage='SCHEDULED'`,
    );
    await assert.rejects(query(crews), { code: "P0001" });
    await query("ROLLBACK");
    await query(
      `INSERT INTO "Assignment"("technicianId","visitId") SELECT t.id,v.id FROM "Technician" t CROSS JOIN "Visit" v WHERE v.stage='IN_PROGRESS' AND NOT EXISTS(SELECT FROM "Assignment" a WHERE a."visitId"=v.id)`,
    );
    await assert.rejects(query(crews), { code: "23505" });
    await query("ROLLBACK");
    assert.equal(
      (
        await rows(
          `SELECT to_regclass('public."RunningCrew"') IS NULL AS clean`,
        )
      )[0].clean,
      true,
    );
    // Make this restored copy valid again, then simulate a conflicting RC1 proposal.
    await query(
      `UPDATE "Visit" SET stage='SCHEDULED' WHERE stage='IN_PROGRESS'`,
    );
    await query(crews);
    await query(migration("20261218020000_work_resolution"));
    await query(migration("20261218030000_withdrawal"));
    await query(migration("20261218050000_delivery_pause"));
    await query(
      `INSERT INTO "WorkAddition"("jobId",actor,body,cents) SELECT id,'fixture','Invalid RC1 proposal',0 FROM "Job" LIMIT 1`,
    );
    await assert.rejects(query(migration("20261218060000_addition_checks")), {
      code: "23514",
      constraint: "addition_proposal",
    });
    await query("ROLLBACK");
    assert.equal(
      (await rows('SELECT FROM "WorkAddition" WHERE cents=0')).length,
      1,
    );
  } finally {
    await sql.end();
    sql = main;
  }
}
async function setup() {
  const count = await migrate(old);
  await grants(old);
  run(old, ["--conditions=react-server", "scripts/seed.ts"], {
    APP_ENV: "development",
    MIGRATION_DATABASE_URL: dbUrl("cb_migrate"),
  });
  run(old, ["--conditions=react-server", "scripts/demo-seed.ts"], web);
  await start(old);
  guest = await request.newContext({ baseURL: origin });
  owner = await request.newContext({ baseURL: origin });
  const seed = await enroll();
  const legacy = await accept("legacy");
  await checkWebsite();
  await checkCRM(legacy.id);
  worker(old);
  const returning = [await seedReturning(1), await seedReturning(12)];
  const [job] = await rows(`SELECT id FROM "Job" WHERE stage='IN_PROGRESS'`);
  const doc = await crm("finance", "create", {
    requestKey: randomUUID(),
    job: job.id,
    lines: JSON.stringify([
      { code: "duct", qty: "1", description: "Synthetic duct scope" },
    ]),
    due: new Date(Date.now() + 864000000).toISOString().slice(0, 10),
    terms: "Internal sample only",
    reason: "Synthetic migration drill",
  });
  await crm("finance", "submit", {
    id: doc.id,
    version: "1",
    reason: "Synthetic migration drill",
    requestKey: randomUUID(),
  });
  await query(`INSERT INTO "Technician"(name,"userId",skills,regions,notes)
    SELECT 'Synthetic technician',id,'','','' FROM "User" WHERE role='OWNER';
    INSERT INTO "Visit"("jobId","start","end","before","after",stage,instructions,notes,finished,"updatedAt")
      SELECT id,now(),now()+interval '1 hour',0,0,CASE WHEN stage='OPEN' THEN 'SCHEDULED' ELSE stage::text END,
             '','',CASE WHEN stage='COMPLETED' THEN now() END,now() FROM "Job";
    INSERT INTO "Assignment"("technicianId","visitId") SELECT t.id,v.id FROM "Technician" t CROSS JOIN "Visit" v WHERE v.stage='IN_PROGRESS'`);
  await stop();
  await grants(old, true);
  const tables = await columns();
  const before = await snapshot(tables);
  for (const table of [
    "User",
    "Account",
    "Session",
    "TwoFactor",
    "Lead",
    "Customer",
    "Property",
    "Job",
    "JobLine",
    "Visit",
    "Assignment",
    "FinanceDoc",
    "FinanceEvent",
    "Service",
    "ServicePrice",
    "PublishedSite",
    "SiteRevision",
    "DeliveryAttempt",
    "OutboxEvent",
    "AuditEvent",
  ])
    assert.ok(before[table].n, table);
  metrics.before = Object.fromEntries(
    Object.entries(before)
      .filter(([, r]) => r.n)
      .map(([t, r]) => [t, r.n]),
  );
  metrics.legacyFks = await fks();
  console.log("Legacy fixtures ready");
  await archiveCheck(tables, before);
  const started = performance.now();
  const total = await migrate(current);
  metrics.migrations = [count, total];
  const firstNew = await rows(
    'SELECT migration_name FROM "_prisma_migrations" ORDER BY migration_name OFFSET $1',
    [count],
  );
  assert.deepEqual(
    firstNew.map((row) => row.migration_name),
    [
      "20261217010000_owner_workflow",
      "20261218010000_operations",
      "20261218020000_work_resolution",
      "20261218030000_withdrawal",
      "20261218050000_delivery_pause",
      "20261218060000_addition_checks",
    ],
  );
  // Start from the actual limited baseline. Never grant the local finance or
  // callback privileges while moving to the manual Owner projection.
  await query(readFileSync(join(current, "prisma/launch-access.sql"), "utf8"));
  await query(
    readFileSync(join(current, "prisma/owner-compat-access.sql"), "utf8"),
  );
  metrics.deployAndGrantsMs = elapsed(started);
  assert.equal(await migrate(current), total);
  assert.deepEqual(await snapshot(tables), before);
  metrics.candidateFks = await fks();
  assert.deepEqual(
    await rows(`SELECT t.id FROM "RunningCrew" r JOIN "Visit" v ON v.id=r."visitId" AND v.stage='IN_PROGRESS'
    JOIN "Technician" t ON t.id=r."technicianId"`),
    await rows('SELECT id FROM "Technician"'),
  );
  assert.equal(
    (
      await rows(
        `SELECT FROM "Property" WHERE "confirmedAt" IS NOT NULL OR "confirmedVersion" IS NOT NULL OR "confirmedBy" IS NOT NULL OR "addressVersion"<>1`,
      )
    ).length,
    0,
  );
  for (const entity of ["Visit", "Job"]) {
    const count =
      await rows(`SELECT FROM "${entity}" t JOIN "Job" j ON j.id=${entity === "Job" ? "t.id" : 't."jobId"'} JOIN "Property" p ON p.id=j."propertyId"
      WHERE (t.stage='COMPLETED' AND t."closedSite"=concat_ws(', ',p.street,p.unit,p.city,p.state,p.zip))
      OR (t.stage<>'COMPLETED' AND t."closedSite" IS NULL)`);
    assert.equal(count.length, before[entity].n);
  }
  console.log("Upgrade verified", metrics);
  return { legacy, seed, doc, returning };
}

async function rehearse() {
  await provision();
  const { legacy, seed, doc, returning } = await setup();
  await start(old);
  await checkWebsite();
  await checkCRM(legacy.id);
  await stop();
  await start(current);
  await checkWebsite();
  await checkCRM(legacy.id);
  await crm("operations", "overview", {}, 403);
  const compatibility = await accept("compatibility");
  await crm("leads", "assign", {
    id: compatibility.id,
    version: "0",
    assigneeId: "",
    followUp: "",
  });
  await crm("leads", "assign", {
    id: compatibility.id,
    version: "1",
    assigneeId: "",
    followUp: "",
  });
  worker(old);
  await stop();
  await query(
    readFileSync(join(current, "prisma/owner-desk-access.sql"), "utf8"),
  );
  await checkManualGrants();
  await start(current, true);
  await crm("operations", "overview");
  const repeats = [];
  for (const prior of returning) repeats.push(await repeatCustomer(prior));
  await crm("finance", "detail", { id: doc.id }, 403);
  const rc = await accept("candidate");
  const detail = await crm("operations", "detail", { id: rc.id });
  await crm("operations", "contact", {
    id: rc.id,
    version: detail.view.fields.version,
    requestKey: randomUUID(),
    outcome: "Reached customer",
    note: "Synthetic callback",
    nextStep: "Call back",
    day: new Date(Date.now() + 172800000).toISOString().slice(0, 10),
    time: "09:15",
  });
  const pending = await accept("pending");
  // Advance the synthetic reminder to make it eligible during rollback.
  await query(
    `UPDATE "Callback" SET due=now()-interval '1 minute', operation=gen_random_uuid(),version=version+1`,
  );
  const tables = (await columns()).filter(
    ({ name }) =>
      ![
        "SecurityEvent",
        "Session",
        "Throttle",
        "WorkerHealth",
        "IntakeWindow",
      ].includes(name),
  );
  const active = await snapshot(tables);
  assert.equal(active.Callback.n, 1);
  const started = performance.now();
  await stop();
  await start(current);
  await checkWebsite();
  await checkCRM(rc.id);
  await crm("operations", "overview", {}, 403);
  await stop();
  console.log(
    "PASS candidate disabled before/after scoped Owner operations, old Worker and public intake",
  );
  await query(
    readFileSync(join(current, "prisma/rollback-access.sql"), "utf8"),
  );
  await start(old);
  metrics.rollbackHealthMs = elapsed(started);
  await checkWebsite();
  await checkCRM(rc.id);
  await crm("leads", "read", { id: pending.id });
  await crm("leads", "read", { id: compatibility.id });
  for (const id of repeats) await crm("jobs", "read", { id });
  assert.deepEqual(await snapshot(tables), active);
  metrics.rollbackReadMs = elapsed(started);
  const [property] = await rows(
    'SELECT id,"customerId" FROM "Property" LIMIT 1',
  );
  await crm(
    "properties",
    "edit",
    {
      ...property,
      street: "999 Sample Road",
      city: "Glastonbury",
      state: "CT",
      zip: "06033",
    },
    403,
  );
  await crm("operations", "overview", {}, 403);
  assert.deepEqual(await snapshot(tables), active);
  const again = await accept("pending", pending.key);
  assert.equal(again.id, pending.id);
  const recovered = await accept("recovered");
  await crm("leads", "read", { id: recovered.id });
  metrics.rollbackIntakeMs = elapsed(started);
  for (let i = 0; i < 3; i++) worker(old);
  metrics.rollbackWorkerMs = elapsed(started);
  assert.equal(
    (
      await rows(
        `SELECT FROM "OutboxEvent" WHERE type='lead.created' AND state='DELIVERED' AND attempts=1`,
      )
    ).length,
    5,
  );
  assert.equal(
    (
      await rows(
        `SELECT FROM "OutboxEvent" WHERE type='lead.followup' AND state='PENDING' AND attempts=0`,
      )
    ).length,
    2,
  );
  assert.equal(await fks(), metrics.candidateFks);
  await owner.dispose();
  owner = await request.newContext({ baseURL: origin });
  assert.ok((await staff("login", { email, password })).challenge);
  await wait(30100 - (Date.now() % 30000));
  await staff("totp", { code: otp(seed) });
  await checkCRM(recovered.id);
  await stop();
  await resumeManual(current);
  await checkManualGrants();
  await start(current, true);
  const resumed = await crm("operations", "detail", { id: rc.id });
  assert.equal(resumed.calls.length, 1);
  await crm("finance", "detail", { id: doc.id }, 403);
  await checkCRM(recovered.id);
  worker(current);
  assert.equal(
    (
      await rows(
        `SELECT FROM "OutboxEvent" WHERE type='lead.followup' AND state='PENDING' AND attempts=0`,
      )
    ).length,
    2,
  );
  console.log(
    "PASS scoped recovery with callback claims denied and both reminders untouched",
  );
  await interruptIntake();
  console.log("PASS rollback, intake, worker, MFA and re-enable", metrics);
}
let id;
try {
  id = docker(
    "run",
    "--pull=never",
    "--rm",
    "--detach",
    "--name",
    name,
    "--publish",
    "127.0.0.1:" + sqlPort + ":5432",
    "--tmpfs",
    "/var/lib/postgresql/data",
    "--env",
    "POSTGRES_PASSWORD",
    image,
  );
  assert.match(id, /^[0-9a-f]{64}$/);
  await rehearse();
} catch (error) {
  console.error(
    "Rehearsal stopped",
    error.code || error.name,
    error.constraint || "",
    error.stack
      ?.split("\n")
      .filter((s) => s.includes("rc2-rehearsal.mjs"))
      .slice(-4),
  );
  if (error.name === "AssertionError")
    console.error(error.message.split("\n")[0]);
  process.exitCode = 1;
} finally {
  await stop();
  await owner?.dispose();
  await guest?.dispose();
  await sql?.end();
  if (id && /^[0-9a-f]{64}$/.test(id)) docker("stop", "--time", "5", id);
}
