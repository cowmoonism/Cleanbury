import { verifyVisitGuard } from "./active-visits.ts";
import { verifyReminders } from "./rc2-reminders.ts";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import {
  createHash,
  createCipheriv,
  createDecipheriv,
  randomBytes,
  randomUUID,
} from "node:crypto";
import {
  readFileSync,
  cpSync,
  mkdtempSync,
  mkdirSync,
  readdirSync,
} from "node:fs";
import pg from "pg";
import { connect } from "../../src/server/database.ts";
import { acceptLead } from "../../src/server/lead.ts";
import { initializeCatalog } from "../../src/server/catalog.ts";
import { privileges, pricing, intake, verifyBusiness } from "./checks.ts";

const container = process.env.POSTGRES_CONTAINER;
assert.ok(
  process.env.GITHUB_ACTIONS === "true" &&
    container &&
    /^[a-f0-9]{12,64}$/.test(container),
);
const source = "cleanbury_domain_test",
  target = "cleanbury_restore_test";
const url = (user: string, name: string) =>
  "postgresql://" +
  user +
  "@127.0.0.1:" +
  (process.env.CB_TEST_PORT === "15432" ? "15432" : "55432") +
  "/" +
  name;
const admin = new pg.Client({
  connectionString: url("postgres", "cleanbury_test"),
});
const access = readFileSync("prisma/access.sql", "utf8");
const migrations = readdirSync("prisma/migrations", { withFileTypes: true })
  .filter((e) => e.isDirectory())
  .map((e) => e.name)
  .sort();
assert.ok(migrations.length >= 2);
mkdirSync(".local", { recursive: true });
const root = mkdtempSync("./.local/drill-");
const ownerUrl = url("cb_migrate", source);
const priorRequest = {
  firstName: "Synthetic",
  email: "upgrade@example.invalid",
  requestedCode: "duct",
  zip: "06033",
  utmSource: "google",
  utmCampaign: "legacy-unlisted",
};
const priorContext = {
  requestKey: randomUUID(),
  source: "website" as const,
  consent: { version: "service-request-v1", at: new Date() },
  web: { page: "pricing.html", destination: "TEST" as const },
};
let priorReference: string;
function deploy(config = "prisma.config.ts") {
  execFileSync(
    process.execPath,
    [
      "node_modules/prisma/build/index.js",
      "migrate",
      "deploy",
      "--config",
      config,
    ],
    {
      env: {
        ...process.env,
        APP_ENV: "test",
        MIGRATION_DATABASE_URL: ownerUrl,
      },
      stdio: "inherit",
    },
  );
}
async function verifySchema(sql: pg.Client) {
  const rows = (
    await sql.query(
      'SELECT migration_name,checksum FROM "_prisma_migrations" WHERE finished_at IS NOT NULL AND rolled_back_at IS NULL ORDER BY migration_name',
    )
  ).rows;
  assert.deepEqual(
    rows,
    migrations.map((migration_name) => ({
      migration_name,
      checksum: createHash("sha256")
        .update(
          readFileSync(
            "prisma/migrations/" + migration_name + "/migration.sql",
          ),
        )
        .digest("hex"),
    })),
  );
  const indexes = (
    await sql.query(
      "SELECT indexname FROM pg_indexes WHERE schemaname='public' AND indexname LIKE 'outbox_%'",
    )
  ).rows;
  assert.equal(indexes.length, 2);
  await assert.rejects(sql.query('UPDATE "ServicePrice" SET cents=0'), {
    code: "23514",
  });
  await assert.rejects(
    sql.query(
      'INSERT INTO "OutboxEvent" ("leadId") VALUES (gen_random_uuid())',
    ),
    { code: "23503" },
  );
}
async function inspect(name: string, restored: boolean) {
  const env = {
    APP_ENV: "test",
    DATABASE_URL: url("cb_runtime", name),
    MIGRATION_DATABASE_URL: url("cb_migrate", name),
  };
  const sql = new pg.Client({ connectionString: env.MIGRATION_DATABASE_URL });
  const owner = connect(env, "cb_migrate"),
    app = connect(env);
  await sql.connect();
  try {
    await sql.query(access);
    if (restored) {
      await sql.query(readFileSync("prisma/staff-access.sql", "utf8"));
      await sql.query(readFileSync("prisma/crm-access.sql", "utf8"));
      await sql.query(readFileSync("prisma/notification-access.sql", "utf8"));
      await sql.query(readFileSync("prisma/cms-access.sql", "utf8"));
    }
    await privileges(env.DATABASE_URL);
    if (!restored) {
      await initializeCatalog(owner);
      await pricing(owner, app, sql);
      await intake(owner, app, sql);
      // Stop at the 19-entry CRM 2.0 ledger and create a real pre-upgrade
      // submission. The TEST destination cannot be claimed as MOCK or LIVE.
      assert.equal(migrations[19], "20261219010000_website_attribution");
      for (const part of migrations.slice(1, 19))
        cpSync(
          "prisma/migrations/" + part,
          root + "/prisma/migrations/" + part,
          { recursive: true },
        );
      deploy(root + "/prisma.config.ts");
      assert.equal(
        (
          await sql.query(
            'SELECT migration_name FROM "_prisma_migrations" WHERE finished_at IS NOT NULL',
          )
        ).rowCount,
        19,
      );
      const before = await acceptLead(owner, priorRequest, priorContext);
      assert.equal(before.status, "accepted");
      priorReference = before.reference;
      deploy();
      deploy();
      await sql.query(access);
      await sql.query(readFileSync("prisma/staff-access.sql", "utf8"));
      await sql.query(readFileSync("prisma/crm-access.sql", "utf8"));
      await sql.query(readFileSync("prisma/notification-access.sql", "utf8"));
      await sql.query(readFileSync("prisma/cms-access.sql", "utf8"));
      console.log(
        "PASS empty initialization, populated forward migration and repeat deployment",
      );
    }
    await verifySchema(sql);
    await verifyVisitGuard(sql);
    assert.equal(
      await owner.property.count({
        where: {
          confirmedAt: null,
          confirmedBy: null,
          confirmedVersion: null,
          addressVersion: 1,
        },
      }),
      2,
    );
    await verifyBusiness(owner, app, true);
    const replay = await acceptLead(app, priorRequest, {
      ...priorContext,
      consent: { ...priorContext.consent, at: new Date() },
      web: {
        page: priorContext.web.page,
        landingPage: undefined,
        ctaPage: undefined,
        destination: "TEST",
      },
    });
    assert.equal(replay.status, "accepted");
    assert.equal(replay.reference, priorReference);
    assert.equal(
      (
        await acceptLead(
          app,
          { ...priorRequest, utmCampaign: "different" },
          priorContext,
        )
      ).status,
      "conflict",
    );
    assert.deepEqual(
      (
        await sql.query(
          `SELECT w.page,w."landingPage",w."ctaPage",w.destination,l."utmSource",l."utmCampaign",
       l."consentAt",o.attempts,o.state FROM "WebsiteSubmission" w
       JOIN "Lead" l ON l.id=w."leadId" JOIN "OutboxEvent" o ON o."leadId"=l.id
       WHERE l.reference=$1`,
          [priorReference],
        )
      ).rows,
      [
        {
          page: "pricing.html",
          landingPage: null,
          ctaPage: null,
          destination: "TEST",
          utmSource: "google",
          utmCampaign: null,
          consentAt: priorContext.consent.at,
          attempts: 0,
          state: "PENDING",
        },
      ],
    );
    console.log(
      "PASS website upgrade from migration 19, preserved consent, receipt, nullable attribution and event isolation",
    );
    console.log(
      "PASS " +
        name +
        " schema checksums, indexes, constraints, 2 customers, 2 properties, 3 leads, 3 events, 3 audits, 14 price revisions, bundle 27900",
    );
    if (restored) {
      const workerUrl = url("cb_worker", name);
      await verifyReminders(sql, workerUrl, (mode) => {
        execFileSync(
          process.execPath,
          ["--conditions=react-server", "scripts/worker.ts", "--once"],
          {
            env: {
              NODE_ENV: "test",
              APP_ENV: "test",
              INTAKE_DESTINATION: "MOCK",
              MOCK_RESULT: mode,
              CRM_V2: "enabled",
              WORKER_DATABASE_URL: workerUrl,
            },
            timeout: 15000,
            stdio: "inherit",
          },
        );
      });
    }
  } finally {
    await Promise.all([owner.$disconnect(), app.$disconnect(), sql.end()]);
  }
}
function recovery(id: string) {
  const start = Date.now();
  const dump = execFileSync("docker", [
    "exec",
    id,
    "pg_dump",
    "-Fc",
    "--no-acl",
    "-U",
    "cb_backup",
    "-d",
    source,
  ]);
  assert.equal(dump.subarray(0, 5).toString(), "PGDMP");
  const key = randomBytes(32),
    iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([cipher.update(dump), cipher.final()]);
  const tag = cipher.getAuthTag();
  dump.fill(0);
  function decrypt(bytes: Buffer) {
    const d = createDecipheriv("aes-256-gcm", key, iv);
    d.setAuthTag(tag);
    return Buffer.concat([d.update(bytes), d.final()]);
  }
  const corrupt = Buffer.from(encrypted);
  corrupt[0] ^= 1;
  assert.throws(() => decrypt(corrupt));
  const input = decrypt(encrypted);
  key.fill(0);
  execFileSync(
    "docker",
    [
      "exec",
      "-i",
      id,
      "pg_restore",
      "--single-transaction",
      "--exit-on-error",
      "--no-owner",
      "--no-acl",
      "-U",
      "cb_migrate",
      "-d",
      target,
    ],
    { input },
  );
  input.fill(0);
  console.log(
    "PASS pg_dump, AES-GCM rejection of corruption and pg_restore in " +
      (Date.now() - start) +
      " ms, no retained files",
  );
}

await admin.connect();
try {
  // Fresh CI cluster only. Never repurpose an existing role or database.
  for (const role of [
    "cb_migrate",
    "cb_runtime",
    "cb_backup",
    "cb_auth",
    "cb_crm",
    "cb_cms",
    "cb_worker",
  ]) {
    await admin.query(
      "CREATE ROLE " +
        role +
        " LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOBYPASSRLS",
    );
  }
  for (const name of [source, target]) {
    await admin.query("CREATE DATABASE " + name + " OWNER cb_migrate");
    await admin.query(
      "ALTER DATABASE " + name + " SET log_error_verbosity = 'terse'",
    );
    await admin.query(
      "ALTER DATABASE " + name + " SET log_min_error_statement = 'panic'",
    );
    await admin.query("REVOKE ALL ON DATABASE " + name + " FROM PUBLIC");
    await admin.query(
      "GRANT CONNECT ON DATABASE " +
        name +
        " TO cb_runtime,cb_backup,cb_auth,cb_crm,cb_worker,cb_cms",
    );
  }
} finally {
  await admin.end();
}

// Deploy the real first revision alone, then test the rest on populated tables.
mkdirSync(root + "/prisma/migrations", { recursive: true });
for (const part of [migrations[0], "migration_lock.toml"])
  cpSync("prisma/migrations/" + part, root + "/prisma/migrations/" + part, {
    recursive: true,
  });
cpSync("prisma/schema.prisma", root + "/prisma/schema.prisma");
cpSync("prisma/settings.ts", root + "/prisma/settings.ts");
cpSync("prisma.config.ts", root + "/prisma.config.ts");
deploy(root + "/prisma.config.ts");
await inspect(source, false);
recovery(container);
await inspect(target, true);
console.log("PASS recovery drill complete");
