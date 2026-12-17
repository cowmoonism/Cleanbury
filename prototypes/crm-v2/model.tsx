import * as React from "react";
import { createRoot } from "react-dom/client";
const { useState, useEffect, useRef } = React;
const zone = "America/New_York",
  key = "cleanbury.lab.v2.r2",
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
let clockAt: number | null = null;
const now = () => clockAt ?? Date.now();
const et = (t = now()) => tz.format(t).replace(" ", "T").slice(0, 16);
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
  n < 0
    ? ""
    : String(Math.floor(n / 60)).padStart(2, "0") +
      ":" +
      String(n % 60).padStart(2, "0");
const clock = (n) =>
  (Math.floor(n / 60) % 12 || 12) +
  ":" +
  time(n).slice(-2) +
  (n < 720 ? " AM" : " PM");
const stamp = (t) =>
  t ? date(t) + " · " + clock(mins(t.slice(11))) + " ET" : "—";
const span = (v) =>
  v.time < 0
    ? "Time required"
    : clock(v.time) + " – " + clock(v.time + v.duration) + " ET";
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
    : ((c || 0) / 100).toLocaleString("en-US", {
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
// Prefix screening is a review prompt, never a delivery address lookup.
const prefixState = (zip) => {
  const p = Number(zip.slice(0, 3));
  return zip.startsWith("06390")
    ? "NY"
    : p >= 60 && p <= 69
      ? "CT"
      : (p >= 10 && p <= 27) || p === 55
        ? "MA"
        : p === 28 || p === 29
          ? "RI"
          : p === 902
            ? "CA"
            : "";
};
const reviewSite = (p) => complete(p) && prefixState(p.zip) !== p.state;
const siteState = (p) =>
  !complete(p)
    ? !p.street && !p.city && !p.unit
      ? "Missing"
      : "Incomplete"
    : reviewSite(p) && !p.reviewed
      ? "Requires review"
      : p.verified
        ? "Confirmed"
        : "Complete";
const confirmed = (p) => siteState(p) === "Confirmed";
const residential = (p) =>
  [
    "Single Family House",
    "Townhouse",
    "Condominium",
    "Apartment",
    "Multi-Family Property",
  ].includes(p.kind);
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
  residential(p);
function price(l: Scope) {
  const { site: p, codes } = l;
  const custom =
    !residential(p) ||
    codes.some(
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
  prefix + "-" + crypto.randomUUID().slice(0, 12).toUpperCase();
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
