let storageProblem = "",
  stored = "";
function readDemo() {
  try {
    stored = localStorage.getItem(key) || "";
    if (stored) {
      const data = JSON.parse(stored);
      if (
        !data ||
        ![
          "leads",
          "customers",
          "jobs",
          "visits",
          "docs",
          "tasks",
          "audit",
          "notices",
        ].every((k) => Array.isArray(data[k]))
      )
        throw Error();
      clockAt = data.clockAt ?? null;
      return data;
    }
    const data = seed();
    stored = JSON.stringify(data);
    localStorage.setItem(key, stored);
    return data;
  } catch {
    storageProblem =
      "Browser storage unavailable or invalid. No changes saved.";
    return seed();
  }
}
let D: any = readDemo();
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
const credited = (f) => f.events.reduce((s, e) => s + (e.credit || 0), 0);
const received = (f) => f.events.reduce((s, e) => s + e.amount, 0);
const balance = (f) =>
  f.status !== "Issued" ? 0 : f.amount - credited(f) - received(f);
const paidState = (f) => {
  if (f.status !== "Issued") return "No payment due";
  const refund = f.events.some((e) => e.amount < 0);
  const payment =
    received(f) === 0 ? "Unpaid" : balance(f) ? "Partially paid" : "Paid";
  return refund
    ? (received(f) === 0 ? "Refunded" : "Partially refunded") +
        (balance(f) > 0 ? " · " + payment : "")
    : payment;
};
function snapshot(j) {
  const p = price(j);
  const lines = p.custom
    ? [{ title: services(j) + " · agreed quote", unit: p.total, qty: 1 }]
    : j.codes.map((k) => ({
        title: label(k),
        unit: catalog[k][1],
        qty: k === "deodorize" ? Number(j.site.hvac) : 1,
      }));
  for (const e of j.extras.filter((e) => e.status === "Accepted"))
    lines.push({ title: e.text, unit: e.amount, qty: 1, extra: true });
  return {
    lines,
    subtotal: lines.reduce((s, l) => s + l.unit * l.qty, 0),
    discount: p.discount,
  };
}
const invoices = () => D.docs.filter((x) => x.kind === "Invoice");
const due = () =>
  invoices().filter((x) => x.status === "Issued" && balance(x) > 0);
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
  !!v.date &&
  v.date >= day() &&
  instant(v.date + "T" + time(v.time)) >= now() &&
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

const scope = (j) =>
  [
    services(j),
    ...j.extras.filter((e) => e.status === "Accepted").map((e) => e.text),
  ].join(" + ");
const future = (v) =>
  !!v.date && v.time >= 0 && instant(v.date + "T" + time(v.time)) >= now();
const orderVisits = (a, b) => a.date.localeCompare(b.date) || a.time - b.time;
const activeVisit = (worker) =>
  D.visits.find((v) => v.worker === worker && v.status === "In progress");
const overdue = (v) =>
  ["Scheduled", "Unconfirmed"].includes(v.status) && !future(v);
function release(j) {
  const l = lead(j.lead);
  l.job = "";
  l.stage = "Qualified";
  l.qualified = true;
  log(l, "Returned from cancelled job " + j.id);
}
function lose(l, reason) {
  l.stage = "Lost";
  l.reason = reason;
  for (const r of callbacks().filter((x) => x.lead === l.id)) {
    r.status = "Cancelled";
    log(l, "Reminder cancelled · " + stamp(r.due));
  }
  log(l, "Lost · " + reason);
}
function syncStage(j, msg) {
  const l = lead(j.lead);
  if (l?.job !== j.id) return;
  l.stage =
    j.status === "Unscheduled"
      ? "Awaiting scheduling"
      : j.status === "Cancelled"
        ? "Cancelled"
        : "Booked";
  log(l, msg);
}
function conversion(within) {
  const cohort = D.leads.filter((l) => within(l.created));
  const booked = D.visits.filter((v) => !!v.bookedOn && within(v.bookedOn));
  const converted = cohort.filter((l) =>
    D.jobs.some(
      (j) =>
        j.lead === l.id && D.visits.some((v) => v.job === j.id && v.bookedOn),
    ),
  );
  return {
    "Qualified leads": cohort.filter((l) => l.qualified).length,
    "Jobs created": D.jobs.filter((j) => within(j.created)).length,
    "Appointments booked": booked.length,
    "Active bookings": booked.filter(
      (v) => !closed(v) && v.status !== "Unconfirmed",
    ).length,
    "Cancelled bookings": booked.filter((v) => v.status === "Cancelled").length,
    "Historical booking conversion": cohort.length
      ? Math.round((converted.length * 100) / cohort.length) + "%"
      : "—",
    "Paid jobs": new Set(
      invoices()
        .filter(
          (f) =>
            within(f.on) &&
            f.status === "Issued" &&
            !balance(f) &&
            received(f) > 0,
        )
        .map((f) => f.job),
    ).size,
  };
}
