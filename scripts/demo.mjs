// Local synthetic workspace only. Never print credentials or invitation URLs.
import { readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
import { randomBytes } from "node:crypto";
import { execFileSync, spawn } from "node:child_process";
import { setTimeout as delay } from "node:timers/promises";
import pg from "pg";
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
    "MIGRATION_DATABASE_URL",
  ])
    delete base[key];
  if (command === "init" || command === "upgrade") {
    const env = { ...base, MIGRATION_DATABASE_URL: config.migration };
    run("node_modules/prisma/build/index.js", ["migrate", "deploy"], env);
    const db = new pg.Client({ connectionString: config.migration });
    await db.connect();
    try {
      for (const f of ["access", "staff-access", "crm-access"])
        await db.query(readFileSync("prisma/" + f + ".sql", "utf8"));
    } finally {
      await db.end();
    }
    run("--conditions=react-server", ["scripts/seed.ts"], env);
    console.log("Local catalog and isolated roles ready.");
    return;
  }
  const env = {
    ...base,
    ...config.app,
    AUTH_BASE_URL: "http://127.0.0.1:17849",
  };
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
