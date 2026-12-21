"use client";
import { useState, useEffect, useRef } from "react";
import { useReminders } from "./release.tsx";
import { useUnsaved } from "./unsaved.ts";
import { displayText, readable, type Data } from "./shared.ts";
import { api } from "./order-api.ts";
import { today, add } from "./time.ts";
import { reasons, buckets, choices, type Decision } from "./reminders.ts";
import type { ReminderList } from "../server/crm/reminders.ts";
import "./reminders.css";

function When({
  day,
  time,
  change,
}: {
  day: string;
  time: string;
  change: (field: string, value: string) => void;
}) {
  return (
    <div className="reminder-line">
      <label>
        Reminder date
        <input
          type="date"
          required
          min={today()}
          value={day}
          onChange={(e) => change("day", e.target.value)}
        />
      </label>
      <label>
        Reminder time (ET)
        <input
          type="time"
          required
          value={time}
          onChange={(e) => change("time", e.target.value)}
        />
      </label>
    </div>
  );
}
export function ConversionReminders({
  calls,
  decisions,
  change,
}: {
  calls: { id: string; due: string; note: string; state: string }[];
  decisions: Decision[];
  change: (rows: Decision[]) => void;
}) {
  if (!decisions.length) return null;
  return (
    <div className="reminder-review">
      <h3>Reminders after booking</h3>
      <p>
        Kept reminders stay with this customer and job. No messages will be
        sent.
      </p>
      {decisions.map((row, i) => {
        const call = calls.find((c) => c.id === row.id)!;
        const update = (field: string, value: string) =>
          change(
            decisions.map((c, n) => (n === i ? { ...c, [field]: value } : c)),
          );
        return (
          <div key={row.id}>
            <label>
              {call.state} · {call.due} ET · {displayText(call.note)}
              <select
                value={row.mode}
                onChange={(e) => update("mode", e.target.value)}
              >
                {Object.entries(choices).map(([v, label]) => (
                  <option key={v} value={v}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            {row.mode === "Reschedule" && (
              <When day={row.day || ""} time={row.time || ""} change={update} />
            )}
          </div>
        );
      })}
    </div>
  );
}

type Target = {
  lead?: string;
  customer?: string;
  property?: string;
  job?: string;
  visit?: string;
  teamNote?: string;
};
type Row = ReminderList["rows"][number];
type Option = { id: string; label: string };
const path = "/admin/crm/";
const changed = "cleanbury:reminders";
export function ReminderPanel(target: Target) {
  const enabled = useReminders();
  if (!enabled) return null;
  return <Panel key={JSON.stringify(target)} target={target} />;
}
function Panel({ target }: { target: Target }) {
  const dashboard = !Object.keys(target).length;
  const compact = !!target.teamNote;
  const [bucket, choose] = useState("");
  const [page, go] = useState(1);
  const [list, set] = useState<ReminderList>();
  const [error, fail] = useState(""),
    [notice, say] = useState("");
  const [version, reload] = useState(0);
  const [busy, lock] = useState(false);
  const [edit, show] = useState<Data>();
  const [term, search] = useState("");
  const [options, found] = useState<Option[]>([]);
  const intent = useRef({ key: "", value: "" });
  const pending = useRef(false);
  const saved = useUnsaved(!!edit);
  const query = JSON.stringify({ ...target, bucket, page: String(page) });
  useEffect(() => {
    if (compact) return;
    let live = true;
    const refresh = () => {
      set(undefined);
      reload((v) => v + 1);
    };
    window.addEventListener(changed, refresh);
    api<ReminderList>("reminders", JSON.parse(query))
      .then((data) => {
        if (!live) return;
        if (!data.rows.length && page > 1) go(page - 1);
        set(data);
        fail("");
      })
      .catch((e) => {
        if (live) {
          set(undefined);
          fail(e.message);
        }
      });
    return () => {
      live = false;
      window.removeEventListener(changed, refresh);
    };
  }, [query, version, compact, page]);
  useEffect(() => {
    if (!dashboard || !term.trim()) return;
    let live = true;
    const timer = setTimeout(() => {
      api<{ matches: Option[] }>("reminderTargets", { q: term })
        .then((data) => {
          if (live) found(data.matches);
        })
        .catch((e) => {
          if (live) fail(e.message);
        });
    }, 250);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [dashboard, term]);
  function update(field: string, value: string) {
    show((old) => ({ ...old, [field]: value }));
  }
  function start(mode: string, r?: Row) {
    fail("");
    say("");
    search("");
    found([]);
    show(
      r
        ? {
            mode,
            id: r.id,
            version: String(r.version),
            ...(mode === "Reschedule"
              ? { day: r.due.slice(0, 10), time: r.due.slice(11, 16) }
              : {}),
          }
        : { mode, ...target, reason: reasons[0] },
    );
  }
  async function save(values: Data) {
    if (pending.current) return;
    const value = JSON.stringify(values);
    if (intent.current.value !== value)
      intent.current = { key: crypto.randomUUID(), value };
    pending.current = true;
    lock(true);
    fail("");
    say("");
    try {
      await api("remind", { ...values, requestKey: intent.current.key });
      intent.current.value = "";
      saved();
      show(undefined);
      say(
        values.mode === "Complete"
          ? "Completed · Reminder saved."
          : values.mode === "Cancel"
            ? "Cancelled · Reminder saved."
            : "Reminder saved.",
      );
      window.dispatchEvent(new Event(changed));
    } catch (e) {
      fail(e instanceof Error ? e.message : "Review the reminder and retry.");
    } finally {
      lock(false);
      pending.current = false;
    }
  }
  function editor(r?: Row) {
    if (!edit || edit.id !== r?.id) return null;
    const creating = edit.mode === "Add";
    return (
      <form
        className="reminder-edit"
        method="post"
        onSubmit={(e) => {
          e.preventDefault();
          void save(edit);
        }}
      >
        <strong>{creating ? "New reminder" : edit.mode + " reminder"}</strong>
        <small>Internal office task · No customer message</small>
        {creating && dashboard && (
          <>
            <label>
              Find a customer
              <input
                type="search"
                placeholder="Name, phone or email"
                maxLength={100}
                value={term}
                onChange={(e) => {
                  search(e.target.value);
                  found([]);
                  update("customer", "");
                }}
              />
            </label>
            <label>
              Customer
              <select
                required
                value={edit.customer || ""}
                onChange={(e) => update("customer", e.target.value)}
              >
                <option value="">
                  {term && !options.length
                    ? "No match yet"
                    : "Choose a customer"}
                </option>
                {options.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
            </label>
          </>
        )}
        {creating && (
          <label>
            Reason
            <select
              value={edit.reason}
              onChange={(e) => {
                update("reason", e.target.value);
                if (e.target.value === "Call tomorrow")
                  update("day", add(today(), 1));
              }}
            >
              {reasons.map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </label>
        )}
        {edit.mode !== "Reassign" && (
          <When day={edit.day || ""} time={edit.time || ""} change={update} />
        )}
        {creating && (
          <label>
            Reminder note
            <textarea
              maxLength={2000}
              value={edit.note || ""}
              onChange={(e) => update("note", e.target.value)}
            />
          </label>
        )}
        {list && edit.mode !== "Reschedule" && (
          <label>
            Responsible employee
            <select
              required={edit.mode === "Reassign"}
              value={edit.assignee || ""}
              onChange={(e) => update("assignee", e.target.value)}
            >
              <option value="">
                {creating ? "Assign to me" : "Choose an employee"}
              </option>
              {list.staff.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name}
                </option>
              ))}
            </select>
          </label>
        )}
        <div className="reminder-line">
          <button className="primary" disabled={busy}>
            Save reminder
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              saved();
              show(undefined);
              fail("");
            }}
          >
            Discard
          </button>
        </div>
        {error && <p role="alert">{error}</p>}
      </form>
    );
  }
  return (
    <section
      className={compact ? "reminder-note" : "reminders"}
      aria-label={compact ? "Note reminder" : "Internal reminders"}
    >
      <div className="reminder-line">
        {!compact && <h2>Reminders</h2>}
        {!list?.closed && !edit && (
          <button className="plain" type="button" onClick={() => start("Add")}>
            Add Reminder
          </button>
        )}
      </div>
      {editor()}
      {!compact && !edit && (
        <div className="reminder-line">
          {(dashboard ? ["", ...buckets] : ["", "Completed", "Cancelled"]).map(
            (k) => (
              <button
                type="button"
                key={k}
                aria-pressed={k === bucket}
                onClick={() => {
                  choose(k);
                  set(undefined);
                  go(1);
                  say("");
                  reload((v) => v + 1);
                }}
              >
                {k || "Open reminders"}
              </button>
            ),
          )}
        </div>
      )}
      {notice && <p role="status">{notice}</p>}
      {error && !edit && (
        <p role="alert">
          {error}{" "}
          <button type="button" onClick={() => reload((n) => n + 1)}>
            Retry
          </button>
        </p>
      )}
      {!compact && !edit && !list && !error && (
        <small role="status">Checking reminders…</small>
      )}
      {list && !list.rows.length && !edit && (
        <small>
          No {bucket.toLowerCase() || "open"} reminders
          {target.visit
            ? " for this visit. Check the customer for other follow-ups"
            : ""}
          .
        </small>
      )}
      {list?.rows.map((r) => {
        const open = ["Open", "Snoozed"].includes(r.state);
        const quick = (mode: string) => {
          if (
            mode !== "Cancel" ||
            confirm("Cancel only this reminder for " + r.due + " ET?")
          )
            void save({ id: r.id, version: String(r.version), mode });
        };
        return (
          <article key={r.id}>
            <strong className={open && r.late ? "caution" : ""}>
              {open && r.late ? "Overdue" : r.state} ·{" "}
              {open ? "Due" : "Scheduled for"} {r.due} ET
            </strong>
            <div>
              {displayText(r.title)} · {displayText(r.reason)}
            </div>
            {r.note && <p>{displayText(r.note)}</p>}
            <small>
              {r.address} {r.stage && " · Job " + readable(r.stage)}
            </small>
            <small>
              Assigned to{" "}
              {r.assigned ? displayText(r.assigned) : "unavailable staff"}
              {open && r.disabled ? " · Please reassign" : ""}
              {r.archived ? " · Archived" : ""}
            </small>
            <div className="reminder-line">
              {r.customerId && (
                <a href={path + "customers/" + r.customerId}>Customer</a>
              )}
              {r.propertyId && (
                <a href={path + "properties/" + r.propertyId}>Property</a>
              )}
              {r.jobId && <a href={path + "jobs/" + r.jobId}>Job</a>}
              {r.leadId && <a href={path + "leads/" + r.leadId}>Lead</a>}
              {r.visitId && r.start && (
                <a
                  href={
                    path +
                    "dispatch?day=" +
                    r.start.slice(0, 10) +
                    "&visit=" +
                    r.visitId
                  }
                >
                  Visit · {r.start} ET
                </a>
              )}
            </div>
            {open && !edit && (
              <div className="reminder-line">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => quick("Complete")}
                >
                  Complete
                </button>
                {!r.archived && (
                  <>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => start("Reschedule", r)}
                    >
                      Reschedule
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => quick("Snooze")}
                    >
                      Snooze 15 min
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => start("Reassign", r)}
                    >
                      Reassign
                    </button>
                  </>
                )}
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => quick("Cancel")}
                >
                  {target.lead ? "Cancel callback" : "Cancel reminder"}
                </button>
              </div>
            )}
            {editor(r)}
            <details>
              <summary>Reminder history</summary>
              <small>
                Original due date ·{" "}
                {r.originalDue ? r.originalDue + " ET" : "Not recorded"}
              </small>
              {r.history.length === 0 && (
                <small>Changes before the upgrade were not recorded.</small>
              )}
              {r.history.map((h, i) => (
                <p key={i}>
                  {h.at} ET · {h.action} ·{" "}
                  {h.actorName
                    ? displayText(h.actorName)
                    : "Author not recorded"}{" "}
                  {h.actorRole && readable(h.actorRole)}
                  <small>
                    {h.state} · Due {h.due} ET · Assigned to{" "}
                    {h.assignedName ? displayText(h.assignedName) : "unknown"}
                  </small>
                </p>
              ))}
            </details>
          </article>
        );
      })}
      {list && !edit && (page > 1 || list.more) && (
        <div className="reminder-line">
          <button
            type="button"
            disabled={page === 1}
            onClick={() => go(page - 1)}
          >
            Earlier reminders
          </button>
          <button
            type="button"
            disabled={!list.more}
            onClick={() => go(page + 1)}
          >
            More reminders
          </button>
        </div>
      )}
    </section>
  );
}
