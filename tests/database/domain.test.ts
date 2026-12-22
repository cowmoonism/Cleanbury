import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { recordNoteBody } from "../../src/server/crm/mutations.ts";
import { databaseUrl } from "../../prisma/settings.ts";
import { normalize, businessDate } from "../../src/server/lead.ts";
import {
  campaignFields,
  validRoute,
} from "../../assets/website-attribution.js";
import manifest from "../../docs/foundation-baseline.json" with { type: "json" };

test("attribution accepts only internal public pages and known campaign labels", () => {
  const pages = Object.keys(manifest.files).filter((name) =>
    name.endsWith(".html"),
  );
  pages.push("before-after.html", "privacy", "terms");
  assert.equal(pages.length, 33);
  for (const page of pages) assert.ok(validRoute(page));
  for (const page of [
    "/",
    "index.html?utm_source=google",
    "privacy#info",
    "../terms",
    "https://example.invalid/",
    "admin",
    "not-a-page.html",
    "telegram-test.html",
    "assets/main.js",
    "__proto__",
    null,
    ["terms"],
  ])
    assert.equal(validRoute(page), false);
  const safe = new URLSearchParams(
    "utm_source=Google&utm_medium=cpc&utm_campaign=spring-cleaning&utm_term=air-duct-cleaning&utm_content=hero&gclid=ignore",
  );
  assert.deepEqual(campaignFields(safe), {
    utmSource: "google",
    utmMedium: "cpc",
    utmCampaign: "spring-cleaning",
    utmTerm: "air-duct-cleaning",
    utmContent: "hero",
  });
  assert.deepEqual(
    campaignFields(
      new URLSearchParams(
        "utm_source=google&utm_source=bing&utm_campaign=SampleName&utm_term=8605550123&utm_medium=https%3A%2F%2Fexample.invalid&utm_content=visit%40example.invalid",
      ),
    ),
    {},
  );
});

const ctx = { requestKey: randomUUID(), source: "test" as const };
const valid = {
  firstName: " Synthetic ",
  phone: "(202) 555-0112",
  requestedCode: "duct",
};
test("V1 drops unknown campaign text and V2 rejects it before acceptance", () => {
  const web = { page: "index.html", destination: "MOCK" as const };
  const input = {
    ...valid,
    utmSource: "google",
    utmCampaign: "not-a-campaign",
  };
  const legacy = normalize(input, { ...ctx, web });
  assert.equal(legacy?.utmCampaign, undefined);
  assert.equal(legacy?.utmSource, "google");
  assert.equal(
    normalize(input, {
      ...ctx,
      web: { ...web, landingPage: "privacy", ctaPage: "terms" },
    }),
    undefined,
  );
});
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

test("operational UUIDs do not trip card filtering or weaken customer note validation", () => {
  const visit = "12345678-1234-4123-8123-456789abcdef";
  const addition = randomUUID();
  const body = "Additional work performed";
  assert.equal(
    recordNoteBody(body, [addition, visit]),
    [body, addition, visit].join(" · "),
  );
  assert.equal(recordNoteBody("Approved", [visit]), "Approved · " + visit);
  assert.throws(() => recordNoteBody(body + " · " + visit));
  assert.throws(() => recordNoteBody("Access code 1234", [visit]));
  assert.throws(() => recordNoteBody("1234 5678 9012 3456", [addition]));
  assert.throws(() => recordNoteBody(body, ["1234567890123456"]));
  assert.throws(() => recordNoteBody("x".repeat(2000), [visit]));
});
