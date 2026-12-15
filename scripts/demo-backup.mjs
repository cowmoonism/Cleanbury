import { readFileSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { randomBytes, createCipheriv, createDecipheriv } from "node:crypto";
import assert from "node:assert/strict";
// Windows demo only. Stop all writers first. Never restore over the source database.
try {
  assert.equal(process.platform, "win32");
  const [mode = "backup", archive] = process.argv.slice(2);
  assert(
    process.argv.length <= 4 &&
      ((mode === "backup" && !archive) ||
        (mode === "restore" && /^\d{13}$/.test(archive))),
  );
  const { id } = JSON.parse(readFileSync(".local/crm-dev.json"));
  const run = (...args) =>
    execFileSync("docker", args, {
      stdio: "pipe",
      maxBuffer: 64 * 1024 * 1024,
    });
  assert.equal(
    run("inspect", "--format", "{{.Id}}", "cleanbury-crm-dev")
      .toString()
      .trim(),
    id,
  );
  const sql = (db, s) =>
    run(
      "exec",
      id,
      "psql",
      "-X",
      "-U",
      "postgres",
      "-d",
      db,
      "-v",
      "ON_ERROR_STOP=1",
      "-Atc",
      s,
    )
      .toString()
      .trim();
  const src = "cleanbury_dev",
    stamp = Date.now(),
    target = "cb_verified_" + stamp;
  const tables = sql(
    src,
    "SELECT tablename FROM pg_tables WHERE schemaname='public' AND tablename<>'_prisma_migrations' ORDER BY tablename",
  ).split("\n");
  assert(
    tables.every((t) => /^[A-Za-z_]+$/.test(t)) && tables.includes("TwoFactor"),
  );
  function snapshot(db) {
    return sql(
      db,
      tables
        .map(
          (t) =>
            "SELECT '" +
            t +
            "',encode(sha256(convert_to(to_jsonb(s)::text,'UTF8')),'hex') FROM \"" +
            t +
            '" s',
        )
        .join(" UNION ALL "),
    )
      .split("\n")
      .sort();
  }
  const original = mode === "backup" ? snapshot(src) : [];
  const path = ".local/pre-release-" + (archive ?? stamp);
  function dpapi(operation, data) {
    const cmd =
      "Add-Type -AssemblyName System.Security;$inputData=[Convert]::FromBase64String([Console]::In.ReadToEnd());[Console]::Write([Convert]::ToBase64String([Security.Cryptography.ProtectedData]::" +
      operation +
      "($inputData,$null,[Security.Cryptography.DataProtectionScope]::CurrentUser)))";
    return Buffer.from(
      execFileSync(
        "powershell.exe",
        ["-NoProfile", "-NonInteractive", "-Command", cmd],
        { input: data.toString("base64"), stdio: "pipe" },
      ).toString(),
      "base64",
    );
  }
  let dump;
  if (mode === "backup") {
    dump = run("exec", id, "pg_dump", "-U", "postgres", "-Fc", src);
    const key = randomBytes(32),
      iv = randomBytes(12),
      c = createCipheriv("aes-256-gcm", key, iv);
    const body = Buffer.concat([c.update(dump), c.final()]);

    writeFileSync(path + ".dpapi", dpapi("Protect", key), {
      flag: "wx",
      mode: 0o600,
    });
    writeFileSync(path + ".backup", Buffer.concat([iv, c.getAuthTag(), body]), {
      flag: "wx",
      mode: 0o600,
    });
  }
  const bytes = readFileSync(path + ".backup");
  const d = createDecipheriv(
    "aes-256-gcm",
    dpapi("Unprotect", readFileSync(path + ".dpapi")),
    bytes.subarray(0, 12),
  );
  d.setAuthTag(bytes.subarray(12, 28));
  const copy = Buffer.concat([d.update(bytes.subarray(28)), d.final()]);

  if (dump) assert(copy.equals(dump));
  sql("postgres", "CREATE DATABASE " + target + " OWNER cb_migrate");
  try {
    sql("postgres", "REVOKE ALL ON DATABASE " + target + " FROM PUBLIC");
    execFileSync(
      "docker",
      [
        "exec",
        "-i",
        id,
        "pg_restore",
        "-U",
        "postgres",
        "--exit-on-error",
        "-d",
        target,
      ],
      { input: copy, stdio: "pipe" },
    );
    if (dump) assert.deepEqual(snapshot(target), original);
  } finally {
    sql("postgres", "ALTER DATABASE " + target + " ALLOW_CONNECTIONS false");
  }
  console.log(
    "PASS",
    mode,
    archive ?? stamp,
    target,
    dump
      ? "verified table contents"
      : "authenticated and restored in isolation",
  );
} catch {
  console.error(
    "Demo archive operation failed. Keep the source intact and check the local Windows profile, Docker and free space.",
  );
  process.exitCode = 1;
}
