"use client";
import { useState, useEffect, useRef, type ReactNode } from "react";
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
import { today, add } from "./time.ts";
import type { Data } from "./shared.ts";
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
  path,
  children,
}: {
  path: string;
  children: ReactNode;
}) {
  const [more, show] = useState(false);
  function nav(n: number) {
    const [key, title, d] = links[n],
      href = key.startsWith("/") ? key : root + key;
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
async function api<T>(action: string, b: Data = {}): Promise<T> {
  let res;
  try {
    res = await fetch("/api/crm", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ area: "operations", action, ...b }),
    });
  } catch {
    throw Error(
      "Connection lost. Your entries are here. Retry to check the original request.",
    );
  }
  const r = await res.json();
  if (!res.ok) throw Error(r.error || "Refresh and check access.");
  return r;
}
function useRecord<T>(action: string, id = "") {
  const [value, set] = useState<T>(),
    [error, fail] = useState(""),
    [busy, lock] = useState(false),
    [notice, say] = useState("");
  const intent = useRef({ digest: "", key: "" }),
    pending = useRef(false),
    dirty = useRef(false),
    working = useRef(false),
    contacting = useRef(false);
  useEffect(() => {
    let live = true;
    api<T>(action, id ? { id } : {})
      .then((x) => {
        if (live) set(x);
      })
      .catch((e) => {
        if (live) fail(e.message);
      });
    // Do not poll in the background and inadvertently renew the idle session.
    function refresh() {
      if (
        action === "overview" &&
        live &&
        document.visibilityState === "visible"
      )
        api<T>(action)
          .then((x) => {
            if (live) {
              set(x);
              fail("");
            }
          })
          .catch(() => {
            if (live) {
              set(undefined);
              fail("Reload and sign in again.");
            }
          });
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
  }, [action, id]);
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
      fail(e instanceof Error ? e.message : "Unable to save. Retry.");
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
    working,
    contacting,
    message: error ? (
      <p role="alert">{error}</p>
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
export function Home({ day }: { day: boolean }) {
  const { value: o, message } = useRecord<Overview>("overview"),
    [selected, pick] = useState(0);
  const visits = o?.visits || [],
    mine = visits.filter(
      (v) =>
        v.own &&
        (v.start.startsWith(o!.day) ||
          ["IN_PROGRESS", "PAUSED"].includes(v.stage)),
    );
  const next = visits.filter(
    (v) =>
      v.future &&
      ["CONFIRMED", "SCHEDULED"].includes(v.stage) &&
      (!day || v.own),
  )[0];
  const rows = (
    list: { id: string; title: string; text: string }[],
    area = "leads",
  ) => list.map((r) => ({ ...r, href: root + area + "/" + r.id }));
  const slots = (list: typeof visits) =>
    list.map((v) => ({
      title: v.title,
      text: v.start + " ET · " + v.text + " · " + v.stage,
      href: dispatch(v),
    }));
  const queues: [string, ReturnType<typeof slots>][] = o
    ? [
        ["New leads", rows(o.fresh)],
        ["Overdue calls", rows(o.calls.filter((c) => c.overdue))],
        ["Calls today", rows(o.calls.filter((c) => c.today && !c.overdue))],
        [
          "Unscheduled jobs",
          rows(
            o.jobs.filter((j) => !j.done),
            "jobs",
          ),
        ],
        [
          "Today’s visits",
          slots(visits.filter((v) => v.start.startsWith(o.day))),
        ],
        [
          "Active work",
          slots(
            visits.filter((v) => ["IN_PROGRESS", "PAUSED"].includes(v.stage)),
          ),
        ],
        [
          "Awaiting review",
          slots(visits.filter((v) => v.stage === "SUBMITTED")),
        ],
        [
          "Delivery issues",
          o.alerts.map((e) => ({
            title: e.type,
            text: "Delivery failed",
            href:
              root +
              (e.type === "lead.created"
                ? "notifications/" + e.id
                : "leads/" + e.leadId),
          })),
        ],
        [
          "Check schedule",
          slots(visits.filter((v) => v.issue && v.stage !== "COMPLETED")),
        ],
        [
          "Job closeout",
          rows(
            o.jobs.filter((j) => j.done),
            "jobs",
          ),
        ],
        ["Upcoming calls", rows(o.calls.filter((c) => !c.today && !c.overdue))],
      ]
    : [];
  return (
    <main className="desk">
      <div className="eyebrow">{o?.day} · Eastern time</div>
      <h1>{day ? "My Day" : "Dashboard"}</h1>
      <a href={root + (day ? "day" : "dashboard")}>Refresh schedule</a>
      {message}
      {o && (
        <>
          <div className="highlight">
            <div>
              <strong>Next visit</strong>
              <p>
                {next
                  ? next.start +
                    " · " +
                    next.title +
                    " · " +
                    next.text +
                    " · " +
                    (next.team || "Unassigned")
                  : "No upcoming visits"}
              </p>
            </div>
            <a href={next ? dispatch(next) : root + "dispatch"}>
              {next ? "Open visit" : "View calendar"} →
            </a>
          </div>
          {day ? (
            <>
              {!mine.length && <p>No visits assigned to you today.</p>}
              {mine.map((v) => (
                <section className="tile" key={v.id}>
                  <span className="badge">{v.stage}</span>
                  <h2>
                    {v.start.slice(11)} – {v.end.slice(11)} · {v.title}
                  </h2>
                  <p>
                    {v.text} · {v.address}
                  </p>
                  <Reach phone={v.phone} address={v.address} />
                  <div className="actions">
                    <a className="primary" href={dispatch(v)}>
                      {v.stage === "IN_PROGRESS"
                        ? "Continue visit"
                        : "Open visit"}
                    </a>
                    <a href={root + "jobs/" + v.job}>
                      Job &amp; additional work
                    </a>
                  </div>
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
            </>
          )}
        </>
      )}
    </main>
  );
}

function Scope({ j }: { j: JobInfo }) {
  const q = j.provisional;
  return (
    <>
      {j.stage === "OPEN" &&
        !j.visits.some(
          (v) => !["SCHEDULED", "NO_SHOW", "CANCELLED"].includes(v.stage),
        ) && <p>Awaiting scheduling or confirmation</p>}
      <h3>Current services</h3>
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
          including approved additions · No payment recorded here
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
      {j.visits.map((v) => (
        <a key={v.id} className="item" href={dispatch(v)}>
          {v.start} ET · {v.stage}
        </a>
      ))}
    </>
  );
}
export function Closeout({ id }: { id: string }) {
  const {
    value: j,
    message,
    save,
    busy,
    dirty,
  } = useRecord<JobInfo>("job", id);
  if (!j) return message;
  const open = ["IN_PROGRESS", "OPEN"].includes(j.stage),
    live = j.visits.find((v) => v.stage === "IN_PROGRESS");
  const send = async (form: HTMLFormElement, a: string, extra: Data = {}) => {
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
      onChange={() => {
        dirty.current = true;
      }}
    >
      <h2>Job progress</h2>
      <Scope j={j} />
      <h3>Additional work</h3>
      {j.additions.map((x) => (
        <div key={x.id}>
          <p>
            {x.body} · {dollars(x.cents)} · {x.decision} {x.evidence}
          </p>
          {x.withdrawal ? (
            <p>Withdrawn · {x.withdrawal}</p>
          ) : x.performedVisit ? (
            <p>
              Performed ·{" "}
              {j.visits.find((v) => v.id === x.performedVisit)?.stage}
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
                  <p>Start the visit before recording execution.</p>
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
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const status = (
                e.nativeEvent as SubmitEvent
              ).submitter!.getAttribute("value")!;
              if (
                confirm(
                  "Change this job to " +
                    status +
                    "? No payment will be recorded.",
                )
              )
                void send(e.currentTarget, "close", { status });
            }}
          >
            <label>
              Cancellation reason or decision on remaining services
              <input name="body" maxLength={500} />
            </label>
            <div className="actions">
              <button disabled={busy} value="COMPLETED">
                Complete job
              </button>
              <button disabled={busy} value="CANCELLED">
                Cancel job
              </button>
              <a href={root + "dispatch?filter=" + id}>Schedule / rebook</a>
            </div>
          </form>
        </>
      )}
      {message}
    </section>
  );
}
type Store = ReturnType<typeof useRecord<Detail>>;
function Contact({ d, s }: { d: Detail; s: Store }) {
  const [day, setDay] = useState(""),
    [time, setTime] = useState(""),
    [outcome, choose] = useState(outcomes[0]);
  const [refusal, decide] = useState("");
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
          <button className="primary" disabled={s.busy}>
            {lost ? "Close lead" : "Log contact"}
          </button>
        </form>
      )}
      {d.calls.map((c) => (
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
                {["Snooze", "Reschedule", "Complete"].map((mode) => (
                  <button
                    disabled={s.busy}
                    key={mode}
                    onClick={() =>
                      s.save("callback", {
                        version,
                        callback: c.id,
                        revision: String(c.version),
                        mode,
                        day,
                        time,
                      })
                    }
                  >
                    {mode === "Snooze" ? "Snooze 15 min" : mode}
                  </button>
                ))}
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
function Editor({ s, d, book }: { s: Store; d: Detail; book: boolean }) {
  const f = d.view.fields!;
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
    s.working.current = true;
    set((old) => ({
      ...old,
      review: "",
      ...("street unit city state zip".split(" ").includes(k)
        ? { confirmed: "", checked: "", siteVersion: "", propertyId: "" }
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
    codes = b.codes.split(",").filter(Boolean);
  return (
    <form
      className="editor"
      onSubmit={(e) => {
        e.preventDefault();
        void s.save(book ? "book" : "save", {
          ...b,
          version: f.version,
          total: String(price.total),
          quote: JSON.stringify(price.lines.map((l) => l.revision)),
        });
      }}
    >
      <section className="tile">
        <h2>{book ? "Customer" : "Working details"}</h2>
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
          <details open={!!results.length || !!person}>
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
                  link(c);
                  set({
                    ...b,
                    customerId: c.id,
                    customerVersion: c.updatedAt,
                    propertyId: "",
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
                    link(undefined);
                    set({
                      ...b,
                      customerId: "",
                      propertyId: "",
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
                      )
                        set({
                          ...b,
                          ...selectData(
                            p as Data,
                            "street unit city state zip sizeSqFt hvac dryer chimney access",
                          ),
                          propertyId: p.id,
                          siteVersion: p.version,
                          confirmed: "",
                          kind: "",
                          review: "",
                          checked: "",
                        });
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
        {input("access", "Access notes")}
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
          {input("hvac", "HVAC systems", "number")}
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
            <h2>Services</h2>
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
            {price.manual && (
              <>
                {input("custom", "Individual lines total (USD)")}
                {input("explanation", "Scope and quote basis")}
              </>
            )}
            {(price.manual || codes.includes("fresh-home")) && !b.policy ? (
              <small>
                Packages and individual quotes are excluded from discounts.
              </small>
            ) : (
              select("policy", "Eligible discount · 10%", discounts)
            )}
            {price.error ? (
              <p className="caution">{price.error}</p>
            ) : (
              <p>
                Base {dollars(price.subtotal)} + individual{" "}
                {dollars(price.custom)} − discount {dollars(price.discount)} ·
                No travel charge
              </p>
            )}
          </section>
          <section className="tile">
            <h2>Visit</h2>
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
          </section>
          <section className="tile">
            <h2>Review booking</h2>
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
              {price.lines.map((l) => l.name).join(" · ")} ·{" "}
              {b.day
                ? b.day +
                  " " +
                  b.time +
                  " ET · " +
                  (d.crew.find((x) => x.id === b.team)?.name || "Unassigned")
                : "No visit yet"}
            </p>
            <strong>
              Preliminary ·{" "}
              {price.error ? "Review required" : dollars(price.total)}
            </strong>
            <p>No invoice or payment will be created.</p>
            {check("review", "I reviewed the service, scope and timing")}
          </section>
        </>
      )}
      <button className="primary" disabled={s.busy}>
        {book ? "Confirm booking" : "Save working details"}
      </button>
    </form>
  );
}
export function Lead({ id, book }: { id: string; book: boolean }) {
  const s = useRecord<Detail>("detail", id),
    d = s.value,
    f = d?.view.fields;
  if (!d || !f) return <main className="desk">{s.message}</main>;
  const active = !["CONVERTED", "LOST"].includes(f.status);
  return (
    <main className="desk">
      <a href={root + "leads" + (book ? "/" + id : "")}>
        ← {book ? "Lead" : "Leads"}
      </a>
      <div className="eyebrow">
        {d.view.title} · {f.status}
      </div>
      <h1>{book ? "Book job" : d.view.subtitle}</h1>
      {book && active ? (
        <Editor s={s} d={d} book />
      ) : (
        <>
          <section className="tile">
            <span className="badge">
              {d.view.team?.find((t) => t.id === f.assigneeId)?.label ||
                "Unassigned"}
            </span>
            <h2>{d.view.facts?.[0][1]}</h2>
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
                {d.contacts.some((c) =>
                  [
                    "Reached customer",
                    "Interested",
                    "Declined service · Partial",
                  ].includes(c.outcome),
                ) ? (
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
                    Book job
                  </a>
                ) : null}
                <span>
                  {d.contacts.length
                    ? "Review address and services"
                    : "Record a conversation first"}
                </span>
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
              (f.status === "LOST" || d.job?.stage === "CANCELLED") && (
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
          <div className="columns">
            <div>
              <section className="tile">
                <h2>Original submission</h2>
                <p>{d.original}</p>
                {d.view.facts?.map(([k, v]) => (
                  <div className="item" key={k}>
                    <b>{k}</b>
                    {v || "Not provided"}
                  </div>
                ))}
              </section>
              {active && <Editor s={s} d={d} book={false} />}
            </div>
            <div>
              <Contact s={s} d={d} />
              <section className="tile">
                <h2>Activity</h2>
                {d.view.history?.map((h, i) => (
                  <div className="item" key={i}>
                    {h.action} · {h.actor}
                    <small>{h.time} UTC</small>
                    {h.note}
                  </div>
                ))}
              </section>
            </div>
          </div>
        </>
      )}
      <div className="flash">{s.message}</div>
    </main>
  );
}
