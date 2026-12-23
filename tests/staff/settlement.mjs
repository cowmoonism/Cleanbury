import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { today, add } from "../../src/crm/time.ts";

// Continue the real local website journey. Closing the work alone must not bill anyone.
export async function settlement({ owner, origin, job, password, page }) {
  assert.ok(password, "Missing test step-up fixture");
  assert.equal(origin, "http://127.0.0.1:17848");
  async function send(area, action, data, expected = 200) {
    const r = await owner.post(origin + "/api/crm", {
      headers: { origin },
      data: { area, action, ...data },
    });
    if (r.status() !== expected)
      assert.fail(
        action +
          " " +
          r.status() +
          " " +
          ((await r.json()).error || "Unexpected response"),
      );
    if (action === "pdf") return r.body();
    return r.json();
  }
  const fin = (action, data, status) => send("finance", action, data, status);
  const item = (action, data, status) => send("items", action, data, status);
  const reason = "Synthetic settlement";
  const options = (await fin("options", { mode: "compose", job })).job;
  const draft = {
    revision: String(options.revision),
    customerStamp: options.customerStamp,
    propertyStamp: options.propertyStamp,
    jobStamp: options.jobStamp,
    serviceDays: JSON.stringify(options.serviceDays.map((v) => v.reported)),
    kind: "INVOICE",
    job,
    due: add(today(), 14),
    reason,
    terms: "Test only. Do not pay.",
    requestKey: randomUUID(),
  };
  const quickPreview = await fin("receiptOptions", { job });
  assert.equal(quickPreview.state, "NEW");
  assert.equal(quickPreview.total, 31400);
  const quick = {
    requestKey: randomUUID(),
    reason,
    job,
    serviceDays: draft.serviceDays,
    id: "",
    version: "",
    stamp: quickPreview.stamp,
    amount: "314.00",
    day: today(),
    method: "Cash",
    password,
    confirm: "yes",
  };
  await fin("quickReceipt", { ...quick, confirm: "" }, 403);
  await fin("quickReceipt", { ...quick, password: "" }, 403);
  await fin("quickReceipt", { ...quick, stamp: "" }, 409);
  for (const patch of [
    { method: "" },
    { amount: "314.01" },
    { amount: "-1" },
    { amount: "0" },
    { amount: "1.123" },
    { day: add(today(), -1) },
    { day: add(today(), 1) },
    { note: "CVV 999" },
  ]) {
    await fin("quickReceipt", { ...quick, ...patch }, 400);
  }
  assert.equal((await fin("list", { tab: "Invoices", job })).rows.length, 0);
  for (const key of ["revision", "customerStamp", "propertyStamp", "jobStamp"])
    await fin("compose", { ...draft, [key]: "" }, 409);
  await fin("compose", { ...draft, serviceDays: "[]" }, 400);
  assert.ok(options.serviceDays.length);
  const manual = options.serviceDays.map((v) => add(v.reported, -1));
  await fin("compose", { ...draft, serviceDays: JSON.stringify(manual) }, 400);
  await fin(
    "compose",
    {
      ...draft,
      serviceDays: JSON.stringify(
        options.serviceDays.map(() => add(today(), 1)),
      ),
      dateReason: "Future day",
    },
    400,
  );
  const [first, second] = await Promise.all([
    fin("compose", draft),
    fin("compose", draft),
  ]);
  assert.deepEqual(first, second);
  await fin("compose", { ...draft, requestKey: randomUUID() }, 400);
  const d = await fin("detail", first);
  assert.deepEqual(
    d.snapshot.serviceDays.map((v) => v.date),
    options.serviceDays.map((v) => v.reported),
  );
  assert.equal(
    d.snapshot.serviceDate,
    options.serviceDays
      .map((v) => v.reported)
      .sort()
      .at(-1),
  );
  assert.match(d.snapshot.serviceDate, /^\d{4}-\d\d-\d\d$/);
  assert.equal(
    (await fin("list", { tab: "Invoices", job })).jobAction.invoice,
    d.id,
  );
  await fin(
    "editLines",
    {
      ...first,
      reason,
      version: String(d.version),
      requestKey: randomUUID(),
      lines: "[]",
    },
    403,
  );
  assert.equal(d.total, 31400);
  assert.equal(d.paid, 0);
  assert.equal(
    d.snapshot.lines.filter((l) => l.code === "fresh-home").length,
    1,
  );
  const step = {
    ...first,
    version: String(d.version),
    confirm: "yes",
    reviewStamp: d.review.stamp,
    password,
    reason,
    requestKey: randomUUID(),
    day: today(),
    method: "Cash",
    amount: "314.00",
  };
  await fin("issuePay", { ...step, reviewStamp: "stale" }, 409);
  await fin("issuePay", step);
  await fin("issuePay", step);
  const paid = await fin("detail", first);
  assert.equal(paid.payments.length, 1);
  assert.equal(paid.paid, 31400);
  const full = await fin("receiptOptions", { job });
  assert.equal(full.id, paid.id);
  assert.equal(full.paid, full.total);
  assert.equal(full.receipts[0].number, paid.payments[0].number);
  await fin("quickReceipt", { ...quick, requestKey: randomUUID() }, 400);
  await fin(
    "quickReceipt",
    { ...quick, id: paid.id, version: full.version, requestKey: randomUUID() },
    400,
  );
  assert.match(paid.payments[0].actor, / · Owner$/);
  assert.ok(
    (await fin("options", { mode: "compose" })).recentCustomerIds.includes(
      d.customerId,
    ),
  );
  const receipt = { ...first, payment: paid.payments[0].id };
  for (let i = 0; i < 2; i++)
    assert.equal(
      (await fin("pdf", receipt)).subarray(0, 5).toString(),
      "%PDF-",
    );
  assert.deepEqual((await fin("detail", first)).payments, paid.payments);
  console.log(
    "PASS Website 2.0 to Owner approval, Fresh Home, performed extra, invoice, one observed payment and two private receipt downloads",
  );
  const catalog = await item("list", {});
  const form = {
    name: "Sample clamp",
    type: "Material",
    category: "Parts",
    unit: "each",
    description: "Vent clamp",
    sku: "QA-CLAMP",
    price: "3.99",
    cost: "1.00",
    kind: "FIXED",
    requestKey: randomUUID(),
  };
  await item("save", { ...form, name: "EnviroCON" }, 400);
  const created = await item("save", form);
  assert.deepEqual(await item("save", form), created);
  const sale = {
    kind: "INVOICE",
    customer: d.customerId,
    customerStamp: options.customerStamp,
    due: d.due,
    reason,
    terms: d.snapshot.terms,
    requestKey: randomUUID(),
    region: "CT",
    address: "Sample site",
    lines: JSON.stringify([
      { item: created.id, version: "1", price: "3.99", qty: "1.5" },
    ]),
  };
  const labor = await item("save", {
    ...form,
    requestKey: randomUUID(),
    name: "Sample fitting labor",
    sku: "QA-LABOR",
    type: "Service",
    kind: "PLUS_PARTS",
  });
  await fin(
    "compose",
    {
      ...sale,
      requestKey: randomUUID(),
      lines: JSON.stringify([
        { item: labor.id, version: "1", price: "3.99", qty: "1" },
      ]),
    },
    400,
  );
  const saved = await fin("compose", sale);
  const edit = {
    ...form,
    id: created.id,
    version: "1",
    requestKey: randomUUID(),
    price: "5.00",
    description: "Updated clamp description",
    category: "Vent hardware",
  };
  await item("save", edit);
  await item("save", { ...edit, requestKey: randomUUID() }, 409);
  await item("archive", {
    id: created.id,
    version: "2",
    requestKey: randomUUID(),
  });
  await fin("compose", { ...sale, requestKey: randomUUID() }, 400);
  assert.equal((await fin("detail", saved)).total, 599);
  await item("restore", {
    id: created.id,
    version: "3",
    requestKey: randomUUID(),
  });
  const changes = (await item("history", { id: created.id })).history;
  assert.equal(changes.length, 4);
  assert.equal(changes[0].category, "Vent hardware");
  assert.equal(changes[0].description, edit.description);
  assert.equal(changes[3].description, form.description);
  const product = await item("save", {
    ...form,
    type: "Product",
    name: "Sample connector",
    sku: "QA-PRODUCT",
    requestKey: randomUUID(),
  });
  const copy = await item("save", {
    ...form,
    type: "Product",
    name: "Sample connector copy",
    sku: "QA-COPY",
    requestKey: randomUUID(),
  });
  assert.notEqual(product.id, copy.id);
  const custom = {
    type: "Material",
    name: "Custom test washer",
    qty: "2",
    price: "3.25",
    description: "Sample washer for invoice",
  };
  const oneOff = {
    ...sale,
    requestKey: randomUUID(),
    lines: JSON.stringify([custom]),
  };
  const standalone = await fin("compose", oneOff);
  assert.equal((await fin("detail", standalone)).total, 650);
  const history = await fin("saleHistory", { customer: d.customerId });
  assert.ok(history.stamp && history.job && history.doc);
  const prior = add(today(), -1);
  const saleDraft = {
    ...oneOff,
    requestKey: randomUUID(),
    saleDate: prior,
    lines: JSON.stringify([{ ...custom, qty: "1", price: "220.00" }]),
  };
  await fin("compose", saleDraft, 409);
  await fin(
    "compose",
    { ...saleDraft, separateSale: history.stamp, saleDate: add(today(), 1) },
    400,
  );
  const saleId = await fin("compose", {
    ...saleDraft,
    separateSale: history.stamp,
  });
  const target = await fin("receiptOptions", saleId);
  assert.equal(target.serviceLabel, "Service date · " + prior);
  assert.equal(target.state, "DRAFT");
  assert.equal(target.job, "");
  const partial = {
    ...quick,
    job: "",
    ...saleId,
    stamp: target.stamp,
    version: target.version,
    serviceDays: "[]",
    amount: "80.00",
    requestKey: randomUUID(),
  };
  await fin("quickReceipt", { ...partial, day: prior }, 400);
  const afterRejectedPayment = await fin("detail", saleId);
  assert.equal(afterRejectedPayment.state, "DRAFT");
  assert.equal(afterRejectedPayment.issued, null);
  assert.equal(afterRejectedPayment.payments.length, 0);
  assert.equal(afterRejectedPayment.version, Number(target.version));
  const [one, two] = await Promise.all([
    fin("quickReceipt", partial),
    fin("quickReceipt", partial),
  ]);
  assert.deepEqual(one, two);
  await fin("quickReceipt", { ...partial, method: "Check" }, 403);
  await fin("quickReceipt", { ...partial, requestKey: randomUUID() }, 409);
  const remainder = await fin("receiptOptions", saleId);
  assert.equal(remainder.total - remainder.paid, 14000);
  assert.equal(remainder.receipts.length, 1);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(origin + "/admin/finance?new=receipt&item=" + saleId.id);
  const receiptForm = page.locator(".receipt-form");
  await receiptForm.waitFor();
  assert.equal(await receiptForm.locator("button[hidden]:visible").count(), 0);
  assert.equal(await receiptForm.locator("[name=method]:checked").count(), 0);
  assert.equal(
    await receiptForm.locator("[name=amount]").inputValue(),
    "140.00",
  );
  await receiptForm.getByRole("radio", { name: "Check", exact: true }).check();
  await receiptForm.locator("[name=password]").fill(password);
  for (const field of ["amount", "password", "day", "method"])
    await receiptForm
      .locator("[name=" + field + "]")
      .first()
      .press("Enter");
  assert.equal(await receiptForm.locator("button[type=submit]").count(), 0);
  assert.equal((await fin("receiptOptions", saleId)).paid, 8000);
  assert.equal(
    await receiptForm.locator("[name=password]").evaluate((e) => !!e.value),
    true,
  );
  await receiptForm
    .getByRole("button", { name: "Confirm Payment & Create Receipt" })
    .click();
  const receiptDialog = page.getByRole("dialog", { name: "Customer receipt" });
  await receiptDialog.waitFor();
  assert.match(await receiptDialog.innerText(), /Balance at receipt \$0\.00/);
  await page.reload();
  await receiptDialog.waitFor();
  const settled = await fin("detail", saleId);
  assert.equal(settled.jobId, null);
  assert.equal(settled.status, "PAID");
  assert.deepEqual(
    settled.payments.map((p) => [p.method, p.amount]),
    [
      ["Cash", 8000],
      ["Check", 14000],
    ],
  );
  assert.deepEqual(await fin("quickReceipt", partial), one);
  assert.equal(one.payment, settled.payments[0].id);
  await page.goto(
    origin + "/admin/finance?tab=Receipts&customer=" + d.customerId,
  );
  await page
    .getByRole("heading", { name: "Customer financial overview" })
    .waitFor();
  await page.getByText("All finances", { exact: true }).first().waitFor();
  await page
    .locator("a.record")
    .filter({ hasText: settled.payments[0].number })
    .first()
    .click();
  await receiptDialog.waitFor();
  assert.ok(
    (await receiptDialog.innerText()).includes(settled.payments[0].number),
  );
  assert.match(await receiptDialog.innerText(), /Balance at receipt \$140\.00/);
  assert.deepEqual((await fin("detail", saleId)).payments, settled.payments);
  await page.goto(origin + "/admin/finance?new=receipt&item=" + standalone.id);
  await receiptForm
    .getByRole("radio", { name: "Credit Card", exact: true })
    .check();
  await receiptForm.locator("[name=password]").fill(password);
  let writes = 0;
  const interrupt = async (route) => {
    if (route.request().postDataJSON()?.action !== "quickReceipt")
      return route.continue();
    writes++;
    const response = await route.fetch();
    assert.equal(response.status(), 200);
    await route.abort("failed");
  };
  const endpoint = origin + "/api/crm";
  await page.route(endpoint, interrupt);
  try {
    await receiptForm
      .getByRole("button", { name: "Confirm Payment & Create Receipt" })
      .click();
    await receiptForm
      .getByRole("button", { name: "Check this payment" })
      .click();
    await receiptDialog.waitFor();
    const recovered = await fin("detail", standalone);
    assert.equal(writes, 1);
    assert.equal(recovered.payments.length, 1);
    assert.equal(recovered.paid, 650);
    assert.equal(recovered.payments[0].method, "Credit Card");
    assert.ok(
      (await receiptDialog.innerText()).includes(recovered.payments[0].number),
    );
  } finally {
    await page.unroute(endpoint, interrupt);
  }
  console.log(
    "PASS lost response resolved by exact payment lookup without reposting",
  );
  console.log(
    "PASS receipt rollback before issue, duplicate sale warning, split tender, concurrent replay, stale version, mobile payment, reload and original receipt recovery",
  );
  assert.ok(
    !(await item("list", {})).records.some((i) => i.name === custom.name),
  );
  const remember = {
    ...oneOff,
    requestKey: randomUUID(),
    lines: JSON.stringify([{ ...custom, save: "yes" }]),
  };
  const savedCustom = await fin("compose", remember);
  assert.deepEqual(await fin("compose", remember), savedCustom);
  assert.equal(
    (await item("list", {})).records.filter(
      (i) => i.name === custom.name && i.cents === 325,
    ).length,
    1,
  );
  assert.equal(
    (await fin("detail", saved)).snapshot.lines[0].description,
    form.description,
  );
  assert.deepEqual((await item("list", {})).base, catalog.base);
  console.log(
    "PASS item replay, stale revision, archive, restore, immutable pricing and unchanged service catalog",
  );
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(
    origin + "/admin/finance?new=invoice&customer=" + d.customerId,
  );
  const button = page.getByRole("button", { name: "Save draft & preview" });
  await button.waitFor();
  assert.ok(
    await button.evaluate((el) => {
      const r = el.getBoundingClientRect();
      return el.contains(
        document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2),
      );
    }),
    "Invoice action is covered on mobile",
  );
}
