"use client";
import { Pins } from "./timeline.tsx";
import { CompleteJob, canComplete } from "./completion.tsx";
import { useState, useEffect, useRef } from "react";
import { BrandImage } from "../brand/image.tsx";
import { bookingChanged, useBookingRefresh } from "./booking-refresh.ts";
import { local, today, add, period, weekday } from "./time.ts";
import {
  caption,
  categories,
  answers,
  outstandingTasks,
  type Sheet,
  type Stop,
  type Board,
  type Report,
  type Template,
  type Picture,
} from "./field.ts";
import "./field.css";

const stamp = (day: string) =>
  new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    weekday: "short",
    timeZone: "UTC",
  }).format(new Date(day + "T12:00Z"));
const clock = (s: string) => {
  const h = Number(s.slice(11, 13));
  return (h % 12 || 12) + s.slice(13, 16) + (h >= 12 ? " PM" : " AM");
};
const visitDate = (s: string) => stamp(s.slice(0, 10)) + " · " + clock(s);
const editable = (v: Stop) => ["IN_PROGRESS", "PAUSED"].includes(v.stage);
const moving = (v: Stop) =>
  ["ARRIVED", "EN_ROUTE", "IN_PROGRESS", "PAUSED"].includes(v.stage);
const summary = (v: Stop) => v.services.join(" + ");
async function request(
  action: string,
  data: Record<string, string>,
  image?: File,
) {
  const upload = image
    ? {
        "x-filename": image.name,
        "x-category": data.category,
        "x-version": data.version,
        "x-visit": data.id,
        "x-request-key": data.requestKey,
        "content-type": image.type,
      }
    : undefined;
  const r = await fetch("/api/crm", {
    method: "POST",
    cache: "no-store",
    headers: upload || { "content-type": "application/json" },
    body:
      image ||
      JSON.stringify({
        area: action === "transition" ? "dispatch" : "field",
        action,
        ...data,
      }),
    signal: AbortSignal.timeout(22000),
  });
  if (r.status >= 500) throw new TypeError();
  if (!r.ok) {
    const message = (await r.json().catch(() => null))?.error;
    throw new Error(
      r.status === 403
        ? "Access changed. Return to your schedule or sign in again."
        : message || "Unable to process this change.",
    );
  }
  if (action === "picture") return r.blob();
  return r.json().catch(() => {
    throw new TypeError();
  });
}
function Photo({ photo, sheet }: { photo: Picture; sheet: Sheet }) {
  const [url, set] = useState(""),
    [error, fail] = useState(false);
  useEffect(() => {
    let live = true,
      source = "";
    request("picture", {
      id: sheet.id,
      photo: photo.id,
      expires: String(sheet.expires),
      ticket: photo.ticket,
    })
      .then((data) => {
        if (live) {
          source = URL.createObjectURL(data);
          set(source);
        }
      })
      .catch(() => {
        if (live) fail(true);
      });
    return () => {
      live = false;
      if (source) URL.revokeObjectURL(source);
    };
  }, [sheet, photo]);
  return (
    <figure>
      {url ? (
        <img src={url} alt={photo.category + " visit evidence"} />
      ) : error ? (
        "Refresh to view"
      ) : (
        "Loading…"
      )}
      <figcaption>
        {photo.category} · {clock(photo.at)}
      </figcaption>
    </figure>
  );
}
type Run = (work: () => Promise<void>) => void;
function TemplateEditor({
  run,
  changed,
}: {
  run: Run;
  changed: (d: boolean) => void;
}) {
  const [all, set] = useState<Template[]>([]),
    [t, edit] = useState<Template>();
  useEffect(() => {
    run(async () => {
      const a = (await request("templates", {})).templates;
      set(a);
      edit(a[0]);
    });
  }, []);
  if (!t) return null;
  const alter = (items: Template["items"]) => {
    changed(true);
    edit({ ...t, items });
  };
  return (
    <article>
      <h2>Checklist templates</h2>
      <p>
        For operational review. Publishing creates a revision for new reports.
      </p>
      <label>
        Service
        <select
          value={t.code}
          onChange={(e) => {
            if (confirm("Change service and discard unsaved edits?")) {
              changed(false);
              edit(all.find((x) => x.code === e.target.value));
            }
          }}
        >
          {all.map((x) => (
            <option key={x.code} value={x.code}>
              {x.name} · v{x.version}
            </option>
          ))}
        </select>
      </label>
      {t.items.map((i, n) => (
        <fieldset key={n}>
          <legend>Item {n + 1}</legend>
          <label>
            Task
            <input
              maxLength={120}
              value={i.label}
              onChange={(e) =>
                alter(
                  t.items.map((x, j) =>
                    j === n ? { ...x, label: e.target.value } : x,
                  ),
                )
              }
            />
          </label>
          {(["required", "photo"] as const).map((k) => (
            <label className="tick" key={k}>
              <input
                type="checkbox"
                checked={i[k]}
                onChange={() =>
                  alter(
                    t.items.map((x, j) => (j === n ? { ...x, [k]: !i[k] } : x)),
                  )
                }
              />
              {k === "required" ? "Required" : "Require photo"}
            </label>
          ))}
          <button
            className="soft"
            onClick={() => alter(t.items.filter((_, j) => j !== n))}
          >
            Remove item
          </button>
        </fieldset>
      ))}
      <div className="row">
        <button
          disabled={t.items.length >= 16}
          className="soft"
          onClick={() =>
            alter([...t.items, { label: "", required: true, photo: false }])
          }
        >
          Add item
        </button>
        <button
          onClick={() =>
            run(async () => {
              await request("publish", {
                code: t.code,
                version: String(t.version),
                items: JSON.stringify(t.items),
              });
              const fresh = { ...t, version: t.version + 1 };
              set(all.map((x) => (x.code === t.code ? fresh : x)));
              edit(fresh);
              changed(false);
            })
          }
        >
          Publish version {t.version + 1}
        </button>
      </div>
    </article>
  );
}
export function Portal({
  role,
  user,
  focus,
}: {
  role: string;
  user: string;
  focus: string;
}) {
  const tech = role === "TECHNICIAN";
  const initial = tech ? "home" : "queue";
  const [compose, addNote] = useState(0);
  const [assignment, confirmAssignment] = useState("");
  const [mode, view] = useState(initial),
    [day, date] = useState(today),
    [board, show] = useState<Board>(),
    [sheet, open] = useState<Sheet>(),
    [tab, choose] = useState("Details"),
    [report, setReport] = useState<Report>(),
    [reason, note] = useState(""),
    [dirty, mark] = useState(false),
    [stale, flag] = useState(false),
    [busy, working] = useState(false),
    [error, warn] = useState(""),
    [notice, say] = useState(""),
    [category, select] = useState("Before");
  const gate = useRef(false),
    retry = useRef<(() => Promise<void>) | null>(null);
  const alertBox = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (error) alertBox.current?.focus();
  }, [error]);
  const run: Run = async (work) => {
    if (gate.current) return;
    gate.current = true;
    working(true);
    warn("");
    say("");
    retry.current = null;
    try {
      await work();
    } catch (e) {
      if (e instanceof TypeError || e instanceof DOMException) {
        retry.current = work;
        warn(
          "Connection interrupted. The change may have been saved. Retry this request or refresh.",
        );
      } else {
        const msg = e instanceof Error ? e.message : "Unable to load.";
        if (msg.startsWith("Access changed")) {
          open(undefined);
          setReport(undefined);
          show(undefined);
          mark(false);
        }
        warn(msg);
      }
    } finally {
      working(false);
      gate.current = false;
    }
  };
  const noteDirty = () =>
    !!document.querySelector('.field .cb-notes[data-dirty="true"]');
  const leave = () =>
    (!dirty && !noteDirty()) || confirm("Discard unsaved changes?");
  const clear = () => {
    flag(false);
    addNote(0);
    mark(false);
    note("");
    setReport(undefined);
    open(undefined);
    show(undefined);
    warn("");
    say("");
    retry.current = null;
  };
  const list = (m: string, d = day, page = 1) => {
    if (gate.current || !leave()) return;
    clear();
    view(m);
    date(d);
    window.scrollTo(0, 0);
    if (m !== "templates")
      run(async () =>
        show(await request("board", { mode: m, day: d, page: String(page) })),
      );
  };
  async function load(
    id: string,
    section: string,
    refreshing = false,
    checking = false,
  ) {
    const v: Sheet = await request("detail", { id });
    if (refreshing && sheet?.id === id) {
      if (dirty || noteDirty()) {
        if (sheet.version !== v.version) {
          flag(true);
          warn(
            "This visit changed. Your edits are still here. Review the latest visit in a new tab before discarding changes.",
          );
        }
        return;
      }
      if (sheet.version !== v.version)
        say("Visit updated. Check the time, address and next step.");
      else if (checking && v.stage === "SCHEDULED")
        say(
          "Still waiting for confirmation. Contact your dispatcher before traveling.",
        );
    }
    flag(false);
    open(v);
    confirmAssignment("");
    setReport(v.report);
    choose(section);
    note("");
    mark(false);
    if (!refreshing) window.scrollTo(0, 0);
  }
  function refresh() {
    if (
      gate.current ||
      mode === "templates" ||
      document.hidden ||
      document.querySelector("dialog[open]")
    )
      return;
    if (sheet) run(() => load(sheet.id, tab, true));
    else
      run(async () =>
        show(
          await request("board", { mode, day, page: String(board?.page || 1) }),
        ),
      );
  }
  useBookingRefresh(!busy, refresh);
  useEffect(() => {
    document.addEventListener("visibilitychange", refresh);
    return () => {
      document.removeEventListener("visibilitychange", refresh);
    };
  });
  const detail = (v: Stop) => {
    if (leave()) run(() => load(v.id, tech ? "Details" : "Report"));
  };
  useEffect(() => {
    if (focus) run(() => load(focus, tech ? "Details" : "Report"));
    else list(initial);
  }, []);
  useEffect(() => {
    const before = (e: BeforeUnloadEvent) => {
      if (dirty || busy || noteDirty()) {
        e.preventDefault();
        e.returnValue = true;
      }
    };
    const restore = (e: PageTransitionEvent) => {
      if (e.persisted) location.reload();
    };
    window.addEventListener("beforeunload", before);
    window.addEventListener("pageshow", restore);
    return () => {
      window.removeEventListener("beforeunload", before);
      window.removeEventListener("pageshow", restore);
    };
  }, [dirty, busy]);
  const update = (delta: Partial<Report>) => {
    mark(true);
    say("");
    setReport({ ...report!, ...delta });
    retry.current = null;
  };
  const change = (
    action: string,
    extra: Record<string, string> = {},
    file?: File,
  ) => {
    if (!sheet || stale || gate.current) return;
    const v = sheet;
    const data = {
      id: v.id,
      version: String(v.version),
      ...(action === "transition" ? {} : { requestKey: crypto.randomUUID() }),
      ...extra,
    };
    let committed = false;
    run(async () => {
      if (!committed) {
        if (action === "transition") {
          const current: Sheet = await request("detail", { id: v.id });
          if (current.version !== v.version) {
            await load(v.id, "Details");
            warn(
              "The visit has changed. Check the current status before continuing.",
            );
            return;
          }
        }
        await request(action, data, file);
        committed = true;
        bookingChanged();
      }
      await load(
        v.id,
        action === "transition" && extra.status === "IN_PROGRESS"
          ? "Checklist"
          : tab,
      );
      say(
        (
          {
            draft: "Draft saved",
            submit: "Report submitted for review",
            approve: "Report approved · visit completed",
            changes: "Changes requested",
            reject: "Revision rejected",
            photo: "Private photo saved",
          } as Record<string, string>
        )[action] || "Visit updated",
      );
    });
  };
  const save = (action: string, early = false) =>
    change(action, {
      report: JSON.stringify(report),
      ...(early ? { early: "yes" } : {}),
      templateVersions: JSON.stringify(sheet!.templates.map((t) => t.version)),
    });
  const shift = (n: number) => {
    const { start, end } = period(day, mode);
    list(mode, n < 0 ? add(start, -1) : end);
  };
  const card = (v: Stop) => (
    <button
      className="stop"
      data-visit={v.id}
      key={v.id}
      onClick={() => detail(v)}
    >
      <span className="row">
        <strong>
          {visitDate(v.start)} – {clock(v.end)}
        </strong>
        <span className="state">{caption(v.stage)}</span>
      </span>
      <b>{summary(v)}</b>
      {v.address && <span>{v.address}</span>}
      <small>{v.crew.join(", ") || "Unassigned"}</small>
    </button>
  );
  const visits = board?.visits || [];
  const active = visits.find(moving);
  const upcoming = visits.filter(
    (v) =>
      ["CONFIRMED", "SCHEDULED"].includes(v.stage) &&
      v.start.slice(0, 10) >= today(),
  );
  const next = upcoming.find((v) => v.start >= local(new Date()));
  const pending = upcoming.find((v) => v.start < local(new Date()));
  const featured = active || next || pending;
  const groups = (label: string, rows: Stop[]) => (
    <section>
      <h2>
        {label} <small>{rows.length}</small>
      </h2>
      {rows.length ? rows.map(card) : <p>No visits here.</p>}
    </section>
  );
  const calendar = ["day", "week", "month"].includes(mode);
  const v = sheet,
    r = report;
  const canEdit = !!v && tech && editable(v);
  const tasks = v && r ? outstandingTasks(v.templates, r) : [];
  function section(name: string) {
    if (name !== tab && noteDirty() && !confirm("Discard unsaved note?"))
      return;
    addNote(0);
    choose(name);
    say("");
    requestAnimationFrame(() => {
      const heading = document.getElementById("work-section");
      heading?.focus({ preventScroll: true });
      heading?.scrollIntoView({ block: "start" });
    });
  }
  function stageButton(status: string, label: string, secondary = false) {
    return (
      <button
        className={secondary ? "secondary" : ""}
        disabled={dirty}
        onClick={() => {
          if (
            status === "IN_PROGRESS" &&
            noteDirty() &&
            !confirm("Discard unsaved note and open the checklist?")
          )
            return;
          change("transition", {
            status,
            ...(v?.stage === "SCHEDULED" &&
              assignment === v.id && { assignment: "yes" }),
          });
        }}
      >
        {label}
      </button>
    );
  }
  const attach = (value: string, onChange: (s: string) => void) => (
    <label>
      Linked photo
      <select
        disabled={!canEdit}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      >
        <option value="">None</option>
        {v!.photos.map((p, i) => (
          <option key={p.id} value={p.id}>
            {p.category} · {i + 1}
          </option>
        ))}
      </select>
    </label>
  );
  const nav = [
    ...(tech ? [["home", "Dashboard"]] : [["queue", "Review queue"]]),
    ["day", "My schedule"],
    ...(["OWNER", "ADMINISTRATOR"].includes(role)
      ? [["templates", "Templates"]]
      : []),
  ];
  return (
    <main className="field">
      <div className="fieldtop">
        <a href="/admin">
          <BrandImage />
        </a>
        <span>
          {user}
          <br />
          <small>Eastern time · ET</small>
        </span>
      </div>
      <div className="row bar">
        {nav.map(([m, label]) => (
          <button
            key={m}
            className={
              !v && (m === mode || (m === "day" && calendar)) ? "" : "soft"
            }
            onClick={() => list(m, m === "day" ? today() : day)}
          >
            {label === "My schedule" && !tech ? "Schedule" : label}
          </button>
        ))}
        <a href="/admin">Staff</a>
      </div>
      <div role="status" className="feedback">
        {busy ? "Working…" : notice || (dirty ? "Unsaved changes" : "")}
      </div>
      {error && (
        <div ref={alertBox} className="problem" role="alert" tabIndex={-1}>
          {error}{" "}
          {retry.current && (
            <button onClick={() => retry.current && run(retry.current)}>
              Retry request
            </button>
          )}{" "}
          {v && dirty && (
            <a
              target="_blank"
              rel="noreferrer"
              href={"/admin/field?item=" + v.id}
            >
              Check saved report in a new tab
            </a>
          )}
          <button
            onClick={() => {
              if (!v) list(mode);
              else if (leave()) run(() => load(v.id, tab));
            }}
          >
            Refresh
          </button>
        </div>
      )}
      <fieldset className="body" disabled={busy || (stale && !!v)}>
        {!v && (
          <>
            <h1>
              {mode === "home"
                ? "My work"
                : mode === "queue"
                  ? "Manager review"
                  : mode === "templates"
                    ? "Templates"
                    : tech
                      ? "My schedule"
                      : "Schedule"}
            </h1>
            {mode === "templates" && (
              <TemplateEditor run={run} changed={mark} />
            )}
            {board && (board.truncated || board.page > 1) && (
              <section aria-label="Visit pages">
                <p role="status">
                  Showing {board.visits.length} of {board.total} visits. Page{" "}
                  {board.page}. This view covers only this page. Browse other
                  pages or open the day in your schedule.
                </p>
                <div className="row">
                  {board.page > 1 && (
                    <button onClick={() => list(mode, day, board.page - 1)}>
                      Previous visits
                    </button>
                  )}
                  {board.truncated && (
                    <button onClick={() => list(mode, day, board.page + 1)}>
                      Next visits
                    </button>
                  )}
                  <button className="soft" onClick={() => list("day", today())}>
                    Today’s schedule
                  </button>
                </div>
              </section>
            )}
            {board && mode === "home" && (
              <>
                <div className="feature">
                  <small>
                    {active
                      ? "Active job"
                      : next
                        ? "Next visit"
                        : pending
                          ? "Earlier today · check with dispatch"
                          : stamp(today())}
                  </small>
                  <h2>
                    {featured
                      ? summary(featured)
                      : board.truncated || board.page > 1
                        ? "Check the other visit pages"
                        : "Ready for the day"}
                  </h2>
                  {featured && (
                    <>
                      <p>
                        {visitDate(featured.start)} · {caption(featured.stage)}
                        <br />
                        {featured.address}
                      </p>
                      <button onClick={() => detail(featured)}>
                        Open job →
                      </button>
                    </>
                  )}
                </div>
                {active && next && groups("Next visit", [next])}
                {groups(
                  "Today",
                  visits.filter((x) => x.start.startsWith(today())),
                )}
                <details open>
                  <summary>Schedule updates</summary>
                  {board.notices.map((n, i) => (
                    <div className="line" key={i}>
                      {n}
                    </div>
                  ))}
                  {!board.notices.length && "No updates."}
                </details>
                {groups(
                  "Needs completion",
                  visits.filter(
                    (x) =>
                      x.start.slice(0, 10) < today() &&
                      [
                        "SCHEDULED",
                        "CONFIRMED",
                        "EN_ROUTE",
                        "ARRIVED",
                        "IN_PROGRESS",
                        "PAUSED",
                      ].includes(x.stage),
                  ),
                )}
                {groups(
                  "Upcoming · 30 days",
                  upcoming.filter((x) => !x.start.startsWith(today())),
                )}
                {groups(
                  "In review",
                  visits.filter((x) => x.stage === "SUBMITTED"),
                )}
                {groups(
                  "Completed · 14 days",
                  visits.filter((x) => x.stage === "COMPLETED"),
                )}
              </>
            )}
            {mode === "queue" && board && groups("Awaiting approval", visits)}
            {calendar && (
              <>
                <div className="row">
                  {["day", "week", "month"].map((m) => (
                    <button
                      key={m}
                      aria-pressed={mode === m}
                      className={mode === m ? "" : "soft"}
                      onClick={() => list(m)}
                    >
                      {caption(m)}
                    </button>
                  ))}
                </div>
                <div className="dates">
                  <button
                    aria-label="Previous period"
                    onClick={() => shift(-1)}
                  >
                    ‹
                  </button>
                  <input
                    type="date"
                    aria-label="Schedule date"
                    value={day}
                    onChange={(e) =>
                      e.target.value && list(mode, e.target.value)
                    }
                  />
                  <button aria-label="Next period" onClick={() => shift(1)}>
                    ›
                  </button>
                </div>
                {mode === "month" && (
                  <div className="month">
                    {["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"].map((d) => (
                      <strong key={d}>{d}</strong>
                    ))}
                    {Array.from({ length: 31 }, (_, i) =>
                      add(day.slice(0, 8) + "01", i),
                    )
                      .filter((d) => d.slice(0, 7) === day.slice(0, 7))
                      .map((d, i) => {
                        const count = visits.filter((v) =>
                          v.start.startsWith(d),
                        ).length;
                        return (
                          <button
                            className={count ? "" : "soft"}
                            style={i ? {} : { gridColumnStart: weekday(d) + 1 }}
                            key={d}
                            aria-label={stamp(d) + ", " + count + " visits"}
                            onClick={() => list("day", d)}
                          >
                            {i + 1}
                            {count ? " •" : ""}
                          </button>
                        );
                      })}
                  </div>
                )}
                {board && groups("Visits", visits)}
              </>
            )}
          </>
        )}
        {v && r && (
          <>
            <button
              className="soft"
              onClick={() => list(mode, day, board?.page)}
            >
              ← Back to {tech ? "work" : "schedule"}
            </button>
            <h1>{tech ? "Job details" : "Manager review"}</h1>
            <div className="feature">
              <small>{caption(v.stage)}</small>
              <h2>{v.customer || summary(v)}</h2>
              {v.customer && <strong>{summary(v)}</strong>}
              <p>
                {visitDate(v.start)} – {clock(v.end)} ET
              </p>
              {v.address}
              <div>{v.crew.join(", ")}</div>
              {tech && (
                <div className="next-step">
                  {v.stage === "SCHEDULED" ? (
                    <>
                      <strong>Appointment awaiting confirmation</strong>
                      <p>
                        {v.quick
                          ? "Check your assignment before traveling."
                          : "This appointment must be confirmed before work can begin."}
                      </p>
                      <details>
                        <summary>Contact Dispatcher</summary>
                        Ask your dispatcher or the owner to confirm the{" "}
                        {clock(v.start)} ET appointment using your usual staff
                        channel. Stay here and check again before traveling.
                      </details>
                      <button
                        disabled={busy}
                        onClick={() => run(() => load(v.id, tab, true, true))}
                      >
                        Check confirmation
                      </button>
                      {v.quick && (
                        <>
                          <label className="tick">
                            <input
                              type="checkbox"
                              checked={assignment === v.id}
                              onChange={(e) =>
                                confirmAssignment(e.target.checked ? v.id : "")
                              }
                            />
                            I confirm this is my assignment
                          </label>
                          {assignment === v.id && (
                            <>
                              {stageButton("EN_ROUTE", "On My Way", true)}
                              {stageButton("ARRIVED", "Arrived", true)}
                              {stageButton("IN_PROGRESS", "Start Work", true)}
                            </>
                          )}
                        </>
                      )}
                    </>
                  ) : v.stage === "CONFIRMED" ? (
                    <>
                      {v.start > local(new Date()) && (
                        <p>
                          Scheduled for {visitDate(v.start)} ET. Confirm early
                          arrival with the customer.
                        </p>
                      )}
                      {stageButton("EN_ROUTE", "On My Way")}
                      {stageButton("ARRIVED", "Already here · Arrived", true)}
                      {v.quick &&
                        stageButton("IN_PROGRESS", "Start Work", true)}
                    </>
                  ) : v.stage === "EN_ROUTE" ? (
                    <>
                      {stageButton("ARRIVED", "Arrived")}
                      {v.quick &&
                        stageButton("IN_PROGRESS", "Start Work", true)}
                    </>
                  ) : v.stage === "ARRIVED" ? (
                    stageButton("IN_PROGRESS", "Start Work")
                  ) : v.stage === "PAUSED" ? (
                    stageButton("IN_PROGRESS", "Resume Work")
                  ) : v.stage === "IN_PROGRESS" ? (
                    <>
                      {tasks.length ? (
                        <>
                          <p>Next · {tasks[0].label}</p>
                          <button onClick={() => section("Checklist")}>
                            Complete Checklist
                          </button>
                        </>
                      ) : (
                        <button onClick={() => section("Report")}>
                          Review &amp; Submit Report
                        </button>
                      )}
                      {stageButton("PAUSED", "Pause Work", true)}
                    </>
                  ) : v.stage === "SUBMITTED" ? (
                    <>
                      <strong>Awaiting Approval</strong>
                      <p>
                        Your report is with the office. Check your schedule for
                        the next visit.
                      </p>
                    </>
                  ) : (
                    <button onClick={() => list("home")}>Back to my day</button>
                  )}
                  {v.quick && canComplete(v.stage) && (
                    <CompleteJob
                      id={v.id}
                      technician
                      disabled={dirty || busy}
                      ready={() => {
                        if (!noteDirty()) return true;
                        warn(
                          "Save or cancel your note before submitting this report.",
                        );
                        return false;
                      }}
                    />
                  )}
                  {dirty && canEdit && (
                    <p>
                      Save your draft before changing the visit status or adding
                      photos.
                    </p>
                  )}
                  {v.instructions && (
                    <p>
                      <strong>Access instructions</strong>
                      <br />
                      {v.instructions}
                    </p>
                  )}
                </div>
              )}
            </div>
            <div className="row tabs" id="work-section" tabIndex={-1}>
              {["Details", "Checklist", "Photos", "Report"].map((t) => (
                <button
                  key={t}
                  className={tab === t ? "" : "soft"}
                  aria-pressed={tab === t}
                  onClick={() => section(t)}
                >
                  {t}
                </button>
              ))}
            </div>
            {tab === "Details" && (
              <>
                {v.customer && (
                  <article>
                    <p>{v.phone || v.email}</p>
                    <div className="row">
                      {v.phone ? (
                        <>
                          <a className="button" href={"tel:" + v.phone}>
                            Call
                          </a>
                          <a className="button" href={"sms:" + v.phone}>
                            Text
                          </a>
                        </>
                      ) : (
                        v.email && (
                          <a className="button" href={"mailto:" + v.email}>
                            Email customer
                          </a>
                        )
                      )}
                      <a
                        className="button"
                        href={
                          "https://www.google.com/maps/search/?api=1&query=" +
                          encodeURIComponent(v.address)
                        }
                        target="_blank"
                        rel="noreferrer"
                        onClick={(e) => {
                          if (
                            !confirm(
                              "Share this visit address with Google Maps?",
                            )
                          )
                            e.preventDefault();
                        }}
                      >
                        Navigate ↗
                      </a>
                      <button
                        type="button"
                        className="soft"
                        onClick={() => addNote((n) => n + 1)}
                      >
                        Add Note
                      </button>
                    </div>
                  </article>
                )}
                <article>
                  <h2>Instructions &amp; notes</h2>
                  {!tech && v.instructions && <p>{v.instructions}</p>}
                  {(!tech || !!v.customer) && (
                    <Pins visit={v.id} notes compose={compose} />
                  )}
                </article>
                <article>
                  <h2>Visit history</h2>
                  {v.log.map((e) => (
                    <div className="line" key={e.version}>
                      <b>
                        {caption(
                          e.action === "transition" ? e.stage : e.action,
                        )}
                      </b>{" "}
                      · {e.actor}
                      <div>{e.time} ET</div>
                      {e.reason}
                    </div>
                  ))}
                </article>
              </>
            )}
            {tab === "Photos" && (
              <article>
                <h2>Before &amp; after</h2>
                <p>Private evidence · {v.photos.length}/20</p>
                {tech &&
                  [
                    ...(v.quick ? ["SCHEDULED"] : []),
                    "CONFIRMED",
                    "ARRIVED",
                    "EN_ROUTE",
                    "IN_PROGRESS",
                    "PAUSED",
                  ].includes(v.stage) && (
                    <>
                      <label>
                        Category
                        <select
                          value={category}
                          onChange={(e) => select(e.target.value)}
                        >
                          {categories.map((c) => (
                            <option key={c}>{c}</option>
                          ))}
                        </select>
                      </label>
                      <p>
                        Demo images only. JPEG, WebP or PNG up to 6 MB, 4096 px
                        and 12 MP. Save your draft before uploading.
                      </p>
                      {["Camera", "Choose photo"].map((label, i) => (
                        <label key={label}>
                          {label}
                          <input
                            type="file"
                            disabled={dirty || v.photos.length >= 20}
                            capture={i ? undefined : "environment"}
                            accept="image/jpeg,image/png,image/webp"
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              e.target.value = "";
                              if (file) change("photo", { category }, file);
                            }}
                          />
                        </label>
                      ))}
                    </>
                  )}
                <div className="photos">
                  {v.photos.map((p) => (
                    <Photo key={p.id} sheet={v} photo={p} />
                  ))}
                </div>
              </article>
            )}
            {tab === "Checklist" && (
              <>
                <p>
                  {canEdit
                    ? "Answer each required item. Explain skipped or unfinished tasks in the comment."
                    : tech &&
                        [
                          "SCHEDULED",
                          "CONFIRMED",
                          "ARRIVED",
                          "EN_ROUTE",
                        ].includes(v.stage)
                      ? v.quick
                        ? "Use Complete Job for the checklist and report, or Start Work for a draft."
                        : "Preview only. Start work to complete the checklist."
                      : "Checklist for this visit."}
                </p>
                {v.templates.map((t, j) => (
                  <article key={t.code}>
                    <h2>
                      {t.name} · v{t.version}
                    </h2>
                    {t.items.map((i, k) => {
                      const n =
                        v.templates
                          .slice(0, j)
                          .reduce((n, t) => n + t.items.length, 0) + k;
                      const a = r.results[n];
                      const set = (part: Partial<typeof a>) =>
                        update({
                          results: r.results.map((x, index) =>
                            index === n ? { ...a, ...part } : x,
                          ),
                        });
                      return (
                        <fieldset key={n} disabled={!canEdit}>
                          <legend>
                            {i.label}
                            {i.required ? " · Required" : ""}
                            {i.photo ? " · Photo required" : ""}
                          </legend>
                          <label>
                            Result
                            <select
                              value={a.result}
                              onChange={(e) => set({ result: e.target.value })}
                            >
                              <option value="">Select result</option>
                              {answers.map((x) => (
                                <option key={x}>{x}</option>
                              ))}
                            </select>
                          </label>
                          <label>
                            Comment
                            <textarea
                              maxLength={500}
                              value={a.comment}
                              onChange={(e) => set({ comment: e.target.value })}
                            />
                          </label>
                          {(i.photo || v.photos.length > 0) &&
                            attach(a.photo, (photo) => set({ photo }))}
                        </fieldset>
                      );
                    })}
                  </article>
                ))}
                {canEdit && (
                  <div className="row">
                    <button className="soft" onClick={() => save("draft")}>
                      Save draft
                    </button>
                    <button onClick={() => section("Report")}>
                      {tasks.length ? "Preview report" : "Continue to report"} →
                    </button>
                  </div>
                )}
              </>
            )}
            {tab === "Report" && (
              <>
                <article>
                  <h2>Completion report</h2>
                  {tech &&
                    ["SCHEDULED", "CONFIRMED", "EN_ROUTE", "ARRIVED"].includes(
                      v.stage,
                    ) && (
                      <p>
                        {v.quick
                          ? "Use Complete Job to submit your report or Start Work to edit a draft."
                          : "Preview only. Start work and finish the checklist before submitting."}
                      </p>
                    )}
                  {canEdit ? (
                    <label>
                      Actual service date (Eastern time)
                      <input
                        required
                        type="date"
                        max={today()}
                        value={r.serviceDate || ""}
                        onChange={(e) =>
                          update({ serviceDate: e.target.value })
                        }
                      />
                    </label>
                  ) : (
                    <p>
                      Actual service date · {r.serviceDate || "Not recorded"}
                    </p>
                  )}
                  {canEdit && !!tasks.length && (
                    <button onClick={() => section("Checklist")}>
                      Finish checklist · {tasks.length} remaining
                    </button>
                  )}
                  {v.revisions.length > 0 && (
                    <p>
                      Latest review · {caption(v.revisions.at(-1)!.decision)}{" "}
                      {v.revisions.at(-1)!.reason}
                    </p>
                  )}
                  <p>
                    {r.results.filter((x) => x.result === "Done").length} of{" "}
                    {r.results.length} tasks done · {v.photos.length} photos
                    <br />
                    {tasks.length
                      ? tasks.length + " required items need attention"
                      : "Required checklist items answered"}{" "}
                    ·{" "}
                    {
                      v.templates
                        .flatMap((t) => t.items)
                        .filter((i) => !i.required).length
                    }{" "}
                    optional
                  </p>
                  <details open={!tech}>
                    <summary>Actual times &amp; checklist</summary>
                    {v.log
                      .filter((e) =>
                        ["transition", "submit", "approve"].includes(e.action),
                      )
                      .map((e) => (
                        <div key={e.version}>
                          {caption(e.stage)} · {e.time} ET
                        </div>
                      ))}
                    {v.templates
                      .flatMap((t) => t.items)
                      .map((i, n) => (
                        <div className="line" key={n}>
                          {i.label} · {r.results[n].result || "Unanswered"}{" "}
                          {r.results[n].comment}
                        </div>
                      ))}
                  </details>
                  <fieldset disabled={!canEdit}>
                    <legend>Completed services</legend>
                    <p>
                      Check a service only when all listed units are complete.
                      Describe any remaining work below.
                    </p>
                    {v.templates.map((t) => (
                      <label className="tick" key={t.code}>
                        <input
                          type="checkbox"
                          checked={r.services.includes(t.code)}
                          onChange={(e) =>
                            update({
                              services: e.target.checked
                                ? [...r.services, t.code]
                                : r.services.filter((c) => c !== t.code),
                            })
                          }
                        />
                        {t.name}
                      </label>
                    ))}
                    {(["notes", "problems", "incomplete"] as const).map(
                      (key, i) => (
                        <label key={key}>
                          {
                            [
                              "Technician comments",
                              "Issues found",
                              "Reasons for incomplete work",
                            ][i]
                          }
                          <textarea
                            value={r[key]}
                            maxLength={1000}
                            onChange={(e) => update({ [key]: e.target.value })}
                          />
                        </label>
                      ),
                    )}
                  </fieldset>
                  <h2>Recommendations</h2>
                  <p>For review only. No changes to the order or price.</p>
                  <datalist id="suggest">
                    {[
                      "Dryer Vent Repair",
                      "Chimney Cap Replacement",
                      "Air Duct Sanitizing",
                      "UV Light Installation",
                      "Blower Motor Cleaning",
                    ].map((x) => (
                      <option key={x} value={x} />
                    ))}
                  </datalist>
                  {r.suggestions.map((s, i) => {
                    const edit = (part: Partial<typeof s>) =>
                      update({
                        suggestions: r.suggestions.map((x, n) =>
                          i === n ? { ...x, ...part } : x,
                        ),
                      });
                    return (
                      <fieldset disabled={!canEdit} key={i}>
                        <legend>
                          Recommendation {i + 1} ·{" "}
                          {v.stage === "COMPLETED"
                            ? "Reviewed"
                            : v.stage === "SUBMITTED"
                              ? "Pending review"
                              : "Draft"}
                        </legend>
                        <label>
                          Service
                          <input
                            list="suggest"
                            value={s.service}
                            maxLength={120}
                            onChange={(e) => edit({ service: e.target.value })}
                          />
                        </label>
                        <label>
                          Observed issue
                          <textarea
                            value={s.issue}
                            maxLength={500}
                            onChange={(e) => edit({ issue: e.target.value })}
                          />
                        </label>
                        <label>
                          Recommendation comment
                          <textarea
                            maxLength={500}
                            value={s.comment}
                            onChange={(e) => edit({ comment: e.target.value })}
                          />
                        </label>
                        {attach(s.photo, (photo) => edit({ photo }))}
                        {canEdit && (
                          <button
                            className="soft"
                            onClick={() =>
                              update({
                                suggestions: r.suggestions.filter(
                                  (_, j) => i !== j,
                                ),
                              })
                            }
                          >
                            Remove
                          </button>
                        )}
                      </fieldset>
                    );
                  })}
                  {canEdit && (
                    <>
                      <button
                        className="soft"
                        disabled={r.suggestions.length >= 8}
                        onClick={() =>
                          update({
                            suggestions: [
                              ...r.suggestions,
                              {
                                service: "",
                                comment: "",
                                issue: "",
                                photo: "",
                              },
                            ],
                          })
                        }
                      >
                        + Add recommendation
                      </button>
                      <div className="row">
                        <button className="soft" onClick={() => save("draft")}>
                          Save draft
                        </button>
                        <button
                          disabled={
                            v.stage === "PAUSED" ||
                            !!tasks.length ||
                            !r.serviceDate
                          }
                          onClick={() => {
                            const early =
                              !!r.serviceDate &&
                              (r.serviceDate < v.start.slice(0, 10) ||
                                v.start > local(new Date()));
                            if (
                              confirm(
                                early
                                  ? "Confirm authorized early work on " +
                                      r.serviceDate +
                                      " and submit for manager review?"
                                  : "Submit this revision for manager review?",
                              )
                            )
                              save("submit", early);
                          }}
                        >
                          Submit Report
                        </button>
                        {v.stage === "PAUSED" ? (
                          <p>Resume work before submitting.</p>
                        ) : (
                          !r.serviceDate && (
                            <p>
                              Enter the actual service date before submitting.
                            </p>
                          )
                        )}
                      </div>
                    </>
                  )}
                </article>
                {!tech && v.stage === "SUBMITTED" && v.ownSubmission && (
                  <article>
                    <h2>Your field report</h2>
                    <p>
                      Manager review is for someone else’s work. Use your
                      assigned visit to review your own report.
                    </p>
                    <a
                      href={
                        "/admin/crm/dispatch?day=" +
                        v.start.slice(0, 10) +
                        "&visit=" +
                        v.id
                      }
                    >
                      Review my visit
                    </a>
                  </article>
                )}
                {!tech && v.stage === "SUBMITTED" && !v.ownSubmission && (
                  <article>
                    <h2>Review decision</h2>
                    <label>
                      Reason for changes or rejection
                      <textarea
                        maxLength={500}
                        value={reason}
                        onChange={(e) => {
                          note(e.target.value);
                          mark(true);
                        }}
                      />
                    </label>
                    <div className="row">
                      {["approve", "changes", "reject"].map((key, i) => (
                        <button
                          key={key}
                          className={i ? "soft" : ""}
                          onClick={() => {
                            if (confirm("Record this decision?"))
                              change(key, { reason });
                          }}
                        >
                          {["Approve", "Request changes", "Reject"][i]}
                        </button>
                      ))}
                    </div>
                  </article>
                )}
                {v.revisions.map((rev) => (
                  <details key={rev.version}>
                    <summary>
                      Revision {rev.version} · {caption(rev.decision)}
                    </summary>
                    <p>
                      Service date · {rev.report.serviceDate || "Not recorded"}
                      <br />
                      Submitted {rev.time} ET · {rev.reason}
                    </p>
                    {rev.templates.map((t) => (
                      <div key={t.code}>
                        {t.name} v{t.version} ·{" "}
                        {rev.report.services.includes(t.code)
                          ? "Completed"
                          : "Unfinished"}
                      </div>
                    ))}
                    {rev.report.results.map((x, i) => (
                      <div key={i}>
                        {rev.templates.flatMap((t) => t.items)[i].label} ·{" "}
                        {x.result} {x.comment}
                      </div>
                    ))}
                    <p>
                      {rev.report.notes} {rev.report.problems}{" "}
                      {rev.report.incomplete}
                    </p>
                    {rev.report.suggestions.map((s, i) => (
                      <p key={i}>
                        {s.service} · {s.issue} · {s.comment}
                      </p>
                    ))}
                    <div className="photos">
                      {rev.photos.map((p) => (
                        <Photo key={p.id} sheet={v} photo={p} />
                      ))}
                    </div>
                  </details>
                ))}
              </>
            )}
          </>
        )}
      </fieldset>
    </main>
  );
}
