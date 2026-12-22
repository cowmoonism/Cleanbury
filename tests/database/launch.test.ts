import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import {
  appOrigins,
  intakeMode,
  launch,
  ownerOnly,
  liveAreas,
  deskEnabled,
  portalAllowed,
  challenge,
  validChallenge,
  serviceFilter,
  staffActions,
} from "../../src/server/launch.ts";
import {
  financeEnabled,
  operationsProfile,
  recoveryOnly,
  expandedDesk,
  restrictedCRM,
  recoveryRead,
} from "../../src/server/release.ts";
import { production } from "../../src/server/origins.ts";
import { telegram } from "../../src/server/delivery.ts";
import { requestBudget } from "../../src/server/request-budget.ts";
import { databaseUrl } from "../../prisma/settings.ts";
import { ownerAddresses, ownerScope } from "../../src/server/staff/owners.ts";
test("a second Owner is explicit, distinct and never enables staff administration", () => {
  const single = {
    ...env,
    OWNER_CRM: "enabled",
    OWNER_EMAIL: "one@example.org",
  };
  assert.ok(ownerScope(single));
  for (const bad of [
    "",
    single.OWNER_EMAIL,
    "two@example.invalid",
    "two@example.org,three@example.org",
    "not-an-address",
  ]) {
    const options = { ...single, CO_OWNER_EMAIL: bad };
    assert.deepEqual(ownerAddresses(options), [single.OWNER_EMAIL]);
    assert.ok(ownerOnly(options));
  }
  const both = { ...single, CO_OWNER_EMAIL: "two@example.org" };
  assert.deepEqual(ownerAddresses(both), [
    single.OWNER_EMAIL,
    both.CO_OWNER_EMAIL,
  ]);
  assert.throws(() => ownerOnly({ ...both, OWNER_EMAIL: "" }));
  assert.ok(!portalAllowed("settings/users", true));
  for (const action of ["invite", "deactivate", "reset-factor", "role"])
    assert.ok(!staffActions.includes(action));
});
const host = "https://cleanbury-live-bench.onrender.com";
const env = {
  APP_ENV: "production",
  RENDER: "true",
  RENDER_EXTERNAL_URL: host,
  LAUNCH_MODE: "verify",
  WEBSITE_BASE_URL: host,
  AUTH_BASE_URL: host,
  CRM_BASE_URL: host,
  PUBLIC_CONTENT_APPROVED: "yes",
};
const key = () => randomBytes(32).toString("base64url");
test("pre-database limits isolate routes, cap bursts and refill gradually", () => {
  let clock = 0;
  const check = requestBudget(() => clock);
  for (const [route, burst, bytes] of [
    ["services", 24, 0],
    ["intake", 12, 16384],
    ["staff", 12, 4096],
    ["crm", 24, 131072],
  ] as const) {
    assert.equal(
      check(route, new Headers({ "content-length": String(bytes + 1) }))
        ?.status,
      413,
    );
    assert.equal(
      check(route, new Headers({ "content-length": "invalid" }))?.status,
      413,
    );
    for (let i = 2; i < burst; i++) {
      assert.equal(
        check(
          route,
          new Headers({
            "content-length": String(bytes),
            "x-forwarded-for": String(i),
          }),
        ),
        undefined,
      );
    }
    const busy = check(route, new Headers());
    assert.equal(busy?.status, 429);
    assert.equal(busy?.headers.get("retry-after"), "1");
    assert.equal(busy?.headers.get("cache-control"), "no-store");
  }
  clock = 500;
  assert.equal(check("staff", new Headers())?.status, 429);
  assert.equal(check("intake", new Headers()), undefined);
  assert.equal(check("intake", new Headers())?.status, 429);
  clock = 1000;
  assert.equal(check("staff", new Headers()), undefined);
  clock = -1;
  assert.equal(check("staff", new Headers())?.status, 429);
  clock = 3600000;
  for (let i = 0; i < 12; i++)
    assert.equal(check("staff", new Headers()), undefined);
  assert.equal(check("staff", new Headers())?.status, 429);
});
test("only a private probe can test intake before opening either origin", () => {
  const proof = randomBytes(32).toString("hex");
  const digest = createHash("sha256").update(proof).digest("hex");
  for (const mode of ["verify", "public"]) {
    const config = {
      ...env,
      LAUNCH_MODE: mode,
      INTAKE_ENABLED: "probe-" + digest,
    };
    for (const invalid of [null, "", digest, proof + "0", "a".repeat(64)])
      assert.equal(intakeMode(config, invalid), "closed");
    assert.equal(intakeMode(config, proof), "synthetic");
    assert.equal(
      intakeMode({ ...config, INTAKE_ENABLED: "false" }, proof),
      "closed",
    );
    assert.equal(
      intakeMode({ ...config, INTAKE_ENABLED: "true" }, null),
      mode === "verify" ? "synthetic" : "public",
    );
  }
});
test("only the configured live origin, only explicitly enabled owner routes", () => {
  assert.equal(launch({ ...env, INDEX_PUBLIC: "yes" }).index, false);
  const domain = "https://cleanburycleaning.com";
  assert.equal(
    launch({
      ...env,
      LAUNCH_MODE: "public",
      WEBSITE_BASE_URL: domain,
      AUTH_BASE_URL: domain,
      CRM_BASE_URL: domain,
      INDEX_PUBLIC: "yes",
    }).index,
    true,
  );
  for (const patch of [
    { APP_ENV: "staging" },
    { AUTH_BASE_URL: domain },
    { PUBLIC_CONTENT_APPROVED: "" },
    { LAUNCH_MODE: "public" },
    { RENDER_EXTERNAL_URL: "https://cleanbury-preview.onrender.com" },
    { RENDER_EXTERNAL_URL: host + ".invalid" },
    { TELEGRAM_BOT_TOKEN: key() },
    { MIGRATION_DATABASE_URL: key() },
    { CI: "1" },
    { MOCK_RESULT: "success" },
  ])
    assert.throws(() => appOrigins({ ...env, ...patch }));
  assert.throws(() => ownerOnly(env));
  assert.equal(
    ownerOnly({
      ...env,
      OWNER_CRM: "enabled",
      OWNER_EMAIL: "owner@example.org",
    }),
    true,
  );
  for (const path of [
    "crm/finance",
    "field",
    "crm/website",
    "settings/users",
    "crm/jobs/../../field",
  ])
    assert.equal(portalAllowed(path), false);
  assert.ok(portalAllowed("crm/leads/" + randomUUID()));
  for (const area of ["field", "finance", "website"])
    assert.ok(!liveAreas.includes(area));
  for (const action of ["invite", "reset", "register"])
    assert.ok(!staffActions.includes(action));
  assert.deepEqual(serviceFilter(env), {
    active: true,
    code: { notIn: ["sanitize"] },
  });
  assert.deepEqual(serviceFilter({ APP_ENV: "development" }), { active: true });
});
test("signed intake proof bounds and role-scoped private DB configuration", () => {
  const secret = key(),
    now = Date.now(),
    proof = challenge(secret, now);
  assert.ok(validChallenge(proof, secret, now + 1500));
  for (const age of [-1, 0, 1499, 3600001])
    assert.ok(!validChallenge(proof, secret, now + age));
  assert.ok(!validChallenge(proof, key(), now + 2000));
  const server = "dpg-cleanburybenchmark01-a";
  const pg = {
    ...env,
    PG_PRIVATE_HOST: server,
    DATABASE_URL:
      "postgresql://cb_runtime:" +
      key() +
      "@" +
      server +
      "/cleanbury_production?sslmode=require&uselibpqcompat=true",
  };
  assert.ok(databaseUrl(pg));
  assert.throws(() => databaseUrl(pg, "cb_auth"));
  for (const url of [
    pg.DATABASE_URL.split("?")[0],
    pg.DATABASE_URL.replace(server, server + ".invalid"),
    pg.DATABASE_URL.replace("cb_runtime", "cb_migrate"),
    pg.DATABASE_URL.replace("cleanbury_production", "cleanbury_dev"),
  ])
    assert.throws(() => databaseUrl({ ...pg, DATABASE_URL: url }));
});
test("live worker isolates transport, excludes free text and respects Telegram retry_after", async () => {
  const config = {
    APP_ENV: "production",
    RENDER: "true",
    INTAKE_DESTINATION: "LIVE",
    TELEGRAM_NOTIFICATIONS_ENABLED: "true",
    TELEGRAM_BOT_TOKEN: "111111:" + key(),
    TELEGRAM_LEADS_CHAT_ID: "-10012345678",
    CRM_BASE_URL: host,
  };
  for (const patch of [
    { CI: "true" },
    { MOCK_RESULT: "success" },
    { APP_ENV: "test" },
    { DATABASE_URL: key() },
    { CRM_BASE_URL: "https://cleanbury-preview.onrender.com" },
  ])
    assert.throws(() => telegram({ ...config, ...patch }));
  const lead = randomUUID();
  let sent = "";
  const deliver = telegram(config, async (_url, init) => {
    sent = String(init?.body);
    return Response.json(
      { ok: false, error_code: 429, parameters: { retry_after: 123 } },
      { status: 429 },
    );
  });
  const claim = {
    lead,
    event: randomUUID(),
    ref: "CB-1111111111111111",
    token: key(),
    attempt: 1,
    service: "Air Duct Cleaning",
    city: "Synthetic Name",
    region: "CT",
    submitted: new Date(),
    source: "website",
    status: "NEW",
  };
  const result = await deliver(claim);
  assert.deepEqual(result, { code: "RATE_LIMIT", seconds: 123 });
  for (const [status, code] of [
    [401, "DENIED"],
    [403, "DENIED"],
    [408, "TIMEOUT"],
    [503, "UNAVAILABLE"],
  ] as const) {
    const send = telegram(config, async () =>
      Response.json({ ok: false }, { status }),
    );
    assert.equal((await send(claim)).code, code);
  }
  for (const [cause, code] of [
    ["EAI_AGAIN", "UNAVAILABLE"],
    ["ECONNRESET", "AMBIGUOUS"],
  ] as const) {
    const send = telegram(config, async () => {
      throw new Error("Synthetic transport failure", {
        cause: { code: cause },
      });
    });
    assert.equal((await send(claim)).code, code);
  }
  const unreadable = telegram(config, async () => new Response("incomplete"));
  assert.equal((await unreadable(claim)).code, "AMBIGUOUS");
  assert.ok(sent.includes(host + "/admin/crm/leads/" + lead));
  assert.ok(
    !sent.includes("Synthetic Name") &&
      !sent.includes(config.TELEGRAM_BOT_TOKEN),
  );
});

test("Owner desk is opt-in and cannot unlock any other hosted module", () => {
  const domain = "https://cleanburycleaning.com";
  const live = {
    ...env,
    LAUNCH_MODE: "public",
    WEBSITE_BASE_URL: domain,
    AUTH_BASE_URL: domain,
    CRM_BASE_URL: domain,
    OWNER_CRM: "enabled",
    OWNER_EMAIL: "owner@example.org",
    OWNER_OPERATOR: "enabled",
    CRM_V2: "enabled",
    OWNER_DESK_SCOPE: "manual",
  };
  assert.equal(deskEnabled(live), true);
  for (const key of [
    "OWNER_CRM",
    "OWNER_EMAIL",
    "OWNER_OPERATOR",
    "CRM_V2",
    "OWNER_DESK_SCOPE",
    "RENDER",
    "PUBLIC_CONTENT_APPROVED",
    "AUTH_BASE_URL",
    "LAUNCH_MODE",
  ])
    assert.equal(
      deskEnabled({ ...live, [key]: undefined, TEST_OWNER_SCOPE: "yes" }),
      false,
      key,
    );
  for (const patch of [
    { APP_ENV: "staging" },
    { OWNER_DESK_SCOPE: "telegram" },
    { WORKER_DATABASE_URL: "forbidden" },
    { LAUNCH_MODE: "verify" },
  ])
    assert.equal(deskEnabled({ ...live, ...patch }), false);
  for (const path of ["crm/day", "crm/booking/" + randomUUID()]) {
    assert.equal(portalAllowed(path), false);
    assert.equal(portalAllowed(path, true), true);
  }
  for (const path of [
    "crm/booking",
    "crm/booking/" + randomUUID() + "/extra",
    "field",
    "finance",
    "crm/website",
    "settings/users",
  ])
    assert.equal(portalAllowed(path, true), false);
});

test("hosted operations never widens identity, billing or recovery writes", () => {
  const base = {
    ...env,
    WEBSITE_BASE_URL: production.website,
    CRM_BASE_URL: production.website,
    AUTH_BASE_URL: production.website,
    LAUNCH_MODE: "public",
    CRM_V2: "enabled",
    OWNER_OPERATOR: "enabled",
    OWNER_DESK_SCOPE: "manual",
    OWNER_CRM: "enabled",
    OWNER_EMAIL: "owner@example.org",
  };
  assert.ok(!expandedDesk(base));
  const ops = { ...base, CRM_RELEASE_PROFILE: "operations" };
  assert.ok(
    operationsProfile(ops) &&
      expandedDesk(ops) &&
      restrictedCRM(ops) &&
      !recoveryOnly(ops),
  );
  for (const patch of [
    { OWNER_EMAIL: "" },
    { OWNER_CRM: "" },
    { OWNER_OPERATOR: "" },
    { OWNER_DESK_SCOPE: "" },
    { RENDER: "false" },
    { CRM_V2: "" },
    { LAUNCH_MODE: "verify" },
    { CRM_RELEASE_PROFILE: "finance-test" },
    { CRM_RELEASE_PROFILE: "commercial-finance" },
    { CRM_RELEASE_PROFILE: "" },
  ]) {
    const e = { ...ops, ...patch };
    assert.ok(!expandedDesk(e) && !financeEnabled(e) && recoveryOnly(e));
  }
  assert.ok(recoveryOnly({ ...ops, CRM_RELEASE_PROFILE: "recovery" }));
  for (const [a, b] of [
    ["operations", "book"],
    ["operations", "remind"],
    ["items", "read"],
    ["finance", "read"],
    ["notifications", "retry"],
    ["timeline", "edit"],
    ["dispatch", "book"],
  ])
    assert.ok(!recoveryRead(a, b));
  assert.ok(
    recoveryRead("operations", "overview") && recoveryRead("timeline", "pins"),
  );
});
