// All fixture mutations stay inside a new loopback Playwright context.
const assert = require("node:assert/strict"),
  pw = require("@playwright/test"),
  fs = require("node:fs");
const root = "http://127.0.0.1:17863/#",
  key = "cleanbury.lab.v2.r2";
fs.mkdirSync(__dirname + "/shots", { recursive: true });
async function suite(engine) {
  const b = await pw[engine].launch();
  try {
    const ctx = await b.newContext({
      viewport: { width: 390, height: 844 },
      timezoneId: "Asia/Tokyo",
    });
    const p = await ctx.newPage(),
      errors = [];
    p.setDefaultTimeout(3200);
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text());
    });
    await p.clock.setFixedTime(new Date("2026-12-17T09:00Z"));
    const wait = async () => p.waitForTimeout(140);
    const route = async (r) => {
      await p.goto(root + r);
      await p.locator("h1").first().waitFor();
      await wait();
    };
    const read = async () => {
      await wait();
      return p.evaluate((k) => JSON.parse(localStorage.getItem(k)), key);
    };
    const reload = async () => {
      await wait();
      await p.reload();
      await p.locator("h1").waitFor();
      return read();
    };
    const btn = async (n, scope = p) =>
      scope
        .getByRole("button", { name: n, exact: typeof n === "string" })
        .first()
        .click();
    const dialog = p.locator("dialog");
    const close = async () => {
      await p.keyboard.press("Escape");
      await dialog.waitFor({ state: "hidden" });
    };
    const fill = (n, v) =>
      p
        .getByLabel(n, { exact: typeof n === "string" })
        .first()
        .fill(v);
    const sel = (n, v) =>
      p.getByRole("combobox", { name: n }).first().selectOption({ label: v });
    const show = async (t) =>
      p
        .getByText(t, { exact: typeof t === "string" })
        .first()
        .waitFor();
    const check = (n) => p.getByLabel(n).first().check();
    const snap = async (n) => {
      if (engine === "chromium") {
        await wait();
        await p.screenshot({ path: __dirname + "/shots/r2-" + n + ".png" });
      }
    };
    await route("home");
    const seed = await read();
    async function fixture(dest, change = () => {}) {
      const d = structuredClone(seed);
      change(d);
      await p.evaluate(
        ([k, d]) => localStorage.setItem(k, JSON.stringify(d)),
        [key, d],
      );
      await reload();
      await route(dest);
    }
    const pass = (n) => console.log(engine, n, "PASS");
    const future = (d) => {
      d.visits[2].date = "2026-12-29";
    };
    for (const [path, n] of [
      ["home", "Start job"],
      ["day", "Start job"],
      ["jobs/JB-820", "Start job"],
      ["calendar", "Start visit"],
    ]) {
      await fixture(path);
      if (path === "calendar")
        await p.locator(".event.Scheduled").first().click();
      await btn(n);
      await show("Open Active Job");
      await snap("active");
      await btn("Open Active Job");
      assert.equal(
        (await reload()).visits.filter((v) => v.status === "In progress")
          .length,
        1,
      );
    }
    await fixture("jobs/JB-820", future);
    await btn("Start job");
    await show(/different Eastern date/);
    await show("Open Active Job");
    await close();
    await fixture("jobs/JB-820", (d) => {
      future(d);
      d.visits[1].status = d.jobs[1].status = "Completed";
    });
    await btn("Start job");
    await show("Reschedule");
    assert.equal((await reload()).visits[2].status, "Scheduled");
    await fixture("jobs/JB-822");
    assert.equal(await p.getByText("Start job").count(), 0);
    await fixture("jobs/JB-812");
    assert.equal(await p.getByText("Start job").count(), 0);
    await fixture("jobs/JB-820", (d) => {
      d.jobs[1].status = d.visits[1].status = "Completed";
      d.visits[3].time = 820;
    });
    await btn("Start job");
    await show(/Resolve the travel/);
    assert.equal((await reload()).visits[2].status, "Scheduled");
    pass("CRM-01");
    await fixture("booking/LD-1047");
    await btn(/1 · Customer/);
    await btn(/2 · Service address/);
    await btn(/3 · Property details/);
    await fill("Street address", "42 Other Way");
    await fill("Apartment / Unit", "7B");
    await fill("City", "Boston");
    await sel("State", "MA");
    await fill("ZIP code", "02108");
    await fill(/Square footage/, "1500");
    await fill("HVAC systems", "2");
    await fill("Access notes", "West door");
    await fill("Phone", "8605550100");
    await btn("Link existing customer");
    assert.equal(
      await p.getByLabel("Street address").inputValue(),
      "42 Other Way",
    );
    await sel("Property", "11 Juniper Example Ln, Glastonbury, CT 06033");
    await btn("Keep current service address");
    await check(/Confirm Service Address/);
    await btn("Save unscheduled job");
    let d = await reload(),
      j = d.jobs[0],
      l = d.leads[1];
    assert.deepEqual(
      [
        j.site.street,
        j.site.city,
        j.site.state,
        j.site.zip,
        j.site.unit,
        j.site.ft,
        j.site.hvac,
        j.site.access,
        j.site.kind,
        j.cust,
        j.codes[0],
      ],
      [
        "42 Other Way",
        "Boston",
        "MA",
        "02108",
        "7B",
        "1500",
        "2",
        "West door",
        "Single Family House",
        "CU-301",
        "dryer",
      ],
    );
    assert.equal(d.customers[0].sites.length, 3);
    assert.equal(l.original.site.street, seed.leads[1].site.street);
    pass("CRM-02");
    await route("leads/LD-1047");
    await show("No appointment scheduled");
    await show("Address · Confirmed");
    await show(/Final performed services · None recorded/);
    assert.equal(l.stage, "Awaiting scheduling");
    assert.equal(d.visits.length, 21);
    await route("home");
    await show("Jobs awaiting scheduling");
    await route("leads");
    await btn("Awaiting scheduling");
    await show(/LD-1047/);
    await route("jobs/" + j.id);
    await btn("Schedule visit");
    await btn("Confirm appointment");
    await wait();
    d = await reload();
    assert.equal(d.leads[1].stage, "Booked");
    assert.equal(d.visits.length, 22);
    pass("CRM-06");
    await route("jobs/" + j.id);
    await btn("Cancel job");
    await fill("Notes", "Synthetic cancellation");
    await btn("Cancel job", dialog);
    d = await reload();
    assert.equal(d.leads[1].stage, "Cancelled");
    assert.equal(d.visits.at(-1).status, "Cancelled");
    assert(
      d.jobs[0].history.some((e) => e.text.includes("Synthetic cancellation")),
    );
    await route("leads/LD-1047");
    await show(/Cancelled job services/);
    await show(/Final performed services · None recorded/);
    await show("Address · Confirmed");
    await route("reports");
    await show(/Cancelled bookings/);
    await show(/Historical booking conversion/);
    assert.equal(
      await p
        .locator(".metric")
        .filter({ hasText: "Cancelled bookings" })
        .locator("strong")
        .innerText(),
      String(
        d.visits.filter(
          (v) => v.status === "Cancelled" && v.bookedOn >= "2026-12-01",
        ).length,
      ),
    );
    await route("jobs/" + j.id);
    await btn("Reschedule");
    await btn("Confirm appointment");
    await wait();
    d = await reload();
    assert.equal(d.visits.length, 23);
    assert.equal(d.visits.at(-2).status, "Cancelled");
    assert.equal(d.leads[1].stage, "Booked");
    await route("jobs/" + j.id);
    await btn("Cancel job");
    await fill("Notes", "Retry later");
    await btn("Cancel job", dialog);
    await btn("Return lead to active pipeline");
    d = await reload();
    assert.equal(d.leads.length, 36);
    assert.equal(d.leads[1].stage, "Qualified");
    assert.equal(d.leads[1].job, "");
    pass("CRM-07");
    for (const keep of [true, false]) {
      await fixture("leads/LD-1048");
      await btn("Log Contact");
      await sel("Outcome", "No answer");
      await btn("In 30 minutes");
      await btn("Save contact");
      await show("Attempted");
      await btn("Log Contact");
      await sel("Outcome", "Declined");
      await btn("Save contact");
      await dialog.locator("[role=alert]").waitFor();
      await sel(
        /Mark this lead/,
        keep ? "No, only a service or quote" : "Yes, final refusal",
      );
      await fill("Decline reason", "Price");
      await snap("decline");
      await btn("Save contact");
      d = await reload();
      assert.equal(d.leads[0].stage, keep ? "Contacted" : "Lost");
      assert.equal(d.tasks[0].status, keep ? "Open" : "Cancelled");
      assert(d.leads[0].history.some((x) => x.text.includes("Price")));
      if (!keep) {
        await btn("Reopen");
        assert.equal((await reload()).leads[0].stage, "New");
      }
    }
    pass("CRM-03");
    const late = (d) => {
      d.clockAt = Date.parse("2026-12-17T22:00Z");
      d.visits[0].date = "2026-12-16";
    };
    await fixture("booking/LD-1047", late);
    await btn(/5 · Appointment/);
    for (const date of [seed.horizon, "", "2027-03-14", "2027-11-07"]) {
      await fill("Appointment date", date);
      await fill("Start time (ET)", "09:00");
      await btn("Confirm Booking");
      await show(/Choose a future slot/);
      assert.equal((await read()).jobs.length, 22);
    }
    await fixture("jobs/JB-820", late);
    await btn("Appointment");
    await btn("Reschedule / assign technician");
    await fill("Start time (ET)", "09:00");
    await btn("Confirm appointment");
    await dialog.locator("[role=alert]").waitFor();
    assert.equal((await reload()).visits[2].time, 810);
    pass("CRM-04");
    await fixture("jobs/JB-820");
    await btn("New estimate");
    await btn("Save estimate");
    await show("Decline quote");
    await close();
    const oldDoc = (await read()).docs[0];
    await btn("Change services");
    await btn(/^Dryer Vent Cleaning/, dialog);
    await btn(/^Chimney Cleaning/, dialog);
    await btn("Save services");
    d = await reload();
    j = d.jobs[2];
    assert.deepEqual(j.codes, ["chimney"]);
    assert.deepEqual(d.leads[12].original, seed.leads[12].original);
    assert.deepEqual(d.docs[0], oldDoc);
    await route("leads/LD-1036");
    await show(/Chimney Cleaning/);
    await show(/Dryer Vent Cleaning/);
    await snap("scope");
    assert.equal(j.total, 11900);
    await route("customers/" + j.cust);
    await show(/JB-820 · Chimney Cleaning/);
    await route("day");
    await p
      .locator(".slot")
      .filter({ hasText: "Chimney Cleaning" })
      .first()
      .waitFor();
    await route("calendar/" + seed.horizon + "/V2");
    await p
      .locator(".event.highlight")
      .filter({ hasText: "Chimney Cleaning" })
      .first()
      .waitFor();
    await route("jobs/JB-820");
    await btn("Change location");
    await fill("Street address", "77 Test Rd");
    await check(/Confirm Service Address/);
    await btn("Confirm location change");
    d = await reload();
    assert.equal(d.jobs[2].site.street, "77 Test Rd");
    assert.equal(d.visits[2].status, "Unconfirmed");
    assert.equal(
      d.customers[2].sites.length,
      seed.customers[2].sites.length + 1,
    );
    await btn("Appointment");
    await btn("Cancel visit");
    await fill("Notes", "Moved");
    await btn("Cancel visit", dialog);
    d = await reload();
    assert.equal(d.visits[2].status, "Cancelled");
    assert.equal(d.jobs[2].status, "Unscheduled");
    await btn("Schedule visit");
    await btn("Confirm appointment");
    d = await reload();
    assert.equal(d.visits.length, 22);
    assert.equal(d.visits[2].status, "Cancelled");
    pass("CRM-05 + location + appointment cancellation");
    await fixture("finances/Invoices");
    const inv = seed.docs[0],
      receipt = inv.events[0].id;
    await btn(/INV-502/);
    await show("Invoice lines");
    assert(!(await dialog.innerText()).includes("-$0"));
    await show("Paid");
    assert.equal(inv.subtotal - inv.discount, inv.amount);
    pass("CRM-08");
    for (const n of [500, inv.amount - 500]) {
      await btn("Refund");
      await fill(/Amount/, String(n / 100));
      await sel("Refund treatment", "Reduce customer obligation");
      await fill("Notes", "Demo credit");
      await btn("Confirm simulation");
      await dialog.locator("[role=alert]").waitFor();
      await dialog
        .getByRole("combobox", { name: "Original payment" })
        .selectOption({ index: 1 });
      await btn("Confirm simulation");
      await show(n === 500 ? "Partially refunded" : "Refunded");
      await show("Balance $0");
      await snap("credit");
      d = await reload();
      const doc = d.docs[0];
      assert.equal(doc.status, "Issued");
      assert.deepEqual(doc.lines, inv.lines);
      assert.equal(doc.events.at(-1).id, receipt);
      assert.equal(doc.events[0].against, receipt);
      assert.equal(doc.events[0].credit, n);
      assert.equal(doc.events[0].amount, -n);
      assert.equal(
        new Set(doc.events.map((e) => e.id)).size,
        doc.events.length,
      );
      await btn(/INV-502/);
    }
    await close();
    await btn("Outstanding");
    await p.getByRole("heading", { name: "Outstanding" }).waitFor();
    assert.equal(await p.getByText(/INV-502/).count(), 0);
    pass("CRM-09 + CRM-10");
    await fixture("booking/LD-1047");
    await btn(/2 · Service address/);
    await fill("ZIP code", "90210");
    await show(/ZIP may belong to CA/);
    await btn(/2 · Service address/);
    await btn("Confirm Booking");
    await show(/Complete and confirm/);
    await show(/ZIP may belong to CA/);
    await check(/I reviewed this ZIP/);
    await check(/Confirm Service Address/);
    await btn(/3 · Property details/);
    await sel("Property type", "Unknown");
    await btn("Confirm Booking");
    await show(/resolve the custom quote/);
    assert.equal((await read()).jobs.length, 22);
    await snap("validation");
    await p.setViewportSize({ width: 390, height: 428 });
    await p
      .getByLabel(/Square footage/)
      .first()
      .focus();
    assert.equal(
      await p.locator("body").evaluate((e) => e.scrollWidth <= innerWidth),
      true,
    );
    await p.setViewportSize({ width: 390, height: 844 });
    pass("CRM-11 + CRM-12");
    await fixture("home", late);
    await show("Overdue appointments");
    await snap("overdue");
    await fixture("customers/CU-301");
    await btn("Edit");
    await fill("Phone", "8605550182");
    await btn("Save customer");
    d = await reload();
    assert(d.customers[0].person.phone.endsWith("0182"));
    assert(d.leads[10].person.phone.endsWith("0182"));
    assert.deepEqual(d.leads[10].original, seed.leads[10].original);
    await fixture("booking/LD-1047", (d) => {
      d.clockAt = null;
    });
    await btn("Confirm Booking");
    await show("Appointment confirmed");
    const midnight = await read();
    assert.equal(midnight.visits.length, 22);
    assert(!midnight.visits[0].fixture);
    await p.clock.setFixedTime(new Date("2026-12-18T05:01Z"));
    d = await reload();
    assert.deepEqual(d.visits, midnight.visits);
    assert.deepEqual(d.audit, midnight.audit);
    assert.deepEqual(d.leads, midnight.leads);
    pass("CRM-13 + midnight + contact");
    await fixture("finances/Estimates");
    await btn(/EST-34/);
    await btn("Decline quote");
    await fill("Notes", "Revisit in May");
    await btn("Confirm refusal");
    d = await reload();
    assert.equal(d.leads[34].stage, "Qualified");
    assert.equal(d.docs.find((f) => f.id === "EST-34").status, "Declined");
    await fixture("jobs/JB-822", (d) => d.docs.shift());
    await btn("Create invoice");
    await check("Save as draft");
    await btn("Create invoice", dialog);
    await show("Issue invoice");
    assert.equal((await read()).docs[0].status, "Draft");
    await btn("Issue invoice");
    await show("Unpaid");
    await btn("Void invoice");
    await fill("Notes", "Replace");
    await btn("Confirm void");
    await show("Voided");
    d = await reload();
    assert.equal(d.docs[0].status, "Voided");
    await show("Create invoice");
    pass("quote decline + draft/issue/void");
    await fixture("jobs/JB-821");
    await btn(/Add service/);
    await fill(/Recommended work/, "Review");
    await fill(/Amount/, "25");
    await btn("Propose additional estimate");
    await show(/Decline ·/);
    for (const input of await p.locator("input[type=checkbox]").all())
      await input.check();
    await fill(/Work performed/, "Return required");
    await btn("Complete Work");
    await btn("Approve My Work");
    await check(/I reviewed/);
    await btn("Approve and complete visit");
    await show(/Resolve the proposed/);
    assert.equal((await read()).jobs[1].status, "Awaiting review");
    await close();
    await btn(/Decline ·/);
    await wait();
    await btn("Approve My Work");
    await check(/I reviewed/);
    await check(/Keep job open/);
    await btn("Approve and complete visit");
    d = await reload();
    assert.equal(d.jobs[1].status, "Unscheduled");
    assert.equal(d.jobs[1].total, 27900);
    assert.equal(d.leads[11].stage, "Awaiting scheduling");
    await btn("Additional visit");
    await btn("Confirm appointment");
    d = await reload();
    assert.equal(d.visits.filter((v) => v.job === "JB-821").length, 2);
    assert.equal(d.visits[1].status, "Completed");
    pass("unresolved work + return visit");
    await fixture("booking/LD-1047");
    await p
      .getByRole("button", { name: "Confirm Booking", exact: true })
      .evaluate((el) => {
        el.click();
        el.click();
      });
    await show("Appointment confirmed");
    assert.equal((await read()).jobs.length, 23);
    await close();
    await fixture("reports");
    await btn("Custom");
    await fill("Through", "2025-01-01");
    await show("Choose a valid period.");
    pass("duplicate submit + invalid report range");
    await fixture("leads/LD-1048");
    const other = await ctx.newPage();
    other.setDefaultTimeout(4000);
    await other.goto(root + "leads/LD-1047");
    await other.getByText("Qualify lead").waitFor();
    await btn("Qualify lead");
    await wait();
    await btn("Qualify lead", other);
    await other.getByText("Demo paused").waitFor();
    await other.close();
    d = await reload();
    assert.equal(d.leads[0].stage, "Qualified");
    assert.equal(d.leads[1].stage, "New");
    await route("leads/LD-1047");
    await p.evaluate(() => {
      Storage.prototype.setItem = () => {
        throw new DOMException("Quota", "QuotaExceededError");
      };
    });
    await btn("Qualify lead");
    await show("Demo paused");
    assert.deepEqual(await read(), d);
    pass("stale tab + quota failure");
    assert.deepEqual(errors, []);
  } finally {
    await b.close();
  }
}
(async () => {
  for (const engine of process.argv.slice(2).length
    ? process.argv.slice(2)
    : ["chromium", "firefox", "webkit"])
    await suite(engine);
})();
