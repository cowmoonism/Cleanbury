import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { writeFile } from "node:fs/promises";
import pg from "pg";
import { mock, processOne } from "../../src/server/delivery.ts";

const campaign = {
  utmSource: "google",
  utmMedium: "cpc",
  utmCampaign: "spring-cleaning",
  utmTerm: "air-duct-cleaning",
  utmContent: "hero",
};
const scenarios = [
  { page: "air-duct-cleaning.html", service: "duct", home: true, campaign },
  { page: "pricing.html", service: "fresh-home", home: true },
  { page: "before-after.html", service: "dryer", gallery: "Dryer vent" },
  { page: "before-after.html", service: "duct", gallery: "Main duct" },
  { page: "service-areas.html", service: "dryer", lookup: true },
  { page: "privacy", service: "other" },
  { page: "terms", service: "duct" },
  { page: "chimney-cleaning.html", service: "chimney" },
];

async function submit(browser, origin, scenario, customer) {
  const { page, service, gallery, home, lookup } = scenario;
  const context = await browser.newContext({
    viewport: { width: service === "fresh-home" ? 390 : 1280, height: 844 },
    serviceWorkers: "block",
  });
  try {
    const external = [];
    await context.route("**/*", (route) => {
      if (new URL(route.request().url()).origin === origin)
        return route.continue();
      external.push(route.request().resourceType());
      return route.abort();
    });
    const tab = await context.newPage();
    tab.setDefaultTimeout(12000);
    const click = (selector) => tab.locator(selector).first().click();
    const field = (name) => tab.locator("#estimate [name=" + name + "]");
    const tags = scenario.campaign
      ? "?utm_source=google&utm_medium=cpc&utm_campaign=spring-cleaning&utm_term=air-duct-cleaning&utm_content=hero&untrusted=ignore"
      : page === "privacy"
        ? "?utm_source=someone%40example.invalid&utm_term=8605550198"
        : "";
    const navigation = await tab.goto(origin + "/" + (home ? "" : page) + tags);
    assert.equal(navigation?.status(), 200, page);
    if (home) {
      await click('main a[href="/' + page + '"]:visible');
      await tab.waitForURL(origin + "/" + page);
      await tab.waitForLoadState("load");
    }
    if (gallery) {
      await click('[data-filter="' + gallery + '"]');
      await click("#photoQuote [data-estimate]");
      if (service === "dryer") {
        assert.equal(await field("requestedCode").inputValue(), service);
        await tab.keyboard.press("Escape");
        await click("[data-estimate='']:visible");
      }
    } else if (lookup) {
      await tab.locator("#postal").fill(customer.zip);
      await click("#coverage-form .btn");
      await click("#coverage-form [data-estimate]");
      assert.equal(await field("zip").inputValue(), customer.zip);
    } else if (service === "fresh-home") {
      await click('.entry [data-estimate="fresh-home"]');
    } else if (page.endsWith(".html")) {
      await click('main [data-estimate="' + service + '"]');
    } else {
      const alias = await context.request.get(origin + "/" + page + ".html", {
        maxRedirects: 0,
      });
      assert.equal(alias.status(), 308);
      assert.equal(
        new URL(alias.headers().location, origin).href,
        origin + "/" + page,
      );
      assert.equal(
        (await context.request.get(origin + "/api/site/" + page)).status(),
        404,
      );
      await click("[data-estimate]:visible");
    }
    await tab.locator("#estimate [type=submit]:enabled").waitFor();
    assert.equal(new URL(tab.url()).pathname, "/" + page);
    if (lookup || !page.endsWith(".html"))
      await field("requestedCode").selectOption(service);
    assert.equal(await field("requestedCode").inputValue(), service);
    for (const [key, value] of Object.entries(customer)) {
      if (value && !(lookup && key === "zip")) await field(key).fill(value);
    }
    await field("consent").check();
    const [response] = await Promise.all([
      tab.waitForResponse(
        (r) =>
          r.request().method() === "POST" && r.url() === origin + "/api/leads",
      ),
      click("#estimate [type=submit]"),
    ]);
    assert.equal(response.status(), 200, page + " " + service);
    const { reference } = await response.json();
    assert.match(reference, /^CB-[A-F0-9]{16}$/);
    await tab.locator("#result").filter({ hasText: reference }).waitFor();
    if (service === "fresh-home") {
      // Replay the original request and proof as after a lost confirmation.
      const sent = response.request();
      const headers = await sent.allHeaders();
      assert.ok(headers["x-request-proof"] && headers["idempotency-key"]);
      const repeat = (patch) =>
        context.request.post(sent.url(), {
          headers: {
            origin,
            "sec-fetch-site": "same-origin",
            "x-request-proof": headers["x-request-proof"],
            "idempotency-key": headers["idempotency-key"],
          },
          data: { ...sent.postDataJSON(), ...patch },
        });
      const replay = await repeat({});
      assert.equal(replay.status(), 200);
      assert.deepEqual(await replay.json(), { reference });
      assert.equal((await repeat({ ctaPage: "privacy" })).status(), 409);
    }
    assert.deepEqual(external, []);
    return reference;
  } finally {
    await context.close();
  }
}

const select = `SELECT l.id,l.reference,l."requestedCode",l.source,l."firstName",l."lastName",
  l.email,l.phone,l.street,l.zip,l.state,l.comments,l."consentVersion",l."consentAt",
  l."utmSource",l."utmMedium",l."utmCampaign",l."utmTerm",l."utmContent",
  w.page,w."landingPage",w."ctaPage",w.destination,o.id AS event,o.state AS delivery,o.attempts
  FROM "Lead" l JOIN "WebsiteSubmission" w ON w."leadId"=l.id
  JOIN "OutboxEvent" o ON o."leadId"=l.id AND o.type='lead.created'
  JOIN "AuditEvent" a ON a."leadId"=l.id`;

// Compare the isolated fixture across the Web-only restart without exporting
// customer details, staff credentials, tokens or session state.
async function rollbackInventory(query) {
  const checksums = {};
  for (const table of [
    "Customer",
    "Property",
    "Lead",
    "LeadWork",
    "WebsiteSubmission",
    "AuditEvent",
    "ContactLog",
    "Job",
    "JobLine",
    "Visit",
    "Assignment",
    "FieldEntry",
    "Activity",
    "OutboxEvent",
    "DeliveryAttempt",
    "SiteRevision",
    "PublishedSite",
    "Service",
    "ServicePrice",
  ]) {
    const { rows } = await query(
      `SELECT count(*) AS n, md5(string_agg(h, '' ORDER BY h)) AS checksum
         FROM (SELECT md5(to_jsonb(t)::text) AS h FROM "${table}" t) AS hashes`,
    );
    checksums[table] = rows[0];
  }
  return {
    checksums,
    roles: (
      await query(
        'SELECT id,role,enabled,"twoFactorEnabled" FROM "User" ORDER BY id',
      )
    ).rows,
    grants: (
      await query(`SELECT grantee,table_name,column_name,privilege_type
      FROM information_schema.column_privileges WHERE table_schema='public'
      ORDER BY 1,2,3,4`)
    ).rows,
  };
}

export async function publicJourneys({ browser, origin, query, scoped, url }) {
  assert.equal(origin, "http://127.0.0.1:17848");
  const worker = new pg.Pool({ connectionString: url("cb_worker") });
  const run = randomUUID().slice(0, 8);
  const accepted = [];
  try {
    for (const [i, scenario] of scenarios.entries()) {
      const { page, service, home } = scenario;
      const bundle = service === "fresh-home";
      const customer = {
        firstName: bundle ? "Taylor" : "Sample",
        lastName: i === 0 ? "Example" : null,
        email:
          i === 2
            ? null
            : (bundle ? "taylor" : "sample" + i) + run + "@example.invalid",
        phone: i === 0 || i === 2 ? "+1860555018" + i : null,
        street: i === 0 ? "23 Example Road" : null,
        zip: "06033",
        comments: i === 0 ? "Synthetic inquiry" : null,
      };
      const reference = await submit(browser, origin, scenario, customer);
      const { rows } = await query(select + " WHERE l.reference=$1", [
        reference,
      ]);
      assert.equal(rows.length, 1);
      const record = rows[0];
      const expected = {
        ...customer,
        requestedCode: service,
        source: "website",
        state: "CT",
        consentVersion: "service-request-v2",
        destination: "MOCK",
        landingPage: home ? "index.html" : page,
        ctaPage: page,
        page,
        delivery: "PENDING",
        attempts: 0,
      };
      for (const key of Object.keys(campaign))
        expected[key] = scenario.campaign?.[key] ?? null;
      for (const [key, value] of Object.entries(expected))
        assert.equal(record[key], value, page + " " + key);
      assert.ok(record.consentAt instanceof Date);
      accepted.push(record);
    }
    const deliver = mock("success");
    const seen = new Set();
    for (let i = 0; i < 30 && seen.size < scenarios.length; i++) {
      const claimed = await processOne(worker, "MOCK", async (job) => {
        const lead = accepted.find((r) => r.event === job.event);
        if (lead) {
          assert.equal(lead.reference, job.ref);
          assert.equal(lead.id, job.lead);
          assert.equal(job.source, "website");
          assert.ok(!seen.has(job.event));
          seen.add(job.event);
          for (const privateField of [
            "street",
            "email",
            "phone",
            "comments",
            "landingPage",
            ...Object.keys(campaign),
          ])
            assert.ok(!(privateField in job));
        }
        return deliver(job);
      });
      assert.ok(claimed);
    }
    assert.equal(seen.size, scenarios.length);
  } finally {
    await worker.end();
  }
  const snapshot = async () =>
    (
      await query(select + " WHERE l.id=ANY($1::uuid[]) ORDER BY l.id", [
        accepted.map((r) => r.id),
      ])
    ).rows;
  const persisted = await snapshot();
  assert.equal(persisted.length, scenarios.length);
  const { fresh } = await scoped("operations", "overview", 200);
  for (const row of persisted) {
    const { id } = row;
    assert.equal(row.delivery, "DELIVERED");
    assert.equal(row.attempts, 1);
    assert.ok(fresh.some((lead) => lead.id === id));
    const { rows } = await scoped("leads", "read", 200, { q: row.reference });
    assert.deepEqual(
      rows.map((lead) => lead.id),
      [id],
    );
    const { view } = await scoped("operations", "detail", 200, { id });
    for (const key of [
      "requestedCode",
      "firstName",
      "lastName",
      "email",
      "phone",
      "street",
      "zip",
      "state",
    ])
      assert.equal(view.fields[key], row[key] || "");
    const facts = Object.fromEntries(view.facts);
    assert.equal(facts["Landing page"], row.landingPage);
    assert.equal(facts["CTA page"], row.ctaPage);
    assert.equal(facts["Form page"], row.page);
    assert.equal(facts["Original message"], row.comments || "");
    assert.equal(
      facts["Service consent"],
      row.consentVersion + " · " + row.consentAt.toISOString(),
    );
    for (const key of Object.keys(campaign))
      assert.equal(
        facts["UTM " + key.slice(3).toLowerCase()] ?? null,
        row[key],
      );
    assert.equal(facts.Notification, "DELIVERED");
    const notification = await scoped("notifications", "read", 200, {
      id: row.event,
    });
    assert.equal(notification.fields.status, "DELIVERED");
    assert.equal(notification.title, row.reference);
    console.log(
      "PASS Chromium → PostgreSQL → MOCK → CRM",
      row.landingPage,
      row.ctaPage,
      row.page,
      row.requestedCode,
    );
  }
  await writeFile(
    "test-results/website-attribution.json",
    JSON.stringify(
      persisted.map((row) =>
        Object.fromEntries(
          [
            "landingPage",
            "ctaPage",
            "page",
            "requestedCode",
            ...Object.keys(campaign),
            "consentVersion",
            "destination",
            "delivery",
            "attempts",
          ].map((k) => [k, row[k]]),
        ),
      ),
      null,
      2,
    ),
  );
  const bundle = accepted.find((r) => r.requestedCode === "fresh-home");
  const inventory = await rollbackInventory(query);
  return {
    bundle,
    verifyRollback: async () => {
      assert.deepEqual(await rollbackInventory(query), inventory);
      assert.deepEqual(await snapshot(), persisted);
      const { view } = await scoped("operations", "detail", 200, {
        id: bundle.id,
      });
      assert.equal(Object.fromEntries(view.facts)["Form page"], "pricing.html");
      assert.equal(view.fields.requestedCode, "fresh-home");
    },
  };
}
