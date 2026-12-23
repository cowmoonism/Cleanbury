"use client";
import { Pins } from "./timeline.tsx";
import { CompleteJob, canComplete } from "./completion.tsx";
import { ReminderPanel, ConversionReminders } from "./reminder-panel.tsx";
import { useReminders } from "./release.tsx";
import type { Decision } from "./reminders.ts";
import { useFinance } from "./release.tsx";
import { useConnectionNotice } from "./unsaved.ts";
import { caption } from "./field.ts";
import { bookingChanged, useBookingRefresh } from "./booking-refresh.ts";
import { LeadAvailability } from "./lead-availability.tsx";
import {
  useState,
  useEffect,
  useLayoutEffect,
  useRef,
  type ReactNode,
} from "react";
import { BrandImage } from "../brand/image.tsx";
import type {
  Overview,
  Detail,
  JobInfo,
  Matches,
} from "../server/crm/operations.ts";
import {
  mask,
  details,
  selectData,
  dollars,
  preliminary,
  postal,
  outcomes,
} from "./operations.ts";
import { discounts } from "./finance.ts";
import { today, add, local, openStages } from "./time.ts";
import type { Data } from "./shared.ts";
import { api, InvalidInput } from "./order-api.ts";
import {
  Pricing,
  ApprovalMethod,
  OrderChanges,
  History,
  resetRates,
  orderDraft,
} from "./order.tsx";
import "./desk.css";

const root = "/admin/crm/";
const links = [
  ["dashboard", "Dashboard", "M3 11 12 3l9 8v10h-6v-7H9v7H3Z"],
  ["leads", "Leads", "M3 15 6 5h12l3 10v5H3ZM3 14h6l1 2h4l1-2h6"],
  ["dispatch", "Calendar", "M3 6h18v15H3ZM3 10h18M7 3v5m10-5v5M8 15h2"],
  ["jobs", "Jobs", "M3 7h18v14H3ZM8 7V4h8v3M3 12h18m-9-1v3"],
  ["day", "My Day", "M12 3a9 9 0 1 0 .01 0M12 7v5l4 2"],
  [
    "customers",
    "Customers",
    "M9 4a4 4 0 1 0 .1 0M2 21a7 7 0 0 1 14 0M16 5q7 3 0 7m1 3q5 1 5 6",
  ],
  [
    "properties",
    "Properties",
    "M4 21V4h11v17M3 21h18V10h-6M8 8h3m-3 4h3m-3 4h3",
  ],
  [
    "technicians",
    "Technicians",
    "M4 12a8 8 0 1 1 16 0M2 12h20M6 15a6 6 0 0 0 12 0M12 3v5",
  ],
  ["catalog", "Service catalog", "M5 4h14v16H5ZM8 9h8m-8 4h8m-8 4h5"],
  [
    "notifications",
    "Notifications",
    "M4 18h16l-2-4V9a6 6 0 0 0-12 0v5ZM10 21h4",
  ],
  ["website", "Website / CMS", "M3 4h18v16H3ZM3 9h18M9 9v11"],
  [
    "/admin/settings/security",
    "Settings",
    "M4 5l8-3 8 3v7q0 6-8 10-8-4-8-10zM9 12l2 2 4-5",
  ],
  [
    "/admin/settings/users",
    "Team access",
    "M3 21v-4a6 6 0 0 1 12 0v4M9 3a4 4 0 1 0 .01 0M19 8v6m-3-3h6",
  ],
  ["/admin/field", "Field review", "M4 13l5 5L20 6"],
  [
    "/admin/finance",
    "Finance",
    "M12 2v20M18 6H9a3 3 0 0 0 0 6h6a3 3 0 0 1 0 6H5",
  ],
  ["/admin", "Account", "M12 3a4 4 0 1 0 .01 0M4 21a8 8 0 0 1 16 0Z"],
];
export function Shell({
  restricted,
  path,
  children,
}: {
  restricted: boolean;
  path: string;
  children: ReactNode;
}) {
  const [more, show] = useState(false);
  const finance = useFinance();
  function nav(n: number) {
    const [key, title, d] = links[n],
      href = key.startsWith("/") ? key : root + key;
    if (!finance && key === "/admin/finance") return null;
    if (
      restricted &&
      [
        "website",
        "/admin/settings/users",
        "/admin/field",
        "/admin/finance",
      ].includes(key)
    )
      return null;
    return (
      <a
        key={key}
        href={href}
        aria-current={
          ("/admin/" + path).split("/").slice(0, 4).join("/") === href
            ? "page"
            : undefined
        }
      >
        <svg
          aria-hidden="true"
          width="21"
          height="21"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d={d} />
        </svg>
        {n === 0 ? (
          <>
            <span className="wide">Dashboard</span>
            <span className="narrow">Home</span>
          </>
        ) : (
          title
        )}
      </a>
    );
  }
  return (
    <div id="crm2">
      <div className="rail">
        <a href={root + "dashboard"}>
          <BrandImage />
        </a>
        <nav aria-label="Workspace">{links.map((_, i) => nav(i))}</nav>
      </div>
      <div className="canvas">
        <div className="bar">
          <a href={root + "dashboard"}>
            Cleanbury <span> / Operations</span>
          </a>
          <div>
            {nav(4)}
            {nav(9)}
          </div>
        </div>
        {children}
      </div>
      {more && (
        <nav aria-label="More tools" className="more">
          {links.slice(4).map((_, i) => nav(i + 4))}
        </nav>
      )}
      <nav className="bottom" aria-label="Mobile navigation">
        {[0, 1, 2, 3].map(nav)}
        <button type="button" onClick={() => show(!more)} aria-expanded={more}>
          <svg width="21" height="21" aria-hidden="true">
            <path
              stroke="currentColor"
              strokeWidth="3"
              d="M2 10h3m4 0h3m4 0h3"
            />
          </svg>
          More
        </button>
      </nav>
    </div>
  );
}
function useRecord<T>(action: string, id = "") {
  const connection = useConnectionNotice();
  const [value, set] = useState<T>(),
    [error, fail] = useState<string | InvalidInput>(""),
    [busy, lock] = useState(false),
    [notice, say] = useState("");
  const intent = useRef({ digest: "", key: "" }),
    pending = useRef(false),
    dirty = useRef(false),
    working = useRef(false),
    contacting = useRef(false);
  const [revision, reload] = useState(0);
  useBookingRefresh(
    !busy && (action === "job" || action === "overview"),
    () => {
      if (
        !dirty.current &&
        !working.current &&
        !contacting.current &&
        !document.querySelector('[data-dirty="true"]')
      )
        reload((n) => n + 1);
    },
  );
  useEffect(() => {
    let live = true;
    let reading = false;
    function read() {
      if (reading) return;
      reading = true;
      api<T>(action, id ? { id } : {})
        .then((x) => {
          if (live) {
            set(x);
            fail("");
          }
        })
        .catch((e) => {
          if (live) {
            set(undefined);
            fail(e.message);
          }
        })
        .finally(() => {
          reading = false;
        });
    }
    read();
    // Do not poll in the background and inadvertently renew the idle session.
    function refresh() {
      if (
        action === "overview" &&
        live &&
        !document.querySelector("dialog[open]") &&
        document.visibilityState === "visible"
      )
        read();
    }
    window.addEventListener("focus", refresh);
    function warn(e: BeforeUnloadEvent) {
      if (dirty.current || working.current || contacting.current) {
        e.preventDefault();
        e.returnValue = true;
      }
    }
    window.addEventListener("beforeunload", warn);
    return () => {
      live = false;
      window.removeEventListener("focus", refresh);
      window.removeEventListener("beforeunload", warn);
    };
  }, [action, id, revision]);
  async function save(a: string, b: Data) {
    if (pending.current) return;
    const data = { id, ...b },
      digest = JSON.stringify([a, data]);
    if (digest !== intent.current.digest)
      intent.current = { digest, key: crypto.randomUUID() };
    pending.current = true;
    lock(true);
    fail("");
    say("");
    try {
      const r = await api<Data>(a, { ...data, requestKey: intent.current.key });
      if (r.successor) {
        window.location.assign(root + "leads/" + r.successor);
        return;
      }
      if (r.jobId) {
        bookingChanged();
        dirty.current = false;
        working.current = false;
        window.location.assign(
          root +
            (r.visitId
              ? "dispatch?day=" + r.day + "&visit=" + r.visitId
              : "jobs/" + r.jobId),
        );
        return;
      }
      const updated = await api<T>(action, { id });
      if (a === "save") working.current = false;
      if (a === "contact") contacting.current = false;
      dirty.current = false;
      set(updated);
      say("Changes saved.");
      intent.current.digest = "";
      return true;
    } catch (e) {
      fail(
        e instanceof InvalidInput
          ? e
          : e instanceof Error
            ? e.message
            : "Unable to save. Retry.",
      );
    } finally {
      pending.current = false;
      lock(false);
    }
  }
  return {
    value,
    save,
    busy,
    dirty,
    fail,
    clearInvalidInput: () => {
      if (error instanceof InvalidInput) fail("");
    },
    working,
    contacting,
    message: error ? (
      <p role="alert">
        {error instanceof InvalidInput ? error.message : error}
        {typeof error === "string" && id && action !== "overview" && (
          <>
            {" "}
            <a
              target="_blank"
              rel="noreferrer"
              href={root + (action === "job" ? "jobs/" : "leads/") + id}
            >
              Check saved record in a new tab
            </a>
          </>
        )}
      </p>
    ) : connection &&
      (working.current || contacting.current || dirty.current) ? (
      <p role="status">
        {connection}{" "}
        <a
          target="_blank"
          rel="noreferrer"
          href={root + (action === "job" ? "jobs/" : "leads/") + id}
        >
          Check saved record in a new tab
        </a>
      </p>
    ) : notice ? (
      <p role="status">{notice}</p>
    ) : !value ? (
      <p role="status">Loading…</p>
    ) : null,
  };
}
const dispatch = (v: { id: string; start: string }) =>
  root + "dispatch?day=" + v.start.slice(0, 10) + "&visit=" + v.id;
function Reach({
  phone,
  email,
  address,
}: {
  phone?: string | null;
  email?: string | null;
  address?: string;
}) {
  return (
    <div className="actions">
      {phone && (
        <>
          <a href={"tel:" + phone}>{mask(phone)}</a>
          <a href={"sms:" + phone}>Text</a>
        </>
      )}
      {email && <a href={"mailto:" + email}>{email}</a>}
      {address && (
        <a
          href={
            "https://www.google.com/maps/dir/?api=1&destination=" +
            encodeURIComponent(address)
          }
          rel="noreferrer"
          target="_blank"
        >
          Directions
        </a>
      )}
    </div>
  );
}
// Advance the Eastern snapshot without any timed request to the staff API.
function useScheduleClock(snapshot?: Overview) {
  const [tick, setTick] = useState({ snapshot, now: 0 });
  useEffect(() => {
    if (!snapshot) return;
    const start = Date.now();
    let timer: number;
    function schedule(now: number) {
      timer = window.setTimeout(
        () => {
          const time = snapshot!.asOf + Math.max(0, Date.now() - start);
          setTick({ snapshot, now: time });
          schedule(time);
        },
        60000 - (now % 60000),
      );
    }
    schedule(snapshot.asOf);
    return () => window.clearTimeout(timer);
  }, [snapshot]);
  return snapshot === tick.snapshot ? tick.now : snapshot?.asOf || 0;
}
const underway = ["IN_PROGRESS", "ARRIVED", "EN_ROUTE", "PAUSED"];
const activeVisit = (stage: string) => underway.includes(stage);
const visitRank = (stage: string) =>
  activeVisit(stage)
    ? underway.indexOf(stage)
    : stage === "COMPLETED"
      ? 6
      : stage === "SUBMITTED"
        ? 5
        : 4;
const visitLabel = (stage: string) => stage.replaceAll("_", " ").toLowerCase();
export function Home({
  day,
  restricted = false,
}: {
  day: boolean;
  restricted?: boolean;
}) {
  const { value: o, message } = useRecord<Overview>(
      "overview",
      day ? "mine" : "",
    ),
    now = useScheduleClock(o),
    eastern = local(new Date(now)),
    date = eastern.slice(0, 10),
    [selected, pick] = useState(0);
  const visits = (o?.visits || []).filter((v) => !day || v.own);
  const finance = useFinance();
  const ordered = [...visits].sort(
    (a, b) =>
      visitRank(a.stage) - visitRank(b.stage) || a.startsAt - b.startsAt,
  );
  const mine = ordered.filter(
    (v) =>
      v.start.startsWith(date) ||
      activeVisit(v.stage) ||
      v.stage === "SUBMITTED",
  );
  const current = ordered.find((v) => activeVisit(v.stage));
  const planned = ordered.filter((v) =>
    ["CONFIRMED", "SCHEDULED"].includes(v.stage),
  );
  const due = planned.find(
    (v) => v.startsAt <= now && v.start.startsWith(date),
  );
  const next = planned.find((v) => v.startsAt > now);
  const review = ordered.find((v) => v.stage === "SUBMITTED");
  const featured = current || due || next || review;
  const overdue = ordered.filter(
    (v) =>
      v.start.slice(0, 10) < date &&
      (canComplete(v.stage) || v.stage === "PAUSED"),
  );
  const past = day ? overdue.filter((v) => !mine.includes(v)) : overdue;
  const eligible = (v: (typeof visits)[number]) =>
    !restricted && v.solo && canComplete(v.stage);
  const complete = (v: (typeof visits)[number]) =>
    eligible(v) && <CompleteJob id={v.id} />;
  const calls = (o?.calls || []).map((c) => ({
    ...c,
    today: local(new Date(c.dueAt)).startsWith(date),
    overdue: c.dueAt <= now,
  }));
  const late = (v: (typeof visits)[number]) =>
    v.startsAt <= now &&
    ["SCHEDULED", "CONFIRMED", "EN_ROUTE", "ARRIVED"].includes(v.stage);
  const rows = (
    list: { id: string; title: string; text: string }[],
    area = "leads",
  ) => list.map((r) => ({ ...r, href: root + area + "/" + r.id }));
  const slots = (list: typeof visits) =>
    list.map((v) => ({
      title: v.title,
      text: v.start + " ET · " + v.text + " · " + caption(v.stage),
      href: dispatch(v),
    }));
  const queues: [string, ReturnType<typeof slots>][] = o
    ? [
        ["New leads", rows(o.fresh)],
        ["Overdue calls", rows(calls.filter((c) => c.overdue))],
        ["Calls today", rows(calls.filter((c) => c.today && !c.overdue))],
        [
          "Unscheduled jobs",
          rows(
            o.jobs.filter((j) => !j.done),
            "jobs",
          ),
        ],
        [
          "Today’s visits",
          slots(visits.filter((v) => v.start.startsWith(date))),
        ],
        ["Active work", slots(ordered.filter((v) => activeVisit(v.stage)))],
        [
          "Awaiting review",
          slots(visits.filter((v) => v.stage === "SUBMITTED")),
        ],
        [
          "Delivery issues",
          o.alerts.map((e) => ({
            title:
              e.type === "lead.created"
                ? "New lead notification"
                : "Follow-up notification",
            text:
              e.type === "lead.created"
                ? "Delivery failed"
                : "Past attempt failed. Check the current callback before acting.",
            href:
              root +
              (e.type === "lead.created"
                ? "notifications/" + e.id
                : "leads/" + e.leadId),
          })),
        ],
        [
          "Check schedule",
          slots(
            visits.filter(
              (v) => (v.issue || late(v)) && v.stage !== "COMPLETED",
            ),
          ),
        ],
        [
          "Job closeout",
          rows(
            o.jobs.filter((j) => j.done),
            "jobs",
          ),
        ],
        ["Upcoming calls", rows(calls.filter((c) => !c.today && !c.overdue))],
      ]
    : [];
  return (
    <main className="desk">
      {o && <div className="eyebrow">{eastern} · Eastern time</div>}
      <h1>{day ? "My Day" : "Dashboard"}</h1>
      <p>
        <a href={root + (day ? "day" : "dashboard")}>Refresh schedule</a>
        {o && (
          <small
            className={
              date !== o.day || now - o.asOf >= 300000 ? "caution" : ""
            }
          >
            Last updated {local(new Date(o.asOf))} ET
            {(date !== o.day || now - o.asOf >= 300000) &&
              " · Refresh to check for changes."}
          </small>
        )}
      </p>
      {message}
      {o && (
        <>
          <div className="highlight">
            <div>
              <strong>
                {current
                  ? "Current visit · " + visitLabel(current.stage)
                  : due
                    ? "Check start time"
                    : next
                      ? "Next visit"
                      : review
                        ? "Awaiting review"
                        : "Schedule"}
              </strong>
              <p>
                {featured
                  ? [
                      featured.start + " ET",
                      featured.title,
                      featured.text,
                      featured.team || "Unassigned",
                    ].join(" · ")
                  : "No upcoming visits"}
              </p>
              {next && next !== featured && (
                <p>
                  Next ·{" "}
                  <a href={dispatch(next)}>
                    {next.start} ET · {next.title}
                  </a>
                </p>
              )}
            </div>
            <a href={featured ? dispatch(featured) : root + "dispatch"}>
              {featured ? "Open visit" : "View calendar"} →
            </a>
            {!day &&
              featured &&
              !overdue.includes(featured) &&
              featured.start.startsWith(date) &&
              complete(featured)}
          </div>
          {!restricted && past.length > 0 && (
            <section className="tile past-work">
              <h2>Needs Completion · {past.length}</h2>
              <p>Check each past visit before recording any work.</p>
              {past.map((v) => (
                <div key={v.id}>
                  <b>{v.title}</b> · {v.text}{" "}
                  {v.amount != null && " · " + dollars(v.amount)}
                  <p>
                    Scheduled {v.start} ET · {caption(v.stage)}
                  </p>
                  <div className="actions">
                    {complete(v)}
                    <a href={dispatch(v)}>
                      {v.stage === "PAUSED" ? "Review & resume" : "Open visit"}
                    </a>
                    {["SCHEDULED", "CONFIRMED"].includes(v.stage) && (
                      <a href={dispatch(v) + "#reschedule"}>Reschedule</a>
                    )}
                    {["CONFIRMED", "EN_ROUTE", "ARRIVED"].includes(v.stage) && (
                      <a href={dispatch(v) + "#no-show"}>No Show</a>
                    )}
                  </div>
                </div>
              ))}
            </section>
          )}
          {day ? (
            <>
              {!mine.length && <p>No visits assigned to you today.</p>}
              {mine.map((v) => (
                <section className="tile" key={v.id}>
                  <span className="badge">{visitLabel(v.stage)}</span>
                  <h2>
                    {v.start.startsWith(date) ? v.start.slice(11) : v.start} –{" "}
                    {v.end.slice(11)} ET · {v.title}
                  </h2>
                  {late(v) && (
                    <p className="caution">Past start time · Check schedule</p>
                  )}
                  <p>
                    {v.text} · {v.team} · {v.address}
                  </p>
                  <div className="actions">
                    {complete(v)}
                    <a
                      className={eligible(v) ? "" : "primary"}
                      href={dispatch(v)}
                    >
                      {activeVisit(v.stage) ? "Continue visit" : "Open visit"}
                    </a>
                    <a href={root + "jobs/" + v.job}>
                      Job &amp; additional work
                    </a>
                  </div>
                  <Reach phone={v.phone} address={v.address} />
                  {!restricted && <Pins visit={v.id} />}
                  {!restricted && finance && v.stage === "COMPLETED" && (
                    <a className="primary" href={root + "jobs/" + v.job}>
                      Review job & billing
                    </a>
                  )}
                </section>
              ))}
            </>
          ) : (
            <>
              <div className="queues">
                {queues.map(([k, l], i) => (
                  <button
                    type="button"
                    aria-pressed={selected === i}
                    key={k}
                    onClick={() => {
                      pick(i);
                      document.getElementById("queue")?.focus();
                    }}
                  >
                    <strong>{l.length}</strong>
                    {k}
                  </button>
                ))}
              </div>
              <section className="tile">
                <h2 id="queue" tabIndex={-1}>
                  {queues[selected][0]}
                </h2>
                {queues[selected][1].length === 0 && (
                  <p>Nothing in this queue.</p>
                )}
                {queues[selected][1].map((r, i) => (
                  <a key={i} className="item" href={r.href}>
                    <b>{r.title}</b>
                    <span>{r.text}</span>
                  </a>
                ))}
              </section>
              <ReminderPanel />
            </>
          )}
        </>
      )}
    </main>
  );
}

function Scope({ j }: { j: JobInfo }) {
  const finance = useFinance();
  const q = j.provisional;
  return (
    <>
      {j.stage === "OPEN" &&
        !j.visits.some(
          (v) => !["SCHEDULED", "NO_SHOW", "CANCELLED"].includes(v.stage),
        ) && <p>Awaiting scheduling or confirmation</p>}
      {j.replacedBy && (
        <a className="item" href={root + "jobs/" + j.replacedBy}>
          View replacement job
        </a>
      )}
      {q?.approval && <p>Customer approval · {q.approval}</p>}
      {q?.previousJob && (
        <a className="item" href={root + "jobs/" + q.previousJob}>
          Previous job and quote
        </a>
      )}
      <h3>
        {j.stage === "CANCELLED" ? "Cancelled services" : "Current services"}
      </h3>
      <p>
        {[
          ...j.items.map((i) => i.name),
          ...j.additions
            .filter((x) => x.decision === "Approved" && !x.withdrawal)
            .map((x) => x.body),
        ].join(" · ")}
      </p>
      {q && (
        <p>
          Preliminary{" "}
          {dollars(
            q.total +
              j.additions
                .filter((a) => a.decision === "Approved" && !a.withdrawal)
                .reduce((s, a) => s + a.cents, 0),
          )}{" "}
          including approved additions · Agreed price only
          {finance && " · See invoice for payment status"}
        </p>
      )}
      <h3>Completed services</h3>
      <p>
        {[
          ...j.completed,
          ...j.additions
            .filter((x) =>
              j.visits.some(
                (v) => v.id === x.performedVisit && v.stage === "COMPLETED",
              ),
            )
            .map((x) => x.body),
        ].join(", ") || "No approved service report yet"}
      </p>
      {j.closedAt && <p>Job closed · {j.closedAt} ET</p>}
      {j.visits.map((v) => (
        <div key={v.id}>
          <a className="item" href={dispatch(v)}>
            Scheduled {v.start} ET · {caption(v.stage)}
            {v.stage === "COMPLETED" &&
              " · Service date " + (v.serviceDate || "not recorded")}
          </a>
          {v.times && (
            <details>
              <summary>Visit times &amp; corrections (ET)</summary>
              <p>Scheduled end · {v.times.scheduledEnd}</p>
              <p>Arrival recorded · {v.times.arrival || "Unknown"}</p>
              <p>Start Work recorded · {v.times.start || "Unknown"}</p>
              {v.times.correction && (
                <p>
                  Time correction · {v.times.correction}. Actual start unknown.
                </p>
              )}
              <p>Report recorded · {v.times.reported || "Unknown"}</p>
              <p>
                Visit approval recorded · {v.times.approved || "Unknown"}.
                Actual finish unknown.
              </p>
            </details>
          )}
        </div>
      ))}
    </>
  );
}
function ReplaceScope({
  j,
  busy,
  save,
}: {
  j: JobInfo;
  busy: boolean;
  save: (action: string, data: Data) => Promise<unknown>;
}) {
  const [codes, setCodes] = useState(j.items.map((x) => x.serviceCode));
  const [input, edit] = useState<Data>(() =>
    j.provisional
      ? selectData(
          orderDraft(j.provisional),
          "custom explanation rates overrides policy materials materialNote quantities",
        )
      : {},
  );
  const slots = j.visits
    .filter((v) => !["CANCELLED", "NO_SHOW"].includes(v.stage))
    .sort((a, b) => a.id.localeCompare(b.id));
  const q = j.provisional;
  if (
    !q ||
    j.stage !== "OPEN" ||
    slots.length > 1 ||
    slots.some((v) => !["SCHEDULED", "CONFIRMED"].includes(v.stage))
  )
    return null;
  const draft = {
    ...q.scope,
    ...input,
    odor: input.odor || "",
    codes: codes.join(","),
  };
  const p = preliminary(j.choices, draft);
  function change(k: string, v: string) {
    if (k === "codes") setCodes(v.split(",").filter(Boolean));
    edit({ ...input, ...resetRates(k, v, draft, j.choices), [k]: v });
  }
  return (
    <details>
      <summary>Change services before work</summary>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (
            !p.error &&
            confirm(
              "Replace this job and keep its history? Any appointment will be rebooked at the same time.",
            )
          ) {
            void save("revise", {
              ...input,
              codes: draft.codes,
              slots: JSON.stringify(slots.map((v) => [v.id, v.version])),
              siteVersion: String(j.property.version),
              version: String(j.revision),
              quote: JSON.stringify(p.lines.map((l) => l.revision)),
              total: String(p.total),
              consent: "yes",
            });
          }
        }}
      >
        <p>
          The original job and quote stay in history. Confirm any change in
          duration with the customer and adjust the appointment first.
        </p>
        {j.choices.map((x) => (
          <label key={x.code}>
            <input
              type="checkbox"
              checked={codes.includes(x.code)}
              onChange={() =>
                change(
                  "codes",
                  (codes.includes(x.code)
                    ? codes.filter((c) => c !== x.code)
                    : [...codes, x.code]
                  ).join(","),
                )
              }
            />{" "}
            {x.name}
          </label>
        ))}
        {codes.includes("deodorize") && (
          <label>
            <input
              type="checkbox"
              required
              checked={input.odor === "yes"}
              onChange={(e) =>
                edit({ ...input, odor: e.target.checked ? "yes" : "" })
              }
            />{" "}
            Permitted non-antimicrobial odor control only
          </label>
        )}
        <label>
          Discount
          <select
            value={input.policy}
            onChange={(e) => edit({ ...input, policy: e.target.value })}
          >
            <option value="">No discount</option>
            {discounts.map((d) => (
              <option key={d}>{d}</option>
            ))}
          </select>
        </label>
        <Pricing b={draft} p={p} change={change} />
        <ApprovalMethod
          value={input.approvalMethod}
          change={(k, v) => edit({ ...input, [k]: v })}
        />
        <p role="status">
          {p.error || "Revised preliminary price · " + dollars(p.total)}
        </p>
        <label>
          Reason and approval details
          <input
            required
            maxLength={400}
            onChange={(e) => edit({ ...input, reason: e.target.value })}
          />
        </label>
        <label key={JSON.stringify([codes, input])}>
          <input type="checkbox" required /> Customer approved the revised
          services, total and timing
        </label>
        <button disabled={busy || !!p.error}>Replace job</button>
      </form>
    </details>
  );
}
export function Closeout({
  id,
  restricted = false,
}: {
  id: string;
  restricted?: boolean;
}) {
  const {
    value: j,
    message,
    save,
    busy,
    dirty,
    fail,
  } = useRecord<JobInfo>("job", id);
  useEffect(() => {
    if (j && window.location.hash === "#closeout")
      document.getElementById("closeout")?.scrollIntoView({ block: "center" });
  }, [j]);
  if (!j) return message;
  const open = ["IN_PROGRESS", "OPEN"].includes(j.stage),
    live = j.visits.find((v) => v.stage === "IN_PROGRESS");
  const openVisit = j.visits.find((v) => openStages.includes(v.stage));
  const approved = j.visits.filter((v) => v.stage === "COMPLETED");
  const pendingWork = j.additions.some((x) => x.decision === "Proposed");
  const unfinished = j.additions.some(
    (x) =>
      x.decision === "Approved" &&
      !x.withdrawal &&
      !approved.some((v) => v.id === x.performedVisit),
  );
  const remaining = j.completed.length !== j.items.length;
  const partialClose = remaining && approved.length > 0;
  const send = async (form: HTMLFormElement, a: string, extra: Data = {}) => {
    if (
      form.closest(".tile")?.querySelector('.price-tools[data-editing="true"]')
    ) {
      fail("Save or cancel the service change before continuing.");
      return;
    }
    if (
      await save(a, {
        version: String(j.revision),
        ...(Object.fromEntries(new FormData(form)) as Data),
        ...extra,
      })
    ) {
      form.reset();
      if (a === "close") window.location.reload();
    }
  };
  return (
    <section
      className="tile"
      onChange={(e) => {
        if (e.target.closest(".price-tools[data-editing]")) return;
        dirty.current = true;
      }}
    >
      <h2>Job progress</h2>
      {!restricted &&
        open &&
        j.visits
          .filter((v) => v.own && canComplete(v.stage))
          .map((v) => (
            <div className="actions" key={v.id}>
              <CompleteJob
                id={v.id}
                disabled={busy}
                ready={() => {
                  if (
                    !dirty.current &&
                    !document.querySelector('.price-tools[data-editing="true"]')
                  )
                    return true;
                  fail(
                    "Save or cancel unfinished job changes before completing this visit.",
                  );
                  return false;
                }}
              />
              {v.start} ET · {caption(v.stage)}
            </div>
          ))}
      <Scope j={j} />
      {j.provisional && <History q={j.provisional} />}
      {!restricted && j.stage === "COMPLETED" && (
        <a className="primary" href={root + "dispatch?repeat=" + id}>
          Book Again
        </a>
      )}
      {j.provisional &&
        ["OPEN", "IN_PROGRESS"].includes(j.stage) &&
        !j.visits.some((v) => ["SUBMITTED", "COMPLETED"].includes(v.stage)) && (
          <OrderChanges
            key={"edit" + j.revision}
            job={j}
            jobId={j.id}
            ready={() =>
              !dirty.current ||
              confirm(
                "Saving a price change will discard other unsaved job edits. Continue?",
              )
            }
            done={() => {
              dirty.current = false;
              window.location.reload();
            }}
          />
        )}
      <ReplaceScope key={j.revision} j={j} busy={busy} save={save} />
      <h3 id="additional-work">Additional work</h3>
      {j.additions.map((x) => (
        <div key={x.id}>
          <p>
            {x.body} · {dollars(x.cents)} · {x.decision} {x.evidence} · Proposed{" "}
            {local(new Date(x.createdAt))} ET
          </p>
          {x.withdrawal ? (
            <p>Withdrawn · {x.withdrawal}</p>
          ) : x.performedVisit ? (
            <p>
              Performed ·{" "}
              {caption(
                j.visits.find((v) => v.id === x.performedVisit)?.stage ||
                  "Visit unavailable",
              )}
            </p>
          ) : (
            open &&
            x.decision === "Approved" && (
              <>
                {live ? (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (
                        confirm(
                          "Attest that this approved work was performed on " +
                            live.start +
                            " ET?",
                        )
                      )
                        void send(e.currentTarget, "perform", {
                          addition: x.id,
                          visitId: live.id,
                          visitVersion: String(live.version),
                        });
                    }}
                  >
                    <button disabled={busy}>Record performed work</button>
                  </form>
                ) : (
                  <p>
                    Select the performed addition in Complete Job on your
                    assigned visit, or start work to record it separately.
                  </p>
                )}
                <details>
                  <summary>Customer withdrew approval</summary>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      void send(e.currentTarget, "withdraw", {
                        addition: x.id,
                      });
                    }}
                  >
                    <label>
                      Withdrawal reason
                      <input required name="evidence" maxLength={500} />
                    </label>
                    <button disabled={busy}>Record withdrawal</button>
                  </form>
                </details>
              </>
            )
          )}
          {open && x.decision === "Proposed" && (
            <form
              className="actions"
              onSubmit={(e) => {
                e.preventDefault();
                void send(e.currentTarget, "decide", {
                  addition: x.id,
                  decision: (
                    e.nativeEvent as SubmitEvent
                  ).submitter!.getAttribute("value")!,
                });
              }}
            >
              <label>
                Customer confirmation or reason
                <input required name="evidence" maxLength={500} />
              </label>
              <button disabled={busy} value="Approved">
                Approve addition
              </button>
              <button disabled={busy} value="Declined">
                Decline addition
              </button>
            </form>
          )}
        </div>
      ))}
      {open && (
        <>
          <form
            className="actions"
            onSubmit={(e) => {
              e.preventDefault();
              void send(e.currentTarget, "propose");
            }}
          >
            <label>
              Additional work
              <input name="body" required maxLength={500} />
            </label>
            <label>
              Quote in USD
              <input name="amount" inputMode="decimal" required />
            </label>
            <button disabled={busy}>Propose work</button>
          </form>
          <hr />
          <h3 id="closeout">Job closeout</h3>
          {openVisit ? (
            <p>
              {openVisit.stage === "SUBMITTED"
                ? "Review the submitted field report before closing the job."
                : "Resolve all open visits before closing the job."}{" "}
              <a href={dispatch(openVisit)}>
                Open visit · {visitLabel(openVisit.stage)}
              </a>
            </p>
          ) : pendingWork ? (
            <p>Resolve proposed work before closing the job.</p>
          ) : unfinished ? (
            <p>
              Approved additions need a record of work performed on an approved
              visit. Schedule a return if needed.
            </p>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const status = (
                  e.nativeEvent as SubmitEvent
                ).submitter!.getAttribute("value")!;
                if (
                  confirm(
                    partialClose
                      ? "Close with unfinished services? This locks the job without changing the agreed total. The remaining work needs a separate review before billing."
                      : "Change this job to " +
                          caption(status) +
                          "? No payment will be recorded.",
                  )
                )
                  void send(e.currentTarget, "close", {
                    status,
                    ...(partialClose ? { confirmPartial: "yes" } : {}),
                  });
              }}
            >
              {!approved.length && (
                <p>Complete and approve a visit before completing this job.</p>
              )}
              {partialClose && (
                <p role="status">
                  Some agreed services are missing from the approved reports.
                  Schedule a return if work is still due. If the customer
                  declined the rest, record their decision and ask the office to
                  review the agreed price before closing. Closing locks the job
                  and does not reduce the total or authorize billing for
                  unfinished work.
                </p>
              )}
              {(!approved.length || remaining) && (
                <label>
                  {approved.length
                    ? "Customer decision on remaining services"
                    : "Cancellation reason"}
                  <input name="body" required maxLength={500} />
                </label>
              )}
              <div className="actions">
                {approved.length ? (
                  <button disabled={busy} value="COMPLETED">
                    Complete job
                  </button>
                ) : (
                  <button disabled={busy} value="CANCELLED">
                    Cancel job
                  </button>
                )}
              </div>
            </form>
          )}
          <div className="actions">
            <a href={root + "dispatch?filter=" + id}>Schedule / rebook</a>
          </div>
        </>
      )}
      {message}
    </section>
  );
}
type Store = ReturnType<typeof useRecord<Detail>>;
function Contact({
  d,
  s,
  booking,
}: {
  d: Detail;
  s: Store;
  booking: ReactNode;
}) {
  const actions = useRef<HTMLDivElement>(null);
  const [day, setDay] = useState(""),
    [time, setTime] = useState(""),
    [outcome, choose] = useState(outcomes[0]);
  const [refusal, decide] = useState("");
  const linked = useReminders();
  const version = d.view.fields!.version,
    declined = ["Declined service", "Not interested"].includes(outcome),
    lost = declined && refusal === "Final";
  const active = !["LOST", "CONVERTED"].includes(d.view.fields!.status);
  return (
    <section className="tile">
      <h2 id="contact">Contact history</h2>
      {active && (
        <form
          onChange={() => {
            s.contacting.current = true;
          }}
          onSubmit={async (e) => {
            e.preventDefault();
            const form = e.currentTarget;
            if (lost && s.working.current) {
              s.fail("Save working details before closing this lead.");
              return;
            }
            if (
              lost &&
              !confirm("Close this lead and cancel outstanding reminders?")
            )
              return;
            if (
              await s.save("contact", {
                version,
                outcome,
                day: lost ? "" : day,
                time: lost ? "" : time,
                ...(Object.fromEntries(new FormData(form)) as Data),
              })
            ) {
              form.reset();
              setDay("");
              setTime("");
              choose(outcomes[0]);
              decide("");
              requestAnimationFrame(() =>
                actions.current?.scrollIntoView({ block: "center" }),
              );
            }
          }}
        >
          <label>
            Contact result
            <select value={outcome} onChange={(e) => choose(e.target.value)}>
              {outcomes.map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </label>
          <label>
            {declined ? "Reason for refusal" : "Comment"}
            <input required={declined} name="note" maxLength={1000} />
          </label>
          <label>
            Next step
            <input name="nextStep" required maxLength={300} />
          </label>
          {declined && (
            <label>
              Refusal scope
              <select
                name="refusal"
                required
                value={refusal}
                onChange={(e) => decide(e.target.value)}
              >
                <option value="">Choose scope</option>
                <option value="Partial">Partial · keep lead open</option>
                <option value="Final">Final · cancel callbacks</option>
              </select>
            </label>
          )}
          {!lost && (
            <>
              <div className="actions">
                {["Today", "Tomorrow", "Custom"].map((x, i) => (
                  <button
                    type="button"
                    key={x}
                    onClick={() => setDay(i < 2 ? add(today(), i) : "")}
                  >
                    {x}
                  </button>
                ))}
              </div>
              <div className="pair">
                <label>
                  Callback date
                  <input
                    type="date"
                    value={day}
                    min={today()}
                    onChange={(e) => setDay(e.target.value)}
                  />
                </label>
                <label>
                  Time (ET)
                  <input
                    type="time"
                    value={time}
                    onChange={(e) => setTime(e.target.value)}
                  />
                </label>
              </div>
            </>
          )}
          <div className="actions contact-actions" ref={actions}>
            <button className="primary" disabled={s.busy}>
              {lost ? "Close lead" : "Log contact"}
            </button>
            {!lost && booking}
          </div>
        </form>
      )}
      {!linked &&
        d.calls.map((c) => (
          <div className="item" key={c.id}>
            <b>
              {c.late && ["Open", "Snoozed"].includes(c.state)
                ? "Overdue"
                : c.state}{" "}
              · {c.due} ET
            </b>
            {c.note}
            {active && ["Open", "Snoozed"].includes(c.state) && (
              <>
                <small>For rescheduling, use the date and time above.</small>
                <div className="actions">
                  {["Snooze", "Reschedule", "Complete", "Cancel"].map(
                    (mode) => (
                      <button
                        disabled={s.busy}
                        key={mode}
                        onClick={() => {
                          if (
                            mode === "Cancel" &&
                            !confirm(
                              "Cancel the callback for " +
                                c.due +
                                " ET? Other callbacks will stay scheduled.",
                            )
                          )
                            return;
                          void s.save("callback", {
                            version,
                            callback: c.id,
                            revision: String(c.version),
                            mode,
                            day,
                            time,
                          });
                        }}
                      >
                        {mode === "Snooze"
                          ? "Snooze 15 min"
                          : mode === "Cancel"
                            ? "Cancel callback"
                            : mode}
                      </button>
                    ),
                  )}
                </div>
              </>
            )}
          </div>
        ))}
      {d.contacts.map((c) => (
        <div key={c.id} className="item">
          <strong>{c.outcome}</strong>
          <small>
            {c.createdAt} ET · {c.actor}
          </small>
          {c.note} → {c.nextStep}
        </div>
      ))}
    </section>
  );
}
function Editor({
  s,
  d,
  book,
  restricted = true,
}: {
  s: Store;
  d: Detail;
  book: boolean;
  restricted?: boolean;
}) {
  const f = d.view.fields!;
  const submission = useRef<HTMLButtonElement>(null);
  const submitted = useRef(false);
  // The rejection message changes the form height. Measure only after React
  // has committed that message and released the form, including on retries.
  useLayoutEffect(() => {
    if (!book || s.busy || !submitted.current || !s.message) return;
    submitted.current = false;
    submission.current?.scrollIntoView({ block: "center" });
  }, [book, s.busy, s.message]);
  const [decisions, decide] = useState<Decision[]>(() =>
    d.calls
      .filter((c) => ["Open", "Snoozed"].includes(c.state))
      .map(({ id, version }) => ({ id, version, mode: "Keep" })),
  );
  const [b, set] = useState<Data>(() => ({
    ...selectData(f, details + " assigneeId"),
    phone: mask(f.phone),
    codes: d.catalog.some((x) => x.code === f.requestedCode)
      ? f.requestedCode
      : "",
    team: d.crew.find((t) => t.self)?.id || "",
    duration: "90",
    before: "0",
    after: "0",
  }));
  const [results, found] = useState<Matches>([]),
    [q, search] = useState(""),
    [person, link] = useState<Matches[number]>();
  useEffect(() => {
    if (!book) return;
    let live = true;
    const t = setTimeout(() => {
      api<{ matches: Matches }>("customers", {
        q,
        phone: b.phone,
        email: b.email,
      })
        .then((r) => {
          if (live) found(r.matches);
        })
        .catch(() => {
          if (live) s.fail("Unable to check duplicates.");
        });
    }, 220);
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [q, b.phone, b.email, book, s.fail]);
  function change(k: string, v: string) {
    if (book) s.clearInvalidInput();
    s.working.current = true;
    set((old) => ({
      ...old,
      ...resetRates(k, v, old, d.catalog),
      review: "",
      ...(["day", "time", "duration", "before", "after", "team"].includes(k)
        ? { outside: "", outsideReason: "" }
        : {}),
      ...("street unit city state zip".split(" ").includes(k)
        ? {
            confirmed: "",
            checked: "",
            siteVersion: "",
            propertyId: "",
            access: "",
          }
        : {}),
      ...(["phone", "email"].includes(k) ? { reviewed: "" } : {}),
      [k]: v,
    }));
  }
  function input(k: string, label: string, type = "text", required = false) {
    return (
      <label>
        {label}
        <input
          type={type}
          name={k}
          inputMode={
            k === "custom"
              ? "decimal"
              : type === "number"
                ? "numeric"
                : undefined
          }
          autoCapitalize={
            ["street", "city", "firstName", "lastName"].includes(k)
              ? "words"
              : undefined
          }
          required={required}
          value={b[k] || ""}
          onChange={(e) => change(k, e.target.value)}
          onBlur={() => {
            if (k === "phone" && mask(b.phone) !== b.phone)
              change(k, mask(b.phone));
          }}
        />
      </label>
    );
  }
  function select(k: string, label: string, list: string[]) {
    return (
      <label>
        {label}
        <select
          name={k}
          value={b[k] || ""}
          onChange={(e) => change(k, e.target.value)}
        >
          <option value="">Select…</option>
          {list.map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
      </label>
    );
  }
  function check(k: string, label: string) {
    return (
      <label className="tick">
        <input
          type="checkbox"
          checked={b[k] === "yes"}
          onChange={(e) => change(k, e.target.checked ? "yes" : "")}
        />
        {label}
      </label>
    );
  }
  const warning = b.zip ? postal(b.zip, b.state) : "",
    price = preliminary(d.catalog, b),
    codes = b.codes.split(",").filter(Boolean),
    services = price.lines.map((l) => l.name).join(" · "),
    technician = d.crew.find((x) => x.id === b.team)?.name || "Unassigned",
    when =
      b.day && b.time
        ? b.day + " " + b.time + " ET"
        : b.day || b.time
          ? "Finish date and time"
          : "Set date & time";
  function jump(id: string) {
    const target = document.getElementById(id);
    target?.focus({ preventScroll: true });
    target?.scrollIntoView({ block: "start" });
  }
  return (
    <form
      className={book ? "editor booking" : "editor"}
      autoComplete="off"
      inert={s.busy}
      onFocusCapture={(e) => {
        const field = e.target;
        if (!book || field.closest(".shortcuts")) return;
        const rect = field.getBoundingClientRect();
        const x = rect.left + rect.width / 2;
        if (
          [rect.top + 1, rect.bottom - 1].some((y) =>
            document.elementFromPoint(x, y)?.closest(".shortcuts, .bottom"),
          )
        )
          field.scrollIntoView({ block: "center" });
      }}
      onInvalidCapture={(e) => {
        if (!(e.target instanceof Element)) return;
        const panel = e.target.closest("details");
        if (panel) panel.open = true;
      }}
      onKeyDown={(e) => {
        if (
          book &&
          e.key === "Enter" &&
          e.target instanceof HTMLInputElement &&
          !["date", "time", "checkbox"].includes(e.target.type) &&
          !e.nativeEvent.isComposing
        ) {
          e.preventDefault();
          e.target.blur();
        }
      }}
      onSubmit={(e) => {
        e.preventDefault();
        if (book && price.error) {
          jump("pricing-issue");
          return;
        }
        submitted.current = book;
        void s.save(book ? "book" : "save", {
          ...b,
          version: f.version,
          ...(book ? { reminders: JSON.stringify(decisions) } : {}),
          total: String(price.total),
          quote: JSON.stringify(price.lines.map((l) => l.revision)),
        });
      }}
    >
      {book && (
        <div className="shortcuts" role="group" aria-label="Booking shortcuts">
          <button type="button" onClick={() => jump("services")}>
            <span>{services || "Choose services"}</span>
            <strong>
              {price.error ? "Check scope" : "Est. " + dollars(price.total)}
            </strong>
          </button>
          <button type="button" onClick={() => jump("visit")}>
            <span>{when}</span>
            <strong>{technician}</strong>
          </button>
          <button
            type="button"
            className="primary"
            onClick={() => jump("review")}
          >
            Review
          </button>
        </div>
      )}
      <section className="tile">
        <h2>{book ? "Customer" : "Working details"}</h2>
        {book && !restricted && b.customerId && (
          <Pins customer={b.customerId} property={b.propertyId || ""} />
        )}
        <details open={!book}>
          <summary>
            {[b.firstName, b.lastName, b.phone || b.email]
              .filter(Boolean)
              .join(" · ")}{" "}
            · Edit
          </summary>
          <div className="pair">
            {input("firstName", "First name", "text", true)}
            {input("lastName", "Last name")}
            {input("phone", "Phone", "tel")}
            {input("email", "Email", "email")}
          </div>
          <label>
            Lead owner
            <select
              name="assigneeId"
              value={b.assigneeId}
              onChange={(e) => change("assigneeId", e.target.value)}
            >
              <option value="">Unassigned</option>
              {d.view.team?.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.label}
                </option>
              ))}
            </select>
          </label>
        </details>
        {book && (
          <details open={!!results.length || !!person || !!q}>
            <summary>
              Find existing customer{" "}
              {results.length && !q ? "· Possible duplicate" : ""}
            </summary>
            <label>
              Search by name, phone or email
              <input
                type="search"
                value={q}
                onChange={(e) => search(e.target.value)}
              />
            </label>
            {results.map((c) => (
              <button
                type="button"
                key={c.id}
                onClick={() => {
                  if (
                    person &&
                    person.id !== c.id &&
                    !confirm(
                      "Keep this address and access notes for a different customer? Review them before confirming.",
                    )
                  )
                    return;
                  s.working.current = true;
                  s.clearInvalidInput();
                  link(c);
                  set({
                    ...b,
                    customerId: c.id,
                    customerVersion: c.updatedAt,
                    propertyId: "",
                    siteVersion: "",
                    checked: "",
                    review: "",
                    confirmed: "",
                  });
                }}
              >
                Link {c.firstName} {c.lastName} · {c.email || c.phone}
              </button>
            ))}
            {person ? (
              <>
                <p>
                  Linked to {person.firstName} {person.lastName} ·{" "}
                  {person.email || person.phone}. Existing contact stays
                  unchanged.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    if (
                      !confirm(
                        "Keep this address and access notes for a new customer?",
                      )
                    )
                      return;
                    s.working.current = true;
                    s.clearInvalidInput();
                    link(undefined);
                    set({
                      ...b,
                      customerId: "",
                      customerVersion: "",
                      propertyId: "",
                      siteVersion: "",
                      checked: "",
                      reviewed: "",
                      confirmed: "",
                      review: "",
                    });
                  }}
                >
                  Create separate customer
                </button>
                {person.properties.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      if (
                        confirm(
                          "Replace the displayed address with this existing property?",
                        )
                      ) {
                        s.working.current = true;
                        s.clearInvalidInput();
                        set({
                          ...b,
                          ...selectData(
                            p as Data,
                            "street unit city state zip sizeSqFt hvac dryer chimney",
                          ),
                          access: "",
                          propertyId: p.id,
                          siteVersion: p.version,
                          confirmed: "",
                          kind: "",
                          review: "",
                          checked: "",
                        });
                      }
                    }}
                  >
                    Use {p.label}
                  </button>
                ))}
              </>
            ) : (
              check("reviewed", "Reviewed matches · create a distinct customer")
            )}
          </details>
        )}
      </section>
      <section className="tile">
        <h2>Service address</h2>
        {person && (
          <small>
            {b.propertyId
              ? "Existing property · changing the address creates another property"
              : "Add a new property"}
          </small>
        )}
        {input("street", "Street address", "text", book)}
        <div className="pair">
          {input("unit", "Apt / Unit")}
          {input("city", "City", "text", book)}
          {select("state", "State", ["CT", "MA", "RI"])}
          {input("zip", "ZIP code", "text", book)}
        </div>
        {warning && <p className="caution">{warning}</p>}
        {book &&
          warning.startsWith("Verify") &&
          check("checked", "ZIP verified manually")}
        {book ? (
          <details open={!!f.access}>
            <summary>Access notes{b.access ? " · Added" : ""}</summary>
            {input("access", "Access notes")}
          </details>
        ) : (
          input("access", "Access notes")
        )}
        {book &&
          check(
            "confirmed",
            "I verified the complete address with the customer",
          )}
      </section>
      <section className="tile">
        <h2>Property details</h2>
        <div className="pair">
          {select("kind", "Property type", [
            "Residential",
            "Commercial",
            "Other",
          ])}
          {input("sizeSqFt", "Area (sq ft)", "number")}
          {b.propertyId && b.hvac && !/^[1-9]\d?$/.test(b.hvac) ? (
            <p>
              HVAC count unknown · {b.hvac}. Review the property before applying
              standard HVAC pricing.
            </p>
          ) : (
            input("hvac", "HVAC systems", "number")
          )}
          {select("dryer", "Dryer vent", ["Standard", "Nonstandard"])}
        </div>
        <details open={codes.includes("chimney") || codes.includes("camera")}>
          <summary>Chimney details</summary>
          {select("chimney", "Chimney", ["One wood-burning", "Other"])}
        </details>
      </section>

      {book && (
        <>
          <section className="tile">
            <h2 id="services" tabIndex={-1}>
              Services
            </h2>
            {!d.catalog.some((x) => x.code === f.requestedCode) && (
              <p role="note">
                Requested service:{" "}
                {d.view.facts?.find(([key]) => key === "Service")?.[1] ||
                  f.requestedCode}
                . This inquiry has no approved booking price. Confirm the scope
                with the customer before choosing a different service.
              </p>
            )}
            {price.lines.map((l) => (
              <p key={l.code}>
                {l.name} ·{" "}
                {l.amount === null
                  ? "Individual quote"
                  : (l.kind === "STARTING" ? "From " : "") + dollars(l.amount)}
              </p>
            ))}
            <details open={!codes.length}>
              <summary>Change services or add work</summary>
              {d.catalog.map((x) => (
                <label className="tick" key={x.code}>
                  <input
                    type="checkbox"
                    value={x.code}
                    checked={codes.includes(x.code)}
                    onChange={(e) =>
                      change(
                        "codes",
                        (e.target.checked
                          ? [...codes, x.code]
                          : codes.filter((k) => k !== x.code)
                        ).join(","),
                      )
                    }
                  />
                  {x.name}
                </label>
              ))}
            </details>
            {codes.includes("deodorize") &&
              check("odor", "Permitted non-antimicrobial odor control only")}
            <Pricing b={b} change={change} p={price} />
            {(price.manual || codes.includes("fresh-home")) && !b.policy ? (
              <small>
                Packages and individual quotes are excluded from discounts.
              </small>
            ) : (
              select("policy", "Eligible discount · 10%", discounts)
            )}
            {price.error ? (
              <p className="caution" id="pricing-issue" tabIndex={-1}>
                {price.error}
              </p>
            ) : (
              <p>
                Base {dollars(price.subtotal)} + materials{" "}
                {dollars(price.materials)} + individual {dollars(price.custom)}{" "}
                − discount {dollars(price.discount)} · No travel charge
              </p>
            )}
          </section>
          <section className="tile">
            <h2 id="visit" tabIndex={-1}>
              Visit
            </h2>
            <label>
              Technician
              <select
                name="team"
                value={b.team}
                onChange={(e) => change("team", e.target.value)}
              >
                <option value="">Unassigned</option>
                {d.crew.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.self ? "Assign to me" : t.name}
                  </option>
                ))}
              </select>
            </label>
            <div className="pair">
              {input("day", "Date", "date")}
              {input("time", "Time (ET)", "time")}
            </div>
            {!b.day && !b.time ? (
              <p>
                Leave both blank to save an unscheduled job. Assign the crew
                when scheduling.
              </p>
            ) : (
              <>
                {input("duration", "Duration in minutes", "number", true)}
                <details>
                  <summary>
                    Manual travel buffers · {b.before} / {b.after} min
                  </summary>
                  <div className="pair">
                    {input("before", "Before", "number")}
                    {input("after", "After", "number")}
                  </div>
                </details>
              </>
            )}
            {!restricted && (
              <LeadAvailability
                b={b}
                own={d.crew.some((t) => t.self && t.id === b.team)}
                change={change}
              />
            )}
          </section>
          <section className="tile">
            <h2 id="review" tabIndex={-1}>
              Review booking
            </h2>
            <p>
              {person
                ? person.firstName + " " + person.lastName
                : b.firstName + " " + b.lastName}{" "}
              ·{" "}
              {[b.street, b.unit, b.city, b.state, b.zip]
                .filter(Boolean)
                .join(", ")}
            </p>
            <p>
              {services} ·{" "}
              {b.day || b.time
                ? when + " · " + technician + " · " + b.duration + " min"
                : "No visit yet"}
            </p>
            <strong>
              Preliminary ·{" "}
              {price.error ? "Review required" : dollars(price.total)}
            </strong>
            <p>No invoice or payment will be created.</p>
            <ConversionReminders
              calls={d.calls}
              decisions={decisions}
              change={(rows) => {
                decide(rows);
                change("review", "");
              }}
            />
            <ApprovalMethod value={b.approvalMethod} change={change} />
            {check(
              "review",
              "I reviewed the service, scope and timing and recorded the customer’s approval of this amount",
            )}
          </section>
        </>
      )}
      {book && s.message}
      <button ref={submission} className="primary" disabled={s.busy}>
        {book ? "Confirm booking" : "Save working details"}
      </button>
    </form>
  );
}
export function Lead({
  id,
  book,
  restricted = false,
}: {
  id: string;
  book: boolean;
  restricted?: boolean;
}) {
  const s = useRecord<Detail>("detail", id),
    d = s.value,
    f = d?.view.fields;
  if (!d || !f) return <main className="desk">{s.message}</main>;
  const active = !["CONVERTED", "LOST"].includes(f.status);
  const conversation = d.contacts.some((c) =>
    ["Reached customer", "Interested", "Declined service · Partial"].includes(
      c.outcome,
    ),
  );
  const booking = (label: string) =>
    conversation ? (
      <a
        className="primary"
        href={root + "booking/" + id}
        onClick={(e) => {
          if (s.working.current) {
            e.preventDefault();
            s.fail("Save working details before booking.");
            document.querySelector(".editor")?.scrollIntoView();
          }
        }}
      >
        {label}
      </a>
    ) : (
      <small>
        Booking requires a conversation. After you speak with the customer, log
        the result here.
      </small>
    );
  return (
    <main className="desk">
      <a href={root + "leads" + (book ? "/" + id : "")}>
        ← {book ? "Lead" : "Leads"}
      </a>
      <div className="eyebrow">Lead · {caption(f.status)}</div>
      <h1>{book ? "Book job" : d.view.subtitle}</h1>
      {!restricted && book && <Pins lead={id} />}
      {book && active ? (
        <Editor s={s} d={d} book restricted={restricted} />
      ) : (
        <>
          <section className="tile">
            <span className="badge">
              {d.view.team?.find((t) => t.id === f.assigneeId)?.label ||
                "Unassigned"}
            </span>
            <h2>{d.view.facts?.[0][1]}</h2>
            {d.catalog
              .filter((x) => x.code === f.requestedCode)
              .map((x) => (
                <p key={x.code}>
                  {x.kind === "FIXED"
                    ? "Fixed"
                    : x.kind === "STARTING"
                      ? "Starting price"
                      : x.kind === "PLUS_PARTS"
                        ? "Labor plus parts"
                        : x.kind === "PARTS_LABOR"
                          ? "Filter plus labor"
                          : x.kind === "CONDITION_QUOTE"
                            ? "Based on condition"
                            : "Individual quote"}{" "}
                  {x.cents ? dollars(x.cents) : ""} ·{" "}
                  {["FIXED", "STARTING"].includes(x.kind)
                    ? "Verify scope and eligibility."
                    : "Agree the work and enter the individual price when booking."}
                </p>
              ))}
            <Reach phone={f.phone} email={f.email} />
            <p>
              {[f.street, f.unit, f.city, f.state, f.zip]
                .filter(Boolean)
                .join(", ")}{" "}
              · {f.sizeSqFt || "Unknown"} sq ft · {f.hvac || "Unknown"} HVAC
            </p>
            {active && (
              <div className="actions">
                <a className="primary" href="#contact">
                  Log a contact
                </a>
                {booking("Book job")}
              </div>
            )}
            {d.view.related?.map((r) => (
              <a className="item" href={root + r.area + "/" + r.id} key={r.id}>
                {r.label}
              </a>
            ))}
            {d.job && <Scope j={d.job} />}
            {d.successor ? (
              <a className="item" href={root + "leads/" + d.successor}>
                Open returning inquiry
              </a>
            ) : (
              (f.status === "LOST" || d.job?.canReturn) && (
                <button
                  disabled={s.busy}
                  onClick={() => {
                    if (
                      confirm(
                        "Start a new linked inquiry while keeping the original closed?",
                      )
                    )
                      void s.save("return", { version: f.version });
                  }}
                >
                  Return to qualification
                </button>
              )
            )}
          </section>
          {!restricted && <Pins lead={id} notes />}
          <div className="columns">
            <div>
              <section className="tile">
                <h2>Original submission</h2>
                <p>{d.original}</p>
                {d.view.facts?.map(([k, v]) => (
                  <div className="item" key={k}>
                    <b>{k}</b>
                    {v && k === "Notification"
                      ? caption(v)
                      : v || "Not provided"}
                  </div>
                ))}
              </section>
              {active && <Editor s={s} d={d} book={false} />}
            </div>
            <div>
              <Contact s={s} d={d} booking={booking("Continue to booking")} />
              <ReminderPanel key={f.version} lead={id} />
              <section className="tile">
                <h2>Activity</h2>
                {d.view.history?.map((h, i) => (
                  <div className="item" key={i}>
                    {caption(h.action)} · {h.actor}
                    <small>{h.time} UTC</small>
                    {h.note}
                  </div>
                ))}
              </section>
            </div>
          </div>
        </>
      )}
      {!(book && active) && <div className="flash">{s.message}</div>}
    </main>
  );
}
