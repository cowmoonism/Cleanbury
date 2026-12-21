// Synthetic, network-isolated, loopback-only workload. Print aggregate timings only.
import { performance } from "node:perf_hooks";
import { createHmac, randomUUID } from "node:crypto";
import { createRequire } from "node:module";
import { setTimeout as wait } from "node:timers/promises";
import { readFileSync } from "node:fs";
if (
  !readFileSync("/proc/net/dev", "utf8")
    .split("\n")
    .every((l) => !l.includes(":") || l.trim().startsWith("lo:"))
)
  throw Error("Require network isolation");
const { Client } = createRequire("/app/package.json")("pg");
let data = "";
for await (const line of process.stdin) data += line;
const { email, password, secret } = JSON.parse(
  Buffer.from(data.trim(), "base64"),
);
if (email !== "owner@example.invalid") throw Error("Synthetic owner only");
const sql = new Client({
  host: "127.0.0.1",
  port: 55432,
  user: "postgres",
  database: "cleanbury_domain_test",
});
await sql.connect();
const origin = "http://127.0.0.1:17848";
const limit = Number(process.argv[3] || 186);
const start = Date.now();
const elapsed = () => Math.floor((Date.now() - start) / 1000);
function code() {
  const bits = [...secret]
    .map((x) =>
      "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567"
        .indexOf(x)
        .toString(2)
        .padStart(5, "0"),
    )
    .join("");
  const t = Buffer.alloc(8);
  t.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30000)));
  const mac = createHmac(
    "sha1",
    Buffer.from(bits.match(/.{8}/g).map((x) => parseInt(x, 2))),
  )
    .update(t)
    .digest();
  return String(
    (mac.readUInt32BE(mac[19] & 15) & 2147483647) % 1000000,
  ).padStart(6, "0");
}
let failures = 0;
const banks = [new Map(), new Map()];
async function call(tag, path, body = null, actor = -1, headers = {}) {
  const h = { origin, ...headers };
  const jar = banks[actor];
  if (body) h["content-type"] = "application/json";
  if (jar) h.cookie = [...jar.values()].join("; ");
  const begin = performance.now();
  try {
    const r = await fetch(origin + path, {
      method: body ? "POST" : "GET",
      headers: h,
      body: body ? JSON.stringify(body) : undefined,
      redirect: "manual",
      signal: AbortSignal.timeout(15000),
    });
    if (jar)
      for (const c of r.headers.getSetCookie())
        jar.set(c.split("=")[0], c.split(";")[0]);
    const b = await r.text();
    console.log(
      JSON.stringify([
        elapsed(),
        tag,
        r.status,
        Math.round(performance.now() - begin),
        Buffer.byteLength(b),
      ]),
    );
    if (!r.ok) {
      failures++;
      return null;
    }
    return path.includes("/api/") ? JSON.parse(b) : true;
  } catch {
    failures++;
    console.log(
      JSON.stringify([
        elapsed(),
        tag,
        0,
        Math.round(performance.now() - begin),
        0,
      ]),
    );
    return null;
  }
}
async function login(a) {
  if (!(await call("login", "/api/staff/login", { email, password }, a)))
    return false;
  return !!(await call("mfa", "/api/staff/totp", { code: code() }, a));
}
const api = (action, body = {}, a = 0, area = "operations") =>
  call(action, "/api/crm", { area, action, ...body }, a);
const pages = [
  "/",
  "/services.html",
  "/air-duct-cleaning.html",
  "/dryer-vent-cleaning.html",
  "/assets/styles.css",
  "/assets/main.js",
  "/assets/cleanbury.webp",
  "/pricing.html",
];
const admin = ["dashboard", "day", "dispatch", "customers", "jobs", "leads"];
let seq = 0,
  users = 1;
async function intake() {
  const key = randomUUID();
  const result = await call(
    "intake",
    "/api/leads",
    {
      page: "index.html",
      company: "",
      consent: true,
      firstName: "Synthetic",
      lastName: "Sample",
      email: "rc" + key.slice(0, 12) + "@example.invalid",
      requestedCode: "dryer",
      city: "Glastonbury",
      state: "CT",
      zip: "06033",
    },
    -1,
    { "idempotency-key": key },
  );
  if (!result) return;
  const q = await sql.query(
    'SELECT l.id FROM "Lead" l JOIN "OutboxEvent" e ON e."leadId"=l.id WHERE l.reference=$1 AND e.type=\'lead.created\'',
    [result.reference],
  );
  if (q.rowCount !== 1) throw Error("Missing lead or outbox");
  return q.rows[0].id;
}
async function completeDay(id) {
  const get = async (action, b, area) => {
    const x = await api(action, b, 0, area);
    if (!x) throw Error(action);
    return x;
  };
  const {
    view: { fields: f },
  } = await get("detail", { id });
  await get("contact", {
    id,
    version: f.version,
    outcome: "Reached customer",
    note: "Synthetic",
    nextStep: "Book",
    requestKey: randomUUID(),
  });
  const d = await get("detail", { id });
  const team = d.crew.find((x) => x.self).id;
  const day = (
    await sql.query(
      "SELECT ((now() AT TIME ZONE 'America/New_York')::date+1)::text AS d",
    )
  ).rows[0].d;
  const x = d.catalog.find((c) => c.code === "dryer");
  const b = {
    id,
    firstName: "Synthetic",
    lastName: "Sample",
    email: f.email,
    phone: "",
    version: d.view.fields.version,
    street: "71 Sample Lane",
    city: "Glastonbury",
    state: "CT",
    zip: "06033",
    unit: "",
    sizeSqFt: "950",
    hvac: "1",
    kind: "Residential",
    dryer: "Standard",
    codes: "dryer",
    team,
    day,
    time: "12:00",
    duration: "45",
    before: "0",
    after: "0",
    confirmed: "yes",
    review: "yes",
    approvalMethod: "Phone",
    reviewed: "yes",
    total: "9900",
    quote: JSON.stringify([x.revision]),
    requestKey: randomUUID(),
  };
  const { jobId, visitId } = await get("book", b);
  if ((await get("book", b)).visitId !== visitId) throw Error("replay");
  // Advance just this synthetic fixture to a working day in the isolated copy.
  await sql.query(
    'UPDATE "Visit" SET start=start-interval \'1 day\',"end"="end"-interval \'1 day\' WHERE id=$1 AND "jobId"=$2',
    [visitId, jobId],
  );
  const dispatch = (a, b = {}) => get(a, { id: visitId, ...b }, "dispatch");
  const version = async () =>
    String((await dispatch("read")).visits[0].version);
  for (const status of ["ARRIVED", "IN_PROGRESS"])
    await dispatch("transition", { status, version: await version() });
  const forms = (await dispatch("read")).checklist;
  const report = {
    serviceDate: (
      await sql.query(
        "SELECT (now() AT TIME ZONE 'America/New_York')::date::text AS d",
      )
    ).rows[0].d,
    services: ["dryer"],
    notes: "Test work",
    problems: "",
    incomplete: "",
    suggestions: [],
    results: forms.flatMap((t) =>
      t.items.map(() => ({ result: "Done", comment: "", photo: "" })),
    ),
  };
  await dispatch("submitWork", {
    version: await version(),
    templates: JSON.stringify(forms.map((f) => f.version)),
    report: JSON.stringify(report),
  });
  await dispatch("approveMyWork", { version: await version(), confirm: "yes" });
  const job = await get("job", { id: jobId });
  await get("close", {
    id: jobId,
    status: "COMPLETED",
    version: String(job.revision),
    body: "",
    requestKey: randomUUID(),
  });
  const ok = await sql.query(
    'SELECT 1 FROM "Job" j JOIN "Visit" v ON v."jobId"=j.id WHERE j.id=$1 AND j.stage=\'COMPLETED\' AND v.stage=\'COMPLETED\' AND NOT EXISTS (SELECT 1 FROM "FinanceDoc" WHERE "jobId"=j.id)',
    [jobId],
  );
  if (ok.rowCount !== 1) throw Error("job verification");
  console.log(JSON.stringify({ closed: 1, at: Date.now() }));
}
const seed = async () =>
  (
    await sql.query(
      'SELECT id FROM "Lead" WHERE status=\'NEW\' ORDER BY "createdAt" DESC LIMIT 1',
    )
  ).rows[0].id;
await call("cold", "/");
if (!(await login(0))) throw Error("Local login failed");
let lead = await seed(),
  second = false;
const begin = performance.now();
let nextBurst = 8,
  nextWrite = 3,
  nextSample = 0;
while (performance.now() - begin < limit * 1000) {
  const i = seq++,
    a = i % users;
  if (!second && performance.now() - begin >= 32000) {
    second = true;
    if (await login(1)) users = 2;
  }
  const todos = [call("public", pages[i % pages.length])];
  if (i % 3 === 0)
    todos.push(
      call(
        "admin",
        "/admin/crm/" + admin[Math.floor(i / 3) % admin.length],
        null,
        a,
      ),
    );
  todos.push(
    [
      () => api("overview", {}, a),
      () => api("customers", { q: "Taylor" }, a),
      () => api("read", { mode: "day" }, a, "dispatch"),
      () => api("detail", { id: lead }, a),
      () => api("overview", { id: "mine" }, a),
      () => call("booking", "/admin/crm/booking/" + lead, null, a),
    ][i % 6](),
  );
  if (elapsed() >= nextBurst) {
    nextBurst += 120;
    for (let k = 0; k < 12; k++)
      todos.push(call("burst", pages[k % pages.length]));
  }
  if (elapsed() >= nextWrite) {
    nextWrite += 180;
    const id = await intake();
    if (id) {
      lead = id;
      if ((limit > 200 && elapsed() > 190) || limit === 40)
        try {
          await completeDay(id);
        } catch {
          failures++;
          console.log(
            JSON.stringify({ workflowError: true, second: elapsed() }),
          );
        }
    }
  }
  if (elapsed() >= nextSample) {
    nextSample += 15;
    const q = await sql.query(
      "select count(*)::int n from pg_stat_activity where datname=current_database() and usename like 'cb_%'",
    );
    console.log(
      JSON.stringify({
        at: Date.now(),
        sessions: q.rows[0].n,
        users,
        failures,
      }),
    );
  }
  await Promise.all(todos);
  await wait(
    Math.min(1250, Math.max(0, limit * 1000 - (performance.now() - begin))),
  );
}
for (let i = 0; i < users; i++)
  await call("logout", "/api/staff/logout", {}, i);
console.log(
  JSON.stringify({
    seconds: (performance.now() - begin) / 1e3,
    users,
    failures,
    iterations: seq,
  }),
);
await sql.end();
process.exitCode = failures ? 1 : 0;
