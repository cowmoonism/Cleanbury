import { mock, processOne, telegram } from "../../src/server/delivery.ts";
import assert from "node:assert/strict";
import { randomUUID, randomBytes } from "node:crypto";
import pg from "pg";
import { AxeBuilder } from "@axe-core/playwright";

async function transport() {
  const base = "http://127.0.0.1:17849";
  const env = {
    APP_ENV: "development",
    TELEGRAM_NOTIFICATIONS_ENABLED: "true",
    TELEGRAM_BOT_TOKEN: "111111:" + randomBytes(32).toString("hex"),
    TELEGRAM_LEADS_CHAT_ID: "-10000000000",
    AUTH_BASE_URL: base,
    CRM_BASE_URL: base,
  };
  for (const key of Object.keys(env))
    assert.throws(() => telegram({ ...env, [key]: "invalid" }));
  const job = {
    ref: "CB-1234567890ABCDEF",
    lead: randomUUID(),
    service: "Fresh Home Bundle",
    comments: "@private",
    email: "secret@example.invalid",
  };
  let captured;
  const send = telegram(env, async (_, req) => {
    captured = JSON.parse(req.body);
    return Response.json({ ok: true, result: { message_id: 53 } });
  });
  assert.equal((await send(job)).receipt, "53");
  assert.ok(captured.text.includes(job.service));
  assert.equal(
    captured.reply_markup.inline_keyboard[0][0].url,
    base + "/admin/crm/leads/" + job.lead,
  );
  assert.doesNotMatch(
    JSON.stringify(captured),
    /private|secret|token|parse_mode/i,
  );
  await send({ ...job, service: "@tag https://invalid.example" });
  assert.doesNotMatch(captured.text, /@|https/);
  for (const [http, expected] of [
    [400, "DENIED"],
    [401, "DENIED"],
    [403, "DENIED"],
    [429, "RATE_LIMIT"],
    [500, "UNAVAILABLE"],
    [408, "TIMEOUT"],
    [200, "AMBIGUOUS"],
  ]) {
    const r = await telegram(env, async () =>
      Response.json(
        { ok: false, parameters: { retry_after: 75 } },
        { status: http },
      ),
    )(job);
    assert.equal(r.code, expected);
    if (http === 429) assert.equal(r.seconds, 75);
  }
  assert.equal(
    (
      await telegram(env, async () => {
        throw Error("network");
      })(job)
    ).code,
    "AMBIGUOUS",
  );
  assert.equal(
    (
      await telegram(env, async () => {
        throw Object.assign(Error(), { cause: { code: "ENOTFOUND" } });
      })(job)
    ).code,
    "UNAVAILABLE",
  );
  assert.equal(
    (
      await telegram(
        env,
        async (_, req) =>
          new Promise((_, reject) =>
            req.signal.addEventListener("abort", () => reject(Error())),
          ),
        5,
      )(job)
    ).code,
    "TIMEOUT",
  );
  console.log(
    "PASS Telegram synthetic transport, privacy, trusted link, timeout, 429 and rejection classification",
  );
}
export async function deliverySuite({
  origin,
  url,
  owner,
  guest,
  tech,
  query,
  page,
  pageStatus,
  browser,
}) {
  await transport();
  const db = new pg.Pool({ connectionString: url("cb_worker"), max: 3 });
  const send = (data, key = randomUUID(), from = origin) =>
    guest.post(origin + "/api/leads", {
      headers: {
        "content-type": "application/json",
        origin: from,
        "idempotency-key": key,
      },
      data,
    });
  const submit = async (data, code = 200, key) => {
    const r = await send(data, key);
    assert.equal(r.status(), code, "Website status " + r.status());
    return r.json();
  };
  const sample = {
    firstName: "Synthetic",
    email: "intake@example.invalid",
    page: "index.html",
    requestedCode: "duct",
    company: "",
    consent: true,
    utmSource: "synthetic",
  };
  const crm = async (c, data, code = 200) => {
    const r = await c.post(origin + "/api/crm", {
      headers: { origin },
      data: { area: "notifications", action: "read", ...data },
    });
    assert.equal(r.status(), code, "CRM " + r.status());
    return r.json();
  };
  const counts = async () =>
    (
      await query(
        'SELECT (SELECT count(*) FROM "Lead") l,(SELECT count(*) FROM "OutboxEvent") o,(SELECT count(*) FROM "AuditEvent") a,(SELECT count(*) FROM "WebsiteSubmission") w',
      )
    ).rows[0];
  try {
    for (const sql of [
      'SELECT * FROM "Lead"',
      'SELECT * FROM "OutboxEvent"',
      "UPDATE \"DeliveryAttempt\" SET outcome='FAILED'",
      'DELETE FROM "DeliveryRetry"',
      "CREATE TABLE wrong(id int)",
      "SET ROLE cb_migrate",
      "SELECT public.retry_delivery(gen_random_uuid(),'x',gen_random_uuid(),1)",
    ])
      await assert.rejects(db.query(sql), { code: "42501" });
    await pageStatus(tech, "/admin/crm/notifications", 404);
    await crm(tech, {}, 403);
    await crm(guest, {}, 403);
    const prior = await counts();
    assert.equal(
      (await send(sample, randomUUID(), "https://bad.invalid")).status(),
      403,
    );
    await submit("{", 400);
    await submit("z".repeat(20000), 413);
    for (const bad of [
      { email: "" },
      { company: "bot" },
      { role: "OWNER" },
      { price: 1 },
      { status: "NEW" },
      { requestedCode: "fake" },
      { consent: false },
      { page: "../index.html" },
      { source: "manual" },
      { comments: "x".repeat(2001) },
    ])
      await submit({ ...sample, ...bad }, 400);
    assert.deepEqual(await counts(), prior);
    await query('REVOKE INSERT ("leadId") ON "AuditEvent" FROM cb_runtime');
    try {
      await submit({ ...sample, email: "rollback@example.invalid" }, 503);
    } finally {
      await query('GRANT INSERT ("leadId") ON "AuditEvent" TO cb_runtime');
    }
    assert.deepEqual(await counts(), prior);
    const key = randomUUID();
    const [a, b] = await Promise.all([
      submit(sample, 200, key),
      submit(sample, 200, key),
    ]);
    assert.deepEqual(a, b);
    assert.deepEqual(Object.keys(a), ["reference"]);
    assert.deepEqual(await submit(sample, 200, key), a);
    await submit({ ...sample, firstName: "Changed" }, 409, key);
    const after = await counts();
    for (const k of Object.keys(prior)) assert.equal(+after[k], +prior[k] + 1);
    const check = await query(
      `SELECT l.id,l.source,l."consentVersion",l."utmSource",w.page FROM "Lead" l JOIN "WebsiteSubmission" w ON l.id=w."leadId" WHERE l.reference=$1`,
      [a.reference],
    );
    assert.equal(check.rows[0].source, "website");
    assert.equal(check.rows[0].consentVersion, "service-request-v1");
    assert.equal(check.rows[0].utmSource, "synthetic");
    const lead = await crm(owner, { area: "leads", id: check.rows[0].id });
    assert.ok(lead.related.some((r) => r.area === "notifications"));
    const { id } = (await crm(owner, { q: a.reference })).rows[0];
    await crm(tech, { id }, 403);
    const results = await Promise.all([
      processOne(db, "MOCK", mock("fail")),
      processOne(db, "MOCK", mock("fail")),
    ]);
    assert.equal(results.filter(Boolean).length, 1);
    const retry = { action: "retry", id, expected: "1" };
    await crm(tech, retry, 403);
    const open = async (route) => {
      await page.goto(origin + "/admin/crm/notifications" + route);
      await page.locator(".sheet").first().waitFor();
      const scan = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
        .analyze();
      assert.deepEqual(
        scan.violations.map((v) => v.id),
        [],
      );
    };
    await page.setViewportSize({ width: 1440, height: 970 });
    await open("/" + id);
    await page.screenshot({
      path: "test-results/delivery-failed.png",
      fullPage: true,
    });
    await page.getByRole("button", { name: "Retry delivery" }).click();
    await page.getByText("Changes saved.").waitFor();
    await crm(owner, retry, 400);
    assert.equal(
      (await query('SELECT * FROM "DeliveryRetry" WHERE "eventId"=$1', [id]))
        .rowCount,
      1,
    );
    await processOne(db, "MOCK", mock("success"));
    assert.equal((await crm(owner, { id })).fields.status, "DELIVERED");
    await open("/" + id);
    await page.screenshot({
      path: "test-results/delivery-detail.png",
      fullPage: true,
    });
    console.log(
      "PASS website atomic rollback, idempotency, CRM visibility, grants, audited owner recovery",
    );
    await submit({ ...sample, email: "crash@example.invalid" });
    const crashed = (
      await db.query("SELECT * FROM public.claim_delivery('MOCK')")
    ).rows[0];
    // timestamptz(3) can round now() into the future on a fast runner.
    await query(
      `UPDATE "OutboxEvent" SET "leaseUntil"=now()-interval '1 second' WHERE id=$1`,
      [crashed.event],
    );
    const restarted = new pg.Pool({ connectionString: url("cb_worker") });
    try {
      await processOne(restarted, "MOCK", mock("success"));
    } finally {
      await restarted.end();
    }
    assert.equal(
      (await crm(owner, { id: crashed.event })).fields.status,
      "AMBIGUOUS",
    );
    assert.equal(
      (
        await db.query(
          "SELECT public.finish_delivery($1,$2,'DELIVERED',1,'1') s",
          [crashed.event, crashed.token],
        )
      ).rows[0].s,
      "STALE",
    );
    const temp = await submit({
      ...sample,
      email: "temporary@example.invalid",
    });
    const tempId = (await crm(owner, { q: temp.reference })).rows[0].id;
    for (let i = 1; i <= 5; i++) {
      await processOne(db, "MOCK", async () =>
        i === 1 ? { code: "RATE_LIMIT", seconds: 90 } : { code: "UNAVAILABLE" },
      );
      const row = (
        await query(
          'SELECT state,attempts,"availableAt" > now()+interval \'80 seconds\' AS delayed FROM "OutboxEvent" WHERE id=$1',
          [tempId],
        )
      ).rows[0];
      assert.equal(row.state, i === 5 ? "FAILED" : "RETRY_DUE");
      assert.equal(row.attempts, i);
      if (i === 1) assert.ok(row.delayed);
      assert.equal(await processOne(db, "MOCK", mock("success")), false);
      if (i === 1) {
        // Simulate the end of the shared cooldown in the isolated database.
        assert.ok(
          (
            await query(
              `SELECT resume>now() AS paused FROM "WorkerHealth" WHERE destination='MOCK'`,
            )
          ).rows[0].paused,
        );
        await query(
          `UPDATE "WorkerHealth" SET resume=now()-interval '1 second' WHERE destination='MOCK'`,
        );
      }
      if (i < 5)
        await query(
          `UPDATE "OutboxEvent" SET "availableAt"=now()-interval '1 second' WHERE id=$1`,
          [tempId],
        );
    }
    const throttled = { ...sample, email: "rate@example.invalid" },
      same = randomUUID();
    for (let i = 0; i < 8; i++) await submit(throttled, 200, same);
    await submit(throttled, 429, same);
    await processOne(db, "MOCK", mock("success"));
    console.log(
      "PASS restart, ambiguous expiry, stale lease, delayed retries, exhaustion, contact limits",
    );
    const publicContext = await browser.newContext({
      viewport: { width: 390, height: 844 },
    });
    try {
      const customer = await publicContext.newPage();
      await customer.goto(origin + "/?utm_source=sample");
      await customer.locator('[name="consent"]').waitFor({ state: "attached" });
      await customer.locator(".mobilebar .quote").click();
      const button = customer.getByRole("button", { name: "Send request" });
      const scan = await new AxeBuilder({ page: customer })
        .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
        .analyze();
      assert.deepEqual(
        scan.violations.map((v) => v.id),
        [],
      );
      await button.click();
      assert.ok(
        await customer
          .locator('[name="name"]')
          .evaluate((n) => !n.validity.valid),
      );
      await customer.locator('[name="name"]').fill("Mobile");
      await customer.locator('[name="email"]').fill("mobile@example.invalid");
      await customer.locator("#service-select").selectOption("fresh-home");
      await customer.locator('[name="consent"]').check();
      let sent = 0;
      await customer.route("**/api/leads", async (r) => {
        sent++;
        if (sent === 1) return r.fulfill({ status: 503, body: "{}" });
        await new Promise((resolve) => setTimeout(resolve, 450));
        await r.continue();
      });
      await button.click();
      await customer.getByText(/could not confirm/).waitFor();
      assert.equal(
        await customer.locator('[name="name"]').inputValue(),
        "Mobile",
      );
      const errorScan = await new AxeBuilder({ page: customer })
        .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
        .analyze();
      assert.deepEqual(
        errorScan.violations.map((v) => v.id),
        [],
      );
      await button.click();
      assert.ok(await button.isDisabled());
      await customer.locator("#quoteform").evaluate((f) => f.requestSubmit());
      await customer.getByText(/Request received/).waitFor();
      assert.equal(sent, 2);
      assert.equal(
        (await customer.locator("#form-status").innerText()).includes("CB-"),
        true,
      );
      await customer.screenshot({ path: "test-results/delivery-form.png" });
    } finally {
      await publicContext.close();
    }
    await open("");
    await page.screenshot({
      path: "test-results/delivery-list.png",
      fullPage: true,
    });
    assert.ok((await crm(owner, { filter: "AMBIGUOUS" })).total > 0);
    console.log(
      "PASS mobile form required input, recoverable failure, progress, duplicate prevention and confirmation",
    );
  } finally {
    await db.end();
  }
}
