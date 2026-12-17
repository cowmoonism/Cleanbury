import * as React from "react";
import { createRoot } from "react-dom/client";
const { useState, useEffect, useRef } = React;
const zone = "America/New_York",
  key = "cleanbury.lab.v2.1",
  owner = "Sam Brooks",
  tech = "Jamie Lane";
type Place = {
  street: string;
  unit: string;
  city: string;
  state: string;
  zip: string;
  ft: string;
  hvac: string;
  kind: string;
  floors: string;
  access: string;
  info: string;
  dryer: string;
  verified: boolean;
};
type Person = { first: string; last: string; phone: string; email: string };
type Scope = { codes: string[]; quote: string; discount: string; site: Place };
type Visit = {
  id: string;
  job: string;
  date: string;
  time: number;
  duration: number;
  buffer: number;
  worker: string;
  status: string;
  note: string;
};
const tz = new Intl.DateTimeFormat("sv-SE", {
  timeZone: zone,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});
const et = (t = Date.now()) => tz.format(t).replace(" ", "T").slice(0, 16);
const day = () => et().slice(0, 10);
const add = (d, n) =>
  new Date(Date.parse(d + "T12:00Z") + n * 86400000).toISOString().slice(0, 10);
const weekday = (d) => new Date(d + "T12:00Z").getUTCDay();
const workday = (d = day()) => (weekday(d) ? d : add(d, 1));
const week = (d) => add(d, -((weekday(d) + 6) % 7));
const date = (d, mask = "short") =>
  !d
    ? "—"
    : new Date(d.slice(0, 10) + "T12:00Z").toLocaleDateString("en-US", {
        timeZone: "UTC",
        ...(mask === "long"
          ? { weekday: "long", month: "long", day: "numeric", year: "numeric" }
          : mask === "month"
            ? { month: "long", year: "numeric" }
            : mask === "num"
              ? { month: "2-digit", day: "2-digit", year: "numeric" }
              : { month: "short", day: "numeric" }),
      });
const mins = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
const time = (n) =>
  String(Math.floor(n / 60)).padStart(2, "0") +
  ":" +
  String(n % 60).padStart(2, "0");
const clock = (n) =>
  (Math.floor(n / 60) % 12 || 12) +
  ":" +
  time(n).slice(-2) +
  (n < 720 ? " AM" : " PM");
const stamp = (t) =>
  t ? date(t) + " · " + clock(mins(t.slice(11))) + " ET" : "—";
const span = (v) => clock(v.time) + " – " + clock(v.time + v.duration) + " ET";
function instant(local: string) {
  const n = Date.parse(local + "Z");
  if (!Number.isFinite(n)) return NaN;
  const matches = [4, 5]
    .map((h) => n + h * 3600000)
    .filter((t) => et(t) === local);
  return matches.length === 1 ? matches[0] : NaN;
}
const usd = (c: number) =>
  !Number.isFinite(c)
    ? "Quote needed"
    : (c / 100).toLocaleString("en-US", {
        style: "currency",
        currency: "USD",
        minimumFractionDigits: c % 100 ? 2 : 0,
      });
const cents = (v) =>
  /^\d{1,7}(\.\d{1,2})?$/.test(v) ? Math.round(Number(v) * 100) : 0;
const catalog = {
  duct: ["Air Duct Cleaning", 22000],
  dryer: ["Dryer Vent Cleaning", 9900],
  chimney: ["Chimney Cleaning", 11900],
  bundle: ["Fresh Home Bundle", 27900],
  deodorize: ["Air Duct Deodorizing", 9900],
  deep: ["Dryer Vent Deep Cleaning", 0],
  guard: ["Dryer Vent Bird Guard Installation", 7900],
  camera: ["Chimney Camera Inspection", 9900],
  cap: ["Chimney Cap Replacement", 14900],
  filter: ["HVAC Filter Replacement", 0],
  waterproof: ["Chimney Waterproofing", 0],
  hvac: ["HVAC Cleaning", 0],
  residential: ["Residential Air Duct Cleaning", 0],
  commercial: ["Commercial Air Duct Cleaning", 0],
  repair: ["Air Duct Repair", 0],
  vent: ["Dryer Vent Repair", 0],
  install: ["Dryer Vent Installation", 0],
  inspection: ["Chimney Inspection", 0],
  masonry: ["Chimney Repair", 0],
  fire: ["Fireplace Cleaning", 0],
  uv: ["UV Light Installation", 0],
  blower: ["Blower Motor Cleaning", 0],
  coil: ["Evaporator Coil Cleaning", 0],
  other: ["Other service", 0],
};
const label = (k) => catalog[k]?.[0] || "Select services";
const services = (l) => l.codes.map(label).join(" + ") || "Choose a service";
const priceLabel = (k) =>
  !catalog[k][1]
    ? "Custom quote"
    : ["guard", "cap"].includes(k)
      ? usd(catalog[k][1]) + " + parts"
      : (k === "bundle" ? "" : "From ") +
        usd(catalog[k][1]) +
        (k === "deodorize" ? " / system" : "");
const blank = (): Place => ({
  street: "",
  city: "",
  state: "CT",
  zip: "",
  unit: "",
  ft: "",
  hvac: "",
  floors: "",
  kind: "Unknown",
  dryer: "Unknown",
  access: "",
  info: "",
  verified: false,
});
const person = (): Person => ({ first: "", last: "", phone: "", email: "" });
const name = (p) =>
  [p?.first, p?.last].filter(Boolean).join(" ") || "New customer";
const address = (p) =>
  [p.street, p.unit, p.city, [p.state, p.zip].join(" ")]
    .filter(Boolean)
    .join(", ");
const complete = (p) =>
  !!(
    p.street.trim() &&
    p.city.trim() &&
    ["CT", "MA", "RI"].includes(p.state) &&
    /^\d{5}(-\d{4})?$/.test(p.zip)
  );
const siteState = (p) =>
  complete(p)
    ? p.verified
      ? "Confirmed"
      : "Provided"
    : !p.street && !p.city && !p.unit
      ? "Missing"
      : "Incomplete";
const changed = (a, b) =>
  ["street", "unit", "city", "state", "zip"].some(
    (k) =>
      a[k].trim().toUpperCase().replace(/\s+/g, " ") !==
      b[k].trim().toUpperCase().replace(/\s+/g, " "),
  );
const standard = (p) =>
  +p.ft > 0 &&
  +p.ft <= 1000 &&
  +p.hvac === 1 &&
  p.dryer === "Standard" &&
  p.kind !== "Commercial Property";
function price(l: Scope) {
  const { site: p, codes } = l;
  const custom = codes.some(
    (k) =>
      !catalog[k][1] ||
      ["guard", "cap"].includes(k) ||
      (k === "duct" &&
        (!+p.ft ||
          +p.ft > 1000 ||
          +p.hvac !== 1 ||
          p.kind === "Commercial Property")) ||
      (k === "dryer" && p.dryer !== "Standard") ||
      (k === "bundle" && !standard(p)) ||
      (k === "deodorize" && !+p.hvac),
  );
  const subtotal = codes.reduce(
    (s, k) => s + catalog[k][1] * (k === "deodorize" ? +p.hvac : 1),
    0,
  );
  const discount =
    l.discount && !codes.includes("bundle") && !custom
      ? Math.round(subtotal / 10)
      : 0;
  return {
    custom,
    discount,
    total: !codes.length
      ? NaN
      : custom
        ? cents(l.quote) || NaN
        : subtotal - discount,
  };
}
const digits = (s) => s.replace(/\D/g, "");
const mask = (s) => {
  let x = digits(s);
  if (x.length === 11 && x.startsWith("1")) x = x.slice(1);
  if (x.length > 10) return s;
  return x.length < 4
    ? x
    : "(" +
        x.slice(0, 3) +
        ") " +
        x.slice(3, 6) +
        (x.length > 6 ? "-" + x.slice(6) : "");
};
const uid = (prefix) =>
  prefix + "-" + crypto.randomUUID().slice(0, 7).toUpperCase();
const clone = (x) => structuredClone(x);
const base = () => ({
  id: uid("LD"),
  person: person(),
  site: blank(),
  codes: ["duct"],
  requested: "Air Duct Cleaning",
  quote: "",
  discount: "",
  source: "Phone",
  stage: "New",
  created: et(),
  cust: "",
  pid: "",
  rep: owner,
  history: [],
  original: null,
  reason: "",
  job: "",
  last: "",
  response: "",
});
const closed = (v) => ["Completed", "Cancelled"].includes(v.status);
const nowM = () => mins(et().slice(11));
const sampleNames = [
  "Mia Bennett",
  "Eli Parker",
  "Lena Ortiz",
  "Owen Hayes",
  "Ivy Foster",
  "Noah Grant",
  "Miles Perry",
  "Leah Brooks",
  "Kai Jensen",
  "Zoe Martin",
  "Ari Quinn",
  "Sofia Wells",
  "Jon Ellis",
  "Mae Bell",
  "Clara Ross",
  "Nick Walsh",
  "Ava Reed",
  "Cleo Diaz",
  "Evan Page",
  "Nora Blake",
  "Ryan Stone",
  "Ada Meyer",
  "Luca Gray",
  "Isla Hart",
  "Nina Webb",
  "Max King",
  "Avery Test",
  "Morgan Demo",
  "Kit Sample",
  "Jude Finch",
  "June Clark",
  "Theo Ford",
  "Ian Love",
  "Kim Moon",
  "Liv Doyle",
  "Rio Nash",
  "Beau Park",
  "Jay Moss",
];
const towns = [
  ["Glastonbury", "CT", "06033"],
  ["Hartford", "CT", "06103"],
  ["West Hartford", "CT", "06107"],
  ["Manchester", "CT", "06040"],
  ["Springfield", "MA", "01103"],
  ["Providence", "RI", "02903"],
];
const profile = (i) => {
  const [first, last] = sampleNames[i].split(" ");
  return {
    first,
    last,
    phone: mask("86055501" + String(i).padStart(2, "0")),
    email: first.toLowerCase() + "." + last.toLowerCase() + "@example.invalid",
  };
};
const site = (i) => {
  const [city, state, zip] = towns[i % 6];
  return {
    ...blank(),
    street:
      11 +
      i * 3 +
      " " +
      [
        "Juniper Example Ln",
        "Cedar Sample Way",
        "Test Meadow Rd",
        "Birch Demo St",
      ][i % 4],
    city,
    state,
    zip,
    kind: "Single Family House",
    ft: "950",
    hvac: "1",
    dryer: "Standard",
    verified: true,
  };
};
function seed() {
  const d: any = {
    leads: [],
    customers: [],
    jobs: [],
    visits: [],
    docs: [],
    tasks: [],
    audit: [],
    notices: [
      {
        id: "N1",
        text: "Reminder delivery failed · sample event",
        failed: true,
      },
    ],
    multi: false,
    role: "Owner",
    today: day(),
    horizon: workday(),
  };
  const t = d.horizon;
  for (let i = 0; i < 24; i++)
    d.customers.push({
      id: "CU-" + (301 + i),
      person: profile(i),
      sites: [
        { ...site(i), id: "P" + i },
        ...(i < 4 ? [{ ...site(i + 11), id: "S" + i }] : []),
      ],
      since: add(t, -90 - i),
      source: "Website",
      notes: [],
    });
  for (let i = 0; i < 36; i++) {
    const l: any = {
      ...base(),
      id: "LD-" + (1048 - i),
      person: profile(i < 10 ? i + 26 : (i - 10) % 24),
      source: ["Website", "Phone", "Referral", "SMS"][i % 4],
      stage:
        i < 5
          ? "New"
          : i < 8
            ? "Attempted"
            : i < 10
              ? "Contacted"
              : i < 32
                ? "Booked"
                : i < 34
                  ? "Lost"
                  : "Estimate sent",
      codes: [["duct"], ["dryer"], ["chimney"], ["bundle"]][i % 4],
      created:
        i < 5 ? et(Date.now() - (i + 1) * 11 * 60000) : add(t, -i) + "T09:00",
      site:
        i === 0
          ? { ...blank(), zip: "06033" }
          : i === 2
            ? { ...site(2), ft: "2500", hvac: "2", verified: false }
            : site(i),
    };
    if (i === 0) l.source = "Website";
    if (i === 2) l.codes = ["duct"];
    if (i >= 5) {
      l.last = l.created.slice(0, 11) + "10:00";
      l.history.push({
        at: l.last,
        text:
          i < 8 ? "Phone Call · No answer" : "Phone Call · Reached customer",
      });
      if (i >= 8) l.response = l.last;
    }
    if (i >= 5 && i <= 9)
      d.tasks.push({
        id: "R" + i,
        lead: l.id,
        title: "Call " + name(l.person),
        due: et(Date.now() + (i - 8) * 3600000),
        status: "Open",
        rep: owner,
      });
    if (l.stage === "Lost") l.reason = i === 32 ? "Price" : "Timing";
    if (i >= 10 && i < 32) {
      const n = i - 10,
        c = d.customers[n < 20 ? n : n - 20];
      l.cust = c.id;
      l.pid = c.sites[0].id;
      l.site = clone(c.sites[0]);
      l.person = clone(c.person);
      l.codes = [["duct"], ["bundle"], ["dryer"], ["chimney"]][n % 4];
      const start = n < 4 ? t : n < 10 ? workday(add(t, n - 3)) : add(t, 9 - n);
      const status =
        n === 1
          ? "In progress"
          : n === 0 || n >= 12
            ? "Completed"
            : n === 10
              ? "Cancelled"
              : n === 4
                ? "Unconfirmed"
                : "Scheduled";
      const j = {
        id: "JB-" + (822 - n),
        lead: l.id,
        cust: c.id,
        site: clone(l.site),
        pid: l.pid,
        codes: l.codes,
        total: price(l).total,
        notes: [],
        extras: [],
        created: l.created.slice(0, 10),
        status: n === 11 ? "Unscheduled" : status,
        history: [],
        quote: "",
        discount: "",
      };
      l.job = j.id;
      d.jobs.push(j);
      if (n !== 11)
        d.visits.push({
          id: "V" + n,
          job: j.id,
          date: start,
          time: n < 4 ? [540, 675, 810, 945][n] : 600,
          duration: [90, 105, 60, 90][n % 4],
          buffer: 15,
          worker: n === 5 ? "" : owner,
          status,
          note: "",
          checks: [],
          photos: [],
        });
      if (status === "Completed") {
        const amount = j.total,
          paid = n === 0 || n > 15 ? amount : n === 14 ? 5000 : 0;
        d.docs.push({
          id: "INV-" + (502 - n),
          kind: "Invoice",
          job: j.id,
          cust: c.id,
          lead: l.id,
          title: services(j),
          amount,
          on: start,
          events: paid
            ? [{ on: start, amount: paid, method: "Demo card" }]
            : [],
          revisions: [],
          status: "Issued",
        });
      }
    }
    l.requested = services(l);
    l.original = {
      person: clone(l.person),
      site: clone(l.site),
      service: l.requested,
    };
    d.leads.push(l);
    if (i >= 34)
      d.docs.push({
        id: "EST-" + i,
        kind: "Estimate",
        lead: l.id,
        title: l.requested,
        on: add(day(), -1),
        amount: price(l).total,
        status: "Proposed",
        revisions: [],
        events: [],
      });
  }
  return d;
}
function readDemo() {
  const s = JSON.parse(localStorage.getItem(key) || "null") || seed();
  if (s.today !== day()) {
    const delta = (Date.parse(workday()) - Date.parse(s.horizon)) / 86400000;
    const shift = (t) =>
      typeof t === "string" && /^\d{4}-\d\d-\d\d/.test(t)
        ? add(t.slice(0, 10), delta) + t.slice(10)
        : t;
    for (const a of [s.jobs, s.visits, s.tasks, s.docs, s.leads])
      for (const x of a) {
        for (const f of ["date", "on", "due", "created", "last", "response"])
          if (x[f]) x[f] = shift(x[f]);
        for (const e of x.events || []) e.on = shift(e.on);
      }
    s.today = day();
    s.horizon = workday();
  }
  return s;
}
let D: any = readDemo();
localStorage.setItem(key, JSON.stringify(D));
const find = (arr, id) => arr.find((x) => x.id === id);
const lead = (id) => find(D.leads, id),
  job = (id) => find(D.jobs, id),
  customer = (id) => find(D.customers, id),
  visit = (id) => find(D.visits, id);
const who = (j) => customer(j?.cust)?.person || lead(j?.lead)?.person;
const crew = () => (D.multi ? [owner, tech, "Riley Chen"] : [owner]);
const staff = () => D.role === "Technician";
const visible = () => D.visits.filter((v) => !staff() || v.worker === tech);
const visits = (j) => visible().filter((v) => v.job === j.id);
const live = (j) => visits(j).find((v) => !closed(v));
const balance = (x) => x.amount - x.events.reduce((n, e) => n + e.amount, 0);
const invoices = () => D.docs.filter((x) => x.kind === "Invoice");
const due = () => invoices().filter((x) => balance(x) > 0);
const taskState = (r) =>
  ["Completed", "Cancelled"].includes(r.status)
    ? r.status
    : r.due < et()
      ? "Overdue"
      : r.due === et()
        ? "Due"
        : r.status === "Snoozed"
          ? "Snoozed"
          : "Upcoming";
const pending = (r) => !["Completed", "Cancelled"].includes(r.status);
const callbacks = () =>
  D.tasks.filter(pending).sort((a, b) => a.due.localeCompare(b.due));
const days = () =>
  visible()
    .filter((v) => v.date === workday() && v.status !== "Cancelled")
    .sort((a, b) => a.time - b.time);
const collides = (v) =>
  D.visits.find(
    (o) =>
      o.id !== v.id &&
      o.worker &&
      o.worker === v.worker &&
      o.date === v.date &&
      o.status !== "Cancelled" &&
      v.time < o.time + o.duration + Math.max(o.buffer, v.buffer) &&
      o.time < v.time + v.duration + Math.max(o.buffer, v.buffer),
  );
const fit = (v) =>
  v.time >= 540 &&
  v.duration >= 15 &&
  v.time + v.duration <= 1080 &&
  weekday(v.date) &&
  !collides(v);
const openings = (v) =>
  Array.from({ length: 36 }, (_, i) => 540 + i * 15).filter((time) =>
    fit({ ...v, time }),
  );
const log = (x, text) => x?.history?.unshift({ at: et(), text });
