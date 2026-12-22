import { execFile } from "node:child_process";
import { readFile } from "node:fs/promises";
import { performance } from "node:perf_hooks";
import { setTimeout as wait } from "node:timers/promises";
import { promisify } from "node:util";
import pg from "pg";

const run = promisify(execFile);
const origin = "http://127.0.0.1:17848";
const port = process.env.CB_TEST_PORT === "15432" ? 15432 : 55432;
const database = "cleanbury_domain_test";
const options = { timeout: 4000, windowsHide: true, maxBuffer: 16384 };
const round = (x) => Math.round(x * 100) / 100;

async function webMemory(pid) {
  if (!Number.isSafeInteger(pid) || pid <= 0) return null;
  if (process.platform === "linux") {
    const status = await readFile(`/proc/${pid}/status`, "utf8");
    return Number(status.match(/^VmRSS:\s+(\d+) kB/m)?.[1]) / 1024;
  }
  if (process.platform !== "win32") return null;
  const { stdout } = await run(
    "powershell.exe",
    [
      "-NoProfile",
      "-NonInteractive",
      "-Command",
      `(Get-Process -Id ${pid} -ErrorAction Stop).WorkingSet64`,
    ],
    options,
  );
  return Number.parseInt(stdout, 10) / 1048576;
}

async function docker(...args) {
  const socket =
    process.platform === "win32"
      ? "npipe:////./pipe/docker_engine"
      : "unix:///var/run/docker.sock";
  const { stdout } = await run("docker", ["--host", socket, ...args], options);
  return stdout.trim();
}

async function localPostgres() {
  const id = process.env.POSTGRES_CONTAINER;
  if (!id || !/^[a-f0-9]{12,64}$/.test(id)) return null;
  const ports = await docker("port", id, "5432/tcp");
  return ports.split(/\r?\n/).includes("127.0.0.1:" + port) ? id : null;
}

async function postgresUsage(id) {
  if (!id) return null;
  const stats = await docker(
    "stats",
    "--no-stream",
    "--format",
    "{{.CPUPerc}} {{.MemUsage}}",
    id,
  );
  const match = stats.match(/^([\d.]+)%\s+([\d.]+)\s*(B|KiB|MiB|GiB)\s*\//);
  if (!match) return null;
  const scale = { B: 1 / 1048576, KiB: 1 / 1024, MiB: 1, GiB: 1024 };
  return { cpu: Number(match[1]), memory: Number(match[2]) * scale[match[3]] };
}

function summary(values) {
  const samples = values.filter(Number.isFinite);
  if (!samples.length) return null;
  return {
    samples: samples.length,
    mean: round(samples.reduce((a, b) => a + b, 0) / samples.length),
    peak: round(Math.max(...samples)),
  };
}

async function overview(owner) {
  let response;
  try {
    response = await owner.post(origin + "/api/crm", {
      headers: { origin },
      data: { area: "operations", action: "overview" },
      maxRedirects: 0,
      timeout: 5000,
    });
    if (response.status() !== 200) return false;
    const body = await response.json();
    return (
      body !== null &&
      typeof body === "object" &&
      !Array.isArray(body) &&
      Object.keys(body).length > 0 &&
      !("error" in body)
    );
  } catch {
    return false;
  } finally {
    await response?.dispose().catch(() => {});
  }
}

async function profile(owner, webPid, db, container, clients) {
  const times = [];
  const samples = [];
  let errors = 0;
  let active = true;
  const start = performance.now();
  async function monitor() {
    while (active) {
      const [rss, postgres, sessions] = await Promise.all([
        webMemory(webPid).catch(() => null),
        postgresUsage(container).catch(() => null),
        db
          .query(
            `SELECT count(*)::int AS connections FROM pg_stat_activity
             WHERE datname = current_database() AND pid <> pg_backend_pid()`,
          )
          .then((result) => result.rows[0].connections)
          .catch(() => null),
      ]);
      samples.push({ rss, postgres, sessions });
      if (active) await wait(300);
    }
  }
  // Parallel clients share one synthetic MFA session. Each waits for its own
  // response before starting the next request. Do not count pacing as latency.
  async function client() {
    for (let i = 0; i < 25; i++) {
      if (i) await wait(200);
      const before = performance.now();
      if (await overview(owner)) times.push(performance.now() - before);
      else errors++;
    }
  }
  const monitoring = monitor();
  await Promise.all(Array.from({ length: clients }, client));
  active = false;
  const duration = performance.now() - start;
  await monitoring;
  times.sort((a, b) => a - b);
  const percentile = (p) =>
    times.length ? round(times[Math.ceil(times.length * p) - 1]) : null;
  return {
    clients,
    attempts: times.length + errors,
    errors,
    durationMs: round(duration),
    successesPerSecond: round((1000 * times.length) / duration),
    successLatencyMs: {
      p50: percentile(0.5),
      p95: percentile(0.95),
      p99: percentile(0.99),
    },
    webRssMiB: summary(samples.map((x) => x.rss)),
    postgresCpuPercent: summary(samples.map((x) => x.postgres?.cpu)),
    postgresMemoryMiB: summary(samples.map((x) => x.postgres?.memory)),
    databaseSessions: summary(samples.map((x) => x.sessions)),
  };
}

// Called only by the local staff harness after MFA. No standalone login,
// environment-supplied URLs, response bodies in logs or remote Docker contexts.
export async function probeOperations(owner, webPid) {
  if (
    process.env.GITHUB_ACTIONS !== "true" ||
    (process.env.APP_ENV && process.env.APP_ENV !== "test") ||
    process.env.RENDER === "true"
  )
    throw Error("Operations probe requires the synthetic staff test harness.");
  const db = new pg.Client({
    host: "127.0.0.1",
    port,
    user: "cb_crm",
    database,
    options: "-c default_transaction_read_only=on",
    connectionTimeoutMillis: 3000,
    query_timeout: 3000,
  });
  try {
    await db.connect();
    const check = await db.query(
      "SELECT current_database() AS name, current_setting('transaction_read_only') AS mode",
    );
    if (check.rows[0].name !== database || check.rows[0].mode !== "on")
      throw Error();
    const container = await localPostgres().catch(() => null);
    const results = [];
    for (const clients of [1, 4]) {
      const result = await profile(owner, webPid, db, container, clients);
      console.log("Operations probe", JSON.stringify(result));
      results.push(result);
    }
    return results;
  } catch {
    throw Error("Local operations probe failed to complete.");
  } finally {
    await db.end().catch(() => {});
  }
}
