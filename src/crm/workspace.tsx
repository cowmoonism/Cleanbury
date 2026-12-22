"use client";
import { Closeout } from "./desk.tsx";
import { useBookingRefresh } from "./booking-refresh.ts";
import { Pins } from "./timeline.tsx";
import { ReminderPanel } from "./reminder-panel.tsx";
import { Cards, Profile, Related, RecordLink } from "./customer.tsx";
import { useFinance } from "./release.tsx";
import { useConnectionNotice, useUnsaved } from "./unsaved.ts";
import dynamic from "next/dynamic";
// Both entry points must cross a client boundary for separate browser chunks.
export const Finance = dynamic(() =>
  import("./financial.tsx").then((m) => m.Finance),
);
const JobBill = dynamic(() => import("./financial.tsx").then((m) => m.JobBill));
const Ledger = dynamic(() => import("./financial.tsx").then((m) => m.Ledger));
import { access } from "./finance.ts";
import { BrandImage } from "../brand/image.tsx";
import {
  useState,
  useRef,
  useEffect,
  type FormEvent,
  type ReactNode,
} from "react";
import {
  labels,
  readable,
  displayText,
  areas,
  allowed,
  transitions,
  pageSize,
  type View,
  type Choice,
  type Area,
  type Data,
} from "./shared.ts";
import "./workspace.css";
const singular = {
  leads: "lead",
  jobs: "job",
  customers: "customer",
  properties: "property",
  dashboard: "lead",
  catalog: "service",
  notifications: "notification",
};
const filters: Partial<Record<Area, string[]>> = {
  notifications: [
    "PENDING",
    "LEASED",
    "RETRY_DUE",
    "DELIVERED",
    "FAILED",
    "AMBIGUOUS",
    "WAITING",
    "ATTENTION",
  ],
  leads: [
    "WEBSITE_NEW",
    "NEW",
    "CONTACTED",
    "QUALIFIED",
    "FOLLOW_UP",
    "CONVERTED",
    "LOST",
  ],
  customers: ["ACTIVE", "ARCHIVED"],
  properties: ["CT", "MA", "RI"],
  jobs: ["ACTIVE", "OPEN", "IN_PROGRESS", "COMPLETED", "CANCELLED"],
};
const paths = {
  dashboard: "M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z",
  leads: "M3 4h18v16H3zM3 6l9 7 9-7",
  customers:
    "M2 21v-2a6 6 0 0112 0v2M12 7a4 4 0 11-8 0 4 4 0 118 0M16 4a4 4 0 010 7M17 14q5 1 5 7",
  properties: "M2 11l10-9 10 9M5 9v12h14V9M10 21v-7h4v7",
  jobs: "M3 7h18v14H3zM8 7V3h8v4M3 12h18M12 11v3",
  notifications: "M3 5h18v14H3zM3 5l9 8 9-8",
  catalog: "M3 3h8l10 10-8 8L3 11zM7 7h1v1H7z",
};
const link = (area: Area, id = "", filter = "") =>
  "/admin/crm/" +
  area +
  (id ? "/" + id : "") +
  (filter ? "?filter=" + filter : "");
const text = (s: string) => s.replaceAll("_", " ").toLowerCase();
const status = (s: string) => <span className={"state " + s}>{text(s)}</span>;
function Select({
  name,
  label,
  items,
  value,
  empty,
  required = true,
  onChange,
}: {
  name: string;
  label: string;
  items?: Choice[];
  value?: string;
  empty: string;
  required?: boolean;
  onChange?: (s: string) => void;
}) {
  return (
    <label>
      {label}
      <select
        name={name}
        required={required}
        defaultValue={value || ""}
        onChange={(e) => onChange?.(e.target.value)}
      >
        <option value="">{empty}</option>
        {items?.map((o) => (
          <option value={o.id} key={o.id}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}
async function request(payload: Data): Promise<View & { id?: string }> {
  const r = await fetch("/api/crm", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(payload),
  }).catch(() => null);
  const result = await r?.json().catch(() => null);
  if (!r || !result)
    throw new Error(
      "Connection lost. Check the record in another tab before trying again.",
    );
  if (!r.ok)
    throw new Error(
      r.status === 403
        ? "Check your access or sign in again. Your changes are still here."
        : displayText(result.error || "Service unavailable."),
    );
  return result;
}
function Editor({
  area,
  id,
  mode,
  view,
  close,
  done,
}: {
  area: Area;
  id: string;
  mode: string;
  view: View;
  close: () => void;
  done: (id: string) => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [dirty, setDirty] = useState(false);
  const connection = useConnectionNotice();
  const saved = useUnsaved(dirty);
  function discard() {
    if (dirty && !confirm("Discard your unsaved changes?")) return;
    saved();
    close();
  }
  const initial = view.fields || {};
  const [options, setOptions] = useState<View>(),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const [lookup, setLookup] = useState("");
  async function findPeople() {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const result = await request({
        area,
        action: "read",
        id,
        options: "yes",
        q: lookup,
      });
      setOptions(result);
      setCustomer("");
      setProperty("");
      if (!result.people?.length) setError("No matching active customers.");
    } catch {
      setError("Search failed. Please retry.");
    } finally {
      setBusy(false);
    }
  }
  const [customer, setCustomer] = useState(initial.customerId || ""),
    [property, setProperty] = useState(initial.propertyId || "");
  const [key] = useState(() => crypto.randomUUID());
  const convert = mode === "convert";
  const job = area === "jobs";
  useEffect(() => {
    const modal = ref.current!;
    modal.showModal();
    let live = true;
    request({ area, action: "read", id, options: "yes" })
      .then((v) => {
        if (live) setOptions(v);
      })
      .catch(() => {
        if (live) setError("Unable to load options. Reopen to retry.");
      });
    return () => {
      live = false;
      modal.close();
    };
  }, [area, id]);
  function input(
    name: string,
    label: string,
    type = "text",
    required = false,
    max = 80,
  ) {
    return (
      <label>
        {label}
        <input
          type={type}
          name={name}
          aria-describedby={name === "hvac" ? "system-hint" : undefined}
          required={required}
          defaultValue={initial[name] || ""}
          maxLength={max}
        />
      </label>
    );
  }
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const form = new FormData(e.currentTarget);
    const body = Object.fromEntries(form) as Data;
    if (
      (area === "leads" || area === "properties" || area === "customers") &&
      id
    )
      body.version = initial.version;
    if (job) {
      const pending = "cleanbury.job.intent";
      body.requestKey = sessionStorage.getItem(pending) || key;
      sessionStorage.setItem(pending, body.requestKey);
    }
    if (job) body.codes = form.getAll("codes").join(",");
    if (area === "leads" && mode === "create") body.requestKey = key;
    if (id) body.id = id;
    setBusy(true);
    setError("");
    try {
      const r = await request({ ...body, area, action: mode });
      if (job) sessionStorage.removeItem("cleanbury.job.intent");
      saved();
      done(r.id!);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Please try again.");
      setBusy(false);
    }
  }
  return (
    <dialog
      ref={ref}
      aria-labelledby="editor-title"
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) discard();
      }}
    >
      <div className="editor-head">
        <h2 id="editor-title">
          {convert
            ? "Convert lead"
            : mode === "edit"
              ? "Edit " + singular[area]
              : "New " + singular[area]}
        </h2>
        <button
          disabled={busy}
          aria-label="Close dialog"
          className="plain"
          onClick={discard}
        >
          ×
        </button>
      </div>
      {!options ? (
        <p role="status">{error || "Loading options…"}</p>
      ) : (
        <form
          inert={busy}
          onSubmit={submit}
          onChange={() => setDirty(true)}
          method="post"
          aria-busy={busy}
        >
          {(convert || area === "properties" || job) && (
            <>
              {mode !== "edit" && !initial.customerId && (
                <div className="pair cb-find">
                  <label>
                    Find existing customer
                    <input
                      type="search"
                      maxLength={100}
                      placeholder="Name, phone or email"
                      value={lookup}
                      onChange={(e) => setLookup(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          void findPeople();
                        }
                      }}
                    />
                  </label>
                  <button
                    className="plain"
                    type="button"
                    disabled={busy}
                    onClick={findPeople}
                  >
                    Find customers
                  </button>
                </div>
              )}
              {mode === "edit" || !!initial.customerId ? (
                <input type="hidden" name="customerId" value={customer} />
              ) : (
                <Select
                  name="customerId"
                  label="Customer"
                  items={options.people}
                  empty={convert ? "Create a customer" : "Select customer"}
                  required={!convert}
                  value={customer}
                  onChange={(v) => {
                    setCustomer(v);
                    setProperty("");
                  }}
                />
              )}
              {options.people?.length === 100 && (
                <p>
                  First 100 matches. Use customer search to confirm the record
                  before continuing.
                </p>
              )}
            </>
          )}
          {(area === "customers" || (convert && !customer)) && (
            <>
              <div className="pair">
                {input("firstName", "First name", "text", true)}
                {input("lastName", "Last name")}
                {input("email", "Email", "email", false, 254)}
                {input("phone", "Phone", "tel", false, 32)}
              </div>
              <label className="check">
                <input name="reviewed" type="checkbox" value="yes" />I reviewed
                matching contacts and confirm this is a distinct customer.
              </label>
            </>
          )}
          {(job || (convert && customer)) && (
            <Select
              key={customer}
              name="propertyId"
              label="Property"
              items={options.places?.filter((p) => p.owner === customer)}
              value={property}
              required={job}
              empty={job ? "Select property" : "Create a property"}
              onChange={setProperty}
            />
          )}
          {mode === "edit" && area === "properties" && (
            <p role="note">
              Changing the service address will require new confirmation for
              scheduled visits. Check the calendar before travel.
            </p>
          )}
          {area === "leads" && mode === "edit" && (
            <>
              <p>
                Update working details. The original request stays unchanged.
              </p>
              {input("firstName", "First name", "text", true)}
              {input("lastName", "Last name")}
              {input("phone", "Phone", "tel", false, 32)}
              {input("email", "Email", "email", false, 254)}
            </>
          )}
          {area === "leads" && mode === "create" && (
            <>
              <Select
                name="requestedCode"
                label="Requested service"
                items={options.services}
                empty="Choose a service"
              />
              <div className="pair">
                {input("firstName", "First name", "text", true)}
                {input("lastName", "Last name")}
                {input("email", "Email", "email", false, 254)}
                {input("phone", "Phone", "tel", false, 32)}
              </div>
              <small>Provide a phone number or email address.</small>
            </>
          )}
          {(area === "properties" ||
            (convert && !property) ||
            (area === "leads" && !convert)) && (
            <fieldset>
              <legend>Service address</legend>
              {input(
                "street",
                "Street",
                "text",
                area !== "leads" || convert,
                160,
              )}
              <div className="pair">
                {input("unit", "Unit", "text", false, 50)}
                {input("city", "City", "text", area !== "leads" || convert)}
                {input(
                  "state",
                  "State (two letters)",
                  "text",
                  area !== "leads" || convert,
                  2,
                )}
                {input(
                  "zip",
                  "ZIP code",
                  "text",
                  area !== "leads" || convert,
                  10,
                )}
              </div>
              {(convert || area === "properties") && (
                <>
                  {input("sizeSqFt", "Size (sq ft)", "number")}
                  {input("hvac", "HVAC details", "text", false, 300)}
                  <small id="system-hint">
                    Enter the number of HVAC systems for standard pricing, for
                    example 1. Other details require an individual quote.
                  </small>
                  {input("dryer", "Dryer vent", "text", false, 300)}
                  {input(
                    "chimney",
                    "Fireplace and chimney",
                    "text",
                    false,
                    300,
                  )}
                  {input("access", "Access notes", "text", false, 500)}
                </>
              )}
            </fieldset>
          )}
          {area === "leads" && mode === "create" && (
            <>
              {input("preferredDate", "Preferred date (Eastern)", "date")}
              <div className="pair">
                {input("preferredStart", "Window start", "time")}
                {input("preferredEnd", "Window end", "time")}
              </div>
              <label>
                Original message
                <textarea name="comments" maxLength={2000} />
              </label>
            </>
          )}
          {job && (
            <fieldset>
              <legend>Requested services</legend>
              <small>Catalog references only. No final charges.</small>
              {options.services?.map((s) => (
                <label className="check" key={s.id}>
                  <input type="checkbox" name="codes" value={s.id} />
                  {s.label}
                </label>
              ))}
            </fieldset>
          )}
          {convert && (
            <>
              <p>
                The original submission stays unchanged. Conversion cannot be
                repeated.
              </p>
              {view.team && view.fields?.canCreateJob === "yes" && (
                <label className="check">
                  <input type="checkbox" name="makeJob" value="yes" />
                  Create a job for the requested service
                </label>
              )}
              <label className="check">
                <input
                  key={customer + property}
                  type="checkbox"
                  name="confirmed"
                  required
                  value="yes"
                />
                {property
                  ? "I checked this customer and property. Verify the address on the property before dispatch."
                  : "Confirm Service Address — I checked the customer, location and applicable unit."}
              </label>
            </>
          )}
          {dirty && <p role="status">{connection || "Unsaved changes"}</p>}
          {error && <p role="alert">{error}</p>}
          {(error || (dirty && connection)) && (
            <a href={link(area, id)} target="_blank" rel="noreferrer">
              Check saved records in a new tab
            </a>
          )}
          {job && error && (
            <button
              type="button"
              onClick={() => {
                if (
                  confirm(
                    "Check Jobs for a saved order first. Start a separate request?",
                  )
                ) {
                  sessionStorage.removeItem("cleanbury.job.intent");
                  saved();
                  close();
                }
              }}
            >
              Start a separate request
            </button>
          )}
          <div className="buttons">
            <button disabled={busy}>
              {busy
                ? "Saving…"
                : convert
                  ? "Confirm conversion"
                  : mode === "edit"
                    ? "Save changes"
                    : "Create " + singular[area]}
            </button>
            <button
              type="button"
              disabled={busy}
              className="plain"
              onClick={discard}
            >
              Cancel
            </button>
          </div>
        </form>
      )}
    </dialog>
  );
}
function Card({ children, title }: { children: ReactNode; title: string }) {
  return (
    <section className="sheet">
      <h2>{title}</h2>
      {children}
    </section>
  );
}
export function Workspace({
  modern = false,
  restricted = false,
  area,
  id,
  role,
  user,
  filter,
}: {
  area: Area;
  id: string;
  role: string;
  user: string;
  modern?: boolean;
  restricted?: boolean;
  filter: string;
}) {
  const [query, setQuery] = useState({ page: "1", q: "", filter });
  const [version, reload] = useState(0),
    [view, setView] = useState<View>(),
    [error, setError] = useState(""),
    [mode, setMode] = useState(""),
    [busy, setBusy] = useState(false),
    [success, setSuccess] = useState("");
  const dashboard = area === "dashboard";
  const finance = useFinance() && !restricted;
  const booking = modern && !restricted && role === "OWNER";
  const [compose, addNote] = useState(0);
  const profile = area === "customers" && !restricted && !!id;
  useBookingRefresh(
    !busy &&
      !mode &&
      ["dashboard", "customers", "jobs", "properties"].includes(area),
    () => reload((v) => v + 1),
  );
  useEffect(() => {
    let live = true;
    request({ area, id, action: "read", ...query })
      .then((v) => {
        if (live) setView(v);
      })
      .catch(() => {
        if (live)
          setError("Unable to load records. Check your session and try again.");
      });
    return () => {
      live = false;
    };
  }, [area, id, query, version]);
  const f = view?.fields || {};
  const page = Number(query.page);
  const canJob = allowed(role, "jobs") && f.canCreateJob === "yes";
  function change(next: typeof query) {
    setView(undefined);
    setError("");
    setQuery(next);
  }
  function saved(key: string) {
    if (key !== id) {
      location.assign(link(area, key));
      return;
    }
    if (!id) setView(undefined);
    setMode("");
    setError("");
    setSuccess("Changes saved.");
    reload((v) => v + 1);
  }
  async function act(action: string, data: Data = {}, prompt?: string) {
    if (
      action === "archive" &&
      document.querySelector('.cb-notes[data-dirty="true"]')
    ) {
      setError("Save or discard the unfinished note before archiving.");
      return;
    }
    if (busy || (prompt && !confirm(prompt))) return;
    setBusy(true);
    setError("");
    setSuccess("");
    try {
      await request({
        ...data,
        area,
        id,
        action,
        ...(action === "assign" ? { version: f.version } : {}),
        ...(action === "status" && area === "jobs" ? { from: f.status } : {}),
      });
      saved(id);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Please try again.");
    } finally {
      setBusy(false);
    }
  }
  const history = (
    <Card
      title={area === "notifications" ? "Attempt history" : "Recent activity"}
    >
      {view?.history?.length ? (
        view.history.map((e, i) => (
          <div key={i} className="event">
            <a href={link(e.area, e.id)}>
              {singular[e.area]} · {text(e.action)}
            </a>
            <small>
              {displayText(e.actor)} · {e.time.slice(0, 16).replace("T", " ")}{" "}
              UTC
            </small>
            {e.note && <p>{e.note}</p>}
          </div>
        ))
      ) : (
        <p>No activity yet.</p>
      )}
    </Card>
  );
  const table = (
    <div className="scroll" tabIndex={0} role="region" aria-label="Records">
      {view?.rows?.length ? (
        <table>
          <thead>
            <tr>
              {view.columns?.map((c) => (
                <th key={c}>{c}</th>
              ))}
              {view.rows[0].status && <th>Status</th>}
            </tr>
          </thead>
          <tbody>
            {view.rows.map((r) => (
              <tr key={r.id}>
                {r.cells.map((c, i) => (
                  <td key={i} data-label={view.columns?.[i]}>
                    {area !== "catalog" &&
                    (i === 0 ||
                      (i === 1 &&
                        (dashboard ||
                          area === "leads" ||
                          area === "jobs" ||
                          area === "properties")) ||
                      (area === "jobs" && i === 3)) ? (
                      <a href={link(dashboard ? "leads" : area, r.id)}>{c}</a>
                    ) : (
                      c
                    )}
                  </td>
                ))}
                {r.status && <td data-label="Status">{status(r.status)}</td>}
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <div className="empty">
          <strong>No {dashboard ? "leads" : area} to show</strong>
          <p>
            {query.q || query.filter
              ? "Try a different search or filter."
              : "Records will appear here when added."}
          </p>
        </div>
      )}
    </div>
  );
  return (
    <div className="crm">
      <aside>
        <a className="crm-brand" href={link("dashboard")}>
          <BrandImage />
        </a>
        <nav aria-label="CRM">
          <a href="/admin/crm/dispatch">Dispatch Center</a>
          {finance && access(role) && <a href="/admin/finance">Finance</a>}
          {!restricted &&
            ["OWNER", "ADMINISTRATOR", "MANAGER"].includes(role) && (
              <a href="/admin/field">Manager review</a>
            )}
          {!restricted && role === "OWNER" && (
            <a href="/admin/crm/website">Website CMS</a>
          )}
          <a href="/admin/crm/technicians">Technicians</a>
          {areas
            .filter((a) => allowed(role, a))
            .map((a) => (
              <a
                key={a}
                href={link(a)}
                aria-current={a === area ? "page" : undefined}
              >
                <svg aria-hidden="true" viewBox="0 0 24 24">
                  <path
                    d={paths[a]}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.7"
                    strokeLinejoin="round"
                  />
                </svg>
                {labels[a]}
              </a>
            ))}
        </nav>
        <a className="account" href="/admin">
          Account &amp; security ↗
        </a>
      </aside>
      <main>
        <div className="topline">
          <div>
            <a href="/admin">Staff</a> / <a href={link(area)}>{labels[area]}</a>
            {id ? " / Details" : ""}
          </div>
          <span>
            {user} · {text(role)}
          </span>
        </div>
        <div className="work">
          <div className="titlebar">
            <div>
              <span className="kicker">Cleanbury operations</span>
              <h1>
                {area === "notifications" && id
                  ? "Delivery details"
                  : view?.title || labels[area]}
              </h1>
              {view?.subtitle && <p>{view.subtitle}</p>}
              {f.status && !profile && status(f.status)}
              {finance &&
                role === "OWNER" &&
                area === "jobs" &&
                id &&
                f.status === "COMPLETED" && <JobBill key={id} job={id} />}
              {area === "jobs" &&
                id &&
                ["OPEN", "IN_PROGRESS"].includes(f.status) && (
                  <a
                    className="primary"
                    href={"/admin/crm/dispatch?filter=" + id}
                  >
                    Schedule visit
                  </a>
                )}
            </div>
            {!id &&
              area !== "catalog" &&
              area !== "notifications" &&
              (dashboard ? (
                <a className="primary" href={link("leads")}>
                  Open lead inbox →
                </a>
              ) : area === "jobs" && booking ? (
                <a className="primary" href="/admin/crm/dispatch?new=yes">
                  + Book Job
                </a>
              ) : (
                <button onClick={() => setMode("create")}>
                  + New {singular[area]}
                </button>
              ))}
            {id &&
              ["customers", "properties"].includes(area) &&
              f.status === "ACTIVE" && (
                <button onClick={() => setMode("edit")}>
                  Edit {singular[area]}
                </button>
              )}
          </div>
          {error && (
            <p role="alert">
              {error}{" "}
              <button
                className="plain"
                onClick={() => {
                  setError("");
                  reload((v) => v + 1);
                }}
              >
                Retry
              </button>
            </p>
          )}
          {success && <p role="status">{success}</p>}
          {!view && !error && <p role="status">Loading workspace…</p>}
          {view && (
            <>
              {profile && view.summaries?.length && (
                <Profile
                  view={view}
                  role={role}
                  booking={booking}
                  onNote={() => addNote((v) => v + 1)}
                  property={() => setMode("property")}
                />
              )}
              {dashboard && <ReminderPanel />}
              {id &&
                ["jobs", "leads", "customers", "properties"].includes(area) && (
                  <ReminderPanel {...{ [singular[area]]: id }} />
                )}
              {!restricted &&
                id &&
                ["jobs", "leads", "customers", "properties"].includes(area) && (
                  <Pins
                    notes
                    compose={compose}
                    onSaved={profile ? () => reload((v) => v + 1) : undefined}
                    profile={profile ? view : undefined}
                    {...{ [singular[area]]: id }}
                  />
                )}
              {modern && area === "jobs" && id && (
                <Closeout id={id} restricted={restricted} />
              )}
              {dashboard && (
                <>
                  <div className="metrics">
                    {view.schedule?.map(([k, v]) => (
                      <a key={k} href="/admin/crm/dispatch">
                        <span>{k}</span>
                        <strong>{v}</strong>
                      </a>
                    ))}
                    {view.metrics?.map((m) => (
                      <a key={m.label} href={link(m.area, "", m.filter)}>
                        <span>{m.label}</span>
                        <strong>{m.count}</strong>
                      </a>
                    ))}
                  </div>
                  <Card title="Recent leads">{table}</Card>
                  {history}
                </>
              )}
              {!dashboard && !id && (
                <section className="sheet">
                  {area !== "catalog" && (
                    <form
                      className="filters"
                      method="post"
                      onSubmit={(e) => {
                        e.preventDefault();
                        const data = new FormData(e.currentTarget);
                        change({
                          q: String(data.get("q")),
                          filter: String(data.get("filter")),
                          page: "1",
                        });
                      }}
                    >
                      <label>
                        Search
                        <input
                          type="search"
                          placeholder={"Search " + area}
                          name="q"
                          maxLength={100}
                          defaultValue={query.q}
                        />
                      </label>
                      <label>
                        Filter
                        <select name="filter" defaultValue={query.filter}>
                          <option value="">All {area}</option>
                          {area === "customers" && !restricted && (
                            <>
                              <option value="NEW">
                                No completed service yet
                              </option>
                              <option value="UPCOMING_VISITS">
                                Upcoming visits
                              </option>
                              {allowed(role, "jobs") && (
                                <option value="OPEN_JOBS">Open jobs</option>
                              )}
                              {finance && role === "OWNER" && (
                                <option value="BALANCE_DUE">
                                  Outstanding balances
                                </option>
                              )}
                              <option value="FOLLOW_UP">
                                Follow-up required
                              </option>
                            </>
                          )}
                          {filters[area]?.map((s) => (
                            <option key={s} value={s}>
                              {s === "FOLLOW_UP"
                                ? "Awaiting follow-up"
                                : area === "properties"
                                  ? s
                                  : readable(s)}
                            </option>
                          ))}
                        </select>
                      </label>
                      <button>Apply</button>
                      <a href={link(area)}>Reset</a>
                    </form>
                  )}
                  {view.summaries?.length ? (
                    <Cards view={view} role={role} />
                  ) : (
                    table
                  )}
                  {view.total !== undefined && (
                    <div className="pages">
                      <span>
                        {view.total} records · Page {page}
                      </span>
                      <button
                        className="plain"
                        disabled={page <= 1}
                        onClick={() =>
                          change({ ...query, page: String(page - 1) })
                        }
                      >
                        Previous
                      </button>
                      <button
                        className="plain"
                        disabled={page * pageSize >= view.total}
                        onClick={() =>
                          change({ ...query, page: String(page + 1) })
                        }
                      >
                        Next
                      </button>
                    </div>
                  )}
                </section>
              )}
              {id && (
                <div className={profile ? "cb-linked" : "detail-layout"}>
                  {finance &&
                    !profile &&
                    access(role) &&
                    ["jobs", "customers"].includes(area) && (
                      <div style={{ gridColumn: "1 / -1", minWidth: 0 }}>
                        <Ledger
                          key={id}
                          initial={
                            role === "OWNER" &&
                            area === "jobs" &&
                            f.status === "COMPLETED"
                              ? "Invoices"
                              : ""
                          }
                          compact
                          role={role}
                          job={area === "jobs" ? id : ""}
                          customer={area === "customers" ? id : ""}
                        />
                      </div>
                    )}
                  <div>
                    {area === "leads" && (
                      <Card title="Working details">
                        <p>{[f.phone, f.email].filter(Boolean).join(" · ")}</p>
                        <p>
                          {[f.street, f.unit, f.city, f.state, f.zip]
                            .filter(Boolean)
                            .join(", ")}
                        </p>
                        <p>
                          {f.addressState} · Confirm the property before
                          dispatch.
                        </p>
                        {["NEW", "CONTACTED", "QUALIFIED"].includes(
                          f.status,
                        ) && (
                          <button onClick={() => setMode("edit")}>
                            Edit Lead
                          </button>
                        )}
                      </Card>
                    )}
                    {area === "properties" &&
                      f.status === "ACTIVE" &&
                      f.addressState !== "Address confirmed" && (
                        <Card title={f.addressState}>
                          {f.addressState === "Address provided" ? (
                            <button
                              onClick={() =>
                                act(
                                  "confirmSite",
                                  {
                                    customerId: f.customerId,
                                    version: f.version,
                                  },
                                  "Confirm the complete service address, including unit and manually verified ZIP, with the customer?",
                                )
                              }
                            >
                              Confirm Service Address
                            </button>
                          ) : (
                            <button onClick={() => setMode("edit")}>
                              Complete Address
                            </button>
                          )}
                        </Card>
                      )}
                    {!profile && (
                      <Card
                        title={
                          area === "leads"
                            ? "Original submission"
                            : "Record details"
                        }
                      >
                        <dl>
                          {view.facts
                            ?.filter(
                              ([k]) =>
                                area !== "notifications" ||
                                k !== "Notification",
                            )
                            .map(([k, v]) => (
                              <div key={k}>
                                <dt>{k}</dt>
                                <dd>
                                  {k === "Notification" ||
                                  k === "Failure category"
                                    ? readable(v)
                                    : k === "Event" &&
                                        v.startsWith("lead.created")
                                      ? "New website lead"
                                      : v || "Not provided"}
                                </dd>
                              </div>
                            ))}
                        </dl>
                        {view.prices && (
                          <>
                            <h3>Service snapshots</h3>
                            {view.prices.map((p) => (
                              <p key={p.name}>
                                {p.name} · {p.price}
                                <small>Revision {p.version} · USD</small>
                              </p>
                            ))}
                            <small>
                              Original catalog prices. See the job agreement for
                              pricing.
                            </small>
                          </>
                        )}
                      </Card>
                    )}
                    {profile ? (
                      <Related
                        view={view}
                        booking={booking && f.status === "ACTIVE"}
                      />
                    ) : (
                      <Card title="Related records">
                        {view.related?.length ? (
                          view.related.map((r) =>
                            area === "properties" && !restricted ? (
                              <RecordLink
                                key={r.id}
                                record={r}
                                booking={booking && f.status === "ACTIVE"}
                              />
                            ) : (
                              <a
                                key={r.id}
                                className="related"
                                href={link(r.area, r.id)}
                              >
                                {singular[r.area]} · {r.label} ↗
                              </a>
                            ),
                          )
                        ) : (
                          <p>No linked records.</p>
                        )}
                      </Card>
                    )}
                    {area === "notifications" && f.retry === "yes" && (
                      <Card title="Delivery recovery">
                        <p>
                          Check the private channel and correct the failure
                          first. A retry may send a duplicate.
                        </p>
                        <button
                          disabled={busy}
                          onClick={() =>
                            void act(
                              "retry",
                              { expected: f.attempts },
                              "Confirm that another delivery is appropriate. A duplicate may result.",
                            )
                          }
                        >
                          Retry delivery
                        </button>
                      </Card>
                    )}
                    {restricted &&
                      area !== "notifications" &&
                      f.status !== "ARCHIVED" && (
                        <Card title="Operational notes">
                          <form
                            method="post"
                            onSubmit={(e) => {
                              e.preventDefault();
                              void act("note", {
                                body: String(
                                  new FormData(e.currentTarget).get("body"),
                                ),
                              });
                            }}
                          >
                            <label>
                              Add a note
                              <textarea name="body" required maxLength={2000} />
                            </label>
                            <button disabled={busy}>Save note</button>
                          </form>
                        </Card>
                      )}
                  </div>
                  <div>
                    {!(modern && area === "jobs") &&
                      (transitions[f.status]?.length > 0 ||
                        (area === "leads" &&
                          f.status === "CONVERTED" &&
                          canJob &&
                          !view.related?.some((r) => r.area === "jobs"))) && (
                        <Card title="Next steps">
                          <div className="buttons">
                            {transitions[f.status]?.map((next) => (
                              <button
                                className={
                                  next === "LOST" || next === "CANCELLED"
                                    ? "plain"
                                    : ""
                                }
                                key={next}
                                disabled={busy}
                                onClick={() =>
                                  act(
                                    "status",
                                    { status: next },
                                    "Change status to " + text(next) + "?",
                                  )
                                }
                              >
                                Mark {text(next)}
                              </button>
                            ))}
                            {area === "leads" && f.status === "QUALIFIED" && (
                              <button onClick={() => setMode("convert")}>
                                Convert lead
                              </button>
                            )}
                            {area === "leads" &&
                              f.status === "CONVERTED" &&
                              canJob && (
                                <button
                                  disabled={busy}
                                  onClick={() =>
                                    act(
                                      "createJob",
                                      {},
                                      "Create a job for the original service at the current catalog price?",
                                    )
                                  }
                                >
                                  Create linked job
                                </button>
                              )}
                          </div>
                        </Card>
                      )}
                    {area === "leads" &&
                      ["NEW", "CONTACTED", "QUALIFIED"].includes(f.status) && (
                        <Card title="Follow-up">
                          <form
                            method="post"
                            onSubmit={(e) => {
                              e.preventDefault();
                              void act(
                                "assign",
                                Object.fromEntries(
                                  new FormData(e.currentTarget),
                                ) as Data,
                              );
                            }}
                          >
                            <Select
                              label="Assigned to"
                              name="assigneeId"
                              empty="Unassigned"
                              items={view.team}
                              value={f.assigneeId}
                              required={false}
                            />
                            <label>
                              Follow-up date
                              <input
                                type="date"
                                name="followUp"
                                defaultValue={f.followUp}
                              />
                            </label>
                            <button disabled={busy}>Update follow-up</button>
                          </form>
                        </Card>
                      )}
                    {!profile && history}
                    {profile &&
                      f.status === "ARCHIVED" &&
                      ["OWNER", "ADMINISTRATOR"].includes(role) && (
                        <button
                          disabled={busy}
                          onClick={() =>
                            act(
                              "restore",
                              { version: f.version },
                              "Restore this customer for new work?",
                            )
                          }
                        >
                          Restore customer
                        </button>
                      )}
                    {area === "customers" &&
                      f.status === "ACTIVE" &&
                      ["OWNER", "ADMINISTRATOR"].includes(role) && (
                        <button
                          disabled={busy}
                          className="plain"
                          onClick={() =>
                            act(
                              "archive",
                              {},
                              "Archive this customer? History will be retained.",
                            )
                          }
                        >
                          Archive customer
                        </button>
                      )}
                  </div>
                </div>
              )}
            </>
          )}
          {mode === "property" && profile && (
            <Editor
              area="properties"
              id=""
              mode="create"
              view={{ title: "Property", fields: { customerId: id } }}
              close={() => setMode("")}
              done={() => saved(id)}
            />
          )}
          {mode && mode !== "property" && view && (
            <Editor
              area={area}
              id={id}
              mode={mode}
              view={view}
              close={() => setMode("")}
              done={saved}
            />
          )}
        </div>
      </main>
    </div>
  );
}
