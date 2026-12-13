import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { databaseUrl } from "../../prisma/settings.ts";
import { normalize, businessDate } from "../../src/server/lead.ts";

const ctx = { requestKey: randomUUID(), source: "test" as const };
const valid = {
  firstName: " Synthetic ",
  phone: "(202) 555-0112",
  requestedCode: "duct",
};
test("strict input, minimal contact and normalized search fields", () => {
  const data = normalize(
    { ...valid, email: "Case@EXAMPLE.invalid", state: "ct", zip: "06033" },
    ctx,
  );
  assert.equal(data?.phone, "+12025550112");
  assert.equal(data?.email, "Case@example.invalid");
  assert.equal(data?.state, "CT");
  assert.equal(data?.firstName, "Synthetic");
  assert.equal(data?.zip, "06033");
  for (const extra of [
    { status: "CONVERTED" },
    { customerId: randomUUID() },
    { email: "bad" },
    { firstName: "  " },
    { phone: "" },
    { state: "QQ" },
    { comments: "!".repeat(2001) },
    { preferredDate: "2026-02-29" },
    { preferredStart: 600 },
    { preferredDate: "2026-04-01", preferredStart: 600, preferredEnd: 500 },
  ]) {
    assert.equal(normalize({ ...valid, ...extra }, ctx), undefined);
  }
});
test("New York spring gap, fall overlap and 23/25-hour local days", () => {
  for (const [start, end, hours] of [
    ["2026-03-08T05:00Z", "2026-03-09T04:00Z", 23],
    ["2026-11-01T04:00Z", "2026-11-02T05:00Z", 25],
  ] as const) {
    const a = new Date(start),
      b = new Date(end);
    assert.equal((+b - +a) / 3600000, hours);
    assert.equal(businessDate(a), businessDate(new Date(+b - 1)));
    assert.notEqual(businessDate(a), businessDate(b));
    const preference = normalize(
      {
        ...valid,
        preferredDate: businessDate(a),
        preferredStart: 60,
        preferredEnd: 180,
      },
      ctx,
    );
    assert.equal(
      preference?.preferredDate?.toISOString().slice(0, 10),
      businessDate(a),
    );
  }
  const clock = new Intl.DateTimeFormat("en-GB", {
    timeZone: "America/New_York",
    hour: "2-digit",
    minute: "2-digit",
  });
  assert.deepEqual(
    ["03-08T06:59", "03-08T07:00", "11-01T05:30", "11-01T06:30"].map((s) =>
      clock.format(new Date("2026-" + s + "Z")),
    ),
    ["01:59", "03:00", "01:30", "01:30"],
  );
});
test("fail closed on missing settings, wrong identity, remote tests and client secrets", () => {
  const url = "postgresql://cb_runtime@127.0.0.1:55432/cleanbury_domain_test";
  assert.equal(databaseUrl({ APP_ENV: "test", DATABASE_URL: url }), url);
  for (const env of [
    {},
    { APP_ENV: "test" },
    { APP_ENV: "production", DATABASE_URL: url },
    { APP_ENV: "test", DATABASE_URL: url, NEXT_PUBLIC_DATABASE_URL: url },
    ...[
      url + "?host=remote",
      url.replace("127.0.0.1", "other.invalid"),
      url.replace("cb_runtime", "cb_migrate"),
      url.replace("domain_test", "production"),
    ].map((DATABASE_URL) => ({ APP_ENV: "test", DATABASE_URL })),
  ]) {
    assert.throws(() => databaseUrl(env), {
      message: "Invalid server database configuration",
    });
  }
});
test("deployment stages require matching database names, verified TLS and distinct roles", () => {
  const url =
    "postgresql://cb_runtime:" +
    randomUUID() +
    "@db.example.invalid/cleanbury_staging?sslmode=verify-full";
  const stage = { APP_ENV: "staging", DATABASE_URL: url };
  assert.equal(databaseUrl(stage), url);
  assert.throws(() => databaseUrl({ ...stage, APP_ENV: "production" }));
  assert.throws(() =>
    databaseUrl({ ...stage, DATABASE_URL: url.split("?")[0] }),
  );
  assert.throws(() =>
    databaseUrl({ ...stage, MIGRATION_DATABASE_URL: url }, "cb_migrate"),
  );
  assert.equal(
    databaseUrl(
      {
        ...stage,
        MIGRATION_DATABASE_URL: url.replace("cb_runtime", "cb_migrate"),
      },
      "cb_migrate",
    ),
    url.replace("cb_runtime", "cb_migrate"),
  );
});
