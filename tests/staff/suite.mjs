import assert from "node:assert/strict";
import { chromium, request } from "@playwright/test";
import { AxeBuilder } from "@axe-core/playwright";
import { randomBytes, randomUUID, createHash, createHmac } from "node:crypto";
import { spawn, execFileSync } from "node:child_process";
import { readFileSync, mkdirSync } from "node:fs";
import { once } from "node:events";
import { setTimeout as wait } from "node:timers/promises";
import pg from "pg";
import { reservePeer } from "../../scripts/reserve-owner.ts";
import { deliverySuite } from "./delivery.mjs";
import { initializeWebsite } from "../../scripts/website.ts";
import { connect as websiteConnection } from "../../src/server/database.ts";
import { cms, cmsWebsite2 } from "./cms.mjs";
import { publicJourneys } from "./website.mjs";
import { scheduling } from "./scheduling.mjs";
import { operatorSuite } from "./operator.mjs";
import { crmSuite } from "./crm.mjs";
assert.equal(process.env.GITHUB_ACTIONS, "true");
const origin = "http://127.0.0.1:17848";
const url = (user) =>
  "postgresql://" +
  user +
  "@127.0.0.1:" +
  (process.env.CB_TEST_PORT === "15432" ? "15432" : "55432") +
  "/cleanbury_domain_test";
const fresh = () => randomBytes(48).toString("base64url");
const key = { version: 1, value: fresh() },
  password = fresh(),
  email = "owner@example.invalid";
const env = {
  ...process.env,
  APP_ENV: "test",
  CRM_RELEASE_PROFILE: "finance-test",
  AUTH_BASE_URL: origin,
  AUTH_KEYRING: JSON.stringify([key]),
  AUTH_REPLAY_KEY: fresh(),
  AUTH_DATABASE_URL: url("cb_auth"),
  CRM_DATABASE_URL: url("cb_crm"),
  CMS_DATABASE_URL: url("cb_cms"),
  OWNER_TEST_MAILBOX: email,
};
env.DATABASE_URL = url("cb_runtime");
env.INTAKE_KEY = fresh();
env.INTAKE_DESTINATION = "MOCK";
delete env.AUTH_TEST_DATABASE_URL;
delete env.WEBSITE_V2;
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
  const migration = websiteConnection(
    { ...env, MIGRATION_DATABASE_URL: url("cb_migrate") },
    "cb_migrate",
  );
  try {
    // The preceding recovery drill intentionally retires camera to test
    // catalog seeding and intake. Reproduce that state on standalone runs.
    await migration.service.update({
      where: { code: "camera" },
      data: { active: false },
    });
    await assert.rejects(
      initializeWebsite(migration),
      /Review catalog mapping/,
    );
    assert.equal(await migration.publishedSite.count(), 0);
    assert.equal(await migration.siteRevision.count(), 0);
    await migration.service.update({
      where: { code: "camera" },
      data: { active: true },
    });
    await migration.service.updateMany({
      where: { code: "demo-only" },
      data: { active: false },
    });
    assert.equal(await initializeWebsite(migration), true);
    assert.equal(await initializeWebsite(migration), false);
  } finally {
    await migration.$disconnect();
  }
  await start();
  const guest = await client();
  const login = await pageStatus(guest, "/admin/login", 200);
  assert.equal(login.headers()["referrer-policy"], "no-referrer");
  assert.match(
    login.headers()["content-security-policy"],
    /frame-ancestors 'none'/,
  );
  await pageStatus(guest, "/admin", 307);
  await post(guest, "activity", {}, 401);
  await pageStatus(guest, "/api/auth/sign-up/email", 404);
  await post(guest, "register", {}, 403);
  for (const route of [
    "sign-up/email",
    "sign-in/email",
    "two-factor/disable",
    "reset-password",
  ]) {
    const raw = await guest.post("/api/auth/" + route, {
      data: {},
      headers: { origin },
    });
    assert.equal(raw.status(), 404);
  }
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
  const ui = await browser.newContext({
    viewport: { width: 1440, height: 960 },
  });
  const page = await ui.newPage();
  async function accessibility() {
    const report = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
      .analyze();
    assert.deepEqual(
      report.violations.map((v) => v.id),
      [],
    );
    assert.equal(await page.locator('form:not([method="post"])').count(), 0);
  }
  page.setDefaultTimeout(10000);
  mkdirSync("test-results", { recursive: true });
  await page.goto(origin + "/admin/login");
  await accessibility();
  await page.screenshot({ path: "test-results/staff-login.png" });
  await page.fill('[name="email"]', email);
  await page.fill('[name="password"]', password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await page.waitForURL("**/admin/mfa?enroll");
  await page.fill('[name="password"]', password);
  const qr = page.getByRole("img", {
    name: "Cleanbury authenticator setup QR code",
  });
  assert.equal(await qr.count(), 0);
  const enrollment = page.waitForResponse(origin + "/api/staff/enroll");
  await page.getByRole("button", { name: "Set up authenticator" }).click();
  const response = await enrollment;
  assert.match(response.headers()["cache-control"], /no-store/);
  const { uri } = await response.json();
  const account = new URL(uri);
  assert.ok(account.protocol === "otpauth:" && account.hostname === "totp");
  assert.ok(decodeURIComponent(account.pathname) === "/Cleanbury:" + email);
  assert.ok(account.searchParams.get("issuer") === "Cleanbury");
  await qr.waitFor();
  assert.ok(
    await qr
      .locator("path")
      .last()
      .evaluate((path) => path.getTotalLength() > 0),
  );
  await accessibility();
  await page.setViewportSize({ width: 320, height: 640 });
  assert.ok(await page.locator("[data-key]").isHidden());
  await page.getByText("Enter the setup key manually").click();
  await page.locator("[data-key]").waitFor();
  const secret = await page.locator("[data-key]").textContent();
  assert.ok(secret && account.searchParams.get("secret") === secret);
  assert.ok(!log.includes(secret) && !page.url().includes(secret));
  assert.ok(
    await page.evaluate(
      () =>
        document.documentElement.scrollWidth <=
        document.documentElement.clientWidth,
    ),
  );
  await page.setViewportSize({ width: 1440, height: 960 });
  const backup = (await page.locator("pre").textContent()).split(/\s+/)[0];
  const otp = totp(secret);
  const owner = page.context().request;
  await post(owner, "totp", { code: "wrong" }, 403);
  await page.fill('[name="code"]', otp);
  await page.getByRole("button", { name: "Verify code" }).click();
  await page.waitForURL(origin + "/admin");
  assert.equal(await qr.count(), 0);
  await page.getByText("Your account", { exact: true }).waitFor();
  await accessibility();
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
  await query(
    `UPDATE "Session" SET "createdAt"=now()-interval '7 minutes',
    "seenAt"=now()-interval '6 minutes' WHERE "userId"=(SELECT id FROM "User" WHERE email=$1)`,
    [email],
  );
  assert.equal(
    new URL(
      (await pageStatus(owner, "/admin/login", 307)).headers().location,
      origin,
    ).pathname,
    "/admin",
  );
  await post(owner, "activity", {});
  await post(owner, "activity", {}, 403, "https://example.invalid");
  const issue = async (address, role) =>
    post(owner, "invite", { email: address, password, role });
  const techEmail = "tech@example.invalid";
  for (const action of ["expire", "cancel"]) {
    const address = action + "@example.invalid";
    await issue(address, "MANAGER");
    const id = (
      await query('SELECT id FROM "StaffInvite" WHERE email=$1', [address])
    ).rows[0].id;
    if (action === "cancel") await post(owner, "cancel", { id, password });
    else
      await query('UPDATE "StaffInvite" SET "expiresAt"=now() WHERE id=$1', [
        id,
      ]);
    await post(
      guest,
      "accept",
      { ...invite, email: address, token: token(address) },
      403,
    );
  }
  console.log("PASS invitation expiration and cancellation");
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
  await pageStatus(tech, "/admin/settings/users", 404);
  await post(tech, "factor-start", { password, code: "000000" }, 403);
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
  await stop();
  env.CRM_V2 = "enabled";
  await start();
  const emptyCalendar = await browser.newContext({
    storageState: await owner.storageState(),
    viewport: { width: 390, height: 844 },
  });
  try {
    assert.equal(
      (
        await query(
          "SELECT 1 FROM \"Job\" WHERE stage IN ('OPEN','IN_PROGRESS')",
        )
      ).rowCount,
      0,
    );
    const first = await emptyCalendar.newPage();
    await first.goto(origin + "/admin/crm/dispatch");
    await first
      .getByRole("button", { name: "+ Book Job", exact: true })
      .first()
      .click();
    const dialog = first.getByRole("dialog");
    const fresh = dialog.getByRole("button", {
      name: "New Booking",
      exact: true,
    });
    await fresh.waitFor();
    assert.equal(await fresh.getAttribute("aria-pressed"), "true");
    await dialog
      .getByRole("button", { name: "Existing Job", exact: true })
      .click();
    await dialog
      .getByText(/No open jobs available. Create a new booking/)
      .waitFor();
    if (process.env.CRM2_SHOTS)
      await first.screenshot({ path: "test-results/empty-calendar.png" });
    await dialog
      .getByRole("button", { name: "+ Create New Booking", exact: true })
      .click();
    assert.equal(await fresh.getAttribute("aria-pressed"), "true");
    console.log(
      "PASS Owner starts in New Booking and returns from a genuinely empty Existing Job list",
    );
  } finally {
    await emptyCalendar.close();
  }
  for (const c of [guest, tech])
    for (const action of [
      "overview",
      "detail",
      "book",
      "contact",
      "close",
      "revise",
      "perform",
      "callback",
      "reminders",
      "reminderTargets",
      "remind",
    ]) {
      const response = await c.post(origin + "/api/crm", {
        headers: { origin },
        data: { area: "operations", action },
      });
      assert.equal(response.status(), 403);
    }
  const foreignOrigin = await owner.post(origin + "/api/crm", {
    headers: { origin: "https://foreign.invalid" },
    data: { area: "operations", action: "overview" },
  });
  assert.equal(foreignOrigin.status(), 403);
  await stop();
  delete env.CRM_RELEASE_PROFILE;
  await start();
  await pageStatus(owner, "/admin/finance", 404);
  for (const area of ["finance", "items"]) {
    for (const action of [
      "list",
      "pdf",
      "mock",
      "processMock",
      "save",
      "issuePay",
    ]) {
      const denied = await owner.post(origin + "/api/crm", {
        headers: { origin },
        data: { area, action },
      });
      assert.equal(denied.status(), 403);
    }
  }
  await pageStatus(owner, "/admin/crm/dispatch", 200);
  const isolated = await browser.newContext({
    storageState: await owner.storageState(),
    viewport: { width: 390, height: 844 },
  });
  try {
    const p = await isolated.newPage();
    await p.goto(origin + "/admin/crm/dispatch");
    await p
      .getByRole("button", { name: "+ Book Job", exact: true })
      .first()
      .waitFor();
    assert.equal(await p.locator('a[href*="finance"]').count(), 0);
    if (process.env.CRM2_SHOTS)
      await p.screenshot({ path: "test-results/operations-only.png" });
  } finally {
    await isolated.close();
  }
  console.log(
    "PASS operations-only Owner calendar without finance navigation or endpoints",
  );
  await stop();
  env.CRM_RELEASE_PROFILE = "finance-test";
  delete env.CRM_V2;
  await start();
  console.log("PASS v2 guest, technician and origin isolation");
  await crmSuite({ origin, url, owner, guest, tech, query, page, pageStatus });
  await deliverySuite({
    origin,
    url,
    owner,
    guest,
    tech,
    query,
    page,
    pageStatus,
    browser,
  });
  await scheduling({
    password,
    restart: async () => {
      await stop();
      await start();
    },
    origin,
    url,
    owner,
    guest,
    tech,
    techId,
    query,
    page,
    browser,
    employee: async (role, suffix) => {
      const email = "plan-" + suffix + "@example.invalid";
      await issue(email, role);
      const c = await client();
      await post(c, "accept", {
        email,
        name: "Sample " + suffix,
        password,
        token: token(email),
      });
      await post(c, "login", { email, password });
      const factor = await post(c, "enroll", { password });
      await post(c, "totp", { code: totp(factor.secret) });
      return c;
    },
  });
  await cms({ owner, guest, tech, origin, page, browser, query, url });
  await stop();
  env.WEBSITE_V2 = "enabled";
  await start();
  await cmsWebsite2({ owner, guest, origin });
  await stop();
  delete env.WEBSITE_V2;
  await start();
  const fieldDenied = async (context) => {
    const res = await context.post(origin + "/api/crm", {
      headers: { origin },
      data: { area: "field", action: "board", mode: "home" },
    });
    assert.equal(res.status(), 403);
  };
  await post(owner, "deactivate", { id: techId, password });
  await fieldDenied(tech);
  await pageStatus(tech, "/admin", 307);
  await post(tech, "login", { email: techEmail, password }, 403);
  await post(owner, "activate", { id: techId, password });
  console.log("PASS object, role, activation and deactivation checks");
  const techLogin = async (code, credential = password) => {
    const c = await client();
    assert.ok(
      (await post(c, "login", { email: techEmail, password: credential }))
        .challenge,
    );
    await post(c, "backup", { code });
    await pageStatus(c, "/admin", 200);
    return c;
  };
  const second = await techLogin(setup.codes[0]);
  const ownId = (
    await query('SELECT id FROM "Session" WHERE "userId"=$1', [techId])
  ).rows[0].id;
  await post(second, "revoke", { id: ownId });
  await pageStatus(second, "/admin", 307);
  await fieldDenied(second);
  const third = await techLogin(setup.codes[1]);
  await post(third, "revoke-all", { password });
  await pageStatus(third, "/admin", 307);
  await fieldDenied(third);
  const fourth = await techLogin(setup.codes[2]);
  await post(owner, "role", { id: techId, password, role: "ADMINISTRATOR" });
  await pageStatus(fourth, "/admin", 307);
  const admin = await techLogin(setup.codes[3]);
  await pageStatus(admin, "/admin/settings/users", 200);
  const ownerId = (await query('SELECT id FROM "User" WHERE email=$1', [email]))
    .rows[0].id;
  await post(
    admin,
    "invite",
    { email: "new@example.invalid", password, role: "OWNER" },
    403,
  );
  await post(admin, "deactivate", { id: ownerId, password }, 403);
  await post(admin, "role", { id: techId, password, role: "OWNER" }, 403);
  await post(owner, "deactivate", { id: ownerId, password }, 403);
  await post(owner, "reset-factor", { id: techId, password });
  await pageStatus(admin, "/admin", 307);
  const locked = (
    await query('SELECT enabled,"twoFactorEnabled" FROM "User" WHERE id=$1', [
      techId,
    ])
  ).rows[0];
  assert.ok(!locked.enabled && !locked.twoFactorEnabled);
  await post(owner, "activate", { id: techId, password });
  // Simulate the next rate-limit window in the disposable test database.
  await query('UPDATE "Throttle" SET "expiresAt"=now()');
  const recovered = await client();
  await post(recovered, "login", { email: techEmail, password }, 403);
  await post(recovered, "recover", { email: techEmail });
  const replacement = fresh();
  await post(recovered, "reset", {
    token: token(techEmail, "reset-password"),
    password: replacement,
  });
  await post(recovered, "login", { email: techEmail, password: replacement });
  await pageStatus(recovered, "/admin/settings/users", 307);
  await fieldDenied(recovered);
  await post(recovered, "backup", { code: setup.codes[4] }, 403);
  await post(
    recovered,
    "invite",
    { email: "other@example.invalid", role: "MANAGER", password: replacement },
    403,
  );
  const renewed = await post(recovered, "enroll", { password: replacement });
  await post(recovered, "totp", { code: totp(renewed.secret) });
  await pageStatus(recovered, "/admin/settings/users", 200);
  console.log(
    "PASS previous password, codes and privileged access denied until recovery and fresh MFA",
  );
  console.log(
    "PASS individual/global revocation, administrator scope, role change and factor reset lock",
  );
  const member = "dispatcher@example.invalid";
  await issue(member, "DISPATCHER");
  const worker = await client();
  await post(worker, "accept", {
    email: member,
    name: "Demo Dispatcher",
    password,
    token: token(member),
  });
  await post(worker, "login", { email: member, password });
  const factor = await post(worker, "enroll", { password });
  await post(worker, "totp", { code: totp(factor.secret) });
  await pageStatus(worker, "/admin/crm/jobs", 404);
  const dispatch = async (area, action, data = {}) =>
    worker.post(origin + "/api/crm", {
      data: { area, action, ...data },
      headers: { origin },
    });
  const limited = await (await dispatch("dashboard", "read")).json();
  assert.equal(limited.metrics.length, 3);
  assert.ok(limited.history.every((h) => h.area !== "jobs"));
  assert.equal((await dispatch("jobs", "read")).status(), 403);
  const record = (
    await query("SELECT id FROM \"Lead\" WHERE status='CONVERTED' LIMIT 1")
  ).rows[0];
  const info = await (await dispatch("leads", "read", record)).json();
  assert.ok(!info.related.some((r) => r.area === "jobs"));
  assert.equal((await dispatch("leads", "createJob", record)).status(), 400);
  console.log(
    "PASS dispatcher scope, linked record filtering and direct job denial",
  );
  const changed = fresh();
  await post(worker, "password", { password, next: changed });
  await pageStatus(worker, "/admin", 307);
  const signIn = async (pwd, index) => {
    const c = await client();
    assert.ok(
      (await post(c, "login", { email: member, password: pwd })).challenge,
    );
    await post(c, "backup", { code: factor.codes[index] });
    await pageStatus(c, "/admin", 200);
    return c;
  };
  const memberId = (
    await query('SELECT id FROM "User" WHERE email=$1', [member])
  ).rows[0].id;
  const idle = await signIn(changed, 0);
  await query(
    `UPDATE "Session" SET "seenAt"=now()-interval '28 minutes' WHERE "userId"=$1`,
    [memberId],
  );
  await post(idle, "activity", {});
  assert.ok(
    (
      await query(
        `SELECT 1 FROM "Session" WHERE "userId"=$1 AND "seenAt" > now()-interval '1 minute'`,
        [memberId],
      )
    ).rowCount,
  );
  await query(
    `UPDATE "Session" SET "seenAt"=now()-interval '31 minutes' WHERE "userId"=$1`,
    [memberId],
  );
  await post(idle, "activity", {}, 401);
  await pageStatus(idle, "/admin", 307);
  const old = await signIn(changed, 1);
  await query(
    `UPDATE "Session" SET "createdAt"=now()-interval '9 hours' WHERE "userId"=$1`,
    [memberId],
  );
  await post(old, "activity", {}, 401);
  await pageStatus(old, "/admin", 307);
  const active = await signIn(changed, 2);
  const recovery = { email: member };
  await post(
    guest,
    "recover",
    { ...recovery, redirectTo: "https://foreign.invalid" },
    403,
  );
  const unknown = await post(guest, "recover", {
    email: "absent@example.invalid",
  });
  assert.deepEqual(await post(guest, "recover", recovery), unknown);
  const expired = token(member, "reset-password");
  await query('UPDATE "Verification" SET "expiresAt"=now() WHERE value=$1', [
    memberId,
  ]);
  await post(guest, "reset", { token: expired, password }, 403);
  await post(guest, "recover", recovery);
  const reset = token(member, "reset-password");
  await post(guest, "reset", { token: reset, password });
  await post(guest, "reset", { token: reset, password: changed }, 403);
  await pageStatus(active, "/admin", 307);
  await signIn(password, 3);
  await post(guest, "recover", recovery);
  await post(guest, "recover", recovery, 429);
  const cancel = await client();
  await post(cancel, "login", { email: member, password });
  const pending = await request.newContext({
    baseURL: origin,
    storageState: await cancel.storageState(),
  });
  await post(cancel, "logout");
  await post(pending, "backup", { code: factor.codes[4] }, 403);
  console.log(
    "PASS timeouts, password change, recovery, throttling, MFA retention and challenge cancellation",
  );
  await post(owner, "logout");
  await pageStatus(owner, "/admin", 307);
  await stop();
  env.AUTH_KEYRING = JSON.stringify([{ version: 2, value: fresh() }, key]);
  await start();
  const rotated = await client();
  assert.ok((await post(rotated, "login", { email, password })).challenge);
  await post(rotated, "backup", { code: backup });
  await pageStatus(rotated, "/admin", 200);
  const retry = await client();
  await post(retry, "login", { email, password });
  await post(retry, "backup", { code: backup }, 403);
  const events = (await query('SELECT * FROM "SecurityEvent"')).rows;
  for (const action of [
    "bootstrap",
    "accept",
    "invite",
    "login",
    "logout",
    "enroll",
    "totp",
    "backup",
    "password",
    "recover",
    "reset",
    "role",
    "activate",
    "deactivate",
    "reset-factor",
    "revoke",
    "revoke-all",
    "cancel",
    "expired",
  ])
    assert.ok(
      events.some((e) => e.action === action && e.success && e.correlationId),
      action,
    );
  assert.ok(events.some((e) => !e.success && e.action === "login"));
  for (const sensitive of [
    reset,
    expired,
    changed,
    password,
    invite.token,
    secret,
    backup,
    email,
  ]) {
    assert.ok(
      !JSON.stringify(events).includes(sensitive) && !log.includes(sensitive),
    );
  }
  console.log(
    "PASS persistent audit, log redaction and recovery-code single use",
  );
  console.log("PASS recovery after key rotation and restart");
  await stop();
  env.OWNER_OPERATOR = "enabled";
  delete env.CRM_RELEASE_PROFILE;
  env.TEST_OWNER_SCOPE = "yes";
  await query(readFileSync("prisma/launch-access.sql", "utf8"));
  await start();
  const bookingPath =
    "/admin/crm/booking/" +
    (await query('SELECT id FROM "Lead" LIMIT 1')).rows[0].id;
  for (const path of [bookingPath, "/admin/crm/day"])
    await pageStatus(rotated, path, 404);
  for (const action of ["overview", "revise", "perform", "callback"]) {
    const response = await rotated.post(origin + "/api/crm", {
      headers: { origin },
      data: { area: "operations", action },
    });
    assert.equal(response.status(), 403);
  }
  const testUI = await browser.newContext({
    storageState: await rotated.storageState(),
  });
  const testPage = await testUI.newPage();
  testPage.setDefaultTimeout(12000);
  await operatorSuite({
    origin,
    owner: rotated,
    query,
    page: testPage,
    restart: async () => {
      await stop();
      await start();
    },
  });
  await stop();
  env.CRM_V2 = "enabled";
  await start();
  await pageStatus(rotated, "/admin/crm/day", 404);
  const scoped = async (area, action, status, body = {}) => {
    const response = await rotated.post(origin + "/api/crm", {
      headers: { origin },
      data: { area, action, ...body },
    });
    assert.equal(response.status(), status, area + "/" + action);
    return response.json();
  };
  await scoped("operations", "overview", 403);
  await stop();
  await query(readFileSync("prisma/owner-compat-access.sql", "utf8"));
  await query(readFileSync("prisma/owner-desk-access.sql", "utf8"));
  await query(readFileSync("prisma/website-attribution-access.sql", "utf8"));
  env.OWNER_DESK_SCOPE = "manual";
  env.WEBSITE_V2 = "enabled";
  await start();
  for (const path of [bookingPath, "/admin/crm/day", "/admin/crm/dashboard"])
    await pageStatus(rotated, path, 200);
  await testPage.goto(origin + "/admin/crm/day");
  await testPage.locator("#crm2 h1").first().waitFor();
  for (const path of [
    "/admin/field",
    "/admin/finance",
    "/admin/settings/users",
    "/admin/crm/website",
  ]) {
    await pageStatus(rotated, path, 404);
    assert.equal(await testPage.locator('a[href="' + path + '"]').count(), 0);
  }
  await scoped("operations", "overview", 200);
  const { id: manualLead } = await scoped("leads", "create", 200, {
    firstName: "Manual",
    requestedCode: "dryer",
    requestKey: randomUUID(),
    email: "manual@example.invalid",
  });
  const manualDetail = await scoped("operations", "detail", 200, {
    id: manualLead,
  });
  await scoped("operations", "contact", 200, {
    id: manualLead,
    version: manualDetail.view.fields.version,
    requestKey: randomUUID(),
    outcome: "No answer",
    note: "Synthetic",
    nextStep: "Call back",
    day: new Date(Date.now() + 172800000).toISOString().slice(0, 10),
    time: "09:30",
  });
  const manualQueue = await scoped("operations", "overview", 200);
  assert.ok(
    manualQueue.calls.some(
      (c) => c.id === manualLead && c.text.includes("09:30 ET"),
    ),
  );
  assert.deepEqual(
    (
      await query(
        `SELECT state::text,attempts FROM "OutboxEvent" WHERE "leadId"=$1 AND type='lead.followup'`,
        [manualLead],
      )
    ).rows,
    [{ state: "PENDING", attempts: 0 }],
  );
  await scoped("field", "board", 403);
  await scoped("finance", "detail", 403);
  const configuration = await (await guest.get(origin + "/api/leads")).json();
  assert.ok(configuration.services.some((s) => s.code === "other"));
  assert.ok(!configuration.services.some((s) => s.code === "sanitize"));
  assert.ok(configuration.challenge);
  const denied = (proof, requestedCode = "sanitize") =>
    guest.post(origin + "/api/leads", {
      headers: {
        origin,
        "idempotency-key": randomUUID(),
        "sec-fetch-site": "same-origin",
        ...(proof ? { "x-request-proof": proof } : {}),
      },
      data: {
        firstName: "Synthetic",
        email: "blocked@example.invalid",
        zip: "06033",
        company: "",
        consent: true,
        requestedCode,
        page: "index.html",
      },
    });
  assert.equal((await denied()).status(), 403);
  assert.equal((await denied("invalid")).status(), 403);
  await wait(1600);
  assert.equal((await denied(configuration.challenge)).status(), 400);
  assert.equal(
    (await denied(configuration.challenge, " sanitize ")).status(),
    400,
  );
  const journeys = await publicJourneys({
    browser,
    origin,
    query,
    scoped,
    url,
  });
  await stop();
  delete env.WEBSITE_V2;
  await start();
  assert.match(await (await pageStatus(guest, "/", 200)).text(), /quoteform/);
  await journeys.verifyRollback();
  console.log(
    "PASS Website 2.0 rollback preserves submissions, CRM 2.0 and MOCK delivery history",
  );
  await stop();
  delete env.CRM_V2;
  await start();
  await pageStatus(rotated, "/admin/crm/dashboard", 200);
  await pageStatus(rotated, bookingPath, 404);
  await scoped("operations", "overview", 403);
  await stop();
  console.log(
    "PASS restricted Owner desk off, incomplete, manual and disabled again",
  );
  delete env.OWNER_DESK_SCOPE;
  delete env.TEST_OWNER_SCOPE;
  env.CRM_RELEASE_PROFILE = "finance-test";
  env.CRM_V2 = "enabled";
  env.WEBSITE_V2 = "enabled";
  for (const file of ["crm", "notification", "cms"])
    await query(readFileSync("prisma/" + file + "-access.sql", "utf8"));
  await start();
  const { operationsSuite } = await import("./operations.mjs");
  await operationsSuite({
    password,
    bundle: journeys.bundle,
    origin,
    owner: rotated,
    page: testPage,
    query,
    pid: server.pid,
  });
  // Reuse the exact hosted allowlist with the synthetic Owner and constrained grants.
  await stop();
  env.TEST_OWNER_SCOPE = "yes";
  env.OWNER_DESK_SCOPE = "manual";
  env.CRM_RELEASE_PROFILE = "operations";
  env.OWNER_EMAIL = email;
  env.CO_OWNER_EMAIL = "peer@example.invalid";
  for (const script of [
    "launch",
    "owner-compat",
    "owner-desk",
    "website-attribution",
    "hosted-operations",
    "operations",
  ])
    await query(readFileSync("prisma/" + script + "-access.sql", "utf8"));
  await start();
  for (const area of ["finance", "items"])
    for (const action of [
      "list",
      "detail",
      "compose",
      "issue",
      "issuePay",
      "pay",
      "pdf",
      "refund",
      "mock",
      "processMock",
      "save",
      "options",
      "correct",
      "void",
      "reverse",
    ])
      await scoped(area, action, 403);
  for (const path of [
    "/admin/field",
    "/admin/finance",
    "/admin/settings/users",
    "/admin/crm/website",
  ])
    await pageStatus(rotated, path, 404);
  for (const area of [
    "customers",
    "properties",
    "leads",
    "jobs",
    "dashboard",
    "notifications",
    "catalog",
    "dispatch",
  ]) {
    const response = await scoped(area, "read", 200);
    assert.doesNotMatch(
      JSON.stringify(response),
      /"(finance|invoices|outstanding|balance|payments|receipt|taxId)":/i,
    );
  }
  await scoped("operations", "overview", 200);
  console.log(
    "PASS hosted Owner Operations scoped access with 30 financial denials and no billing projection",
  );
  await (
    await import("./direct-booking.mjs")
  ).directBooking({ origin, owner: rotated, page: testPage, query });
  const peer = await client();
  const peerEmail = env.CO_OWNER_EMAIL;
  const tokenPeer = fresh();
  const peerPassword = fresh();
  const peerInvite = {
    email: peerEmail,
    name: "Synthetic Peer",
    token: tokenPeer,
    password: peerPassword,
  };
  await post(
    rotated,
    "invite",
    { email: peerEmail, password, role: "OWNER" },
    403,
  );
  await query("BEGIN");
  await query("SELECT pg_advisory_xact_lock(16324057)");
  await query(
    'UPDATE "StaffInvite" SET "closedAt"=now() WHERE "closedAt" IS NULL AND "expiresAt"<=now()',
  );
  await reservePeer(
    sql,
    [email, peerEmail],
    createHash("sha256").update(tokenPeer).digest("hex"),
  );
  await query("COMMIT");
  await post(
    peer,
    "accept",
    { ...peerInvite, email: "third@example.invalid" },
    403,
  );
  await post(peer, "accept", { ...peerInvite, email }, 403);
  await post(peer, "accept", peerInvite);
  await post(peer, "accept", peerInvite, 403);
  await post(peer, "login", { email: peerEmail, password: peerPassword });
  await post(peer, "activity", {}, 401);
  await pageStatus(peer, "/admin/crm/dashboard", 307);
  const ownFactor = await post(peer, "enroll", { password: peerPassword });
  assert.ok(ownFactor.secret && ownFactor.secret !== secret);
  const enrolledCode = totp(ownFactor.secret);
  await post(peer, "totp", { code: enrolledCode });
  const editing = await browser.newPage({
    storageState: await peer.storageState(),
  });
  await editing.clock.install();
  await editing.goto(origin + "/admin/settings/security");
  await editing.getByText("Synthetic Peer", { exact: false }).first().waitFor();
  await editing.waitForLoadState("networkidle");
  let touches = 0;
  editing.on("request", (r) => {
    if (r.url().endsWith("/api/staff/activity")) touches++;
  });
  await editing.clock.fastForward(7 * 60000);
  assert.equal(touches, 0);
  const liveTouch = editing.waitForResponse(
    (r) => r.url().endsWith("/api/staff/activity"),
    { timeout: 8000 },
  );
  await editing.keyboard.press("Tab");
  assert.equal((await liveTouch).status(), 200);
  await editing.keyboard.press("Tab");
  assert.equal(touches, 1);
  await editing.close();
  for (const user of [rotated, peer]) {
    await pageStatus(user, "/admin/crm/dashboard", 200);
    await pageStatus(user, "/admin/settings/users", 404);
    await pageStatus(user, "/admin/finance", 404);
    assert.match(
      await (await pageStatus(user, "/admin/settings/security", 200)).text(),
      /Synthetic Peer/,
    );
    assert.equal(
      (
        await user.post(origin + "/api/crm", {
          headers: { origin },
          data: { area: "operations", action: "overview" },
        })
      ).status(),
      200,
    );
  }
  await (
    await import("./replace-factor.mjs")
  ).exerciseRotation({
    origin,
    browser,
    client,
    post,
    pageStatus,
    query,
    fresh,
    totp,
    peer,
    other: rotated,
    email: peerEmail,
    password: peerPassword,
    factor: ownFactor,
    enrolledCode,
    replay: env.AUTH_REPLAY_KEY,
    logs: () => log,
  });
  await pageStatus(peer, "/admin", 307);
  await pageStatus(rotated, "/admin", 200);
  assert.ok(
    !log.includes(tokenPeer) &&
      !log.includes(peerPassword) &&
      !log.includes(ownFactor.secret),
  );
  await peer.dispose();
  console.log(
    "PASS two scoped Owners, distinct MFA, independent revocation and no hosted directory or finance",
  );
  await stop();
  env.CRM_RELEASE_PROFILE = "recovery";
  await query(readFileSync("prisma/recovery-access.sql", "utf8"));
  await start();
  await scoped("customers", "read", 200);
  await post(rotated, "factor-start", { password, code: "000000" }, 403);
  await scoped("operations", "overview", 200);
  for (const [area, action] of [
    ["operations", "direct"],
    ["operations", "contact"],
    ["timeline", "add"],
    ["leads", "edit"],
    ["dispatch", "book"],
    ["notifications", "retry"],
  ])
    await scoped(area, action, 403);
  console.log(
    "PASS recovery CRM read with write denials at route and database",
  );
  await testUI.close();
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
