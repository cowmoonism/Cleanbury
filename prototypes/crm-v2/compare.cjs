const { chromium } = require("@playwright/test"),
  fs = require("node:fs"),
  assert = require("node:assert/strict");
const old = process.argv.includes("--before"),
  root = "http://127.0.0.1:" + (old ? 17862 : 17863) + "/#",
  dir = __dirname + "/shots/";
fs.mkdirSync(dir, { recursive: true });
(async () => {
  const b = await chromium.launch();
  try {
    const p = await b.newPage({
      viewport: { width: 390, height: 844 },
      timezoneId: "America/Los_Angeles",
    });
    p.setDefaultTimeout(3500);
    await p.clock.setFixedTime(new Date("2026-12-17T16:45Z"));
    const go = async (r) => {
        await p.goto(root + r);
        await p.waitForTimeout(220);
      },
      btn = (n) =>
        p
          .getByRole("button", { name: n, exact: typeof n === "string" })
          .first()
          .click(),
      fill = (n, v) =>
        p
          .getByLabel(n, { exact: typeof n === "string" })
          .first()
          .fill(v),
      sel = (n, v) =>
        p.getByRole("combobox", { name: n }).first().selectOption({ label: v }),
      db = () =>
        p.evaluate(() =>
          JSON.parse(
            localStorage.getItem(
              Object.keys(localStorage).find((k) =>
                k.startsWith("cleanbury.lab"),
              ),
            ),
          ),
        );
    await go("booking/LD-1048");
    await p.locator("h1").waitFor();
    const height = () =>
        p.evaluate(() => document.documentElement.scrollHeight),
      start = await height();
    await p.screenshot({
      path: dir + (old ? "before" : "after") + "-booking.png",
      fullPage: true,
    });
    await p.evaluate(() => {
      window.measure = { clicks: 0, changes: 0, peak: 0 };
      addEventListener(
        "click",
        (e) => {
          if (e.target.closest("button,input[type=checkbox],summary"))
            measure.clicks++;
        },
        true,
      );
      addEventListener(
        "change",
        (e) => {
          if (e.target.type !== "checkbox") measure.changes++;
        },
        true,
      );
      addEventListener(
        "scroll",
        () => (measure.peak = Math.max(measure.peak, scrollY)),
      );
    });
    await fill("Street address", "12 Sample Way");
    await fill("City", "Glastonbury");
    await p.getByLabel(/Confirm Service Address/).check();
    await sel("Property type", "Single Family House");
    await fill(/Square footage/, "950");
    await fill("HVAC systems", "1");
    await btn(/Fresh Home Bundle/);
    await sel("Dryer configuration", "Standard");
    const filled = await height();
    await btn("Confirm Booking");
    await p
      .locator("dialog")
      .getByText("Appointment confirmed", { exact: true })
      .waitFor();
    assert.equal((await db()).jobs[0].total, 27900);
    console.log({
      start,
      filled,
      scrollRange: start - 844,
      ...(await p.evaluate(() => measure)),
      status: "confirmed",
    });
    if (old) {
      await btn("Open calendar");
      await p.locator(".highlight").first().click();
      await btn("Start visit");
      await p.waitForTimeout(150);
      let d = await db();
      console.log(
        "CRM01",
        d.visits[0].date,
        d.horizon,
        d.visits.filter((v) => v.status === "In progress").length,
      );
      await go("booking/LD-1047");
      await fill("Street address", "42 Other Way");
      await fill("City", "Boston");
      await sel("State", "MA");
      await fill("ZIP code", "02108");
      await fill(/Square footage/, "1500");
      await fill("HVAC systems", "2");
      await fill("Phone", "8605550100");
      await btn("Link existing customer");
      console.log(
        "CRM02",
        await p.getByLabel("Street address").inputValue(),
        await p.getByRole("combobox", { name: "State" }).inputValue(),
      );
      await go("leads/LD-1047");
      for (const outcome of ["No answer", "Declined"]) {
        await btn("Log Contact");
        await sel("Outcome", outcome);
        if (outcome === "No answer") await btn("In 30 minutes");
        await btn("Save contact");
      }
      d = await db();
      console.log(
        "CRM03",
        d.leads.find((l) => l.id === "LD-1047").stage,
        d.tasks.filter((t) => t.lead === "LD-1047" && t.status === "Open")
          .length,
      );
    }
  } finally {
    await b.close();
  }
})();
