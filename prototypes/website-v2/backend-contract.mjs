// Node 24, repository checkout only. Import the unmodified route in a disposable
// worker with an empty environment, no database driver and no HTTP transport.
import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import { registerHooks } from "node:module";
import { Worker, isMainThread, workerData } from "node:worker_threads";
import { list, routes, render } from "./site.mjs";

const via = ["/before-after.html", "/privacy", "/terms"];
const pageName = (path) => path.slice(1) || "index.html";
const paths = Object.keys(routes);
assert.equal(paths.length, 33);
const ids = list.filter((s) => s.available).map((s) => s.id);
assert.equal(ids.length, 23);
const sample = {
  firstName: "Sample",
  lastName: "",
  phone: "",
  email: "check@example.invalid",
  street: "",
  zip: "06033",
  comments: "",
  consent: true,
  company: "",
  requestedCode: "other",
  page: "index.html",
};

function markupCases() {
  return paths.map((path) => {
    const html = render(path);
    const buttons = [...html.matchAll(/data-estimate="([^"]*)"/g)].map(
      (m) => m[1],
    );
    const item = list.find((s) => s.url === path && s.available);
    const requestedCode = item?.id || "other";
    if (via.includes(path)) {
      assert.equal(buttons.length, 0, path);
      assert.match(html, /href="\/services\.html\?estimate=1"/);
    } else {
      assert.equal(buttons[0], item?.id || "", path);
      assert(buttons.every((id) => !id || ids.includes(id) || id === "other"));
    }
    return {
      path,
      key: randomUUID(),
      data: {
        ...sample,
        requestedCode,
        page: via.includes(path) ? "services.html" : pageName(path),
      },
    };
  });
}

if (isMainThread) {
  let cases = markupCases();
  if (process.argv.includes("--browser")) {
    const { exercise } = await import("./backend-browser.mjs");
    cases = await exercise(cases, ids, via);
  }
  const worker = new Worker(new URL(import.meta.url), {
    env: {},
    workerData: cases,
  });
  await new Promise((resolve, reject) => {
    worker.on("error", reject);
    worker.on("exit", (code) =>
      code ? reject(Error("Contract fixture failed")) : resolve(),
    );
  });
} else {
  await verify(workerData);
}

async function verify(cases) {
  const source = (name) => new URL("../../" + name, import.meta.url).href;
  const dbPath = source("src/server/database.ts");
  const manifestPath = source("docs/foundation-baseline.json");
  const marker = "data:text/javascript,export default null";
  registerHooks({
    resolve(name, context, next) {
      if (name === "server-only") return { url: marker, shortCircuit: true };
      const result = next(name, context);
      if (result.url === manifestPath)
        result.importAttributes = { type: "json" };
      return result;
    },
    load(url, context, next) {
      if (url === dbPath)
        return {
          format: "module",
          shortCircuit: true,
          source: "export const database = () => globalThis.fixture",
        };
      return next(url, context);
    },
  });
  globalThis.fetch = () => {
    throw Error("No network in the contract fixture");
  };
  const log = [];
  console.info = (line) => log.push(JSON.parse(line));
  // Advance only the process budget's monotonic clock between independent cases.
  let tick = 0;
  globalThis.performance.now = () => (tick += 1000);
  const { production } = await import("../../src/server/origins.ts");
  const { challenge, validChallenge } =
    await import("../../src/server/launch.ts");
  const { initializeCatalog } = await import("../../src/server/catalog.ts");
  const { GET, POST } = await import("../../src/app/api/leads/route.ts");
  const origin = production.website;
  const host = new URL(origin).host;
  const endpoint = origin + "/api/leads";
  const secret = randomBytes(40).toString("hex");
  Object.assign(process.env, {
    APP_ENV: "production",
    RENDER: "true",
    LAUNCH_MODE: "public",
    RENDER_EXTERNAL_URL: "https://cleanbury-live-fixture.onrender.com",
    WEBSITE_BASE_URL: origin,
    CRM_BASE_URL: origin,
    AUTH_BASE_URL: origin,
    PUBLIC_CONTENT_APPROVED: "yes",
    INTAKE_KEY: secret,
    INTAKE_ENABLED: "true",
    INTAKE_DESTINATION: "LIVE",
  });
  const catalog = [],
    components = [],
    leads = new Map(),
    pages = [],
    events = [],
    audits = [];
  const collect = (array) => ({ create: ({ data }) => array.push(data) });
  let limited = false,
    unavailable = false;
  const fixture = (globalThis.fixture = {
    $transaction: (fn) => fn(fixture),
    $executeRaw: () => {},
    $queryRaw: () => [{ ok: !limited }],
    category: { createMany() {} },
    packageComponent: { createMany: ({ data }) => components.push(...data) },
    servicePrice: { create() {} },
    service: {
      createMany({ data }) {
        catalog.push(...data);
        return { count: data.length };
      },
      findMany: () => catalog,
      findFirst: ({ where }) =>
        catalog.find((row) => row.code === where.code && where.active),
    },
    lead: {
      findUnique: ({ where }) => leads.get(where.requestKey),
      create({ data }) {
        if (unavailable) throw Error("Simulated write failure");
        leads.set(data.requestKey, data);
        return { id: leads.size };
      },
    },
    websiteSubmission: collect(pages),
    outboxEvent: collect(events),
    auditEvent: collect(audits),
  });
  await initializeCatalog(fixture);
  assert.deepEqual(components.map((row) => row.componentCode).sort(), [
    "dryer",
    "duct",
  ]);
  assert.equal(
    catalog.find((row) => row.code === "fresh-home").kind,
    "PACKAGE",
  );
  const config = await (
    await GET(new Request(endpoint, { headers: { host } }))
  ).json();
  assert.deepEqual(
    config.services.map((row) => row.code).sort(),
    [...ids, "other"].sort(),
  );
  for (const item of list.filter((s) => s.available)) {
    assert.equal(
      config.services.find((s) => s.code === item.id).name,
      item.name,
    );
  }
  const time = Number(config.challenge.split(".")[0]);
  for (const age of [1499, 1500, 3600000, 3600001])
    assert.equal(
      validChallenge(config.challenge, secret, time + age),
      age >= 1500 && age <= 3600000,
    );

  async function post(
    expected,
    changes = {},
    key = randomUUID(),
    extra = {},
    exact = false,
  ) {
    const headers = {
      host,
      origin,
      "content-type": "application/json",
      "sec-fetch-site": "same-origin",
      "idempotency-key": key,
      "x-request-proof": challenge(secret, Date.now() - 2000),
      ...extra,
    };
    const response = await POST(
      new Request(endpoint, {
        method: "POST",
        headers,
        body: JSON.stringify(exact ? changes : { ...sample, ...changes }),
      }),
    );
    assert.equal(
      response.status,
      expected,
      "Expected " +
        expected +
        " for " +
        (changes.page || "fixture") +
        ", got " +
        response.status,
    );
    if (expected === 429)
      assert.equal(response.headers.get("retry-after"), "60");
    return (await response.json()).reference;
  }
  for (const { path, key, data } of cases) {
    if (via.includes(path)) await post(400, { page: pageName(path) });
    assert.match(await post(200, data, key, {}, true), /^CB-[0-9A-F]{16}$/);
    const lead = leads.get(key);
    assert.equal(lead.source, "website");
    assert.equal(lead.requestedCode, data.requestedCode);
    assert.equal(lead.email, data.email || undefined);
    assert.equal(lead.phone, data.phone ? "+18605550110" : undefined);
    assert.equal(lead.consentVersion, "service-request-v2");
    assert(lead.consentAt instanceof Date);
    assert.equal(
      pages.at(-1).page,
      via.includes(path) ? "services.html" : pageName(path),
    );
    for (const field of [
      "firstName",
      "lastName",
      "street",
      "zip",
      "comments",
      "utmSource",
      "utmCampaign",
      "utmMedium",
      "utmTerm",
      "utmContent",
    ])
      assert.equal(lead[field], data[field]?.trim() || undefined);
  }
  assert.equal(leads.size, 33);
  const key = randomUUID();
  const phone = {
    email: "",
    phone: "+1 (860) 555-0110",
    requestedCode: "fresh-home",
  };
  const first = await post(200, phone, key);
  assert.equal(leads.get(key).phone, "+18605550110");
  assert.equal(leads.get(key).state, "CT");
  assert.equal(await post(200, phone, key), first);
  await post(409, { ...phone, requestedCode: "duct" }, key);
  await post(409, { ...phone, page: "services.html" }, key);
  for (const changes of [
    { company: " " },
    { company: undefined },
    { consent: false },
    { consent: "true" },
    { firstName: " " },
    { email: "" },
    { email: "a@b" },
    { phone: "+1 (160) 555-0110" },
    { zip: "06033-1234" },
    { zip: 6033 },
    { requestedCode: "sanitize" },
    { requestedCode: "envirocon" },
    { requestedCode: "fresh_home" },
    { page: "/" },
    { page: "services.html?x=1" },
    { source: "website" },
    { unexpected: "value" },
    { comments: "x\u0000" },
  ])
    await post(400, changes);
  const limits = {
    firstName: 80,
    lastName: 80,
    street: 160,
    comments: 2000,
    utmSource: 100,
    utmCampaign: 100,
    utmMedium: 100,
    utmContent: 100,
    utmTerm: 100,
  };
  const maximum = {};
  for (const [name, max] of Object.entries(limits)) {
    maximum[name] = "a".repeat(max);
    await post(400, { [name]: "a".repeat(max + 1) });
  }
  await post(400, { email: "a".repeat(240) + "@example.invalid" });
  await post(400, { phone: " ".repeat(24) + "8605550110" });
  await post(400, {}, "wrong");
  await post(413, { comments: "a".repeat(16385) });
  await post(415, {}, undefined, { "content-type": "text/plain" });
  for (const extra of [
    { origin: "https://example.invalid" },
    { host: "example.invalid" },
    { "sec-fetch-site": "cross-site" },
    { "x-request-proof": "" },
    { "x-request-proof": challenge(secret, Date.now() - 3600001) },
    { "x-request-proof": challenge("different", Date.now() - 2000) },
  ])
    await post(403, {}, undefined, extra);
  limited = true;
  await post(429);
  limited = false;
  unavailable = true;
  await post(503);
  unavailable = false;
  await post(200, maximum);
  process.env.INTAKE_ENABLED = "false";
  await post(404);
  assert.equal(leads.size, 35);
  for (const rows of [pages, events, audits])
    assert.equal(rows.length, leads.size);
  assert(log.length >= leads.size);
  for (const entry of log)
    assert.deepEqual(Object.keys(entry).sort(), [
      "correlationId",
      "event",
      "result",
    ]);
  console.log(
    "CRM contract passed. 33 routes, 30 direct and 3 through Services. 23 services plus other. No network or database.",
  );
}
