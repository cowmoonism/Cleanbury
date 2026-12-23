import { chromium, firefox, webkit } from "playwright";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { routes } from "./site.mjs";
const axe = createRequire(import.meta.url)("axe-core");
const origin = "http://127.0.0.1:4177";
const errors = [];
async function run(engine) {
  const b = await engine.launch(),
    name = engine.name();
  try {
    const p = await b.newPage({
      viewport: { width: 390, height: 844 },
      hasTouch: true,
    });
    p.setDefaultTimeout(10000);
    p.setDefaultNavigationTimeout(30000);
    p.on("pageerror", (e) => errors.push([name, e.message]));
    p.on("console", (e) => {
      if (e.type() === "error") errors.push([name, e.text()]);
    });
    await p.context().route("**/*", (r) => {
      const q = r.request();
      if (q.method() === "GET" && new URL(q.url()).origin === origin)
        return r.continue();
      errors.push([name, "unexpected request"]);
      return r.abort();
    });
    const el = (s) => p.locator(s).first(),
      go = (path) => p.goto(origin + path),
      tap = (s) => el(s).tap(),
      close = () => p.keyboard.press("Escape"),
      bar = ".mobilebar button",
      service = "#estimate select",
      zip = "#estimate [name=zip]";
    await go("/");
    await tap(".menu");
    assert(await el("#nav").isVisible());
    await close();
    assert(!(await el("#nav").isVisible()));
    for (const selector of [
      '.mobilebar a[href^="tel:"]',
      '.mobilebar a[href^="sms:"]',
      'a[href^="mailto:"]',
    ]) {
      await tap(selector);
      assert(await el("#contact").isVisible());
      await close();
    }
    await tap(".pack button");
    assert.equal(await el(service).inputValue(), "fresh-home");
    await close();
    await go("/service-areas.html");
    for (const [code, state] of [
      ["02903", "RI"],
      ["06033", "CT"],
      ["02108", "MA"],
      ["00000", "confirm"],
    ]) {
      await el("#postal").fill(code);
      await el("#postal").focus();
      assert(!(await el(bar).isVisible()));
      await p.setViewportSize({ width: 390, height: 350 });
      const check = el("#coverage-form .btn");
      await check.scrollIntoViewIfNeeded();
      const point = await check.evaluate(async (el) => {
        globalThis.scrollBy({
          top: el.getBoundingClientRect().bottom - globalThis.innerHeight + 5,
          behavior: "instant",
        });
        await new Promise((done) =>
          globalThis.requestAnimationFrame(() =>
            globalThis.requestAnimationFrame(done),
          ),
        );
        const r = el.getBoundingClientRect();
        return [r.left + r.width / 2, r.top + r.height / 2];
      });
      await p.touchscreen.tap(...point);
      await el("#coverage-form [data-estimate]").waitFor();
      assert(
        (await el("#coverage-form [role=status]").textContent()).includes(
          state,
        ),
      );
      await p.setViewportSize({ width: 390, height: 844 });
      await el("#postal").blur();
      await tap(bar);
      assert.equal(await el(zip).inputValue(), code);
      await close();
    }
    await go("/dryer-vent-cleaning.html");
    await tap(bar);
    await el(service).selectOption("deep");
    await close();
    await tap(bar);
    assert.equal(await el(service).inputValue(), "deep");
    await go("/pricing.html?simulate=retry");
    const choose = (id) => tap('main [data-estimate="' + id + '"]');
    await choose("dryer");
    await el(service).selectOption("duct");
    await close();
    await choose("dryer");
    assert.equal(await el(service).inputValue(), "dryer");
    await el("[name=firstName]").fill("Example");
    await el(zip).fill("06033");
    await el("[name=consent]").check();
    const submit = () => tap("#estimate [type=submit]");
    await submit();
    assert((await el("#result").textContent()).includes("phone"));
    await el("[name=phone]").fill("8605550110");
    assert.equal(await el("[name=phone]").inputValue(), "(860) 555-0110");
    await submit();
    await p.getByText(/Simulated connection/).waitFor();
    await close();
    await choose("duct");
    assert(await el("#context").isVisible());
    assert.equal(await el(service).inputValue(), "dryer");
    await el(service).selectOption("duct");
    await el("#estimate").evaluate((f) => {
      f.requestSubmit();
      f.requestSubmit();
    });
    await p.getByText(/Preview complete for Air Duct Cleaning/).waitFor();
    await close();
    await choose("fresh-home");
    assert.equal(await el(zip).inputValue(), "");
    await el("[name=firstName]").fill("Example");
    await el("[name=email]").fill("test@example.invalid");
    await el(zip).fill("06033");
    await el("[name=consent]").check();
    await submit();
    await p.getByText(/Preview complete for Fresh Home Bundle/).waitFor();
    await go("/before-after.html");
    await tap('[data-filter^="Dryer"]');
    assert.equal(await p.locator("figure:visible").count(), 2);
    const slider = el("figure:visible input");
    await slider.press("End");
    assert(await el("figure:visible .right").isHidden());
    await slider.press("Home");
    assert(await el("figure:visible .badge").isHidden());
    await tap("figure:visible .enlarge");
    assert.equal(await p.locator("#zoom img").count(), 2);
    await close();
    await go("/compare");
    await tap("#mob");
    const frame = p.frameLocator("#frame iframe");
    await frame.locator(".quick a").first().click();
    await p.waitForFunction(
      () =>
        document.querySelector("#screen").value === "/air-duct-cleaning.html",
    );
    assert.equal(
      await el("#open").getAttribute("href"),
      "/air-duct-cleaning.html",
    );
    console.log(name, "interaction checks passed");
    if (engine !== chromium) return;
    for (const path of [...Object.keys(routes), "/?estimate=1", "/compare"]) {
      await go(path);
      await p.evaluate(axe.source);
      const issues = await p.evaluate(async () =>
        (
          await axe.run({
            runOnly: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"],
          })
        ).violations.map((i) => [i.id, i.nodes.length, i.nodes[0].target]),
      );
      if (issues.length) errors.push([name, path, issues]);
    }
    console.log("axe", axe.version, "35 screens");
  } finally {
    await b.close();
  }
}
for (const r of await Promise.allSettled([chromium, webkit, firefox].map(run)))
  if (r.status === "rejected") errors.push(r.reason.stack);
console.log("issues", errors.length, JSON.stringify(errors.slice(0, 6)));
if (errors.length) process.exitCode = 1;
