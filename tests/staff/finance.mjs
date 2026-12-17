import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { today, add } from "../../src/crm/time.ts";
import { AxeBuilder } from "@axe-core/playwright";
export async function financeSuite({
  id,
  password,
  manager,
  books,
  dispatch,
  owner,
  tech,
  browser,
  query,
  origin,
}) {
  const job = (await query('SELECT "jobId" FROM "Visit" WHERE id=$1', [id]))
    .rows[0].jobId;
  const send = (ctx, action, data) =>
    ctx.post(origin + "/api/crm", {
      headers: { origin },
      data: { area: "finance", action, ...data },
    });
  async function op(ctx, action, data, code = 200) {
    const r = await send(ctx, action, data);
    const result = await r.json();
    assert.equal(
      r.status(),
      code,
      "Finance " + action + " " + r.status() + " " + (result.error || ""),
    );
    return result;
  }
  const read = (id) => op(owner, "detail", { id });
  const step = { password, confirm: "yes" };
  const base = () => ({
    reason: "Synthetic approval recorded",
    requestKey: randomUUID(),
  });
  const move = async (ctx, d, action, data = {}, code = 200) =>
    op(
      ctx,
      action,
      { ...base(), ...step, id: d.id, version: String(d.version), ...data },
      code,
    );
  const submit = (d) =>
    op(manager, "submit", { ...base(), id: d.id, version: String(d.version) });
  const todayET = today(),
    due = add(todayET, 15),
    terms = "Synthetic terms for internal review only.";
  const opts = await op(manager, "options", { job });
  assert.ok(opts.codes.includes("duct"));
  const lines = JSON.stringify([
    {
      code: "duct",
      qty: "1",
      description:
        "Review accessible supply and return runs with the site contact. Capture findings in the visit report. Any work outside the listed scope requires a separate estimate.",
    },
  ]);
  const draft = {
    job,
    due,
    terms,
    lines,
    policy: "Senior",
    notes:
      "Please confirm access to the service area. This sample records the proposed scope for review.",
  };
  await op(tech, "create", { ...draft, ...base() }, 403);
  await op(dispatch, "list", {}, 403);
  await op(manager, "list", { tab: "Payments" }, 403);
  await op(manager, "create", { ...draft, ...base(), total: "1" }, 400);
  await op(
    manager,
    "create",
    {
      ...draft,
      ...base(),
      lines: JSON.stringify([{ code: "duct", qty: "1", price: "0.01" }]),
    },
    400,
  );
  await op(
    manager,
    "create",
    { ...draft, ...base(), policy: "Senior + Veteran" },
    400,
  );
  const doc = await op(manager, "create", { ...draft, ...base() });
  await op(books, "detail", doc, 403);
  await op(tech, "pdf", doc, 403);
  const stress = await op(manager, "create", {
    ...draft,
    ...base(),
    lines: JSON.stringify([
      {
        code: "duct",
        qty: "1",
        description: "Inspect accessible supply runs. ".repeat(30),
      },
    ]),
    terms: "Synthetic scope and schedule review. ".repeat(43),
    notes: "Synthetic access note. ".repeat(45),
  });
  const pdfStart = Date.now();
  const long = await send(owner, "pdf", stress);
  assert.equal(long.status(), 200);
  const binary = await long.body();
  console.log("Multi-page PDF ms", Date.now() - pdfStart);
  assert.ok(
    (binary.toString("latin1").match(/\/Type\s*\/Page\b/g) || []).length >= 2,
  );
  mkdirSync("test-results", { recursive: true });
  writeFileSync("test-results/finance-long.pdf", binary);
  await op(manager, "revise", {
    ...base(),
    ...stress,
    version: "1",
    lines,
    terms,
    due,
  });
  const changed = await read(stress.id);
  assert.equal(changed.entries.length, 2);
  await move(manager, changed, "cancel");
  await submit(await read(doc.id));
  const pending = await read(doc.id);
  await move(manager, pending, "approve", {}, 403);
  await move(owner, pending, "approve", { password: "" }, 403);
  await move(owner, pending, "approve");
  const approved = await read(doc.id);
  assert.equal(approved.total, 19800);
  await move(manager, approved, "accept");
  const accepted = await read(doc.id);
  const cancel = await op(manager, "create", { ...draft, ...base() });
  await move(manager, await read(cancel.id), "cancel");
  assert.equal((await read(cancel.id)).status, "CANCELLED");
  const expired = await op(manager, "create", { ...draft, ...base() });
  async function age(key, state) {
    await query(
      `WITH record AS (UPDATE "FinanceDoc" SET version=version+1,due=$2,state=$3,issued=CASE WHEN $3='ISSUED' THEN $2 END WHERE id=$1 RETURNING *)
 INSERT INTO "FinanceEvent"("docId",actor,operation,reason,version,"requestKey",digest,snapshot)
 SELECT id,'fixture','time','Synthetic past date',version,gen_random_uuid(),'fixture',to_jsonb(record) FROM record`,
      [key, add(todayET, -1), state],
    );
  }
  await age(expired.id, "DRAFT");
  assert.equal((await read(expired.id)).status, "EXPIRED");
  await op(manager, "submit", { ...expired, ...base(), version: "2" }, 403);
  console.log("PASS finance estimate, pricing, expiry and approval");
  return async () => {
    const options = await op(manager, "options", { job });
    const recommendation = options.suggestions[0].key;
    const proposal = () =>
      op(manager, "create", {
        ...base(),
        job,
        due,
        terms,
        lines: JSON.stringify([
          { code: "deep", qty: "1", recommendation, price: "45.11" },
        ]),
      });
    const refused = await proposal();
    await submit(await read(refused.id));
    await move(owner, await read(refused.id), "approve");
    await move(manager, await read(refused.id), "decline");
    assert.ok(!(await op(manager, "options", { job })).codes.includes("deep"));
    const extra = await proposal();
    await submit(await read(extra.id));
    await move(owner, await read(extra.id), "approve");
    await move(manager, await read(extra.id), "accept");
    assert.ok((await op(manager, "options", { job })).codes.includes("deep"));
    const dupe = await op(manager, "create", { ...draft, ...base() });
    await submit(await read(dupe.id));
    await move(owner, await read(dupe.id), "approve");
    await move(manager, await read(dupe.id), "accept", {}, 400);
    async function race(d, action, values = {}) {
      const results = await Promise.all(
        [0, 1].map(() =>
          send(books, action, {
            ...step,
            ...base(),
            version: String(d.version),
            id: d.id,
            ...values,
          }),
        ),
      );
      assert.deepEqual(
        results.map((r) => r.status()).sort(),
        [200, 409],
        action,
      );
      return (await results.find((r) => r.ok()).json()).id;
    }
    const inv = await race(accepted, "convert", { due, terms });
    await op(manager, "pdf", { id: inv }, 403);
    await op(books, "amend", { ...base(), id: inv, version: "1", due, terms });
    await race(await read(inv), "issue");
    const issued = await read(inv);
    await op(
      books,
      "amend",
      { ...base(), id: inv, version: String(issued.version), due, terms },
      403,
    );
    await op(books, "pdf", { id: inv, payment: randomUUID() }, 403);
    await move(books, issued, "void", {}, 403);
    await move(owner, issued, "void", { confirm: "" }, 403);
    const pay = {
      amount: "50",
      method: "Cash",
      reference: "TEST-ONE",
      day: todayET,
    };
    await race(issued, "pay", pay);
    const partial = await read(inv);
    assert.equal(partial.status, "PARTIALLY PAID");
    await move(books, partial, "pay", pay, 400);
    await move(
      books,
      partial,
      "pay",
      { ...pay, amount: "150", reference: "OVER" },
      400,
    );
    const final = {
      ...pay,
      reference: "TEST-TWO",
      amount: "148.00",
      method: "Check",
      requestKey: randomUUID(),
    };
    await move(books, partial, "pay", final);
    await move(books, partial, "pay", final);
    const paid = await read(inv);
    assert.equal(paid.status, "PAID");
    assert.equal(paid.payments.length, 2);
    mkdirSync("test-results", { recursive: true });
    for (const [name, data] of Object.entries({
      estimate: doc,
      invoice: { id: inv },
      receipt: { id: inv, payment: paid.payments[1].id },
    })) {
      const r = await send(owner, "pdf", data);
      assert.equal(r.status(), 200, name);
      assert.match(r.headers()["cache-control"], /no-store/);
      const pdf = await r.body();
      assert.equal(pdf.subarray(0, 5).toString(), "%PDF-");
      assert.ok(pdf.length > 15000);
      writeFileSync("test-results/finance-" + name + ".pdf", pdf);
    }
    await move(owner, paid, "refund", {
      amount: "5",
      reference: "RETURN-A",
      day: todayET,
      original: paid.payments[0].id,
    });
    const adjusted = await read(inv);
    assert.equal(adjusted.paid, 19300);
    await move(owner, adjusted, "reverse", {
      amount: "45",
      reference: "FIX-ONE",
      day: todayET,
      original: paid.payments[0].id,
    });
    const dueDoc = await move(books, await read(extra.id), "convert", {
      due,
      terms,
    });
    await age(dueDoc.id, "ISSUED");
    assert.equal((await read(dueDoc.id)).status, "OVERDUE");
    const report = await op(books, "list", { job, tab: "Receivables" });
    assert.equal(report.metrics.Overdue, "4511");
    assert.equal(report.metrics.Outstanding, "9511");
    assert.equal(
      (await op(books, "list", { job, tab: "Payments", q: "TEST-TWO" })).rows
        .length,
      1,
    );
    const types = (
      await query(
        'SELECT DISTINCT type FROM "OutboxEvent" WHERE "leadId" IS NULL AND attempts=0',
      )
    ).rows.map((r) => r.type);
    for (const t of [
      "estimate.created",
      "estimate.accepted",
      "invoice.issued",
      "invoice.overdue",
      "invoice.paid",
      "payment.recorded",
    ])
      assert.ok(types.includes(t));
    await assert.rejects(
      query('UPDATE "FinanceDoc" SET total=1 WHERE id=$1', [inv]),
    );
    await assert.rejects(
      query('DELETE FROM "FinanceEvent" WHERE "docId"=$1', [inv]),
    );
    await assert.rejects(
      query('UPDATE "PaymentEntry" SET amount=1 WHERE "docId"=$1', [inv]),
    );
    console.log(
      "PASS finance conversions, billing and payment races, private PDF, linked change, balance, outbox and audit",
    );
    const ctx = await browser.newContext({
      storageState: await owner.storageState(),
      viewport: { width: 1440, height: 940 },
    });
    const page = await ctx.newPage();
    async function shot(url, selector, name) {
      const started = Date.now();
      await page.goto(origin + url);
      await page.locator(selector).first().waitFor({ timeout: 12000 });
      console.log("Finance ready ms", name, Date.now() - started);
      assert.ok(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= globalThis.innerWidth,
        ),
        name,
      );
      const issues = (
        await new AxeBuilder({ page })
          .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
          .analyze()
      ).violations;
      assert.deepEqual(
        issues.map((v) => [v.id, v.nodes[0].target]),
        [],
      );
      await page.screenshot({
        path: "test-results/finance-" + name + ".png",
        fullPage: true,
      });
    }
    await shot("/admin/finance?tab=Invoices", "a.record", "dashboard");
    await shot("/admin/finance?item=" + inv, ".sum", "invoice");
    await shot(
      "/admin/finance?job=" + job,
      "fieldset,button:has-text('Add service')",
      "editor",
    );
    await page.getByRole("button", { name: "+ Add service" }).click();
    await page.getByLabel("Service & price").selectOption("duct");
    await page.getByLabel("Valid through").fill(due);
    await page.getByLabel("Service terms").fill(terms);
    await page.getByLabel("Reason or evidence").fill("Synthetic browser test");
    await page.getByRole("button", { name: "Create estimate" }).click();
    await page.locator(".sum").waitFor();
    await page.setViewportSize({ width: 390, height: 844 });
    await shot("/admin/finance?tab=Payments", "a.record", "mobile");
    await shot("/admin/finance?item=" + accepted.id, ".sum", "estimate");
    await ctx.close();
    console.log("PASS finance desktop, mobile, browser creation and axe");
    await move(owner, await read(dueDoc.id), "void");
    const corrected = await move(owner, await read(dueDoc.id), "correct", {
      terms,
      due,
    });
    assert.equal((await read(corrected.id)).source.id, dueDoc.id);
  };
}
