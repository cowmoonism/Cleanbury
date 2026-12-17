const { chromium } = require("@playwright/test");
const assert = require("node:assert/strict");
require("node:fs").mkdirSync(__dirname + "/shots", { recursive: true });
(async () => {
  const b = await chromium.launch();
  try {
    let p = await b.newPage({
        viewport: { width: 1440, height: 900 },
        timezoneId: "America/Los_Angeles",
      }),
      err = [],
      outside = [];
    p.setDefaultTimeout(4500);
    p.on("pageerror", (e) => err.push(e.message));
    p.on("request", (r) => {
      if (!r.url().startsWith("http://127.0.0.1:17863/")) outside.push(r.url());
    });
    await p.goto("http://127.0.0.1:17863/#home");
    await p.locator("h1").waitFor();
    const route = async (hash) => {
      await p.evaluate((hash) => (location.hash = hash), hash);
      await p.waitForTimeout(270);
    };
    const btn = (name) =>
      p
        .getByRole("button", { name, exact: typeof name === "string" })
        .first()
        .click();
    const shot = (n) =>
      p.screenshot({ path: __dirname + "/shots/" + n + ".png" });
    const close = async () => {
      await p.keyboard.press("Escape");
      await p.locator("dialog").waitFor({ state: "hidden" });
    };
    await shot("overview");
    for (let i = 0; i < 6; i++) {
      await p.locator(".metric").nth(i).click();
      await p.waitForTimeout(170);
      assert(!p.url().endsWith("#home"));
      await route("home");
    }
    await btn("Create");
    await shot("create");
    await close();
    await btn("Notifications");
    await shot("alerts");
    await btn("Simulate retry");
    await route("calendar");
    for (let t of ["Week", "Month", "Agenda", "Dispatch", "Unscheduled"]) {
      await btn(t);
      await shot(t.toLowerCase());
    }
    await route("settings");
    await p.getByLabel("Multiple technicians").check();
    await btn("Preview technician");
    await p.waitForTimeout(220);
    await route("jobs");
    await p.locator(".action").first().click();
    await p.waitForTimeout(250);
    const v = await p.evaluate(() =>
      JSON.parse(localStorage.getItem("cleanbury.lab.v2.r2")).visits.find(
        (v) => v.worker === "Jamie Lane",
      ),
    );
    await p.locator("button.demo").click();
    await p.getByLabel(/Demo date/).fill(v.date + "T10:00");
    await btn("Set demo clock");
    await p.locator("dialog").waitFor({ state: "hidden" });
    await btn("Start job");
    await p.getByText("Field checklist", { exact: true }).waitFor();
    for (const el of await p.locator("input[type=checkbox]").all())
      if (!(await el.locator("..").innerText()).includes("Return visit"))
        await el.check();
    await p.getByLabel(/Work performed/).fill("Example report");
    await btn("Complete Work");
    await p.getByText("Waiting for Owner review.").waitFor();
    assert.equal(await p.getByText("Approve My Work").count(), 0);
    await shot("technician");
    await route("more");
    await btn("Return to owner demo");
    await p.waitForTimeout(200);
    await route("jobs/Review");
    await p.locator(".action").first().click();
    await p.waitForTimeout(180);
    await btn("Approve technician work");
    await shot("review");
    await p.getByLabel(/I reviewed/).check();
    await btn("Approve and complete visit");
    await p.getByText("Create invoice", { exact: true }).waitFor();
    await route("settings");
    await btn("Reset Demo Data");
    await btn("Reset now");
    await p.waitForTimeout(300);
    await p.setViewportSize({ width: 390, height: 844 });
    await route("day");
    await shot("my-day");
    await route("leads/LD-1048");
    await shot("inquiry");
    await btn("Book job");
    await p.waitForTimeout(220);
    await btn("Confirm Booking");
    await p.locator("[role=alert]").waitFor();
    await shot("validation");
    assert.equal(
      await p.evaluate(
        () =>
          JSON.parse(localStorage.getItem("cleanbury.lab.v2.r2")).jobs.length,
      ),
      22,
    );
    console.log(
      "PASS six metrics, create, notification retry, calendar modes, restricted technician submission, separate owner decision and missing-address prevention",
    );
    console.log(
      "Page errors",
      err.length,
      "non-loopback requests",
      outside.length,
    );
    assert.deepEqual(err, []);
    assert.deepEqual(outside, []);
  } finally {
    await b.close();
  }
})();
