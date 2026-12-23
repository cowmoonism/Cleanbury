// Run from the checkout after starting serve.mjs. No external requests.
import { chromium, firefox, webkit } from "playwright";
import { routes } from "./site.mjs";
import { writeFileSync } from "node:fs";
const origin = "http://127.0.0.1:4177",
  sizes = [
    320, 360, 375, 390, 393, 402, 414, 430, 768, 820, 1024, 1280, 1440, 1920,
  ];
const links = new Set(),
  issues = [],
  all = new Map();
async function run(engine) {
  const browser = await engine.launch(),
    name = engine.name();
  const page = await browser.newPage({ hasTouch: true });
  let path;
  const fail = (...d) => issues.push([name, path, ...d]);
  page.on("pageerror", (e) => fail("exception", e.message));
  page.on("console", (e) => {
    if (e.type() === "error") fail("console", e.text().slice(0, 100));
  });
  page.on("response", (r) => {
    if (!r.ok()) fail("http", r.status(), r.url());
  });
  await page.route("**/*", (r) => {
    const q = r.request();
    if (new URL(q.url()).origin !== origin || q.method() !== "GET") {
      fail("blocked network");
      return r.abort();
    }
    return r.continue();
  });
  let count = 0,
    buttons = 0;
  try {
    for (path of Object.keys(routes)) {
      await page.goto(origin + path);
      const data = await page.evaluate(async () => {
        const $$ = (s) => Array.from(document.querySelectorAll(s));
        const imgs = $$("img");
        await Promise.all(
          imgs.map(async (i) => {
            i.loading = "eager";
            await i.decode();
          }),
        );
        return {
          ids: $$("[id]").map((e) => e.id),
          links: $$("a").map((e) => e.href),
          heads: $$("h1").length,
          imgs: imgs.every((i) => i.naturalWidth),
          buttons: $$("[data-estimate]").map((b) => b.dataset.estimate),
        };
      });
      if (
        data.heads !== 1 ||
        !data.imgs ||
        new Set(data.ids).size !== data.ids.length
      )
        fail("document");
      all.set(path, data.ids);
      data.links.forEach((a) => links.add(a));
      for (const [i, code] of data.buttons.entries()) {
        const selected = await page.evaluate((i) => {
          document.querySelectorAll("[data-estimate]")[i].click();
          const d = document.querySelector("#quote"),
            val = d.open ? d.querySelector("select").value : null;
          d.close();
          return val;
        }, i);
        if (selected !== code) fail("estimate", i, code, selected);
        buttons++;
      }
      for (const width of sizes) {
        await page.setViewportSize({ width, height: width < 720 ? 844 : 960 });
        // WebKit can acknowledge a resize before the page applies the new media query.
        await page.waitForFunction(
          (w) => globalThis.matchMedia(`(width: ${w}px)`).matches,
          width,
          { timeout: 5000 },
        );
        const bad = await page.evaluate(async (w) => {
          await new Promise((done) =>
            globalThis.requestAnimationFrame(() =>
              globalThis.requestAnimationFrame(done),
            ),
          );
          const bar = document.querySelector(".mobilebar");
          const flags = [];
          if (document.documentElement.scrollWidth > w)
            flags.push("overflow", document.documentElement.scrollWidth);
          if (bar.offsetHeight > 0 !== w <= 720) flags.push("bar");
          if (bar.children.length !== 3) flags.push("contacts");
          const el = Array.from(
            document.querySelectorAll(
              "h1,h2,h3,button,.btn,.quick a,.entry strong,.foot a,.direct,summary",
            ),
          ).filter((e) => e.clientWidth && e.scrollWidth - e.clientWidth > 2);
          if (el.length) flags.push(el.map((e) => e.innerText.slice(0, 40)));
          return flags;
        }, width);
        if (bad.length) fail(width, bad);
        count++;
      }
    }
    console.log(name, count, "views", buttons, "CTA bindings");
  } finally {
    await browser.close();
  }
}
await Promise.all([chromium, firefox, webkit].map(run));
for (const a of links) {
  const u = new URL(a);
  if (
    [
      "tel:+18608543909",
      "sms:+18608543909",
      "mailto:CleanburyCleaning@gmail.com",
    ].includes(a)
  )
    continue;
  if (
    u.origin !== origin ||
    !all.has(u.pathname) ||
    (u.hash && !all.get(u.pathname).includes(u.hash.slice(1)))
  )
    issues.push(["broken", a]);
}
console.log(
  links.size,
  "unique targets",
  issues.length,
  "findings",
  JSON.stringify(issues.slice(0, 5)),
);
if (process.argv[2]) writeFileSync(process.argv[2], JSON.stringify(issues));
if (issues.length) process.exitCode = 1;
