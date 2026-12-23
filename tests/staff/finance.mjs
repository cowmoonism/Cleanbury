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
      {
        ...base(),
        ...step,
        id: d.id,
        version: String(d.version),
        ...(["issue", "issuePay"].includes(action)
          ? { reviewStamp: d.review?.stamp }
          : {}),
        ...data,
      },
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
    scopeStamp: opts.scopeStamp,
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
  for (const ctx of [tech, dispatch, manager, books]) {
    await op(ctx, "receiptOptions", { job }, 403);
    await op(ctx, "saleHistory", { customer: randomUUID() }, 403);
    await op(ctx, "quickReceipt", { ...step, ...base(), job }, 403);
  }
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
  await op(manager, "create", { ...draft, ...base(), scopeStamp: "" }, 409);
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
    scopeStamp: opts.scopeStamp,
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
    draft.scopeStamp = options.scopeStamp;
    const recommendation = options.suggestions[0].key;
    const proposal = () =>
      op(manager, "create", {
        ...base(),
        job,
        scopeStamp: options.scopeStamp,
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
    draft.scopeStamp = (await op(manager, "options", { job })).scopeStamp;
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
            ...(action === "issue" ? { reviewStamp: d.review?.stamp } : {}),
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
    assert.equal(
      (await op(manager, "list", { tab: "Estimates", job })).jobAction.invoice,
      undefined,
    );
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
    assert.equal(paid.entries[0].transaction.number, paid.payments[1].number);
    assert.ok(paid.payments.every((p) => p.actor.endsWith(" · Accountant")));
    assert.ok(paid.entries.every((e) => !e.actor.match(/^[a-f\d-]{36}$/i)));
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
    const events = async () =>
      (
        await query(
          `SELECT 1 FROM "OutboxEvent" WHERE type='invoice.overdue' AND operation=$1`,
          [dueDoc.id + ":1"],
        )
      ).rowCount;
    assert.equal(
      await events(),
      0,
      "An accountant read must not enqueue overdue notices",
    );
    await op(owner, "list", { job, tab: "Receivables" });
    assert.equal(await events(), 1);
    await op(owner, "list", { job, tab: "Receivables" });
    assert.equal(await events(), 1, "Duplicate overdue notice");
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
    await shot("/admin/finance?item=" + inv, ".paper > .sum", "invoice");
    const secondReceipt = page.locator(
      '[id="' + paid.payments[1].number + '"]',
    );
    await secondReceipt.getByRole("button", { name: "View receipt" }).click();
    const customerReceipt = page.getByRole("dialog", {
      name: "Customer receipt",
    });
    const receiptText = await customerReceipt.innerText();
    assert.ok(receiptText.includes(paid.payments[1].number));
    assert.match(receiptText, /\$148\.00/);
    assert.match(receiptText, /Balance at receipt \$0\.00/);
    assert.match(receiptText, /Refund \$5\.00/);
    assert.match(receiptText, /Reversal \$45\.00/);
    assert.ok(receiptText.includes(paid.payments[0].number));
    assert.match(receiptText, /Current balance \$50\.00/);
    assert.doesNotMatch(
      receiptText,
      /Recorded by|Accountant|TEST-TWO|AUTO-|Owner|Internal note/,
    );
    await page.setViewportSize({ width: 390, height: 740 });
    const beforeRetry = (await read(inv)).payments;
    const failure = customerReceipt.locator(".pdf-feedback");
    const retry = customerReceipt.getByRole("button", { name: /^Retry/ });
    const cases = [
      [500, /generation failed/],
      [401, /Session expired/],
      [403, /Permission denied/],
      [0, /Network unavailable/],
      [429, /service is busy/],
    ];
    await page.route("**/api/crm", async (route) => {
      const data = route.request().postDataJSON();
      if (data?.action !== "pdf" || !cases.length) return route.continue();
      const [status] = cases.shift();
      if (!status) return route.abort("internetdisconnected");
      await route.fulfill({
        status,
        headers: { "Retry-After": "1" },
        body: "INTERNAL_EXCEPTION",
      });
    });
    for (const [status, pattern] of [...cases]) {
      if (status === 500)
        await customerReceipt
          .getByRole("button", { name: /Preview PDF/ })
          .click();
      else await retry.click();
      await failure.filter({ hasText: pattern }).waitFor();
      assert.doesNotMatch(await failure.innerText(), /INTERNAL_EXCEPTION/);
      await page.waitForFunction(() =>
        globalThis.document.activeElement?.classList.contains("pdf-feedback"),
      );
      assert.ok(
        await failure.evaluate((el) => {
          const b = el.getBoundingClientRect();
          return b.top >= 0 && b.bottom < globalThis.innerHeight - 48;
        }),
      );
      if (status === 429) assert.ok(await retry.isDisabled());
    }
    await retry.click();
    await customerReceipt.getByText("PDF ready for review.").waitFor();
    await page.unroute("**/api/crm");
    assert.deepEqual((await read(inv)).payments, beforeRetry);
    await customerReceipt
      .getByRole("button", { name: "Close", exact: true })
      .click();
    await page.setViewportSize({ width: 1440, height: 940 });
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
    await page.locator(".paper > .sum").waitFor();
    await page.setViewportSize({ width: 390, height: 844 });
    await shot("/admin/finance?tab=Payments", "a.record", "mobile");
    await shot(
      "/admin/finance?item=" + accepted.id,
      ".paper > .sum",
      "estimate",
    );
    await ctx.close();
    console.log("PASS finance desktop, mobile, browser creation and axe");
    await move(owner, await read(dueDoc.id), "void");
    const corrected = await move(owner, await read(dueDoc.id), "correct", {
      terms,
      due,
    });
    assert.equal((await read(corrected.id)).source.id, dueDoc.id);
    assert.equal(
      (await op(owner, "receiptOptions", { id: dueDoc.id })).state,
      "VOID",
    );
    const choice = await op(owner, "receiptOptions", { job });
    assert.equal(choice.kind, "choose");
    assert.ok(choice.invoices.some((x) => x.id === inv));
    assert.ok((await op(owner, "receiptOptions", { id: inv })).adjusted);
    const previous = await read(inv);
    assert.equal(previous.paid, 14800);
    const returned = {
      ...base(),
      ...step,
      id: previous.id,
      version: String(previous.version),
      amount: "148.00",
      day: todayET,
      original: paid.payments[1].id,
    };
    const attempts = await Promise.all(
      [returned, { ...returned, ...base() }].map(async (data) => ({
        data,
        result: await send(owner, "refund", data),
      })),
    );
    assert.deepEqual(attempts.map((x) => x.result.status()).sort(), [200, 409]);
    await op(owner, "refund", attempts.find((x) => x.result.ok()).data);
    const zero = await read(inv);
    assert.equal(zero.paid, 0);
    assert.equal(zero.payments.length, 5);
    const entry = {
      day: todayET,
      amount: "10",
      method: "Credit Card",
      requestKey: randomUUID(),
    };
    await move(books, zero, "pay", { ...entry, note: "CVV test" }, 400);
    await move(books, zero, "pay", { ...entry, method: "Unsupported" }, 400);
    await move(books, zero, "pay", entry);
    // Retry after the original response went unread. A new amount is a different intent.
    await move(books, zero, "pay", entry);
    await move(books, zero, "pay", { ...entry, amount: "11" }, 403);
    for (const [method, amount] of [
      ["Debit Card", "20"],
      ["ACH", "30"],
      ["Other", "138"],
    ]) {
      await move(books, await read(inv), "pay", {
        day: todayET,
        method,
        amount,
      });
    }
    const repaid = await read(inv);
    assert.equal(repaid.status, "PAID");
    assert.equal(repaid.paid, 19800);
    assert.equal(repaid.payments.length, 9);
    assert.deepEqual(repaid.payments.slice(0, 2), paid.payments);
    assert.deepEqual(
      repaid.payments.slice(-4).map((p) => p.totalPaid),
      [1000, 3000, 6000, 19800],
    );
    const ledger = await op(books, "list", {
      tab: "Payments",
      q: repaid.number,
      job,
    });
    assert.equal(ledger.rows.length, 9);
    assert.ok(
      ledger.rows.every(
        (r) => r.parent === repaid.number && r.actor.includes(" · "),
      ),
    );
    assert.equal(
      ledger.rows.find((r) => r.number === paid.payments[0].number).balance,
      14800,
    );
    assert.equal(
      ledger.rows.find((r) => r.number === paid.payments[1].number).balance,
      0,
    );
    const metrics = ledger.metrics;
    assert.equal(
      BigInt(metrics["Net payments"]),
      BigInt(metrics.Received) -
        BigInt(metrics.Refunds) -
        BigInt(metrics.Reversals),
    );
    console.log(
      "PASS external card labels, ACH, Other, full refund, repayment, changed retry, receipt balances and staff attribution",
    );

    const customer = accepted.customerId;
    const controls = await op(owner, "options", { mode: "compose", customer });
    assert.equal(controls.customers[0].id, customer);
    assert.ok(!controls.items.some((l) => l.serviceCode === "sanitize"));
    assert.ok(controls.items.every((l) => l.cost === null));
    for (const ctx of [books, dispatch, tech, manager])
      await op(ctx, "options", { mode: "compose" }, 403);
    const dryer = {
      item: "dryer",
      priceRevision: controls.items.find((i) => i.id === "dryer").priceRevision,
      version: "1",
      qty: "1",
      price: "99.00",
      description: "Synthetic dryer service",
    };
    const material = {
      name: "Sample material",
      type: "Material",
      qty: "1.125",
      price: "1.00",
      description: "Synthetic material",
    };
    const standalone = {
      ...base(),
      customer,
      customerStamp: controls.customers[0].stamp,
      due,
      terms,
      kind: "INVOICE",
      address: "Test fixture, CT",
      region: "CT",
      lines: JSON.stringify([dryer, material]),
      policy: "Senior",
      fixed: "9.90",
    };
    for (const ctx of [manager, books, tech, dispatch])
      await op(ctx, "compose", standalone, 403);
    assert.ok(controls.customers[0].stamp);
    for (const customerStamp of ["", "stale"])
      await op(owner, "compose", { ...standalone, customerStamp }, 409);
    await op(
      owner,
      "compose",
      {
        ...standalone,
        lines: JSON.stringify([{ ...dryer, priceRevision: "" }]),
      },
      409,
    );
    await op(owner, "compose", { ...standalone, propertyStamp: "stale" }, 409);
    await op(owner, "compose", { ...standalone, total: "1" }, 400);
    await op(owner, "compose", { ...standalone, job }, 400);
    await op(
      owner,
      "compose",
      { ...standalone, lines: JSON.stringify([dryer, dryer]) },
      400,
    );
    await op(
      owner,
      "compose",
      {
        ...standalone,
        lines: JSON.stringify([
          dryer,
          { ...material, description: "Enviro-CON treatment" },
        ]),
      },
      400,
    );
    await op(
      owner,
      "compose",
      {
        ...standalone,
        lines: JSON.stringify([dryer, { ...material, name: "Sani-tizing" }]),
      },
      400,
    );
    await op(
      owner,
      "compose",
      {
        ...standalone,
        lines: JSON.stringify([dryer, { ...material, tax: "Disinfect" }]),
      },
      400,
    );
    await op(owner, "compose", { ...standalone, fixed: "15.00" }, 400);
    const standaloneId = await op(owner, "compose", standalone);
    assert.deepEqual(await op(owner, "compose", standalone), standaloneId);
    let draftInvoice = await read(standaloneId.id);
    assert.equal(draftInvoice.jobId, null);
    assert.equal(draftInvoice.total, 9023);
    assert.equal(draftInvoice.snapshot.bps, null);
    assert.equal(draftInvoice.snapshot.lines[1].amount, 113);
    for (const ctx of [books, manager, tech, dispatch]) {
      await op(ctx, "detail", standaloneId, 403);
      await op(ctx, "pdf", standaloneId, 403);
    }
    assert.equal(
      (await op(books, "list", { tab: "Invoices", q: draftInvoice.number }))
        .rows.length,
      0,
    );
    const tax = await op(owner, "tax", {
      ...base(),
      ...step,
      bps: "500",
      region: "CT",
    });
    const estimate = await op(owner, "compose", {
      ...standalone,
      ...base(),
      kind: "ESTIMATE",
      rule: tax.id,
    });
    assert.equal((await read(estimate.id)).total, 9474);
    await move(owner, draftInvoice, "issue", { reviewStamp: "" }, 409);
    // A second writer commits contact edits while the first tab retains the draft.
    const original = (
      await query('SELECT email, phone FROM "Customer" WHERE id=$1', [customer])
    ).rows[0];
    const changeContact = (email, phone) =>
      query(
        'UPDATE "Customer" SET email=$2, phone=$3,"updatedAt"=clock_timestamp() WHERE id=$1',
        [customer, email, phone],
      );
    try {
      await changeContact(
        original.email,
        original.phone === "+12025550192" ? "+12025550193" : "+12025550192",
      );
      await op(owner, "compose", { ...standalone, ...base() }, 409);
      await move(owner, draftInvoice, "issue", {}, 409);
      const stale = await read(standaloneId.id);
      assert.equal(stale.review.changed, true);
      assert.deepEqual(stale.snapshot, draftInvoice.snapshot);
      await move(owner, stale, "issue", {}, 400);
    } finally {
      await changeContact(original.email, original.phone);
    }
    draftInvoice = await read(standaloneId.id);
    assert.equal(draftInvoice.review.changed, false);
    const payment = { ...base(), day: todayET, amount: "15", method: "Zelle" };
    await move(
      owner,
      draftInvoice,
      "issuePay",
      { ...payment, amount: "200" },
      400,
    );
    assert.equal((await read(standaloneId.id)).state, "DRAFT");
    await move(owner, draftInvoice, "issuePay", payment);
    await move(owner, draftInvoice, "issuePay", payment);
    const partialInvoice = await read(standaloneId.id);
    assert.equal(partialInvoice.paid, 1500);
    assert.equal(partialInvoice.payments.length, 1);
    assert.equal(partialInvoice.payments[0].totalPaid, 1500);
    const partialPdf = await send(owner, "pdf", standaloneId);
    assert.equal(partialPdf.status(), 200);
    writeFileSync(
      "test-results/finance-partially-paid.pdf",
      await partialPdf.body(),
    );
    const receipts = await op(owner, "list", {
      tab: "Receipts",
      customer,
      method: "Zelle",
      q: partialInvoice.number,
    });
    assert.equal(receipts.rows.length, 1);
    assert.equal(receipts.rows[0].balance, 7523);
    assert.equal(receipts.rows[0].parent, partialInvoice.number);
    assert.match(receipts.rows[0].actor, / · Owner$/);
    const mock = {
      recipientStamp: partialInvoice.recipientStamp,
      recipientReviewed: "yes",
      recipient:
        partialInvoice.snapshot.contact
          .split(" · ")
          .find((v) => v.includes("@")) || "",
      ...base(),
      id: partialInvoice.id,
      version: String(partialInvoice.version),
      payment: partialInvoice.payments[0].id,
    };
    await op(owner, "mock", { ...mock, recipientStamp: "stale" }, 409);
    await op(owner, "mock", { ...mock, recipientReviewed: "" }, 400);
    await op(
      owner,
      "mock",
      { ...mock, recipient: "wrong@example.invalid" },
      400,
    );
    await op(owner, "mock", mock);
    await op(owner, "mock", mock);
    await op(tech, "processMock", { requestKey: mock.requestKey }, 403);
    const drain = () =>
      op(owner, "processMock", { requestKey: mock.requestKey });
    assert.equal((await drain()).state, "SIMULATED");
    assert.equal((await drain()).state, "SIMULATED");
    await op(owner, "mock", { ...mock, ...base() }, 400);
    const resend = { ...mock, ...base(), previous: "1" };
    await op(owner, "resend", resend);
    const cancellation = { requestKey: resend.requestKey };
    await op(tech, "cancelMock", cancellation, 403);
    assert.equal(
      (await op(owner, "cancelMock", cancellation)).state,
      "CANCELLED",
    );
    assert.equal(
      (await op(owner, "processMock", cancellation)).state,
      "CANCELLED",
    );
    assert.equal((await read(standaloneId.id)).deliveries.length, 2);
    const queued = { ...mock, ...base(), previous: "2" };
    await op(owner, "resend", queued);
    try {
      const email = randomUUID() + "@example.invalid";
      await changeContact(email, original.phone);
      await op(owner, "resend", { ...mock, ...base(), previous: "3" }, 409);
      assert.equal(
        (await op(owner, "processMock", { requestKey: queued.requestKey }))
          .state,
        "SUPERSEDED",
      );
      const updated = await read(standaloneId.id);
      assert.equal(updated.recipient, email);
      assert.notEqual(updated.recipientStamp, partialInvoice.recipientStamp);
      assert.deepEqual(updated.snapshot, partialInvoice.snapshot);
      assert.deepEqual(updated.payments, partialInvoice.payments);
    } finally {
      await changeContact(original.email, original.phone);
    }
    await move(owner, partialInvoice, "pay", {
      day: todayET,
      amount: "75.23",
      method: "Cash",
    });
    const settled = await read(standaloneId.id);
    assert.equal(settled.status, "PAID");
    assert.deepEqual(
      settled.payments.map((p) => p.totalPaid),
      [1500, 9023],
    );
    const duplicate = await op(owner, "duplicate", {
      ...base(),
      id: settled.id,
      version: String(settled.version),
    });
    const copy = await read(duplicate.id);
    assert.equal(copy.state, "DRAFT");
    assert.notEqual(copy.number, settled.number);
    assert.equal(copy.payments.length, 0);
    assert.equal(copy.source, null);
    const overview = await op(owner, "list", { tab: "Overview", customer });
    assert.ok(
      overview.services.some((s) => s.name === settled.snapshot.lines[0].name),
    );
    assert.ok(overview.byMethod.some((s) => s.name === "Zelle"));
    console.log(
      "PASS owner-only standalone invoice, exact fractional materials, pinned tax, split receipts, mock delivery, duplicate draft and overview",
    );
  };
}
