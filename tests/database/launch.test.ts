import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import {
  appOrigins,
  intakeMode,
  launch,
  ownerOnly,
  liveAreas,
  portalAllowed,
  challenge,
  validChallenge,
  serviceFilter,
  staffActions,
} from "../../src/server/launch.ts";
import { telegram } from "../../src/server/delivery.ts";
import { databaseUrl } from "../../prisma/settings.ts";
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
  const result = await deliver({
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
  });
  assert.deepEqual(result, { code: "RATE_LIMIT", seconds: 123 });
  assert.ok(sent.includes(host + "/admin/crm/leads/" + lead));
  assert.ok(
    !sent.includes("Synthetic Name") &&
      !sent.includes(config.TELEGRAM_BOT_TOKEN),
  );
});
