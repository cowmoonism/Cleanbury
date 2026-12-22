import { AxeBuilder } from "@axe-core/playwright";
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";

// The surrounding suite normally accepts confirmations. Temporarily decline
// them here to exercise the real browser and dialog discard guards.
async function stay(page, expected, action) {
  const defaults = page.listeners("dialog");
  const decline = (d) => d.dismiss();
  for (const f of defaults) page.off("dialog", f);
  page.on("dialog", decline);
  try {
    const [prompt] = await Promise.all([
      page.waitForEvent("dialog", { timeout: 5000 }),
      action(),
    ]);
    assert.equal(prompt.type(), expected);
    await page.waitForFunction(() => document.readyState === "complete");
  } finally {
    page.off("dialog", decline);
    for (const f of defaults) page.on("dialog", f);
  }
}

const reachable = (locator) =>
  locator.evaluate((el) => {
    const r = el.getBoundingClientRect();
    return el.contains(
      document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2),
    );
  });

// Check the whole target, including the edges next to fixed controls.
const clearTarget = (locator) =>
  locator.evaluate((el) => {
    const r = el.getBoundingClientRect();
    return (
      r.height >= 24 &&
      [r.top + 2, r.bottom - 2].every((y) =>
        el.contains(document.elementFromPoint(r.left + r.width / 2, y)),
      )
    );
  });

export async function contactReview(page, reached) {
  const actions = page.locator(".contact-actions");
  const top = page.getByRole("link", { name: "Book job", exact: true });
  const next = actions.getByRole("link", { name: "Continue to booking" });
  await actions.evaluate(
    () =>
      new Promise((resolve) =>
        globalThis.requestAnimationFrame(() =>
          globalThis.requestAnimationFrame(resolve),
        ),
      ),
  );
  if (reached) {
    assert.ok(await clearTarget(next));
    assert.equal(
      await next.getAttribute("href"),
      await top.getAttribute("href"),
    );
    console.log("PASS direct booking action beside the successful contact");
  } else {
    assert.equal(await top.count(), 0);
    assert.equal(await next.count(), 0);
    assert.ok(
      await reachable(actions.getByText(/Booking requires a conversation/)),
    );
    console.log(
      "PASS attempted contact and callback explain booking prerequisite",
    );
  }
}

export async function bookingReview(page, day, crewId) {
  const bar = page.getByRole("group", { name: "Booking shortcuts" });
  const field = (name) => page.locator('.booking [name="' + name + '"]');
  const review = page.getByLabel("I reviewed");
  const submit = page.getByRole("button", { name: "Confirm booking" });
  const summary = await bar.textContent();
  assert.ok(summary.includes("Fresh Home Bundle"));
  assert.ok(summary.includes("$279.00"));
  assert.ok(summary.includes(day + " 12:00 ET"));
  assert.ok(!summary.includes("Unassigned"));
  assert.ok(await reachable(bar.getByText("Review", { exact: true })));
  await bar.getByRole("button", { name: /Fresh Home/ }).click();
  assert.ok(await reachable(page.locator("#services")));
  const edit = page.getByText("Change services or add work", { exact: true });
  assert.ok(await clearTarget(edit));
  await field("sizeSqFt").fill("1200");
  await review.check();
  await submit.click();
  await page.locator("#pricing-issue:focus").waitFor();
  assert.ok(await reachable(page.getByText(/Bundle requires/)));
  await edit.click();
  const service = (code) =>
    page.locator('.booking input[type="checkbox"][value="' + code + '"]');
  await service("fresh-home").uncheck();
  await service("dryer").check();
  assert.equal(await page.getByText(/Bundle requires/).count(), 0);
  assert.ok((await bar.textContent()).includes("$99.00"));
  assert.equal(await review.isChecked(), false);
  await edit.click();
  await service("dryer").uncheck();
  await service("fresh-home").check();
  await field("sizeSqFt").fill("950");
  assert.ok((await bar.textContent()).includes("$279.00"));
  // A request without final review must be rejected by the server.
  await submit.click();
  const rejection = page
    .getByRole("alert")
    .filter({ hasText: "Confirm the address and booking summary." });
  await rejection.waitFor();
  await submit.evaluate(
    () =>
      new Promise((resolve) =>
        globalThis.requestAnimationFrame(() =>
          globalThis.requestAnimationFrame(resolve),
        ),
      ),
  );
  assert.ok(await clearTarget(submit));
  assert.ok(await reachable(rejection));
  // A repeated rejection inserts the same message again. Both controls
  // must still clear the bottom navigation once the response is rendered.
  const retry = page.waitForResponse(
    (r) => r.request().method() === "POST" && r.status() === 400,
  );
  await submit.click();
  await retry;
  await rejection.waitFor();
  await page.waitForFunction(
    () => !document.querySelector("form.booking[inert]"),
  );
  assert.ok(await clearTarget(submit));
  assert.ok(await reachable(rejection));
  await review.check();
  assert.equal(await rejection.count(), 0);
  console.log(
    "PASS obsolete bundle warning removed, rejected booking leaves submission reachable",
  );
  await bar.getByRole("button", { name: /12:00 ET/ }).click();
  assert.ok(await reachable(field("time")));
  await field("time").fill("12:15");
  assert.equal(await review.isChecked(), false);
  await field("time").fill("12:00");
  await bar.getByRole("button", { name: "Review" }).click();
  assert.ok(await reachable(submit));
  await review.check();
  await stay(page, "beforeunload", () =>
    page.getByRole("link", { name: "← Lead", exact: true }).click(),
  );
  await stay(page, "beforeunload", () =>
    page.evaluate(() => globalThis.history.back()),
  );
  assert.equal(await field("team").inputValue(), crewId);
  assert.equal(await field("time").inputValue(), "12:00");
  assert.equal(await field("street").inputValue(), "22 Sample Lane");
  assert.ok(await review.isChecked());
  await bar.getByRole("button", { name: "Review" }).click();
  await page.setViewportSize({ width: 390, height: 428 });
  await submit.scrollIntoViewIfNeeded();
  await submit.evaluate((el) => el.scrollIntoView({ block: "center" }));
  assert.ok(await reachable(submit));
  await page.setViewportSize({ width: 390, height: 844 });
  console.log(
    "PASS booking shortcuts, price, edit invalidates review, cancel leaving, keyboard-height submit",
  );
}

export async function dialogReview(page) {
  const dialog = page.getByRole("dialog");
  const notes = dialog.locator('[name="notes"]');
  let attempted;
  const failedResponse = (route) => {
    attempted = route.request().postDataJSON().action;
    return route.fulfill({
      status: 503,
      contentType: "text/html",
      body: "Unavailable",
    });
  };
  await page.route("**/api/crm", failedResponse);
  try {
    await dialog.getByRole("button", { name: "Submit Report" }).click();
    await dialog
      .getByRole("alert")
      .filter({ hasText: "Connection lost" })
      .waitFor();
    assert.equal(attempted, "submitWork");
    assert.equal(await notes.inputValue(), "Synthetic work complete");
  } finally {
    await page.unroute("**/api/crm", failedResponse);
  }
  await stay(page, "confirm", () =>
    dialog.getByRole("button", { name: "Close", exact: true }).click(),
  );
  await stay(page, "confirm", () => page.keyboard.press("Escape"));
  assert.equal(await notes.inputValue(), "Synthetic work complete");
  assert.ok(await dialog.locator('[name="done"]').first().isChecked());
  await page.setViewportSize({ width: 390, height: 428 });
  await notes.focus();
  await notes.evaluate((el) => el.scrollIntoView({ block: "center" }));
  assert.ok(await reachable(notes));
  assert.ok(
    await notes.evaluate(
      (el) => parseFloat(globalThis.getComputedStyle(el).fontSize) >= 16,
    ),
  );
  await page.setViewportSize({ width: 390, height: 844 });
  console.log(
    "PASS simulated checklist 503, close, Escape, retained checklist and notes, short viewport",
  );
}

export async function dayReview(page) {
  const action = page.getByRole("link", { name: "Continue visit" }).first();
  await action.waitFor();
  assert.ok(await reachable(action));
  assert.match(
    await page.locator(".highlight strong").textContent(),
    /Current visit · in progress/,
  );
  assert.equal(
    await page.locator(".highlight > a").getAttribute("href"),
    await action.getAttribute("href"),
  );
  const card = page
    .locator("section")
    .filter({ has: page.getByRole("link", { name: "Continue visit" }) })
    .first();
  assert.match(
    await card.locator("h2").textContent(),
    /\d{4}-\d\d-\d\d \d\d:\d\d/,
  );
  assert.ok((await card.textContent()).includes("Fresh Home Bundle"));
  if (process.env.CRM2_SHOTS === "yes")
    await page.screenshot({ path: "test-results/crm2/day-active-390.png" });
  console.log(
    "PASS My Day active visit visible without scrolling, prior date and service shown",
  );
}

async function midnightReview(page, origin) {
  // Simulate only this test tab's response. Leave the system and DB clocks alone.
  const tab = await page.context().newPage();
  const midnight = Date.parse("2026-12-18T05:00:00Z");
  let reads = 0;
  let fieldStage = "";
  try {
    await tab.route("**/api/crm", (route) => {
      if (route.request().postDataJSON().action !== "overview")
        return route.continue();
      reads++;
      if (fieldStage) {
        const visit = {
          own: true,
          startsAt: midnight + 3600000,
          start: "2026-12-18 01:00",
          end: "2026-12-18 02:00",
          title: "Test",
          text: "Dryer",
          team: "Example",
        };
        return route.fulfill({
          json: {
            asOf: midnight,
            day: "2026-12-18",
            fresh: [],
            calls: [],
            jobs: [],
            alerts: [],
            visits: [
              { ...visit, id: "finished", stage: "COMPLETED" },
              { ...visit, id: "later", stage: "CONFIRMED" },
              {
                ...visit,
                id: "active",
                stage: fieldStage,
                startsAt: midnight - 3600000,
                start: "2026-12-17 23:00",
                end: "2026-12-17 23:45",
              },
            ],
          },
        });
      }
      return route.fulfill({
        json: {
          day: "2026-12-17",
          asOf: midnight - 2000,
          fresh: [],
          jobs: [],
          alerts: [],
          calls: [{ id: "test", dueAt: midnight, title: "Test", text: "Call" }],
          visits: [
            {
              id: "test",
              startsAt: midnight,
              start: "2026-12-18 00:00",
              stage: "CONFIRMED",
              title: "Test",
              text: "Midnight visit",
              team: "Example",
            },
          ],
        },
      });
    });
    await tab.goto(origin + "/admin/crm/dashboard");
    await tab
      .getByText("2026-12-17 23:59 · Eastern time", { exact: true })
      .waitFor();
    assert.match(
      await tab.locator(".highlight").textContent(),
      /Midnight visit/,
    );
    await tab
      .getByText("2026-12-18 00:00 · Eastern time", { exact: true })
      .waitFor({ timeout: 6000 });
    assert.match(
      await tab.locator(".highlight strong").textContent(),
      /Check start time/,
    );
    assert.match(
      await tab.locator(".highlight").textContent(),
      /Midnight visit/,
    );
    for (const queue of [/Overdue calls/, /Check schedule/, /Today’s visits/])
      assert.equal(
        await tab
          .getByRole("button", { name: queue })
          .locator("strong")
          .textContent(),
        "1",
      );
    await tab.getByText(/Refresh to check for changes/).waitFor();
    assert.equal(reads, 1);
    console.log(
      "SIMULATED Eastern midnight, overdue and visit queues changed without background requests",
    );
    await tab.setViewportSize({ width: 390, height: 844 });
    for (fieldStage of ["EN_ROUTE", "ARRIVED"]) {
      await tab.goto(origin + "/admin/crm/day");
      const hero = tab.locator(".highlight");
      await hero.waitFor();
      assert.equal(
        await hero.locator("strong").textContent(),
        "Current visit · " + fieldStage.toLowerCase().replace("_", " "),
      );
      assert.match(
        await hero.locator(":scope > a").getAttribute("href"),
        /visit=active$/,
      );
      const first = tab
        .locator("main section.tile")
        .first()
        .getByRole("link", { name: "Continue visit" });
      assert.ok(await clearTarget(first));
      assert.match(await first.getAttribute("href"), /visit=active$/);
    }
    console.log(
      "SIMULATED My Day keeps travel and arrival prominent past midnight",
    );
  } finally {
    await tab.close();
  }
}

const sizes = [
  [1440, 900],
  [768, 1024],
  [844, 390],
  [320, 568],
  [360, 800],
  [375, 667],
  [393, 852],
  [402, 874],
  [414, 896],
  [430, 932],
  [390, 844],
];
const sections = [
  "dashboard",
  "leads",
  "customers",
  "jobs",
  "dispatch",
  "day",
  "catalog",
  "notifications",
  "technicians",
  "properties",
  "security",
  "website",
  "booking",
];

// The caller supplies an authenticated synthetic Owner and an unbooked lead.
// Never log visible text, record paths, customer values or security controls.
export async function checkLayout(page, leadId) {
  const { origin, hostname } = new URL(page.url());
  assert.ok(["127.0.0.1", "localhost", "[::1]"].includes(hostname));
  assert.ok(typeof leadId === "string" && /^[a-f0-9-]{36}$/i.test(leadId));
  const shots = process.env.CRM2_SHOTS === "yes";
  const dir = "test-results/crm2";
  if (shots) await mkdir(dir, { recursive: true });
  const previous = page.viewportSize();
  const issues = new Set();
  const axe = [];
  let current = "navigation",
    layouts = 0,
    fields = 0,
    screenshots = 0;
  const exception = () => issues.add(current + " uncaught page error");
  const consoleError = (message) => {
    if (message.type() === "error") issues.add(current + " console error");
  };
  page.on("pageerror", exception);
  page.on("console", consoleError);
  async function ready(expected) {
    await page.locator("#crm2").waitFor();
    await page.locator("main h1").first().waitFor();
    await page.waitForLoadState("networkidle");
    const url = new URL(page.url());
    assert.ok(url.origin === origin && url.pathname === expected, current);
    if (await page.locator('#crm2 [role="alert"]:visible').count())
      issues.add(current + " unexpected alert on open");
  }
  async function measure() {
    const result = await page.evaluate(async () => {
      await document.fonts.ready;
      await new Promise((done) =>
        globalThis.requestAnimationFrame(() =>
          globalThis.requestAnimationFrame(done),
        ),
      );
      const root = document.documentElement;
      const overflow = Math.max(
        root.scrollWidth - root.clientWidth,
        ...Array.from(
          document.querySelectorAll("dialog[open],#crm2 .scroll"),
          (el) => el.scrollWidth - el.clientWidth,
        ),
      );
      let inputs = 0,
        small = 0;
      for (const el of document.querySelectorAll(
        "input:enabled,select:enabled,textarea:enabled",
      )) {
        if (
          !el.getClientRects().length ||
          ["checkbox", "radio", "hidden", "submit", "file", "button"].includes(
            el.type,
          )
        )
          continue;
        el.focus({ preventScroll: true });
        if (document.activeElement !== el) continue;
        inputs++;
        if (parseFloat(globalThis.getComputedStyle(el).fontSize) < 16) small++;
        el.blur();
      }
      return { overflow, inputs, small };
    });
    if (result.overflow > 1)
      issues.add(current + " overflow " + result.overflow + "px");
    if (result.small) issues.add(current + " focused text under 16px");
    fields += result.inputs;
    const unnamed = page.getByRole("button", { name: /^\s*$/ });
    for (const button of await unnamed.all())
      if (await button.isVisible()) issues.add(current + " unnamed button");
  }
  async function accessibility(section, width) {
    const scan = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
      .analyze();
    for (const v of scan.violations)
      axe.push({ section, width, rule: v.id, count: v.nodes.length });
  }
  try {
    for (const section of sections) {
      const route =
        section === "security"
          ? "/admin/settings/security"
          : "/admin/crm/" +
            section +
            (section === "booking" ? "/" + leadId : "");
      current = section;
      await page.setViewportSize({ width: 1440, height: 900 });
      const response = await page.goto(origin + route);
      assert.equal(response?.status(), 200, section);
      await ready(route);
      for (const [width, height] of sizes) {
        current = section + " " + width;
        await page.setViewportSize({ width, height });
        await measure();
        layouts++;
        if (width !== 1440 && width !== 390) continue;
        if (shots && section !== "security") {
          await page.screenshot({
            path: dir + "/" + section + "-" + width + ".png",
            animations: "disabled",
            fullPage: true,
          });
          screenshots++;
        }
        await accessibility(section, width);
      }
      if (section === "dashboard") {
        const nav = page.getByRole("navigation", { name: "Mobile navigation" });
        const more = nav.getByRole("button", { name: /more/i });
        await more.click();
        await page
          .locator('a[href="/admin/crm/customers"]:visible')
          .first()
          .click();
        await ready("/admin/crm/customers");
        await nav.locator('a[href="/admin/crm/dispatch"]').click();
        await ready("/admin/crm/dispatch");
        await nav.locator('a[href="/admin/crm/leads"]').click();
        await ready("/admin/crm/leads");
      }
      if (section === "dispatch") {
        await page.setViewportSize({ width: 390, height: 600 });
        const control = page.getByRole("region", { name: "Calendar controls" });
        const date = control.getByLabel("Calendar date");
        const region = control.getByRole("combobox", { name: "Region" });
        const selectedDay = await date.inputValue();
        await control.evaluate((el) => el.scrollIntoView({ block: "start" }));
        const before = await page.evaluate(() => globalThis.scrollY);
        await region.selectOption("CT");
        await page.locator('.calendar-results[aria-busy="false"]').waitFor();
        assert.equal(await date.inputValue(), selectedDay);
        assert.equal(await region.inputValue(), "CT");
        assert.equal(
          await control
            .getByRole("button", { name: "Day", exact: true })
            .getAttribute("aria-pressed"),
          "true",
        );
        const after = await page.evaluate(() => globalThis.scrollY);
        assert.ok(
          Math.abs(after - before) < 10,
          "Calendar filter should preserve the viewport.",
        );
      }
      if (section === "booking") {
        const street = page.locator('input[name="street"]');
        if (!(await street.isVisible()))
          await page
            .getByText(/service address/i)
            .first()
            .click();
        await street.focus();
        await page.setViewportSize({ width: 390, height: 428 });
        await street.scrollIntoViewIfNeeded();
        const metrics = await street.evaluate((el) => {
          const doc = document.documentElement;
          const rect = el.getBoundingClientRect();
          return {
            focused: el === document.activeElement,
            readable:
              parseFloat(globalThis.getComputedStyle(el).fontSize) >= 16,
            reachable:
              el ===
              document.elementFromPoint(
                rect.left + rect.width / 2,
                rect.top + rect.height / 2,
              ),
            overflow: doc.scrollWidth - doc.clientWidth,
          };
        });
        for (const k of ["focused", "readable", "reachable"])
          if (!metrics[k]) issues.add("Short booking viewport failed " + k);
        if (metrics.overflow > 1) issues.add("Short booking viewport overflow");
      }
    }
    assert.equal(layouts, sizes.length * sections.length);
    assert.ok(fields > 0);
    const result = { layouts, fields, screenshots, issues: [...issues], axe };
    console.log("CRM2 layout", JSON.stringify(result));
    assert.deepEqual(result.issues, []);
    assert.deepEqual(axe, []);
    await midnightReview(page, origin);
    return result;
  } finally {
    page.off("pageerror", exception);
    page.off("console", consoleError);
    if (previous && !page.isClosed()) await page.setViewportSize(previous);
  }
}
