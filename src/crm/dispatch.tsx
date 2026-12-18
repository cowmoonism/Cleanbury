"use client";
import { dollars } from "./operations.ts";
import { useState, useEffect, useRef, type FormEvent } from "react";
import type { Board } from "../server/crm/board.ts";
import { BrandImage } from "../brand/image.tsx";
import { areas, labels, allowed, type Data } from "./shared.ts";
import {
  today,
  add,
  weekday,
  period,
  clock,
  hours,
  fieldSteps,
  nextStages,
  validDay,
  local,
} from "./time.ts";
import "./workspace.css";
import "./dispatch.css";
import { OrderChanges } from "./order.tsx";
type Tech = Board["team"][number];
type Visit = Board["visits"][number];
type Job = Board["jobs"][number];
type Edit = {
  kind: string;
  tech?: Tech;
  visit?: Visit;
  job?: Job;
  history?: Board["events"];
  checklist?: Board["checklist"];
  report?: Board["report"];
  correction?: Board["correction"];
  status?: string;
};
const modes = {
  day: "Day",
  week: "Week",
  month: "Month",
  upcoming: "Upcoming",
};
const names = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];
const pretty = (s: string) =>
  s
    .toLowerCase()
    .replaceAll("_", " ")
    .replace(/^./, (c) => c.toUpperCase());
const dateText = (s: string, month = false) =>
  new Date(s + "T12:00Z").toLocaleDateString("en-US", {
    timeZone: "UTC",
    month: month ? "long" : "short",
    ...(month ? { year: "numeric" } : { weekday: "short", day: "numeric" }),
  });
async function api(action: string, data: Data) {
  let res, body;
  try {
    res = await fetch("/api/crm", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ area: "dispatch", action, ...data }),
    });
    body = await res.json();
  } catch {
    throw Error(
      action === "read"
        ? "Connection lost. Reload to check the schedule."
        : "Connection lost. Your entries are here. Check the schedule before retrying.",
    );
  }
  if (!res.ok) throw Error(body.error || "Refresh and check access.");
  return body as Board;
}
function interval(t: Tech, d: string) {
  const { shift, blocks } = hours(t.hours, d);
  return !t.enabled
    ? "Inactive"
    : !shift
      ? "Off duty"
      : [
          clock(shift.start) + " - " + clock(shift.end),
          ...blocks.map(
            (b) => "Unavailable " + clock(b.start) + " - " + clock(b.end),
          ),
        ].join(" · ");
}
export function Dispatch({
  modern = false,
  initialDay = "",
  selected = "",
  restricted = false,
  role,
  user,
  section,
  focus,
  techId,
}: {
  role: string;
  user: string;
  section: string;
  focus: string;
  restricted?: boolean;
  modern?: boolean;
  initialDay?: string;
  selected?: string;
  techId: string;
}) {
  const field = role === "TECHNICIAN",
    people = section === "technicians",
    canManage = role !== "DISPATCHER" && !field;
  const [query, setQuery] = useState<Data>(() => ({
    day: validDay(initialDay) ? initialDay : today(),
    mode: field ? "upcoming" : "day",
    ...(field ? {} : { focus, tech: techId }),
  }));
  const [recent, setRecent] = useState("");
  const [data, setData] = useState<Board>(),
    [error, setError] = useState(""),
    [notice, setNotice] = useState(""),
    [revision, reload] = useState(0),
    [edit, setEdit] = useState<Edit>(),
    [busy, setBusy] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const change = (q: Data) => {
    setData(undefined);
    setError("");
    setNotice("");
    setRecent("");
    setQuery({ ...query, page: "1", ...q });
  };
  useEffect(() => {
    let live = true;
    api("read", query)
      .then((r) => {
        if (live) {
          setData(r);
          if (!revision && selected && query.day === initialDay) {
            const found = r.visits.find((a) => a.id === selected);
            if (found) void inspect(found);
          }
        }
      })
      .catch((e) => {
        if (live) setError(e.message);
      });
    return () => {
      live = false;
    };
  }, [query, revision]);
  useEffect(() => {
    if (edit && dialog.current && !dialog.current.open)
      dialog.current.showModal();
  }, [edit]);
  const bookingKey = useRef("");
  const unsaved = useRef(false);
  useEffect(() => {
    function guard(e: BeforeUnloadEvent) {
      if (unsaved.current) {
        e.preventDefault();
        e.returnValue = true;
      }
    }
    window.addEventListener("beforeunload", guard);
    return () => window.removeEventListener("beforeunload", guard);
  }, []);
  function discard() {
    if (unsaved.current && !confirm("Discard unsaved visit changes?"))
      return false;
    unsaved.current = false;
    return true;
  }
  function open(x: Edit) {
    if (!discard()) return;
    bookingKey.current = "";
    setError("");
    setNotice("");
    setEdit(x);
  }
  async function inspect(v: Visit) {
    if (field) return open({ kind: "Visit details", visit: v });
    try {
      const details = await api("read", { id: v.id });
      open({
        kind: "Visit details",
        visit: details.visits[0],
        history: details.events,
        checklist: details.checklist,
        report: details.report,
        correction: details.correction,
      });
    } catch {
      setError("Could not open this visit. Refresh the schedule.");
    }
  }
  function close() {
    if (!discard()) return;
    dialog.current?.close();
    setEdit(undefined);
    setError("");
  }
  async function save(action: string, b: Data) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await api(action, b);
      unsaved.current = false;
      close();
      setData(undefined);
      setQuery((q) => ({
        ...q,
        ...(b.day && action !== "hours" ? { day: b.day } : {}),
        ...(field ? {} : { focus: "" }),
      }));
      reload((n) => n + 1);
      setRecent(modern && edit?.visit ? edit.visit.id : "");
      setNotice("Changes saved.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Refresh and retry.");
    } finally {
      setBusy(false);
    }
  }
  function submit(
    e: FormEvent<HTMLFormElement>,
    action: string,
    extra: Data = {},
  ) {
    e.preventDefault();
    const f = new FormData(e.currentTarget),
      b: Data = {};
    f.forEach((v, k) => {
      b[k] = String(v);
    });
    if (["book", "move"].includes(action)) b.team = f.getAll("team").join(",");
    if (action === "book")
      b.requestKey = bookingKey.current ||= crypto.randomUUID();
    void save(action, { ...b, ...extra });
  }
  const day = query.day,
    mode = query.mode;
  const days: string[] = [];
  if (data) for (let d = data.start; d < data.end; d = add(d, 1)) days.push(d);
  const t = edit?.tech,
    v = edit?.visit,
    j = edit?.job;
  const version =
    t || v
      ? { id: (t || v)!.id, version: String((t || v)!.version) }
      : undefined;
  const techs =
    data?.team.filter((x) => !query.tech || query.tech === x.id) || [];
  const h = (visit: Visit) =>
    visit.crew.map((x) => x.name).join(", ") || "Unassigned";
  const travel = new Set<string>(),
    previous = new Map<string, Visit>();
  for (const visit of data?.visits || []) {
    if (["CANCELLED", "NO_SHOW"].includes(visit.stage)) continue;
    for (const x of visit.crew) {
      const last = previous.get(x.id);
      if (
        last &&
        last.day === visit.day &&
        (last.city !== visit.city ||
          last.state !== visit.state ||
          (!last.after && !visit.before))
      )
        travel.add(visit.id);
      previous.set(x.id, visit);
    }
  }
  function entry(a: Visit, compact = false) {
    const warning =
      a.crew.some((x) => !x.enabled) && nextStages[a.stage].length > 0;
    return (
      <button
        className={"slot " + a.stage + (warning ? " issue" : "")}
        key={a.id}
        data-selected={a.id === selected}
        onClick={() => inspect(a)}
      >
        <strong>
          {a.time}
          {!compact && " - " + a.end} · {pretty(a.stage)}
        </strong>
        <span>{a.service}</span>
        <span>
          {h(a)} · {a.city}, {a.state}
        </span>
        {!compact && (
          <span>
            {a.duration} min · Buffer {a.before} / {a.after} min
          </span>
        )}
        {warning && <b>Conflict · inactive technician</b>}
        {travel.has(a.id) && <b>Check travel between visits</b>}
        {field && <span>{a.address}</span>}
      </button>
    );
  }
  function lane(d: string, x?: Tech) {
    const list = data!.visits.filter(
      (a) =>
        a.day === d && (x ? a.crew.some((c) => c.id === x.id) : !a.crew.length),
    );
    return (
      <section className="lane" key={x?.id || "open"}>
        <h3>
          {x?.name || "Unassigned"} <span>{list.length}</span>
        </h3>
        <small>{x ? interval(x, d) : "Waiting for a technician"}</small>
        {x && (
          <small>
            {list
              .filter((a) => nextStages[a.stage].length)
              .reduce((s, a) => s + a.before + a.duration + a.after, 0)}{" "}
            min reserved incl. buffers
          </small>
        )}
        {list.map((a) => entry(a))}
        {!list.length && <p className="gap">No visits</p>}
      </section>
    );
  }
  const errorBox = error && (
    <p
      role="alert"
      tabIndex={-1}
      ref={(node) => {
        if (node && edit) node.focus();
      }}
    >
      {error}
    </p>
  );
  const windows = (x: Tech) =>
    x.hours.map((r) => (
      <div className="event" key={r.id}>
        <b>{r.kind === "BLOCK" ? "Unavailable" : pretty(r.kind)}</b> ·{" "}
        {["WEEKLY", "OFF"].includes(r.kind) ? names[r.weekday] + " from " : ""}
        {r.day} {r.kind !== "OFF" && clock(r.start) + " - " + clock(r.end)}{" "}
        <button
          type="button"
          className="plain"
          disabled={busy}
          onClick={() => open({ kind: "Remove rule", tech: x, status: r.id })}
        >
          Remove
        </button>
      </div>
    ));
  const timeline = (events: Board["events"]) =>
    events.map((e, i) => (
      <div className="event" key={i}>
        <b>{pretty(e.action)}</b> · {e.actor} · {e.at} ET<p>{e.body}</p>
      </div>
    ));
  return (
    <div className="crm dispatch">
      <aside>
        <a
          className="crm-brand"
          href={field ? "/admin" : "/admin/crm/dashboard"}
        >
          <BrandImage />
        </a>
        <nav aria-label="Operations">
          {field ? (
            <a href="/admin/crm/schedule" aria-current="page">
              My schedule
            </a>
          ) : (
            <>
              <a
                href="/admin/crm/dispatch"
                aria-current={!people ? "page" : undefined}
              >
                Dispatch Center
              </a>
              <a
                href="/admin/crm/technicians"
                aria-current={people ? "page" : undefined}
              >
                Technicians
              </a>
              {areas
                .filter((a) => allowed(role, a))
                .map((a) => (
                  <a key={a} href={"/admin/crm/" + a}>
                    {labels[a]}
                  </a>
                ))}
            </>
          )}
        </nav>
        <a className="account" href="/admin">
          Account &amp; security
        </a>
      </aside>
      <main>
        <div className="topline">
          <a href="/admin">Staff / Operations</a>
          <span>
            {user} · {pretty(role)}
          </span>
        </div>
        <div className="work">
          <div className="titlebar">
            <div>
              <span className="kicker">America/New_York · Eastern time</span>
              <h1>
                {field
                  ? "My schedule"
                  : people
                    ? "Technicians"
                    : modern
                      ? "Calendar"
                      : "Dispatch Center"}
              </h1>
            </div>
            <div className="buttons">
              <button className="plain" onClick={() => change({})}>
                Refresh
              </button>
              {data && people && canManage && (
                <button onClick={() => open({ kind: "New technician" })}>
                  New technician
                </button>
              )}
              {data && !people && !field && (
                <button onClick={() => open({ kind: "Schedule visit" })}>
                  Schedule visit
                </button>
              )}
            </div>
          </div>
          {notice && (
            <div className="buttons">
              <p role="status">{notice}</p>
              {recent && (
                <>
                  <button
                    onClick={() =>
                      void api("read", { id: recent })
                        .then((r) => inspect(r.visits[0]))
                        .catch(() =>
                          setError("Refresh the schedule to check the visit."),
                        )
                    }
                  >
                    Reopen visit
                  </button>
                  <a href="/admin/crm/day">My Day</a>
                </>
              )}
            </div>
          )}
          <section className="sheet controls" aria-label="Calendar controls">
            <div className="buttons">
              <button
                className="plain"
                aria-label="Previous period"
                onClick={() =>
                  change({
                    day:
                      mode === "month"
                        ? add(period(day, mode).start, -1)
                        : add(
                            day,
                            mode === "week"
                              ? -7
                              : mode === "upcoming"
                                ? -30
                                : -1,
                          ),
                  })
                }
              >
                ←
              </button>
              <button
                className="plain"
                onClick={() => change({ day: today() })}
              >
                Today
              </button>
              <button
                className="plain"
                aria-label="Next period"
                onClick={() => change({ day: period(day, mode).end })}
              >
                →
              </button>
              <input
                aria-label="Calendar date"
                type="date"
                value={day}
                onChange={(e) => {
                  if (validDay(e.target.value)) change({ day: e.target.value });
                }}
              />
              {!people &&
                Object.entries(modes)
                  .filter(([k]) => !field || ["day", "upcoming"].includes(k))
                  .map(([k, m]) => (
                    <button
                      key={k}
                      aria-pressed={mode === k}
                      className={mode === k ? "" : "plain"}
                      onClick={() => change({ mode: k })}
                    >
                      {m}
                    </button>
                  ))}
            </div>
            {data && !field && !people && (
              <div className="pickers">
                {[
                  ["tech", "Technician", data.team.map((x) => [x.id, x.name])],
                  [
                    "status",
                    "Status",
                    [...Object.keys(nextStages), "UNASSIGNED"].map((s) => [
                      s,
                      pretty(s),
                    ]),
                  ],
                  ["region", "Region", ["CT", "MA", "RI"].map((x) => [x, x])],
                  [
                    "service",
                    "Service",
                    data.services.map((x) => [x.code, x.name]),
                  ],
                ].map(([k, label, options]) => (
                  <label key={String(k)}>
                    {String(label)}
                    <select
                      value={query[String(k)] || ""}
                      onChange={(e) =>
                        change({
                          [String(k)]: e.target.value,
                          ...(k === "tech" && query.status === "UNASSIGNED"
                            ? { status: "" }
                            : {}),
                          ...(k === "status" && e.target.value === "UNASSIGNED"
                            ? { tech: "" }
                            : {}),
                        })
                      }
                    >
                      <option value="">All</option>
                      {(options as string[][]).map(([key, title]) => (
                        <option value={key} key={key}>
                          {title}
                        </option>
                      ))}
                    </select>
                  </label>
                ))}
              </div>
            )}
          </section>
          {!edit && errorBox}

          {!data && !error && <p role="status">Loading schedule…</p>}
          {data && (
            <>
              {data.limited && (
                <p role="alert">
                  Only the first 500 visits are shown. Open a day or filter by
                  technician or status before checking availability.
                </p>
              )}
              {people ? (
                <div className="profiles">
                  {data.team.map((x) => (
                    <section key={x.id} className="sheet">
                      <span className="kicker">
                        {x.enabled ? "Active" : "Inactive"} ·{" "}
                        {x.linked ? "Linked" : "No login"}
                      </span>
                      <h2>{x.name}</h2>
                      <p>{x.skills || "Skills not set"}</p>
                      <small>{x.regions || "No region preference"}</small>
                      <p>{x.notes}</p>
                      <b>{dateText(day)}</b>
                      <p>{interval(x, day)}</p>
                      <div className="buttons">
                        <button
                          onClick={() =>
                            open({ kind: "Availability", tech: x })
                          }
                        >
                          Availability
                        </button>
                        {canManage && (
                          <button
                            className="plain"
                            onClick={() =>
                              open({ kind: "Edit technician", tech: x })
                            }
                          >
                            Edit profile
                          </button>
                        )}
                      </div>
                      <a
                        className="related"
                        href={"/admin/crm/dispatch?tech=" + x.id}
                      >
                        View assigned visits
                      </a>
                      <details>
                        <summary>Activity history</summary>
                        {timeline(data.events.filter((e) => e.target === x.id))}
                      </details>
                    </section>
                  ))}
                  {!data.team.length && (
                    <p>No technician profiles. Add one to start planning.</p>
                  )}
                </div>
              ) : (
                <>
                  <div className="period">
                    <h2>
                      {mode === "month"
                        ? dateText(day, true)
                        : dateText(data.start) +
                          (mode !== "day"
                            ? " – " + dateText(add(data.end, -1))
                            : "")}
                    </h2>
                    <span>
                      {data.visits.length} visits ·{" "}
                      {data.visits.filter((a) => !a.crew.length).length}{" "}
                      unassigned
                    </span>
                  </div>
                  {mode === "day" && !field ? (
                    <div className="lanes">
                      {techs.map((x) => lane(day, x))}
                      {!query.tech && lane(day)}
                    </div>
                  ) : (
                    <div className={"calendar " + mode}>
                      {days.map((d, i) => {
                        const list = data.visits.filter((a) => a.day === d);
                        if (mode === "upcoming" && !list.length) return null;
                        return (
                          <section
                            key={d}
                            className={d === today() ? "current" : ""}
                            style={
                              mode === "month" && !i
                                ? {
                                    gridColumnStart: ((weekday(d) + 6) % 7) + 1,
                                  }
                                : undefined
                            }
                          >
                            <button
                              className="plain"
                              onClick={() => change({ mode: "day", day: d })}
                            >
                              {dateText(d)}
                            </button>
                            {mode === "week" &&
                              techs.map((x) => (
                                <small key={x.id}>
                                  {x.name} · {interval(x, d)}
                                </small>
                              ))}
                            {list
                              .slice(0, mode === "month" ? 2 : 501)
                              .map((a) => entry(a, mode === "month"))}
                            {mode === "month" && list.length > 2 && (
                              <button
                                className="plain"
                                onClick={() => change({ day: d, mode: "day" })}
                              >
                                + {list.length - 2} more
                              </button>
                            )}
                          </section>
                        );
                      })}
                    </div>
                  )}
                  {!data.visits.length && <p>No visits in this selection.</p>}
                  {!field && (
                    <section className="sheet backlog">
                      <h2>
                        {query.focus
                          ? "Selected job"
                          : "Jobs without active visits"}
                      </h2>
                      {data.jobs.map((job) => (
                        <div className="jobrow" key={job.jobId}>
                          <div>
                            <strong>{job.service}</strong> · {job.city},{" "}
                            {job.state}
                            <small>
                              {job.ref} · {job.customer}{" "}
                              {job.preference && "· Prefers " + job.preference}
                            </small>
                          </div>
                          <button
                            onClick={() =>
                              open({ kind: "Schedule visit", job })
                            }
                          >
                            Schedule
                          </button>
                        </div>
                      ))}
                      {!data.jobs.length && (
                        <p>
                          No matching open jobs. Check filters or create a job
                          in CRM.
                        </p>
                      )}
                      {query.focus && (
                        <button onClick={() => change({ focus: "" })}>
                          Show all unscheduled jobs
                        </button>
                      )}
                      {Number(query.page) > 1 && (
                        <button
                          onClick={() =>
                            change({ page: String(+query.page - 1) })
                          }
                        >
                          Previous jobs
                        </button>
                      )}
                      {data.more && (
                        <button
                          onClick={() =>
                            change({ page: String(+(query.page || 1) + 1) })
                          }
                        >
                          More jobs
                        </button>
                      )}
                    </section>
                  )}
                </>
              )}
            </>
          )}

          {data && edit && (
            <dialog
              ref={dialog}
              onChange={() => {
                if (modern) unsaved.current = true;
              }}
              aria-labelledby="edit-title"
              onCancel={(e) => {
                e.preventDefault();
                if (!busy) close();
              }}
            >
              <div className="period">
                <h2 id="edit-title">{edit.kind}</h2>
                <button className="plain" disabled={busy} onClick={close}>
                  Close
                </button>
              </div>
              {errorBox}
              {["New technician", "Edit technician"].includes(edit.kind) && (
                <form
                  method="post"
                  onSubmit={(e) => submit(e, "profile", version)}
                >
                  <label>
                    Display name
                    <input
                      required
                      name="name"
                      maxLength={80}
                      defaultValue={t?.name}
                    />
                  </label>
                  <label>
                    Profile status
                    <select
                      name="active"
                      defaultValue={t && !t.active ? "no" : "yes"}
                    >
                      <option value="yes">Active</option>
                      <option value="no">Inactive</option>
                    </select>
                  </label>
                  {role !== "MANAGER" && (
                    <label>
                      Technician account
                      <select name="userId" defaultValue={t?.userId || ""}>
                        <option value="">No account</option>
                        {data.users.map((u) => (
                          <option key={u.id} value={u.id}>
                            {u.name}
                          </option>
                        ))}
                      </select>
                    </label>
                  )}
                  <label>
                    Service skills
                    <input
                      name="skills"
                      maxLength={500}
                      defaultValue={t?.skills}
                    />
                  </label>
                  <label>
                    Coverage preferences
                    <input
                      name="regions"
                      maxLength={500}
                      defaultValue={t?.regions}
                    />
                  </label>
                  <label>
                    Operational notes
                    <textarea
                      name="notes"
                      maxLength={500}
                      defaultValue={t?.notes}
                    />
                  </label>
                  <button disabled={busy}>Save profile</button>
                </form>
              )}
              {t && edit.kind === "Remove rule" && (
                <button
                  disabled={busy}
                  onClick={() =>
                    save("hours", { ...version, remove: edit.status! })
                  }
                >
                  Confirm removal
                </button>
              )}
              {t && edit.kind === "Availability" && (
                <>
                  <p>
                    {t.name} · Eastern time. Select the calendar date to review
                    exceptions. New hours on the same effective date replace
                    that rule.
                  </p>
                  <form
                    method="post"
                    onSubmit={(e) => submit(e, "hours", version)}
                  >
                    <div className="pair">
                      <label>
                        Rule
                        <select name="kind">
                          <option value="WEEKLY">Weekly shift</option>
                          <option value="OFF">Weekly day off</option>
                          <option value="BLOCK">Unavailable / break</option>
                          <option value="EXTRA">
                            Replace hours for one date
                          </option>
                        </select>
                      </label>
                      <label>
                        Effective date
                        <input
                          name="day"
                          type="date"
                          defaultValue={day}
                          required
                        />
                      </label>
                    </div>
                    <label>
                      Weekday for weekly rules
                      <select name="weekday" defaultValue={weekday(day)}>
                        {names.map((n, i) => (
                          <option value={i} key={n}>
                            {n}
                          </option>
                        ))}
                      </select>
                    </label>
                    <div className="pair">
                      <label>
                        From
                        <input type="time" name="start" />
                      </label>
                      <label>
                        Until
                        <input type="time" name="end" />
                      </label>
                    </div>
                    <small>
                      For a full day unavailable, leave both times blank. Do not
                      record personal reasons.
                    </small>
                    <button disabled={busy}>Save availability</button>
                  </form>
                  <h3>Weekly rules and exceptions in view</h3>
                  {windows(t)}
                </>
              )}
              {v && edit.kind === "Visit details" && (
                <>
                  <span className={"state " + v.stage}>{pretty(v.stage)}</span>
                  <h3>{v.service}</h3>
                  {modern &&
                    v.own &&
                    role === "OWNER" &&
                    ["IN_PROGRESS", "PAUSED", "ARRIVED", "CONFIRMED"].includes(
                      v.stage,
                    ) && (
                      <OrderChanges
                        key={v.id + v.version}
                        jobId={v.jobId}
                        ready={() =>
                          !unsaved.current ||
                          confirm(
                            "A saved change requires a fresh checklist. Continue?",
                          )
                        }
                        done={() => {
                          unsaved.current = false;
                          reload((n) => n + 1);
                          void inspect(v);
                        }}
                      />
                    )}
                  {modern && (
                    <>
                      <p>
                        Manual travel buffers · no routing estimate{" "}
                        {v.amount !== undefined
                          ? " · Preliminary " + dollars(v.amount)
                          : ""}
                      </p>
                      <div className="actions">
                        {v.contact?.startsWith("+") && (
                          <>
                            <a href={"tel:" + v.contact}>Call</a>
                            <a href={"sms:" + v.contact}>Text</a>
                          </>
                        )}
                        <a
                          target="_blank"
                          rel="noreferrer"
                          href={
                            "https://www.google.com/maps/dir/?api=1&destination=" +
                            encodeURIComponent(v.address)
                          }
                        >
                          Directions
                        </a>
                        <a href={"/admin/crm/jobs/" + v.jobId}>
                          Job &amp; additions
                        </a>
                      </div>
                    </>
                  )}
                  <p>
                    {v.day} · {v.time} - {v.end} ET · {v.duration} min
                  </p>
                  <p>
                    {h(v)} · Travel buffers {v.before} / {v.after} min
                  </p>
                  <p>
                    <b>{v.customer}</b> · {v.contact}
                    <br />
                    {v.address}
                  </p>
                  {!field &&
                    !["COMPLETED", "NO_SHOW", "CANCELLED"].includes(
                      v.stage,
                    ) && (
                      <p>
                        <a href={"/admin/crm/properties/" + v.propertyId}>
                          {v.confirmed
                            ? "Address confirmed"
                            : "Confirm Service Address"}
                        </a>
                        {!v.confirmed && " · Review before travel."}
                      </p>
                    )}
                  <p>{v.instructions}</p>
                  <p>{v.notes}</p>
                  {v.preference && <p>Customer preference · {v.preference}</p>}
                  {v.arrived && <p>Arrived {v.arrived} ET</p>}
                  {v.finished && <p>Completed {v.finished} ET</p>}
                  {v.cancelled && (
                    <p>
                      {v.cancelled} ET · {v.reason}
                    </p>
                  )}
                  {!field && (
                    <p>
                      {role !== "DISPATCHER" ? (
                        <a href={"/admin/crm/jobs/" + v.jobId}>{v.ref}</a>
                      ) : (
                        v.ref
                      )}{" "}
                      ·{" "}
                      <a href={"/admin/crm/customers/" + v.customerId}>
                        Customer
                      </a>
                    </p>
                  )}
                  {v.own &&
                  v.stage === "IN_PROGRESS" &&
                  edit.checklist?.length ? (
                    <form
                      method="post"
                      onSubmit={(e) => {
                        e.preventDefault();
                        const f = new FormData(e.currentTarget),
                          list = edit.checklist!;
                        const results = list
                          .flatMap((t) => t.items)
                          .map((_, i) => ({
                            result: String(f.get("result" + i)),
                            comment: String(f.get("comment" + i)),
                            photo: "",
                          }));
                        const report = {
                          results,
                          services: f.getAll("done"),
                          notes: f.get("notes"),
                          incomplete: f.get("incomplete"),
                          problems: f.get("problems") || "",
                          suggestions: f.get("suggest")
                            ? [
                                {
                                  service: f.get("suggest"),
                                  issue: f.get("issue"),
                                  comment: f.get("recommend"),
                                  photo: "",
                                },
                              ]
                            : [],
                        };
                        void save("submitWork", {
                          ...version,
                          templates: JSON.stringify(list.map((t) => t.version)),
                          report: JSON.stringify(report),
                        });
                      }}
                    >
                      <h3>Complete Field Work</h3>
                      {edit.checklist.map((t) => (
                        <label key={t.code} className="crew">
                          <input
                            type="checkbox"
                            value={t.code}
                            name="done"
                            defaultChecked={edit.correction?.services.includes(
                              t.code,
                            )}
                          />
                          {t.name} performed
                        </label>
                      ))}
                      {edit.checklist
                        .flatMap((t) => t.items)
                        .map((item, i) => (
                          <fieldset key={i}>
                            <legend>{item.label}</legend>
                            <label>
                              Result
                              <select
                                name={"result" + i}
                                defaultValue={
                                  edit.correction?.results[i]?.result
                                }
                                required={item.required}
                              >
                                <option value="">Choose result</option>
                                {["Done", "Not done", "Not applicable"].map(
                                  (s) => (
                                    <option key={s}>{s}</option>
                                  ),
                                )}
                              </select>
                            </label>
                            <label>
                              Comment for skipped or incomplete items
                              <input
                                name={"comment" + i}
                                defaultValue={
                                  edit.correction?.results[i]?.comment
                                }
                                maxLength={500}
                              />
                            </label>
                          </fieldset>
                        ))}
                      <label>
                        Work performed
                        <textarea
                          name="notes"
                          defaultValue={edit.correction?.notes}
                          required
                          maxLength={1000}
                        />
                      </label>
                      {modern && (
                        <details>
                          <summary>Problems &amp; recommendations</summary>
                          <label>
                            Problem
                            <input
                              name="problems"
                              defaultValue={edit.correction?.problems}
                              maxLength={500}
                            />
                          </label>
                          <label>
                            Recommended service
                            <input
                              name="suggest"
                              defaultValue={
                                edit.correction?.suggestions[0]?.service
                              }
                              maxLength={120}
                            />
                          </label>
                          <label>
                            Reason
                            <input
                              name="issue"
                              defaultValue={
                                edit.correction?.suggestions[0]?.issue
                              }
                              maxLength={240}
                            />
                          </label>
                          <label>
                            Recommendation
                            <input
                              name="recommend"
                              defaultValue={
                                edit.correction?.suggestions[0]?.comment
                              }
                              maxLength={240}
                            />
                          </label>
                        </details>
                      )}
                      <label>
                        Unable to complete / return visit required
                        <textarea
                          name="incomplete"
                          defaultValue={edit.correction?.incomplete}
                          maxLength={1000}
                        />
                      </label>
                      <button disabled={busy}>Complete Field Work</button>
                    </form>
                  ) : null}
                  {v.own && edit.report && (
                    <form
                      method="post"
                      onSubmit={(e) => {
                        e.preventDefault();
                        void save("approveMyWork", {
                          ...version,
                          confirm: "yes",
                        });
                      }}
                    >
                      <h3>Review your work</h3>
                      <p>{edit.report.notes}</p>
                      <p>{edit.report.problems}</p>
                      {edit.report.suggestions.map((r, i) => (
                        <p key={i}>
                          {r.service} · {r.issue} · {r.comment}
                        </p>
                      ))}
                      <p>{edit.report.incomplete}</p>
                      <p>
                        Performed: {edit.report.services.join(", ") || "None"}
                      </p>
                      {edit.report.results.map((r, i) => (
                        <p key={i}>
                          {edit.checklist?.flatMap((t) => t.items)[i]?.label} ·{" "}
                          {r.result || "Optional"} {r.comment}
                        </p>
                      ))}
                      <label className="crew">
                        <input type="checkbox" required />I reviewed my report.
                        Complete this visit only. The job stays open.
                      </label>
                      <button disabled={busy}>Approve My Work</button>
                    </form>
                  )}
                  {modern && v.own && edit.report && (
                    <details>
                      <summary>Correct my report before approval</summary>
                      <form
                        method="post"
                        onSubmit={(e) => submit(e, "correctMyWork", version)}
                      >
                        <label>
                          Reason for correction
                          <textarea required name="reason" maxLength={500} />
                        </label>
                        <p>
                          The submitted revision stays in history. Reopen the
                          visit to edit and resubmit.
                        </p>
                        <button disabled={busy}>Return to field work</button>
                      </form>
                    </details>
                  )}
                  {restricted &&
                    !v.own &&
                    ["IN_PROGRESS", "PAUSED", "ARRIVED", "EN_ROUTE"].includes(
                      v.stage,
                    ) && (
                      <p>
                        Owner assignment required. Link your actual profile
                        under Technicians and confirm the service address.
                      </p>
                    )}
                  <div className="buttons">
                    {!field && ["SCHEDULED", "CONFIRMED"].includes(v.stage) && (
                      <>
                        <button
                          onClick={() =>
                            open({ kind: "Assign crew", visit: v })
                          }
                        >
                          Assign crew
                        </button>
                        <button
                          onClick={() => open({ kind: "Reschedule", visit: v })}
                        >
                          Reschedule
                        </button>
                      </>
                    )}
                    {!restricted &&
                      (field ||
                        ["OWNER", "ADMINISTRATOR", "MANAGER"].includes(
                          role,
                        )) && (
                        <a href={"/admin/field?item=" + v.id}>
                          {field ? "Open job" : "Field report"}
                        </a>
                      )}
                    {nextStages[v.stage]
                      .filter((s) => !field || fieldSteps.includes(s))
                      .map((s) => (
                        <button
                          className="plain"
                          key={s}
                          onClick={() =>
                            open({ kind: "Change status", visit: v, status: s })
                          }
                        >
                          {s === "IN_PROGRESS" && v.own && v.stage === "ARRIVED"
                            ? "Start Visit"
                            : s === "CANCELLED"
                              ? "Cancel visit"
                              : pretty(s)}
                        </button>
                      ))}
                  </div>
                  {edit.history && (
                    <>
                      <h3>Job scheduling history</h3>
                      {timeline(edit.history)}
                    </>
                  )}
                </>
              )}
              {edit.kind === "Change status" && (
                <form
                  method="post"
                  onSubmit={(e) =>
                    submit(e, "transition", {
                      ...version,
                      status: edit.status!,
                    })
                  }
                >
                  <p>
                    Change {v?.ref} to {pretty(edit.status!)}?
                  </p>
                  {modern &&
                    v &&
                    ["ARRIVED", "IN_PROGRESS"].includes(edit.status!) &&
                    v.day + " " + v.time > local(new Date()) && (
                      <p role="status">
                        This visit is scheduled for {v.time} ET. Confirm the
                        customer is ready for an early start.
                      </p>
                    )}
                  {["CANCELLED", "NO_SHOW"].includes(edit.status!) && (
                    <label>
                      Reason
                      <input required name="reason" maxLength={240} />
                    </label>
                  )}
                  <button disabled={busy}>Confirm status</button>
                </form>
              )}
              {["Schedule visit", "Assign crew", "Reschedule"].includes(
                edit.kind,
              ) && (
                <form
                  method="post"
                  onSubmit={(e) =>
                    submit(e, v ? "move" : "book", v ? version : {})
                  }
                >
                  {v ? (
                    <p>
                      {v.ref} · {v.service} · {v.city}
                    </p>
                  ) : (
                    <label>
                      Open job
                      <select
                        name="jobId"
                        defaultValue={j?.jobId || ""}
                        required
                      >
                        <option value="">Select a job</option>
                        {data.jobs.map((job) => (
                          <option key={job.jobId} value={job.jobId}>
                            {job.ref} · {job.service} · {job.city}{" "}
                            {job.preference && "· Prefers " + job.preference}
                          </option>
                        ))}
                      </select>
                    </label>
                  )}
                  <div className="pair">
                    <label>
                      Visit date
                      <input
                        name="day"
                        type="date"
                        required
                        defaultValue={v?.day || day}
                      />
                    </label>
                    <label>
                      Start time (ET)
                      <input
                        name="time"
                        type="time"
                        required
                        defaultValue={v?.time}
                      />
                    </label>
                  </div>
                  <label>
                    Duration in minutes
                    <input
                      type="number"
                      name="duration"
                      required
                      min="1"
                      max="1439"
                      defaultValue={v?.duration}
                    />
                  </label>
                  <div className="pair">
                    {(["before", "after"] as const).map((k) => (
                      <label key={k}>
                        Buffer {k} (min)
                        <input
                          type="number"
                          required
                          name={k}
                          min="0"
                          max="240"
                          defaultValue={v?.[k] ?? 0}
                        />
                      </label>
                    ))}
                  </div>
                  <small>
                    Check travel between properties. Zero allows back-to-back
                    visits. Changing time requires confirmation again.
                  </small>
                  <fieldset>
                    <legend>Technicians · leave blank for unassigned</legend>
                    {data.operator && !data.ownerProfile && (
                      <p>
                        Link My Owner account to your profile under{" "}
                        <a href="/admin/crm/technicians">Technicians</a> and set
                        working hours to assign yourself.
                      </p>
                    )}
                    {data.team
                      .filter((x) => x.enabled)
                      .map((x) => (
                        <label className="crew" key={x.id}>
                          <input
                            type="checkbox"
                            name="team"
                            value={x.id}
                            defaultChecked={v?.crew.some((a) => a.id === x.id)}
                          />
                          {x.id === data.ownerProfile ? "Assign to me · " : ""}
                          {x.name} · {x.regions}
                        </label>
                      ))}
                  </fieldset>
                  <label>
                    Access instructions for crew
                    <input
                      name="instructions"
                      maxLength={500}
                      defaultValue={v?.instructions}
                    />
                  </label>
                  <label>
                    Internal notes
                    <input
                      name="notes"
                      maxLength={500}
                      defaultValue={v?.notes}
                    />
                  </label>
                  {v && (
                    <label>
                      Reason for change
                      <input name="reason" maxLength={240} required />
                    </label>
                  )}
                  <button disabled={busy}>
                    {v ? "Confirm changes" : "Save visit"}
                  </button>
                </form>
              )}
            </dialog>
          )}
        </div>
      </main>
    </div>
  );
}
