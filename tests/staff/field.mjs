import { financeSuite } from "./finance.mjs";
import { fieldNotes } from "./timeline.mjs";
import { add, today } from "../../src/crm/time.ts";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import sharp from "sharp";
import { AxeBuilder } from "@axe-core/playwright";
export async function fieldSuite({
  password,
  browser,
  origin,
  tech,
  owner,
  manager,
  dispatch,
  books,
  own,
  query,
  op,
  read,
  moveAway,
  moveBack,
}) {
  const id = own.id;
  const verifyRevoked = await fieldNotes({
    origin,
    owner,
    dispatch,
    tech,
    books,
    visit: id,
    query,
  });
  const finishFinance = await financeSuite({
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
  });
  const api = (ctx, action, data = {}) =>
    ctx.post(origin + "/api/crm", {
      headers: { origin },
      data: { area: "field", action, ...data },
    });
  const act = async (ctx, action, data = {}, code = 200) => {
    const r = await api(ctx, action, data);
    const out = await r.json();
    assert.equal(
      r.status(),
      code,
      action + " " + r.status() + " " + (out.error || ""),
    );
    return out;
  };
  const detail = () => act(tech, "detail", { id });
  const pageFor = async (c) => {
    const ctx = await browser.newContext({
      viewport: { width: 390, height: 844 },
      storageState: await c.storageState(),
    });
    const p = await ctx.newPage();
    p.setDefaultTimeout(9000);
    p.on("dialog", (d) => d.accept());
    return p;
  };
  const shot = async (p, name) => {
    await p.locator(".field .body:not([disabled])").waitFor();
    assert.ok(
      await p.evaluate(
        () =>
          document.documentElement.scrollWidth <=
          document.documentElement.clientWidth,
      ),
      name,
    );
    const axe = await new AxeBuilder({ page: p })
      .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
      .analyze();
    assert.deepEqual(
      axe.violations.map((v) => [v.id, v.nodes[0]?.target]),
      [],
      name +
        " " +
        JSON.stringify(axe.violations.map((v) => [v.id, v.nodes[0]?.target])),
    );
    await p.screenshot({
      path: "test-results/field-" + name + ".png",
      fullPage: true,
    });
  };
  const btn = (p, name) => p.getByRole("button", { name, exact: true }).click();
  const board = await act(tech, "board", { mode: "home" });
  assert.ok(board.visits.some((v) => v.id === id));
  assert.doesNotMatch(
    JSON.stringify(board),
    /cents|@example|customerId|phone|notes/,
  );
  for (const ctx of [books, dispatch]) await act(ctx, "detail", { id }, 403);
  await act(tech, "detail", { id: randomUUID() }, 403);
  await act(tech, "detail", { id, role: "OWNER" }, 400);
  await act(tech, "templates", {}, 403);
  await act(tech, "approve", { id }, 403);
  await op(
    tech,
    "approveMyWork",
    { id, version: String(own.version), confirm: "yes" },
    403,
  );
  await act(manager, "templates", {}, 403);
  const page = await pageFor(tech);
  await page.goto(origin + "/admin/field");
  await page.locator(".feature").waitFor();
  await shot(page, "dashboard");
  await btn(page, "My schedule");
  await page.locator(".stop").first().waitFor();
  await shot(page, "schedule");
  await btn(page, "Week");
  await page.locator(".stop").first().waitFor();
  await btn(page, "Month");
  await page.locator(".month").waitFor();
  await shot(page, "mobile");

  await page.goto(origin + "/admin/field?item=" + id);
  await page.getByText("Visit history").waitFor();
  await shot(page, "details");
  const raw = await sharp({
    create: { width: 640, height: 480, channels: 3, background: "#27634b" },
  })
    .withMetadata({ orientation: 6 })
    .png()
    .toBuffer();
  const upload = (input, version, name = "fixture.png", key = randomUUID()) =>
    tech.post(origin + "/api/crm", {
      headers: {
        origin,
        "x-visit": id,
        "x-version": String(version),
        "x-request-key": key,
        "x-filename": name,
        "x-category": "Before",
        "content-type": "image/png",
      },
      data: input,
    });
  for (const [input, name] of [
    [Buffer.from("<svg/>"), "x.png"],
    [Buffer.alloc(6 * 1024 * 1024 + 1), "oversize.png"],
    [raw, "../bad.png"],
    [raw, "fake.jpg"],
    [raw.subarray(0, 35), "cut.png"],
    [
      await sharp({
        create: { width: 4400, height: 10, channels: 3, background: "white" },
      })
        .png()
        .toBuffer(),
      "wide.png",
    ],
  ])
    assert.equal((await upload(input, own.version, name)).status(), 400);
  const key = randomUUID();
  assert.equal(
    (await upload(raw, own.version, "fixture.png", key)).status(),
    200,
  );
  assert.equal(
    (await upload(raw, own.version, "fixture.png", key)).status(),
    200,
  );
  const v = await detail();
  assert.equal(v.photos.length, 1);
  const p = v.photos[0],
    get = { id, photo: p.id, expires: String(v.expires), ticket: p.ticket };
  const image = await api(tech, "picture", get);
  assert.equal(image.status(), 200);
  assert.ok(image.headers()["cache-control"].includes("no-store"));
  const meta = await sharp(await image.body()).metadata();
  assert.equal(meta.format, "webp");
  assert.equal(meta.exif, undefined);
  assert.equal(meta.width, 480);
  await act(tech, "picture", { ...get, photo: randomUUID() }, 403);
  await act(tech, "picture", { ...get, expires: "0" }, 403);
  await act(owner, "picture", get, 403);
  await moveAway(v.version);
  await btn(page, "On My Way");
  await page.getByText(/Access changed/).waitFor();
  assert.equal(await page.locator(".next-step").count(), 0);
  await verifyRevoked();
  await act(tech, "detail", { id }, 403);
  await act(tech, "picture", get, 403);
  assert.equal((await upload(raw, v.version)).status(), 403);
  await moveBack(v.version + 1);
  await page.reload();
  await page.getByText("Appointment awaiting confirmation").waitFor();
  await page.getByText("Contact Dispatcher").click();
  await page.getByText(/Ask your dispatcher/).waitFor();
  await shot(page, "confirmation");
  assert.equal(
    await page.getByRole("button", { name: "On My Way" }).count(),
    0,
  );
  const confirm = { id, status: "CONFIRMED", version: String(v.version + 2) };
  await op(tech, "transition", confirm, 403);
  await op(dispatch, "transition", confirm);
  await btn(page, "Check confirmation");
  const travel = page.getByRole("button", { name: "On My Way", exact: true });
  await travel.waitFor();
  assert.ok(
    await travel.evaluate((el) => {
      const box = el.getBoundingClientRect();
      return (
        box.top >= 0 &&
        box.bottom < globalThis.innerHeight &&
        el.contains(
          document.elementFromPoint(
            box.left + box.width / 2,
            box.top + box.height / 2,
          ),
        )
      );
    }),
  );
  for (const [label, stage] of [
    ["On My Way", "EN_ROUTE"],
    ["Arrived", "ARRIVED"],
    ["Start Work", "IN_PROGRESS"],
    ["Pause Work", "PAUSED"],
    ["Resume Work", "IN_PROGRESS"],
  ]) {
    await btn(page, label);
    await page.locator(".field .body:not([disabled])").waitFor();
    assert.equal((await detail()).stage, stage);
    assert.equal(await page.locator(".next-step").count(), 1);
  }
  const version = v.version + 8;
  assert.equal((await detail()).version, version);
  for (const ctx of [tech, owner, dispatch])
    await op(
      ctx,
      "transition",
      { id, status: "COMPLETED", version: String(version) },
      400,
    );
  const base = await detail();
  const data = {
    id,
    version: String(version),
    templateVersions: JSON.stringify(base.templates.map((t) => t.version)),
    requestKey: randomUUID(),
    report: JSON.stringify(base.report),
  };
  await act(tech, "submit", data, 400);
  await act(
    tech,
    "draft",
    { ...data, report: JSON.stringify({ ...base.report, cents: 100 }) },
    400,
  );
  const twins = await Promise.all([
    api(tech, "draft", data),
    api(tech, "draft", { ...data, requestKey: randomUUID() }),
  ]);
  assert.deepEqual(twins.map((x) => x.status()).sort(), [200, 409]);
  const saved = twins[0].status() === 200 ? data : null;
  if (saved) {
    assert.equal((await act(tech, "draft", saved)).replay, true);
    await act(tech, "draft", { ...saved, version: "99" }, 409);
  }
  const original = base.templates[0];
  await act(owner, "publish", {
    code: original.code,
    version: String(original.version),
    items: JSON.stringify([
      { label: "Next version only", required: true, photo: true },
    ]),
  });
  assert.deepEqual((await detail()).templates, base.templates);
  await page.reload();
  await btn(page, "Photos");
  await page.locator("figure img").first().waitFor();
  await page.getByLabel("Category").selectOption("After");
  await page
    .getByLabel("Choose photo")
    .setInputFiles({ name: "after.png", mimeType: "image/png", buffer: raw });
  await page.getByText("Private photo saved").waitFor();
  await page.locator("figure img").nth(1).waitFor();
  await shot(page, "photos");
  await btn(page, "Complete Checklist");
  const controls = page.getByRole("combobox", { name: "Result", exact: true });
  await controls.first().waitFor();
  assert.equal(await controls.count(), base.report.results.length);
  for (const el of await controls.all()) await el.selectOption("Done");
  await shot(page, "checklist");
  await btn(page, "Continue to report →");
  await page.getByLabel("Actual service date").fill(add(today(), -1));
  await page.getByRole("checkbox").first().check();
  await page
    .getByLabel("Technician comments")
    .fill("Synthetic visit complete.");
  await btn(page, "+ Add recommendation");
  await page
    .getByLabel("Service", { exact: true })
    .fill("Dryer Vent Deep Cleaning");
  await page.getByLabel("Observed issue").fill("Synthetic observation");
  await page.getByLabel("Recommendation comment").fill("Review only");
  await page.getByLabel("Linked photo").selectOption(p.id);
  await btn(page, "Save draft");
  await page.getByText("Draft saved").waitFor();
  await shot(page, "report");
  await page.reload();
  await btn(page, "Report");
  assert.equal(
    await page.getByLabel("Technician comments").inputValue(),
    "Synthetic visit complete.",
  );
  // Today's recorded arrival and start must prevent an earlier service day,
  // even after a saved draft or an attempted Owner-only override.
  const priorDraft = await detail();
  assert.equal(priorDraft.report.serviceDate, add(today(), -1));
  for (const extra of [
    {},
    { dateCorrection: "yes", correctionReason: "Not authorized" },
  ]) {
    await act(
      tech,
      "submit",
      {
        ...data,
        version: String(priorDraft.version),
        requestKey: randomUUID(),
        report: JSON.stringify(priorDraft.report),
        early: "yes",
        ...extra,
      },
      400,
    );
  }
  assert.equal((await detail()).version, priorDraft.version);
  await page.getByLabel("Actual service date").fill(today());
  await btn(page, "Submit Report");
  await page.getByText("Report submitted for review").waitFor();
  await page.getByText("Awaiting Approval").waitFor();
  const submitted = await detail();
  assert.equal(submitted.stage, "SUBMITTED");
  assert.equal(submitted.report.serviceDate, today());
  const review = {
    id,
    version: String(submitted.version),
    reason: "",
    requestKey: randomUUID(),
  };
  await act(
    tech,
    "draft",
    { ...data, version: review.version, requestKey: randomUUID() },
    403,
  );
  await act(manager, "reject", review, 400);
  await act(manager, "changes", { ...review, reason: "Explain finding." });
  const resubmit = async () => {
    const d = await detail();
    return act(tech, "submit", {
      ...data,
      early: "yes",
      requestKey: randomUUID(),
      version: String(d.version),
      report: JSON.stringify({ ...d.report, notes: "Revised." }),
    });
  };
  const rev = await resubmit();
  await act(manager, "reject", {
    ...review,
    version: String(rev.version),
    reason: "Update evidence.",
    requestKey: randomUUID(),
  });
  await resubmit();
  const managerPage = await pageFor(manager);
  await managerPage.goto(origin + "/admin/field");
  await managerPage.locator('.stop[data-visit="' + id + '"]').click();
  await managerPage.getByText("Review decision").waitFor();
  await shot(managerPage, "review");
  await btn(managerPage, "Approve");
  await managerPage.getByText(/Report approved/).waitFor();
  const history = await act(manager, "detail", { id });
  assert.equal(history.stage, "COMPLETED");
  await finishFinance();
  assert.equal(history.revisions.length, 3);
  assert.equal(history.revisions[0].report.notes, "Synthetic visit complete.");
  assert.equal((await detail()).address, "");
  await act(tech, "picture", get, 403);
  const events = await query(
    'SELECT type FROM "OutboxEvent" WHERE operation LIKE $1 AND "leadId" IS NULL AND attempts=0',
    [id + ":%"],
  );
  for (const t of [
    "job.assigned",
    "job.rescheduled",
    "job.submitted",
    "job.completed",
  ])
    assert.ok(events.rows.some((r) => r.type === t));
  assert.ok((await read({ id })).visits[0].finished);
  await page.context().close();
  await managerPage.context().close();
  console.log(
    "PASS field scope, private images, mobile execution, revisions, review and dormant outbox",
  );
}
