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
  const draft = {
    kind: "INVOICE",
    job,
    due: add(today(), 14),
    reason,
    terms: "Test only. Do not pay.",
    requestKey: randomUUID(),
  };
  const [first, second] = await Promise.all([
    fin("compose", draft),
    fin("compose", draft),
  ]);
  assert.deepEqual(first, second);
  await fin("compose", { ...draft, requestKey: randomUUID() }, 400);
  const d = await fin("detail", first);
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
    password,
    reason,
    requestKey: randomUUID(),
    day: today(),
    method: "Cash",
    amount: "314.00",
  };
  await fin("issuePay", step);
  await fin("issuePay", step);
  const paid = await fin("detail", first);
  assert.equal(paid.payments.length, 1);
  assert.equal(paid.paid, 31400);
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
  assert.equal((await item("history", { id: created.id })).history.length, 4);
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
