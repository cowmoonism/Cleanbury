// Exercise only the synthetic model, without a browser, server or credentials.
const fs = require("node:fs");
const ts = require("typescript");
const assert = require("node:assert/strict");
const path = require("node:path");
const source = ["model.tsx", "fixtures.tsx", "state.tsx"]
  .map((f) => fs.readFileSync(path.join(__dirname, f), "utf8"))
  .join("\n");
const { outputText } = ts.transpileModule(
  source +
    "\nglobalThis.setClock=()=>clockAt=instant(day()+'T09:00');export {date,et,instant,price,mask,blank,D,fit,siteState,changed,openings,conversion}",
  {
    fileName: "model.tsx",
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2021,
      jsx: ts.JsxEmit.React,
    },
  },
);
const sandbox = {
  exports: {},
  require,
  structuredClone,
  crypto,
  localStorage: { getItem: () => null, setItem: () => {} },
};
require("node:vm").runInNewContext(outputText, sandbox);
const { D, et, instant, price, mask, blank, fit, siteState, changed } =
  sandbox.exports;
assert.deepEqual(
  [D.customers.length, D.leads.length, D.jobs.length, D.visits.length],
  [24, 36, 22, 21],
);
for (const [when, expected] of [
  ["2026-01-15T10:30", "2026-01-15T15:30Z"],
  ["2026-07-15T10:30", "2026-07-15T14:30Z"],
]) {
  assert.equal(instant(when), Date.parse(expected));
  assert.equal(et(Date.parse(expected)), when);
}
for (const dt of ["2026-03-08T02:30", "2026-11-01T01:30"])
  assert.ok(Number.isNaN(instant(dt)));
const site = {
  ...blank(),
  kind: "Single Family House",
  ft: "950",
  hvac: "1",
  dryer: "Standard",
  street: "123 Demo St",
  city: "Glastonbury",
  zip: "06033",
  verified: true,
};
assert.equal(siteState(site), "Confirmed");
assert.ok(changed(site, { ...site, unit: "B" }));
assert.ok(!changed(site, { ...site, city: "GLASTONBURY" }));
const calc = (codes, override = {}, discount = "") =>
  price({ site: { ...site, ...override }, codes, discount, quote: "" });
assert.equal(calc(["duct", "dryer"]).total, 31900);
assert.equal(calc(["bundle"], {}, "Senior").total, 27900);
assert.equal(calc(["duct"], {}, "Senior").total, 19800);
assert.equal(calc(["deodorize"], { hvac: "2" }).total, 19800);
for (const override of [
  { ft: "2500" },
  { hvac: "2" },
  { dryer: "Unknown" },
  { kind: "Commercial Property" },
  { kind: "Unknown" },
])
  assert.ok(calc(["bundle"], override).custom);
for (const n of ["8605550100", "18605550100", "+18605550100"])
  assert.equal(mask(n), "(860) 555-0100");
sandbox.setClock();
const slot = {
  worker: D.visits[0].worker,
  date: D.horizon,
  time: 630,
  duration: 15,
  buffer: 15,
};
assert.ok(!fit(slot));
assert.ok(fit({ ...slot, time: 645 }));
assert.ok(!fit({ ...slot, time: 645, buffer: 30 }));
assert.ok(!fit({ ...slot, time: 1080 }));
console.log(
  "PASS synthetic seed, ET winter/summer and DST, pricing, contact, address and travel boundaries",
);

const all = sandbox.exports.conversion(() => true);
assert.equal(all["Jobs created"], 22);
assert.equal(all["Appointments booked"], 19);
assert.equal(all["Cancelled bookings"], 1);
assert.equal(all["Active bookings"], 7);
assert.equal(
  sandbox.exports.openings({ ...slot, date: "2027-03-14" }).length,
  0,
);
assert.equal(
  sandbox.exports.openings({ ...slot, date: "2027-11-07" }).length,
  0,
);
console.log("PASS conversion counts and DST Sundays");
