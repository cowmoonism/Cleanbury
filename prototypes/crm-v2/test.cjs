const { chromium, firefox, webkit } = require("@playwright/test"),
  { AxeBuilder } = require("@axe-core/playwright"),
  assert = require("node:assert/strict");
const base = "http://127.0.0.1:17863/",
  errors = [];
async function pageFor(b, w = 1440, h = 900) {
  const ctx = await b.newContext({
    viewport: { width: w, height: h },
    timezoneId: "Asia/Tokyo",
  });
  const p = await ctx.newPage();
  p.setDefaultTimeout(5500);
  p.on("pageerror", (e) => {
    console.error(e.message, e.stack.slice(0, 260));
    errors.push(e.message);
  });
  p.on("console", (m) => {
    if (m.type() === "error") {
      errors.push(m.text());
      console.log(m.text().slice(0, 160));
    }
  });
  await p.clock.setFixedTime(new Date("2026-12-17T09:00Z"));
  await p.goto(base);
  await p.locator("h1").waitFor();
  return p;
}
async function nav(p, path) {
  await p.evaluate((dest) => (location.hash = dest), path);
  await p.waitForTimeout(110);
  await p.locator("h1").first().waitFor();
}

const fs = require("fs");
const dir = __dirname + "/shots/";
fs.mkdirSync(dir, { recursive: true });
const dims = [
  [320, 568],
  [360, 800],
  [375, 667],
  [390, 844],
  [393, 852],
  [402, 874],
  [430, 932],
  [768, 1024],
  [1024, 768],
  [1280, 720],
  [1366, 768],
  [1440, 900],
  [1920, 1080],
  [2560, 1440],
  [844, 390],
];
const paths = [
  "home",
  "leads",
  "leads/LD-1048",
  "booking/LD-1048",
  "calendar",
  "jobs",
  "jobs/JB-821",
  "customers",
  "customers/CU-301",
  "day",
  "finances",
  "reports",
  "website",
  "settings",
];
const overflow = [];
async function inspect(p, path) {
  let out = await p.evaluate(() => [
    document.documentElement.scrollWidth - innerWidth,
    ...Array.from(document.querySelectorAll("dialog[open]")).map(
      (e) => e.scrollWidth - e.clientWidth,
    ),
  ]);
  if (out.some((n) => n > 1)) {
    overflow.push([path, p.viewportSize().width, out]);
    if (overflow.length < 6) console.log("OVER", overflow.at(-1));
  }
}
async function matrix(engine) {
  const b = await engine.launch();
  try {
    const p = await pageFor(b);
    for (let [w, h] of dims) {
      await p.setViewportSize({ width: w, height: h });
      for (const path of paths) {
        await p.evaluate((r) => (location.hash = r), path);
        await p.waitForFunction(
          (r) =>
            document
              .querySelector(".context span")
              ?.textContent.toLowerCase()
              .includes(r === "day" ? "my day" : r),
          path.split("/")[0],
        );
        await p.waitForTimeout(40);
        await inspect(p, path);
        if (engine === chromium && [390, 1440].includes(w))
          await p.screenshot({
            path: dir + path.replace("/", "-") + "-" + w + ".png",
            fullPage: true,
          });
      }
    }
    console.log(engine.name(), "matrix", dims.length * paths.length);
    if (engine === chromium) {
      await p.setViewportSize({ width: 1280, height: 800 });
      for (const path of paths) {
        await nav(p, path);
        const r = await new AxeBuilder({ page: p })
          .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
          .analyze();
        if (r.violations.length) process.exitCode = 1;
        if (r.violations.length)
          console.log(
            "AXE",
            path,
            JSON.stringify(
              r.violations.map((v) => [
                v.id,
                v.nodes[0]?.target,
                v.nodes[0]?.failureSummary?.slice(0, 145),
              ]),
            ),
          );
      }
    }
  } finally {
    await b.close();
  }
}
async function flows(engine) {
  const b = await engine.launch();
  try {
    const p = await pageFor(b);
    const btn = (n) =>
      p
        .getByRole("button", { name: n, exact: typeof n === "string" })
        .first()
        .click();
    const label = (n) =>
      p.getByLabel(n, { exact: typeof n === "string" }).first();
    const sel = (n, v) =>
      p
        .getByRole("combobox", { name: n, exact: typeof n === "string" })
        .first()
        .selectOption({ label: v });
    const fill = (n, v) => label(n).fill(v);
    const show = (t) => p.getByText(t, { exact: true }).first().waitFor();
    const db = () =>
      p.evaluate(() => JSON.parse(localStorage.getItem("cleanbury.lab.v2.r2")));
    const snap = async (n) => {
      await p.waitForTimeout(120);
      if (engine === chromium) {
        if (n === "conflict") {
          await p.locator(".toast").waitFor({ state: "hidden" });
          await p
            .locator(".warn")
            .first()
            .evaluate((el) => el.scrollIntoView({ block: "center" }));
        }
        await p.screenshot({ path: dir + n + ".png" });
      }
      await inspect(p, n);
    };
    const check = async (s) => label(s).check();
    const close = async () => {
      await p.keyboard.press("Escape");
      await p.locator("dialog").waitFor({ state: "hidden" });
    };
    const reset = async () => {
      await nav(p, "settings");
      await btn("Reset Demo Data");
      await btn("Reset now");
      await p.waitForURL("**/#home");
      await show("Today’s overview");
    };
    await p.evaluate(() => {
      globalThis.steps = { clicks: 0, links: 0, changes: 0, dialogs: 0 };
      document.addEventListener(
        "click",
        (e) => {
          if (e.target.closest("button,a,input[type=checkbox]")) steps.clicks++;
        },
        true,
      );
      document.addEventListener(
        "change",
        (e) => {
          if (!e.target.matches("input[type=checkbox]")) steps.changes++;
        },
        true,
      );
      window.addEventListener("hashchange", () => steps.links++);
      new MutationObserver((list) => {
        for (const m of list)
          for (const n of m.addedNodes)
            if (n.tagName === "DIALOG") steps.dialogs++;
      }).observe(document.body, { subtree: true, childList: true });
    });
    const measure = async (n) =>
      console.log(
        engine.name(),
        n,
        JSON.stringify(
          await p.evaluate(() => {
            const x = { ...steps };
            for (let k in steps) steps[k] = 0;
            return x;
          }),
        ),
      );
    async function finishActive() {
      await nav(p, "day");
      await btn("Resume active job");
      await show("Field checklist");
      for (const el of await p.locator("input[type=checkbox]").all())
        if (!(await el.locator("..").innerText()).includes("Return visit"))
          await el.check();
      await fill(/Work performed/, "Finished original stop");
      await btn("Complete Work");
      await btn("Approve My Work");
      await check(/I reviewed/);
      await btn("Approve and complete visit");
      await show("Create invoice");
    }
    async function setClock(dt) {
      await p.locator("button.demo").click();
      await fill(/Demo date/, dt);
      await btn("Set demo clock");
      await p.locator("dialog").waitFor({ state: "hidden" });
    }
    await btn(/Avery Test/);
    await show("Log Contact");
    await measure("open");
    await btn("Call");
    await sel(/Outcome/, "Reached customer");
    await btn("Save contact");
    await show("Contacted");
    await measure("contact");
    await btn("Book job");
    await fill("Street address", "12 Sample Way");
    await fill("City", "Glastonbury");
    await check(/Confirm Service Address/);
    await sel("Property type", "Single Family House");
    await fill(/Square footage/, "950");
    await fill("HVAC systems", "1");
    await btn(/Fresh Home Bundle/);
    await sel("Dryer configuration", "Standard");
    await show("$279");
    await snap("bundle");
    await btn("Confirm Booking");
    await p
      .locator("dialog")
      .getByText("Appointment confirmed", { exact: true })
      .waitFor();
    await snap("confirmed");
    await measure("book");
    let data = await db();
    assert.equal(data.jobs[0].total, 27900);
    assert.equal(data.visits.length, 22);
    assert.equal(data.leads[0].stage, "Booked");
    await btn("Open calendar");
    await p.locator(".highlight").first().click();
    await btn("Start visit");
    await show("Open Active Job");
    await close();
    await finishActive();
    const visit = data.visits[0];
    await setClock(
      visit.date +
        "T" +
        String(Math.floor(visit.time / 60)).padStart(2, "0") +
        ":" +
        String(visit.time % 60).padStart(2, "0"),
    );
    await nav(p, "calendar/" + visit.date + "/" + visit.id);
    await p.locator(".highlight").first().click();
    await btn("Start visit");
    await show("Field checklist");
    await p.setViewportSize({ width: 390, height: 844 });
    await btn("Complete Work");
    await p.locator("[role=alert]").waitFor();
    await btn(/Add service/);
    await fill(/Recommended work/, "Additional inspection");
    await fill(/Amount/, "25");
    await btn("Propose additional estimate");
    await btn(/Accept ·/);
    await p.waitForFunction(
      () =>
        JSON.parse(localStorage.getItem("cleanbury.lab.v2.r2")).jobs[0]
          .extras[0]?.status === "Accepted",
    );
    assert.equal((await db()).jobs[0].total, 30400);
    console.log("F PASS");
    for (const el of await p.locator("input[type=checkbox]").all())
      if (!(await el.locator("..").innerText()).includes("Return visit"))
        await el.check();
    await fill(/Work performed/, "Demo scope finished");
    await btn(/Before ·/);
    await btn(/After ·/);
    await btn("Complete Work");
    await btn("Approve My Work");
    await check(/I reviewed/);
    await btn("Approve and complete visit");
    await btn("Create invoice");
    await p
      .locator("dialog")
      .getByRole("button", { name: "Create invoice" })
      .click();
    await show("Approved extra work");
    await btn("Record payment");
    await fill(/Amount/, "50");
    await btn("Confirm simulation");
    await show("Balance $254");
    await show("Partially paid");
    const issued = (await db()).docs[0];
    assert.deepEqual(
      issued.lines.map((l) => l.qty * l.unit),
      [27900, 2500],
    );
    assert.equal(issued.amount, 30400);
    assert.equal(issued.status, "Issued");
    await snap("balance");
    await btn("Record payment");
    await btn("Confirm simulation");
    await show("Balance $0");
    await show("Paid");
    await btn("Refund");
    await fill(/Amount/, "5");
    await p
      .getByRole("combobox", { name: "Original payment" })
      .selectOption({ index: 1 });
    await sel("Refund treatment", "Reverse payment · balance becomes due");
    await fill("Notes", "Correction");
    await btn("Confirm simulation");
    await show("Balance $5");
    const adjusted = (await db()).docs[0];
    assert.equal(adjusted.events[2].id, issued.events[0].id);
    assert.deepEqual(adjusted.lines, issued.lines);
    assert.equal(new Set(adjusted.events.map((e) => e.id)).size, 3);
    await close();
    console.log("A G PASS");
    await reset();
    await nav(p, "leads/LD-1047");
    await measure("reset");
    await btn("Log Contact");
    await sel(/Outcome/, "No answer");
    await btn("In 30 minutes");
    await snap("callback");
    await btn("Save contact");
    await show("Attempted");
    await measure("callback");
    await nav(p, "home");
    await p
      .getByText(/Call Morgan Demo/)
      .first()
      .waitFor();
    await nav(p, "leads/LD-1047");
    await btn("Reschedule");
    await btn("Tomorrow morning");
    await btn("Save reminder");
    await btn("Complete");
    await p.waitForFunction(
      () =>
        JSON.parse(localStorage.getItem("cleanbury.lab.v2.r2")).tasks[0]
          .status === "Completed",
    );
    await p.reload();
    await show("Log Contact");
    assert.equal((await db()).tasks[0].status, "Completed");
    console.log("B PASS");
    await nav(p, "leads/LD-1046");
    await show("Custom quote required");
    await btn("Book job");
    await btn("Confirm Booking");
    await p.locator("[role=alert]").waitFor();
    console.log("D PASS");
    await nav(p, "leads");
    await btn("Pipeline");
    await snap("pipeline");
    await btn("New lead");
    await fill(/First name/, "Mia");
    await fill("Phone", "+18605550100");
    assert.equal(await label("Phone").inputValue(), "(860) 555-0100");
    await btn("Link existing customer");
    await sel("Property", "11 Juniper Example Ln, Glastonbury, CT 06033");
    await check(/Confirm Service Address/);
    await btn("Create lead");
    await btn("Book job");
    await btn(/5 · Appointment/);
    await fill("Start time (ET)", "13:30");
    await fill("Appointment date", data.horizon);
    await p.locator(".warn").first().waitFor();
    await snap("conflict");
    await p.locator(".warn + .row button").first().click();
    await btn("Confirm Booking");
    await p
      .locator("dialog")
      .getByText("Appointment confirmed", { exact: true })
      .waitFor();
    assert.equal((await db()).customers.length, 24);
    console.log("C E PASS");
    await close();
    await reset();
    await finishActive();
    await nav(p, "day");
    await btn("Navigate");
    await snap("navigate");
    await btn("Save route log");
    await btn("Start job");
    await show("Field checklist");
    await snap("field");
    for (const el of await p.locator("input[type=checkbox]").all())
      if (!(await el.locator("..").innerText()).includes("Return visit"))
        await el.check();
    await fill(/Work performed/, "Demo check");
    await btn("Complete Work");
    await btn("Approve My Work");
    await check(/I reviewed/);
    await btn("Approve and complete visit");
    await btn(/Next appointment · My Day/);
    await btn("Open job");
    console.log("H PASS");
    await nav(p, "calendar");
    for (let t of [
      "Week",
      "Month",
      "Agenda",
      "Dispatch",
      "Unassigned",
      "Unscheduled",
      "My Schedule",
      "Day",
    ]) {
      await btn(t);
      await inspect(p, t);
    }
    await nav(p, "settings");
    await check("Multiple technicians");
    await btn("Preview technician");
    await nav(p, "finances");
    assert.equal(await p.getByText("New invoice").count(), 0);
    await nav(p, "more");
    await btn("Return to owner demo");
    await reset();
    await p.keyboard.press("/");
    await fill(/Search this workspace/, "INV-502");
    await btn(/INV-502/);
    await show("Payment history");
    await close();
    await nav(p, "customers/CU-301");
    await btn("New lead");
    await close();
    await nav(p, "leads");
    await p.getByPlaceholder("Name, phone, service…").fill("Nothingtofind");
    await show("No matching leads. Clear filters or create a lead.");
    await btn("Clear filters");
    await p.waitForURL("**/#leads/All");
    await p.waitForTimeout(100);
    await btn("Create");
    await btn("New Customer");
    await btn("Save customer");
    await p.locator("dialog [role=alert]:focus").waitFor();
    await fill(/First name/, "Taylor");
    await label("Phone").pressSequentially("8605550199", { delay: 38 });
    assert.equal(await label("Phone").inputValue(), "(860) 555-0199");
    await label("Phone").press("End");
    await label("Phone").press("Backspace");
    await label("Phone").press("9");
    await label("Phone").press("ArrowLeft");
    await label("Phone").press("Delete");
    await label("Phone").press("9");
    assert.equal(await label("Phone").inputValue(), "(860) 555-0199");
    await btn("Save customer");
    await show("Taylor");
    await nav(p, "finances");
    await btn("Estimates");
    await btn(/EST-34/);
    await btn("Revise estimate");
    await fill(/Amount/, "220");
    await btn("Confirm simulation");
    await show(/Revision 1/);
    await show("Revise estimate");
    await close();
    await nav(p, "reports");
    for (const x of ["Today", "This week", "Last month", "Custom"]) {
      await btn(x);
      await inspect(p, x);
    }
    await nav(p, "calendar");
    await p.locator(".event.Scheduled").first().click();
    await btn("Reschedule / assign technician");
    await btn("Confirm appointment");
    await p.locator(".grid .highlight").waitFor();
    await nav(p, "leads/LD-1048");
    await btn("Edit");
    await btn("Save changes");
    await show("Changes saved");
    await reset();
    console.log(engine.name(), "extras PASS");
  } finally {
    await b.close();
  }
}
(async () => {
  for (let engine of [chromium, firefox, webkit].filter(
    (e) => !process.argv[3] || e.name() === process.argv[3],
  )) {
    try {
      await (process.argv[2] === "matrix" ? matrix : flows)(engine);
    } catch (e) {
      console.log(engine.name(), e.stack.slice(0, 1200));
      process.exitCode = 1;
      if (process.argv[2] !== "matrix") break;
    }
  }
  console.log("errors", errors.length, "overflow", overflow.length);
  if (errors.length || overflow.length) process.exitCode = 1;
})();
