// Local synthetic workspace only. Never print credentials or invitation URLs.
import { readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
import { randomBytes } from "node:crypto";
import { execFileSync, spawn } from "node:child_process";
import { setTimeout as delay } from "node:timers/promises";
import pg from "pg";
import { parseEnv } from "node:util";
const cmsFile = ".local/cms-dev.json";
function provisionCms(id) {
  if (existsSync(cmsFile)) return;
  const password = fresh();
  execFileSync(
    "docker",
    [
      "exec",
      "-i",
      id,
      "psql",
      "-X",
      "-U",
      "postgres",
      "-d",
      "cleanbury_dev",
      "-v",
      "ON_ERROR_STOP=1",
    ],
    {
      input: `BEGIN;
 SET LOCAL log_statement='none';
 SET LOCAL log_min_error_statement='panic';
 CREATE ROLE cb_cms LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOBYPASSRLS PASSWORD '${password}';
 GRANT CONNECT ON DATABASE cleanbury_dev TO cb_cms;
 COMMIT;`,
      stdio: ["pipe", "pipe", "pipe"],
    },
  );
  writeFileSync(
    cmsFile,
    JSON.stringify({ CMS_DATABASE_URL: url("cb_cms", password) }),
    { mode: 0o600, flag: "wx" },
  );
}
const deliveryFile = ".local/delivery-dev.json";
function provision(id) {
  if (existsSync(deliveryFile)) return;
  const intake = fresh(),
    worker = fresh();
  // v0.7 generated but never retained the unused development intake password.
  // Only the validated, isolated demo container is eligible for this upgrade.
  execFileSync(
    "docker",
    [
      "exec",
      "-i",
      id,
      "psql",
      "-X",
      "-U",
      "postgres",
      "-d",
      "cleanbury_dev",
      "-v",
      "ON_ERROR_STOP=1",
    ],
    {
      input: `BEGIN;
 SET LOCAL log_statement='none';
 SET LOCAL log_min_error_statement='panic';
 CREATE ROLE cb_worker LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOBYPASSRLS PASSWORD '${worker}';
 GRANT CONNECT ON DATABASE cleanbury_dev TO cb_worker;
 ALTER ROLE cb_runtime PASSWORD '${intake}';
 COMMIT;`,
      stdio: ["pipe", "pipe", "pipe"],
    },
  );
  writeFileSync(
    deliveryFile,
    JSON.stringify({
      DATABASE_URL: url("cb_runtime", intake),
      WORKER_DATABASE_URL: url("cb_worker", worker),
      INTAKE_KEY: fresh(),
    }),
    { mode: 0o600, flag: "wx" },
  );
}
const file = ".local/crm-dev.json",
  name = "cleanbury-crm-dev",
  image =
    "postgres:17@sha256:97fb53376be3e4fb1a8a61421daa69dcc3bf2fa39bda3259f5245f9a455af1a9";
const fresh = () => randomBytes(48).toString("base64url");
const docker = (...args) =>
  execFileSync("docker", args, {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  }).trim();
const command = process.argv[2];
const url = (user, pwd) =>
  "postgresql://" + user + ":" + pwd + "@127.0.0.1:55432/cleanbury_dev";
const run = (entry, args, env) =>
  execFileSync(process.execPath, [entry, ...args], { env, stdio: "inherit" });
async function setup() {
  if (existsSync(file)) throw Error();
  mkdirSync(".local", { recursive: true, mode: 0o700 });
  const root = fresh(),
    roles = {
      cb_auth: fresh(),
      cb_crm: fresh(),
      cb_migrate: fresh(),
      cb_runtime: fresh(),
      cb_backup: fresh(),
    };
  const id = execFileSync(
    "docker",
    [
      "run",
      "--detach",
      "--name",
      name,
      "--publish",
      "127.0.0.1:55432:5432",
      "--env",
      "POSTGRES_DB=cleanbury_dev",
      "--env",
      "POSTGRES_PASSWORD",
      image,
    ],
    {
      encoding: "utf8",
      env: { ...process.env, POSTGRES_PASSWORD: root },
      stdio: ["ignore", "pipe", "pipe"],
    },
  ).trim();
  const config = {
    id,
    migration: url("cb_migrate", roles.cb_migrate),
    app: {
      AUTH_DATABASE_URL: url("cb_auth", roles.cb_auth),
      CRM_DATABASE_URL: url("cb_crm", roles.cb_crm),
      AUTH_KEYRING: JSON.stringify([{ version: 1, value: fresh() }]),
      AUTH_REPLAY_KEY: fresh(),
    },
  };
  writeFileSync(file, JSON.stringify(config), { mode: 0o600, flag: "wx" });
  await ready(id);
  const db = new pg.Client({ connectionString: url("postgres", root) });
  await db.connect();
  try {
    for (const [user, pwd] of Object.entries(roles))
      await db.query(
        "CREATE ROLE " +
          user +
          " LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOBYPASSRLS PASSWORD '" +
          pwd +
          "'",
      );
    await db.query(
      "ALTER DATABASE cleanbury_dev OWNER TO cb_migrate; REVOKE ALL ON DATABASE cleanbury_dev FROM PUBLIC; GRANT CONNECT ON DATABASE cleanbury_dev TO cb_auth,cb_crm,cb_runtime,cb_backup; ALTER DATABASE cleanbury_dev SET log_min_error_statement='panic'; ALTER DATABASE cleanbury_dev SET log_error_verbosity='terse'",
    );
  } finally {
    await db.end();
  }
}
async function ready(id) {
  if (
    !/^[a-f0-9]{64}$/.test(id) ||
    docker("inspect", "--format", "{{.Id}}", name) !== id
  )
    throw Error();
  if (docker("inspect", "--format", "{{.State.Running}}", name) !== "true")
    docker("start", name);
  for (let i = 0; i < 45; i++) {
    try {
      docker(
        "exec",
        name,
        "pg_isready",
        "-h",
        "127.0.0.1",
        "-U",
        "postgres",
        "-d",
        "cleanbury_dev",
      );
      return;
    } catch {
      await delay(1000);
    }
  }
  throw Error();
}
async function main() {
  if (command === "init") await setup();
  const config = JSON.parse(readFileSync(file, "utf8"));
  await ready(config.id);
  const base = {
    ...process.env,
    APP_ENV: "development",
    NEXT_TELEMETRY_DISABLED: "1",
  };
  for (const key of [
    "POSTGRES_PASSWORD",
    "DATABASE_URL",
    "AUTH_DATABASE_URL",
    "CRM_DATABASE_URL",
    "CMS_DATABASE_URL",
    "MIGRATION_DATABASE_URL",
  ])
    delete base[key];
  for (const k of Object.keys(base))
    if (
      k.startsWith("TELEGRAM_") ||
      k.startsWith("AUTH_") ||
      k === "WORKER_DATABASE_URL"
    )
      delete base[k];
  if (command === "init" || command === "upgrade") {
    provision(config.id);
    provisionCms(config.id);
    const env = { ...base, MIGRATION_DATABASE_URL: config.migration };
    run("node_modules/prisma/build/index.js", ["migrate", "deploy"], env);
    const db = new pg.Client({ connectionString: config.migration });
    await db.connect();
    try {
      for (const f of [
        "access",
        "staff-access",
        "crm-access",
        "notification-access",
        "cms-access",
      ])
        await db.query(readFileSync("prisma/" + f + ".sql", "utf8"));
    } finally {
      await db.end();
    }
    run("--conditions=react-server", ["scripts/seed.ts"], env);
    console.log("Local catalog and isolated roles ready.");
    return;
  }
  const delivery = JSON.parse(readFileSync(deliveryFile, "utf8"));
  const live = process.argv.includes("--telegram-test");
  const origin = "http://127.0.0.1:17849";
  const destination = live ? "TEST" : "MOCK";
  if (command === "worker") {
    const secrets = live
      ? parseEnv(readFileSync(".local/telegram.env", "utf8"))
      : {};
    const args = ["--conditions=react-server", "scripts/worker.ts"];
    if (process.argv.includes("--once")) args.push("--once");
    const child = spawn(process.execPath, args, {
      stdio: "inherit",
      env: {
        ...base,
        AUTH_BASE_URL: origin,
        CRM_BASE_URL: origin,
        WORKER_DATABASE_URL: delivery.WORKER_DATABASE_URL,
        INTAKE_DESTINATION: destination,
        TELEGRAM_NOTIFICATIONS_ENABLED: live ? "true" : "false",
        TELEGRAM_BOT_TOKEN: secrets.TELEGRAM_BOT_TOKEN,
        TELEGRAM_LEADS_CHAT_ID: secrets.TELEGRAM_LEADS_CHAT_ID,
        MOCK_RESULT:
          process.argv.slice(3).find((x) => !x.startsWith("--")) || "success",
      },
    });
    child.on("exit", (code) => {
      process.exitCode = code ?? 1;
    });
    return;
  }
  const env = {
    ...base,
    ...config.app,
    ...JSON.parse(readFileSync(cmsFile, "utf8")),
    INTAKE_DESTINATION: destination,
    INTAKE_KEY: delivery.INTAKE_KEY,
    DATABASE_URL: delivery.DATABASE_URL,
    AUTH_BASE_URL: "http://127.0.0.1:17849",
  };
  if (command === "dispatch") {
    run("--conditions=react-server", ["scripts/dispatch-demo.ts"], {
      ...base,
      APP_ENV: "development",
      CRM_DATABASE_URL: config.app.CRM_DATABASE_URL,
    });
    return;
  }
  if (command === "seed") {
    run("--conditions=react-server", ["scripts/demo-seed.ts"], {
      ...base,
      CRM_DATABASE_URL: config.app.CRM_DATABASE_URL,
    });
    return;
  }
  if (command === "invite") {
    run("--conditions=react-server", ["scripts/bootstrap.ts"], {
      ...env,
      OWNER_TEST_MAILBOX: "owner@example.invalid",
    });
    return;
  }
  if (command === "start") {
    const server = spawn(
      process.execPath,
      [
        "node_modules/next/dist/bin/next",
        "start",
        "--hostname",
        "127.0.0.1",
        "--port",
        "17849",
      ],
      { env, stdio: "inherit" },
    );
    server.on("exit", (code) => {
      process.exitCode = code ?? 1;
    });
    return;
  }
  throw Error();
}
main().catch(() => {
  console.error(
    "Local setup failed. Check Docker, port 55432, existing demo state and the setup guide.",
  );
  process.exitCode = 1;
});
