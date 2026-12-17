import { AxeBuilder } from "@axe-core/playwright";
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";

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
    return result;
  } finally {
    page.off("pageerror", exception);
    page.off("console", consoleError);
    if (previous && !page.isClosed()) await page.setViewportSize(previous);
  }
}
