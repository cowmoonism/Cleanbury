import assert from "node:assert/strict";
import { chromium, request } from "@playwright/test";
import { randomBytes, createHash, createHmac } from "node:crypto";
import { spawn, execFileSync } from "node:child_process";
import { readFileSync, mkdirSync } from "node:fs";
import { once } from "node:events";
import { setTimeout as wait } from "node:timers/promises";
import pg from "pg";
assert.equal(process.env.GITHUB_ACTIONS, "true");
const origin = "http://127.0.0.1:17848";
const url = (user) =>
  "postgresql://" + user + "@127.0.0.1:55432/cleanbury_domain_test";
const fresh = () => randomBytes(48).toString("base64url");
const key = { version: 1, value: fresh() },
  password = fresh(),
  email = "owner@example.invalid";
const env = {
  ...process.env,
  APP_ENV: "test",
  AUTH_BASE_URL: origin,
  AUTH_KEYRING: JSON.stringify([key]),
  AUTH_REPLAY_KEY: fresh(),
  AUTH_DATABASE_URL: url("cb_auth"),
  OWNER_TEST_MAILBOX: email,
};
delete env.DATABASE_URL;
delete env.AUTH_TEST_DATABASE_URL;
const sql = new pg.Client({ connectionString: url("cb_migrate") });
await sql.connect();
const query = (s, args) => sql.query(s, args);
let server,
  log = "";
async function start() {
  server = spawn(
    process.execPath,
    [
      "node_modules/next/dist/bin/next",
      "start",
      "--hostname",
      "127.0.0.1",
      "--port",
      "17848",
    ],
    { env, stdio: ["ignore", "pipe", "pipe"] },
  );
  for (const stream of [server.stdout, server.stderr])
    stream.on("data", (b) => {
      log += b.toString();
    });
  for (let i = 0; i < 100; i++) {
    try {
      if ((await fetch(origin + "/api/health")).ok) return;
    } catch {
      /* starting */
    }
    await wait(100);
  }
  throw Error("Failed to start application");
}
async function stop() {
  if (server && server.exitCode === null && server.signalCode === null) {
    const stopped = once(server, "exit");
    server.kill();
    await stopped;
  }
}
function token(recipient, purpose = "invite") {
  const file = createHash("sha256")
    .update(recipient + "|" + purpose)
    .digest("hex");
  return new URL(
    JSON.parse(readFileSync(".local/mail/" + file + ".json", "utf8")).link,
  ).hash.slice(1);
}
function totp(secret, step = 0) {
  const bits = [...secret]
    .map((c) =>
      "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567"
        .indexOf(c)
        .toString(2)
        .padStart(5, "0"),
    )
    .join("");
  const bytes = Buffer.from(bits.match(/.{8}/g).map((x) => parseInt(x, 2)));
  const t = Buffer.alloc(8);
  t.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30000) + step));
  const mac = createHmac("sha1", bytes).update(t).digest();
  return String(
    (mac.readUInt32BE(mac[19] & 15) & 0x7fffffff) % 1000000,
  ).padStart(6, "0");
}
const client = () => request.newContext({ baseURL: origin });
async function post(c, action, data = {}, expected = 200, from = origin) {
  const res = await c.post(origin + "/api/staff/" + action, {
    data,
    headers: { origin: from },
  });
  assert.equal(
    res.status(),
    expected,
    "Unexpected status for " + action + " (" + res.status() + ")",
  );
  return res.json();
}
async function pageStatus(c, path, status) {
  const r = await c.get(origin + path, { maxRedirects: 0 });
  assert.equal(r.status(), status, path + " HTTP " + r.status());
  return r;
}
const browser = await chromium.launch();
try {
  for (const user of ["cb_runtime", "cb_auth"]) {
    const conn = new pg.Client({ connectionString: url(user) });
    await conn.connect();
    for (const statement of [
      "CREATE TABLE rogue(id int)",
      "CREATE ROLE rogue",
      "SET ROLE cb_migrate",
      'UPDATE "SecurityEvent" SET success=true',
      'DELETE FROM "SecurityEvent"',
      'SELECT * FROM "Customer"',
      user === "cb_auth" ? 'SELECT * FROM "Lead"' : 'SELECT * FROM "Session"',
    ])
      await assert.rejects(conn.query(statement), { code: "42501" });
    await conn.end();
  }
  console.log("PASS separate role denials");
  const bootstrap = () =>
    execFileSync(
      process.execPath,
      ["--conditions=react-server", "scripts/bootstrap.ts"],
      { env, stdio: "pipe" },
    );
  bootstrap();
  assert.throws(bootstrap);
  await start();
  const guest = await client();
  const login = await pageStatus(guest, "/admin/login", 200);
  assert.equal(login.headers()["referrer-policy"], "no-referrer");
  assert.match(
    login.headers()["content-security-policy"],
    /frame-ancestors 'none'/,
  );
  await pageStatus(guest, "/admin", 307);
  await pageStatus(guest, "/api/auth/sign-up/email", 404);
  await post(guest, "register", {}, 403);
  await post(
    guest,
    "login",
    { email, password },
    403,
    "https://foreign.invalid",
  );
  await post(guest, "invite", { email, password, role: "OWNER" }, 403);
  const invite = { email, token: token(email), name: "Demo Owner", password };
  await post(
    guest,
    "accept",
    { ...invite, email: "other@example.invalid" },
    403,
  );
  await post(guest, "accept", { ...invite, role: "OWNER" }, 403);
  const outcomes = await Promise.all(
    [1, 2].map(async () =>
      (
        await guest.post("/api/staff/accept", {
          data: invite,
          headers: { origin },
        })
      ).status(),
    ),
  );
  assert.deepEqual(outcomes.sort(), [200, 403]);
  await post(guest, "accept", invite, 403);
  await assert.rejects(
    query("UPDATE \"User\" SET enabled=false WHERE role='OWNER'"),
    { code: "23514" },
  );
  console.log(
    "PASS bootstrap, CSRF, disabled registration, single use and last Owner",
  );
  const stale = await client();
  await post(stale, "login", { email, password });
  await pageStatus(stale, "/admin", 307);
  await post(stale, "invite", { email, password, role: "OWNER" }, 403);
  const page = await browser.newPage({
    viewport: { width: 1440, height: 960 },
  });
  page.setDefaultTimeout(10000);
  mkdirSync("test-results", { recursive: true });
  await page.goto(origin + "/admin/login");
  await page.screenshot({ path: "test-results/staff-login.png" });
  await page.fill('[name="email"]', email);
  await page.fill('[name="password"]', password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await page.waitForURL("**/admin/mfa?enroll");
  await page.fill('[name="password"]', password);
  await page.getByRole("button", { name: "Set up authenticator" }).click();
  const secret = await page.locator("[data-key]").textContent();
  const backup = (await page.locator("pre").textContent()).split(/\s+/)[0];
  const otp = totp(secret);
  const owner = page.context().request;
  await post(owner, "totp", { code: "wrong" }, 403);
  await page.fill('[name="code"]', otp);
  await page.getByRole("button", { name: "Verify code" }).click();
  await page.waitForURL(origin + "/admin");
  await page.getByText("Your account", { exact: true }).waitFor();
  await page.screenshot({ path: "test-results/staff-dashboard.png" });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({
    path: "test-results/staff-mobile.png",
    fullPage: true,
  });
  assert.ok(
    await page.evaluate(
      () =>
        document.documentElement.scrollWidth <=
        document.documentElement.clientWidth,
    ),
  );
  const cookies = await page.context().cookies();
  assert.ok(
    cookies.some(
      (c) =>
        c.name.includes("session_token") && c.httpOnly && c.sameSite === "Lax",
    ),
  );
  await pageStatus(stale, "/admin", 307);
  await post(stale, "invite", { email, password, role: "OWNER" }, 403);
  const replay = await client();
  assert.ok((await post(replay, "login", { email, password })).challenge);
  await post(replay, "totp", { code: otp }, 403);
  await pageStatus(replay, "/admin", 307);
  console.log(
    "PASS protected browser dashboard, old session denial and cross-request TOTP rejection",
  );
  await pageStatus(owner, "/admin/settings/users", 200);
  await pageStatus(owner, "/admin/settings/security", 200);
  const issue = async (address, role) =>
    post(owner, "invite", { email: address, password, role });
  const techEmail = "tech@example.invalid";
  await issue(techEmail, "TECHNICIAN");
  const tech = await client();
  await post(tech, "accept", {
    email: techEmail,
    name: "Demo Technician",
    password,
    token: token(techEmail),
  });
  await post(tech, "login", { email: techEmail, password });
  const setup = await post(tech, "enroll", { password });
  await post(tech, "totp", { code: totp(setup.secret) });
  const techId = (
    await query('SELECT id FROM "User" WHERE email=$1', [techEmail])
  ).rows[0].id;
  await pageStatus(tech, "/admin", 200);
  await post(tech, "role", { password, id: techId, role: "OWNER" }, 403);
  await post(tech, "invite", { password, email, role: "OWNER" }, 403);
  const foreign = (
    await query(
      'SELECT id FROM "Session" WHERE "userId"<>$1 AND "verifiedAt" IS NOT NULL',
      [techId],
    )
  ).rows[0].id;
  await post(tech, "revoke", { id: foreign }, 403);
  await pageStatus(owner, "/admin", 200);
  await post(owner, "deactivate", { id: techId, password });
  await pageStatus(tech, "/admin", 307);
  await post(tech, "login", { email: techEmail, password }, 403);
  await post(owner, "activate", { id: techId, password });
  console.log("PASS object, role, activation and deactivation checks");
  await post(owner, "logout");
  await pageStatus(owner, "/admin", 307);
  await stop();
  env.AUTH_KEYRING = JSON.stringify([{ version: 2, value: fresh() }, key]);
  await start();
  const rotated = await client();
  assert.ok((await post(rotated, "login", { email, password })).challenge);
  await post(rotated, "backup", { code: backup });
  await pageStatus(rotated, "/admin", 200);
  console.log("PASS recovery after key rotation and restart");
  assert.ok(
    !log.includes(password) &&
      !log.includes(invite.token) &&
      !log.includes(secret) &&
      !log.includes(backup),
  );
} finally {
  await stop();
  await sql.end();
  await browser.close();
}
