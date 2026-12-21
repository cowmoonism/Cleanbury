"use client";
import { useState, useEffect, useRef, type FormEvent } from "react";
import { BrandImage } from "../brand/image.tsx";
import {
  access,
  usd,
  refundable,
  methods,
  discounts,
  critical,
  type Scope,
  type Report,
  type DocumentView,
} from "./finance.ts";
import { type Data, priceText } from "./shared.ts";
import { local, add, today, period } from "./time.ts";
import { Composer } from "./finance-compose.tsx";
import { ShareDocument } from "./share-document.tsx";
import { ItemCatalog } from "./item-catalog.tsx";
import { dollars } from "./finance-lines.ts";
import "./finance.css";

const home = "/admin/finance";
async function request(action: string, data: Data) {
  const r = await fetch("/api/crm", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ area: "finance", action, ...data }),
  });
  if (!r.ok)
    throw Error((await r.json()).error || "Refresh this record and try again.");
  return r;
}
async function api(action: string, data: Data) {
  return (await request(action, data)).json();
}
const options = (b: Data) => api("options", b);
const link = (id: string) => home + "?item=" + id;
const pick = (form: HTMLFormElement) =>
  Object.fromEntries(new FormData(form)) as Data;
const tabs = [
  "Estimates",
  "Invoices",
  "Payments",
  "Receivables",
  "Receipts",
  "Overview",
];
const filters = [
  [
    "DRAFT",
    "PENDING",
    "APPROVED",
    "SENT",
    "ACCEPTED",
    "DECLINED",
    "EXPIRED",
    "CANCELLED",
    "CONVERTED",
  ],
  [
    "DRAFT",
    "ISSUED",
    "UNPAID",
    "PARTIALLY PAID",
    "PAID",
    "OVERDUE",
    "PARTIALLY REFUNDED",
    "REFUNDED",
    "VOID",
  ],
  ["PAYMENT", "REFUND", "REVERSAL"],
  ["ISSUED", "PARTIALLY PAID", "OVERDUE"],
  ["PAYMENT"],
  [
    "DRAFT",
    "ISSUED",
    "UNPAID",
    "PARTIALLY PAID",
    "PAID",
    "OVERDUE",
    "PARTIALLY REFUNDED",
    "REFUNDED",
    "VOID",
  ],
];
const title = (s: string) => s[0] + s.slice(1).toLowerCase();
function dates(b: Data) {
  return (
    <>
      <label>
        From
        <input type="date" name="from" defaultValue={b.from} />
      </label>
      <label>
        Through
        <input type="date" name="to" defaultValue={b.to} />
      </label>
    </>
  );
}

export function JobBill({ job }: { job: string }) {
  const [result, show] = useState<{ id?: string; label: string }>();
  useEffect(() => {
    let active = true;
    api("list", { job, tab: "Invoices" })
      .then((report: Report) => {
        const bill =
          report.rows.find((r) => r.status !== "VOID") ?? report.rows[0];
        if (active)
          show(
            bill
              ? {
                  id: bill.id,
                  label:
                    bill.number +
                    " · " +
                    title(bill.status) +
                    (bill.balance === null
                      ? ""
                      : " · Balance " + usd(bill.balance)),
                }
              : report.jobAction?.accepted
                ? {
                    label: "Review accepted estimate",
                    id: report.jobAction.accepted,
                  }
                : report.jobAction?.estimate
                  ? { label: "Start with an estimate below", id: "" }
                  : { label: "Create invoice" },
          );
      })
      .catch(() => {
        if (active) show({ label: "Refresh to check invoice history", id: "" });
      });
    return () => {
      active = false;
    };
  }, [job]);
  if (!result || result.id === "")
    return <p>{result?.label || "Checking invoices…"}</p>;
  return (
    <a
      className="primary"
      href={result.id ? link(result.id) : home + "?job=" + job + "&new=invoice"}
    >
      {result.label}
    </a>
  );
}

export function Ledger({
  role,
  job = "",
  customer = "",
  compact = false,
  initial = "",
}: {
  role: string;
  job?: string;
  customer?: string;
  compact?: boolean;
  initial?: string;
}) {
  const [b, set] = useState<Data>({
    tab:
      tabs.includes(initial) && role !== "MANAGER"
        ? initial
        : role === "OWNER" && !compact
          ? "Overview"
          : tabs[0],
    page: "1",
  });
  const [report, show] = useState<Report>(),
    [error, warn] = useState("");
  useEffect(() => {
    let active = true;
    api("list", { ...b, job, customer })
      .then((r) => {
        if (active) {
          show(r);
          warn("");
        }
      })
      .catch((e) => {
        if (active) warn(e.message);
      });
    return () => {
      active = false;
    };
  }, [b, job, customer]);
  const change = (next: Data) => {
    show(undefined);
    set({ ...b, page: "1", ...next });
  };
  if (!access(role)) return null;
  function range(which: string) {
    const now = report?.today || today();
    const prev = which === "Last month";
    const result = period(
      prev ? add(now.slice(0, 8) + "01", -1) : now,
      which === "Today" ? "day" : which === "This week" ? "week" : "month",
    );
    change(
      which === "All dates"
        ? { from: "", to: "" }
        : { from: result.start, to: add(result.end, -1) },
    );
  }
  return (
    <div className={"fin " + (compact ? "compact" : "")}>
      {compact && <h2>Financial history</h2>}
      {job && report?.jobAction?.estimate && (
        <a className="button" href={home + "?job=" + job}>
          New estimate
        </a>
      )}
      {!compact && (
        <div className="tools">
          {["Today", "This week", "This month", "Last month", "All dates"].map(
            (t) => (
              <button
                type="button"
                className="quiet"
                key={t}
                onClick={() => range(t)}
              >
                {t}
              </button>
            ),
          )}
        </div>
      )}
      {role !== "MANAGER" && report && (
        <>
          <div className="tiles">
            {Object.entries(report.metrics).map(([k, v]) => (
              <div key={k}>
                <span>{k}</span>
                <strong>{usd(v)}</strong>
              </div>
            ))}
          </div>
          {!compact && (
            <p className="hint">
              USD · Invoices by issue date, payments by transaction date.
              Balances reflect current activity. All dates Eastern. Search,
              status, method and amount filter records only.
            </p>
          )}
          {report.partial !== undefined && (
            <details className="paper">
              <summary>
                {report.partial} partially paid invoices · View breakdown
              </summary>
              <div className="grid">
                {[
                  {
                    label: "Top services before discounts",
                    data: report.services,
                  },
                  { label: "Gross payments by method", data: report.byMethod },
                ].map((group) => (
                  <div key={group.label}>
                    <h3>{group.label}</h3>
                    {group.data?.map((row) => (
                      <div className="bar" key={row.name}>
                        <span>{row.name}</span>
                        <b>{usd(row.amount)}</b>
                      </div>
                    ))}
                    {!group.data?.length && <p>No activity for this period.</p>}
                  </div>
                ))}
              </div>
            </details>
          )}
        </>
      )}
      <div className="paper">
        <div className="switch">
          {(role === "OWNER"
            ? ["Overview", ...tabs.slice(0, -1)]
            : tabs.slice(0, 4)
          )
            .filter((t) => role !== "MANAGER" || t === "Estimates")
            .map((tab) => (
              <button
                key={tab}
                aria-pressed={b.tab === tab}
                onClick={() => change({ tab, filter: "" })}
              >
                {tab === "Receivables" ? "Outstanding" : tab}
              </button>
            ))}
          {role === "OWNER" && !compact && (
            <>
              <a className="button quiet" href={home + "?tab=catalog"}>
                Item catalog
              </a>
              <a className="button quiet" href={home + "?tab=settings"}>
                Settings
              </a>
            </>
          )}
        </div>
        <form
          key={[b.from, b.to, b.tab].join("-")}
          className="filters"
          onSubmit={(e) => {
            e.preventDefault();
            change(pick(e.currentTarget));
          }}
        >
          <label>
            Search
            <input
              name="q"
              defaultValue={b.q}
              type="search"
              placeholder="Customer, job, address or number"
            />
          </label>
          <label>
            Status
            <select key={b.tab} name="filter" defaultValue={b.filter}>
              <option value="">All statuses</option>
              {filters[tabs.indexOf(b.tab)].map((f) => (
                <option key={f}>{f}</option>
              ))}
            </select>
          </label>
          {!compact && dates(b)}
          {!compact && role === "OWNER" && (
            <>
              <label>
                Method
                <select name="method" defaultValue={b.method}>
                  <option value="">All methods</option>
                  {methods.map((m) => (
                    <option key={m}>{m}</option>
                  ))}
                </select>
              </label>
              <label>
                Minimum (USD)
                <input inputMode="decimal" name="min" defaultValue={b.min} />
              </label>
              <label>
                Maximum (USD)
                <input inputMode="decimal" name="max" defaultValue={b.max} />
              </label>
            </>
          )}
          <label>
            Sort
            <select name="sort" defaultValue={b.sort}>
              <option>Latest</option>
              <option>Oldest</option>
              <option>Amount</option>
            </select>
          </label>
          <button>Apply</button>
        </form>
        {error ? (
          <p role="alert">{error}</p>
        ) : !report ? (
          <p role="status">Loading records…</p>
        ) : (
          <>
            <div className="record labels">
              <span>Number</span>
              <span>Customer / job</span>
              <span>Date</span>
              <span>Status</span>
              <span>Amount</span>
              <span>Balance</span>
            </div>
            {report.rows.map((r) => (
              <a
                href={
                  link(r.id) +
                  (/^(RCT|ADJ)-/.test(r.number) ? "#" + r.number : "")
                }
                className="record"
                key={r.number}
              >
                <strong>{r.number}</strong>
                <span>
                  {r.name}
                  <small>{[r.job, r.method].filter(Boolean).join(" · ")}</small>
                  <small>{r.address}</small>
                </span>
                <span>{r.day}</span>
                <span>
                  <em data-state={r.status}>{title(r.status)}</em>
                  {r.paymentState && r.paymentState !== r.status && (
                    <small>{title(r.paymentState)}</small>
                  )}
                </span>
                <b>{usd(r.amount)}</b>
                <span>{r.balance === null ? "—" : usd(r.balance)}</span>
              </a>
            ))}
            {!report.rows.length && (
              <p className="empty">
                No matching {b.tab.toLowerCase()}.{" "}
                {b.tab === "Estimates" && role !== "ACCOUNTANT" && (
                  <>
                    Start from a <a href="/admin/crm/jobs">job record</a>.
                  </>
                )}
              </p>
            )}
            <div className="bar">
              <button
                disabled={b.page === "1"}
                onClick={() => change({ page: String(+b.page - 1) })}
              >
                Previous
              </button>
              <span>Page {b.page}</span>
              <button
                disabled={!report.more}
                onClick={() => change({ page: String(+b.page + 1) })}
              >
                Next
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
const actions: Data = {
  invoice: "New invoice",
  estimate: "New estimate",
  sale: "Quick sale",
  editLines: "Edit items",
  compose: "Save draft",
  duplicate: "Duplicate as new draft",
  issuePay: "Issue invoice & record payment",
  create: "Create estimate",
  revise: "Save revision",
  amend: "Edit billing details",
  submit: "Submit for approval",
  approve: "Approve pricing",
  reopen: "Return to draft",
  sent: "Record external delivery",
  accept: "Record acceptance",
  decline: "Record refusal",
  cancel: "Cancel estimate",
  convert: "Create invoice",
  issue: "Issue invoice",
  void: "Void invoice",
  correct: "Create correction",
  pay: "Record payment",
  refund: "Record refund",
  reverse: "Reverse payment",
  tax: "Set test tax rule",
};
function Editor({
  action,
  d,
  job,
  close,
}: {
  action: string;
  d?: DocumentView;
  job: string;
  close: () => void;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  const [amount, setAmount] = useState(
    d && ["pay", "issuePay"].includes(action) ? dollars(d.total - d.paid) : "",
  );
  const [method, setMethod] = useState(methods[0]);
  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
    heading.current?.scrollIntoView({ block: "start" });
  }, [action]);
  const [opts, load] = useState<Scope>(),
    [error, warn] = useState(""),
    [busy, wait] = useState(false);
  const [key] = useState(() => crypto.randomUUID()),
    s = d?.snapshot;
  const quote = ["create", "revise"].includes(action),
    invoice = ["convert", "correct", "amend"].includes(action),
    money = ["pay", "issuePay", "refund", "reverse"].includes(action);
  const [lines, update] = useState(
    s?.lines.map((l) => ({
      code: l.code,
      qty: String(l.qty),
      price: l.unit === l.cents ? "" : usd(l.unit).replace(/[$,]/g, ""),
      description: l.description,
      recommendation: l.recommendation,
    })) ?? [],
  );
  useEffect(() => {
    if (quote)
      api("options", { job })
        .then(load)
        .catch((e) => warn(e.message));
  }, [job, quote]);
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget,
      data = pick(form);
    const secret = form.querySelector<HTMLInputElement>("[name=password]");
    if (secret) secret.value = "";
    wait(true);
    try {
      const result = await api(action, {
        ...data,
        requestKey: key,
        ...(d ? { id: d.id, version: String(d.version) } : {}),
        ...(quote ? { lines: JSON.stringify(lines) } : {}),
        ...(action === "create" ? { job } : {}),
      });
      location.assign(action === "tax" ? home : link(result.id));
    } catch (e) {
      warn((e as Error).message);
      wait(false);
    }
  }
  return (
    <form
      className="paper"
      onSubmit={save}
      onChange={(e) => {
        if (
          e.target instanceof HTMLInputElement ||
          e.target instanceof HTMLSelectElement
        ) {
          if (["method", "amount", "day", "original"].includes(e.target.name)) {
            const box =
              e.currentTarget.querySelector<HTMLInputElement>(
                '[name="confirm"]',
              );
            if (box) box.checked = false;
          }
        }
      }}
    >
      <h2 tabIndex={-1} style={{ scrollMarginTop: 80 }} ref={heading}>
        {actions[action]}
      </h2>
      {quote && opts && (
        <>
          <b>
            {opts.reference} · {opts.region}
          </b>
          {lines.map((l, i) => {
            const set = (patch: Partial<typeof l>) =>
              update(lines.map((x, n) => (n === i ? { ...x, ...patch } : x)));
            return (
              <fieldset key={i}>
                <legend>Service {i + 1}</legend>
                <div className="grid">
                  <label>
                    Source
                    <select
                      value={l.recommendation}
                      onChange={(e) =>
                        set({
                          recommendation: e.target.value,
                          code: "",
                          price: "",
                        })
                      }
                    >
                      <option value="">Original job</option>
                      {opts.suggestions.map((o, i) => (
                        <option key={o.key} value={o.key}>
                          Reviewed #{i + 1} · {o.service}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Service & price
                    <select
                      value={l.code}
                      required
                      onChange={(e) => set({ code: e.target.value, price: "" })}
                    >
                      <option value="">Choose service</option>
                      {opts.offers
                        .filter(
                          (o) =>
                            opts.codes.includes(o.code) === !l.recommendation,
                        )
                        .map((o) => (
                          <option key={o.code} value={o.code}>
                            {o.name} · {priceText(o.kind, o.cents)}
                          </option>
                        ))}
                    </select>
                  </label>
                  <label>
                    Quantity
                    <input
                      required
                      type="number"
                      min="1"
                      max="999"
                      value={l.qty}
                      onChange={(e) => set({ qty: e.target.value })}
                    />
                  </label>
                  <label>
                    Individual unit price (USD)
                    <input
                      inputMode="decimal"
                      placeholder="Use catalog"
                      disabled={l.code === "fresh-home"}
                      value={l.price}
                      onChange={(e) => set({ price: e.target.value })}
                    />
                  </label>
                </div>
                <label>
                  Description
                  <textarea
                    value={l.description}
                    maxLength={1000}
                    onChange={(e) => set({ description: e.target.value })}
                  />
                </label>
                <button
                  type="button"
                  className="quiet"
                  onClick={() => update(lines.filter((_, n) => i !== n))}
                >
                  Remove service
                </button>
              </fieldset>
            );
          })}
          <button
            type="button"
            disabled={lines.length >= 12}
            onClick={() =>
              update([
                ...lines,
                {
                  qty: "1",
                  price: "",
                  code: "",
                  description: "",
                  recommendation: "",
                },
              ])
            }
          >
            + Add service
          </button>
          <div className="grid">
            <label>
              Eligible discount
              <select name="policy" defaultValue={s?.policy}>
                <option value="">None</option>
                {discounts.map((v) => (
                  <option key={v} value={v}>
                    {v} · 10%
                  </option>
                ))}
              </select>
            </label>
            <label>
              Tax rule
              <select name="rule" defaultValue={s?.rule}>
                <option value="">Unconfigured · internal only</option>
                {opts.rules.map((r) => (
                  <option value={r.id} key={r.id}>
                    Test · {r.bps} basis points
                  </option>
                ))}
              </select>
            </label>
            <label>
              Fees (USD)
              <input
                inputMode="decimal"
                name="fees"
                defaultValue={s?.fees ? usd(s.fees).replace(/[$,]/g, "") : ""}
              />
            </label>
            <label>
              Fee description
              <input name="feeNote" defaultValue={s?.feeNote} />
            </label>
          </div>
        </>
      )}
      {(quote || invoice) && (
        <>
          <label>
            {quote ? "Valid through" : "Due date"}
            <input
              name="due"
              type="date"
              required
              defaultValue={quote || action === "amend" ? d?.due : ""}
            />
          </label>
          <label>
            Billing address
            <input
              name="billing"
              defaultValue={s?.billing}
              placeholder="Same as service address"
            />
          </label>
          <label>
            {quote ? "Service" : "Payment"} terms
            <textarea
              name="terms"
              required
              maxLength={1800}
              defaultValue={quote || action === "amend" ? s?.terms : ""}
            />
          </label>
          <label>
            Document notes
            <textarea
              name="notes"
              defaultValue={quote || action === "amend" ? s?.notes : ""}
              maxLength={1200}
            />
          </label>
        </>
      )}
      {money && (
        <>
          <div className="grid">
            {action === "pay" || action === "issuePay" ? (
              <label>
                Method
                <select
                  name="method"
                  onChange={(e) => setMethod(e.target.value)}
                >
                  {methods.map((m) => (
                    <option key={m}>{m}</option>
                  ))}
                </select>
              </label>
            ) : (
              <label>
                Original payment
                <select required name="original">
                  {d?.payments
                    .filter(
                      (p) =>
                        p.kind === "PAYMENT" && refundable(d.payments, p) > 0,
                    )
                    .map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.number} · {usd(refundable(d.payments, p))} remaining
                      </option>
                    ))}
                </select>
              </label>
            )}
            <label>
              Amount (USD)
              <input
                inputMode="decimal"
                name="amount"
                onChange={(e) => setAmount(e.target.value)}
                defaultValue={
                  d && ["pay", "issuePay"].includes(action)
                    ? dollars(d.total - d.paid)
                    : ""
                }
                required
              />
            </label>
            <label>
              Transaction date
              <input type="date" name="day" defaultValue={today()} required />
            </label>
            <label>
              Unique reference (optional)
              <input name="reference" placeholder="TEST-ABC" maxLength={40} />
            </label>
          </div>
          <label>
            Internal note
            <input name="note" />
          </label>
        </>
      )}
      {action === "tax" && (
        <>
          <label>
            Test region
            <select name="region">
              <option>CT</option>
              <option>MA</option>
              <option>RI</option>
            </select>
          </label>
          <label>
            Test basis points
            <input required name="bps" type="number" min="0" max="10000" />
          </label>
        </>
      )}
      {d && (
        <p>
          <b>
            {d.number} · {s?.name} · {usd(d.total)}
          </b>{" "}
          {d.kind === "INVOICE" && " · Balance " + usd(d.total - d.paid)}
        </p>
      )}
      <p>
        Synthetic records only. Never enter card, bank or customer credentials.
      </p>
      <label>
        Reason or evidence
        <input name="reason" required maxLength={500} />
      </label>
      {critical.includes(action) && (
        <>
          <label>
            Current staff password
            <input
              name="password"
              type="password"
              autoComplete="current-password"
              required
            />
          </label>
          {money && (
            <p aria-live="polite">
              <strong>
                {actions[action]} · ${amount || "—"}{" "}
                {["pay", "issuePay"].includes(action) ? method : ""} ·{" "}
                {d?.number}
              </strong>
            </p>
          )}
          <label className="confirm">
            <input type="checkbox" name="confirm" value="yes" required />I
            confirm this internal record. No message or funds will be sent.
          </label>
        </>
      )}
      {error && <p role="alert">{error}</p>}
      <div className="bar">
        <button disabled={busy || (quote && !lines.length)}>
          {actions[action]}
        </button>
        <button type="button" className="quiet" onClick={close}>
          Back
        </button>
      </div>
    </form>
  );
}
function Simulate({
  d,
  payment = "",
  number = d.number,
}: {
  d: DocumentView;
  payment?: string;
  number?: string;
}) {
  const [key] = useState(() => crypto.randomUUID()),
    [error, warn] = useState(""),
    [busy, set] = useState(false);
  const previous = d.deliveries.filter(
    (x) => x.version === d.version && x.document === number,
  ).length;
  async function send() {
    if (busy) return;
    set(true);
    try {
      await api(previous ? "resend" : "mock", {
        requestKey: key,
        reason: "Owner tested delivery",
        previous: String(previous),
        version: String(d.version),
        id: d.id,
        payment,
      });
      location.reload();
    } catch (e) {
      warn((e as Error).message);
      set(false);
    }
  }
  return (
    <div>
      <button type="button" className="quiet" disabled={busy} onClick={send}>
        {previous ? "Repeat mock delivery" : "Simulate email"}
      </button>
      <small>
        {previous ? previous + " simulation(s) recorded. " : ""}No email leaves
        the CRM.
      </small>
      {error && <p role="alert">{error}</p>}
    </div>
  );
}

function CustomerView({ d }: { d: DocumentView }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const s = d.snapshot;
  return (
    <>
      <button
        type="button"
        className="quiet"
        onClick={() => dialog.current?.showModal()}
      >
        Customer view
      </button>
      <dialog ref={dialog} aria-label="Customer document">
        <div className="customer-document">
          <div className="bar">
            <strong>{s.company?.name || "Cleanbury"}</strong>
            <button
              type="button"
              className="quiet"
              onClick={() => dialog.current?.close()}
            >
              Close
            </button>
          </div>
          <p>
            Sample · {title(d.kind)} · {d.number} · {title(d.status)}
          </p>
          <h2>{s.name}</h2>
          <p>
            Billing · {s.billing}
            <br />
            Service · {s.address}
          </p>
          <p>
            {d.kind === "ESTIMATE" ? "Valid through" : "Due"} {d.due}
          </p>
          {s.lines.map((l, i) => (
            <div className="entry" key={i}>
              <div className="bar">
                <b>{l.name}</b>
                <b>{usd(l.amount)}</b>
              </div>
              {l.qty} × {usd(l.unit)}
              <p>{l.description}</p>
            </div>
          ))}
          <div className="bar">
            Subtotal <b>{usd(s.subtotal)}</b>
          </div>
          <div className="bar">
            Discount <b>{usd(s.discount)}</b>
          </div>
          {!!s.fees && (
            <div className="bar">
              {s.feeNote}
              <b>{usd(s.fees)}</b>
            </div>
          )}
          <div className="bar">
            Tax <b>{s.bps === null ? "Pending" : usd(s.tax)}</b>
          </div>
          <div className="sum">
            Total USD<strong>{usd(s.total)}</strong>
            {d.state === "ISSUED" && (
              <>
                Paid {usd(d.paid)} · Balance {usd(s.total - d.paid)}
              </>
            )}
          </div>
          <p>{s.terms}</p>
          <p>{s.notes}</p>
        </div>
      </dialog>
    </>
  );
}

function Document({
  d,
  role,
  edit,
}: {
  d: DocumentView;
  role: string;
  edit: (s: string) => void;
}) {
  const s = d.snapshot,
    owner = role === "OWNER",
    est = d.kind === "ESTIMATE",
    state = d.state;
  useEffect(() => {
    const target = d.payments.find((p) => "#" + p.number === location.hash);
    if (target) {
      const node = document.getElementById(target.number);
      node?.focus({ preventScroll: true });
      node?.scrollIntoView({ block: "start" });
    }
  }, [d]);
  const choices: string[] = [];
  if (est) {
    if (role !== "ACCOUNTANT") {
      if (state === "DRAFT") choices.push(d.ownerOnly ? "editLines" : "revise");
      if (["PENDING", "APPROVED", "SENT"].includes(state))
        choices.push("reopen");
      if (d.status !== "EXPIRED") {
        if (state === "DRAFT") choices.push("submit");
        if (
          state === "PENDING" &&
          (owner ||
            !(s.discount || s.fees || s.lines.some((l) => l.unit !== l.cents)))
        )
          choices.push("approve");
        if (state === "APPROVED") choices.push("sent");
        if (["APPROVED", "SENT"].includes(state))
          choices.push("accept", "decline");
      }
      if (["DRAFT", "PENDING", "APPROVED", "SENT"].includes(state))
        choices.push("cancel");
    }
    if (state === "ACCEPTED" && role !== "MANAGER") choices.push("convert");
  } else {
    if (state === "DRAFT") {
      if (!s.reviewRequired) {
        choices.push("issue");
        if (owner) choices.push("issuePay");
      }
      choices.push(
        d.ownerOnly && !d.jobId && !d.source ? "editLines" : "amend",
      );
    }
    if (state === "ISSUED") {
      if (d.total > d.paid) choices.push("pay");
      if (owner) choices.push(...(d.paid ? ["refund", "reverse"] : ["void"]));
    }
    if (owner) choices.push("duplicate");
    if (owner && state === "VOID" && !d.derived) choices.push("correct");
  }
  const file = async (payment = "") =>
    (await request("pdf", { id: d.id, payment })).blob();
  const refunds = d.payments
    .filter((p) => p.kind === "REFUND")
    .reduce((sum, p) => sum + p.amount, 0);
  const paymentStatus =
    d.paid === d.total ? "Paid" : d.paid ? "Partially paid" : "Unpaid";
  return (
    <>
      <div className="bar">
        <a href={home + "?tab=" + (est ? "Estimates" : "Invoices")}>
          ← All {est ? "estimates" : "invoices"}
        </a>
        <CustomerView d={d} />
        <ShareDocument number={d.number} file={() => file()} />
        {owner &&
          ["APPROVED", "SENT", "ACCEPTED", "ISSUED", "CONVERTED"].includes(
            state,
          ) && <Simulate d={d} />}
      </div>
      <div className="split">
        <div>
          <section className="paper">
            <div className="bar">
              <b>
                {d.number} · v{d.version}
              </b>
              <em data-state={d.status}>{title(d.status)}</em>
            </div>
            <h2>{s.name}</h2>
            <p>
              {s.contact}
              <br />
              Billing · {s.billing}
              <br />
              Service · {s.address}
            </p>
            <p>
              {d.issued
                ? "Issued " + d.issued
                : "Created " + local(new Date(d.created))}{" "}
              · {est ? "Valid through" : "Due"} {d.due}
            </p>
            <div className="tools">
              {role !== "ACCOUNTANT" ? (
                <>
                  <a href={"/admin/crm/customers/" + d.customerId}>
                    Customer profile
                  </a>
                  {d.jobId && (
                    <a href={"/admin/crm/jobs/" + d.jobId}>{s.job}</a>
                  )}
                  {d.propertyId && (
                    <a href={"/admin/crm/properties/" + d.propertyId}>
                      Property
                    </a>
                  )}
                </>
              ) : (
                s.job
              )}
              {[d.source, d.derived].map(
                (x) =>
                  x && (
                    <a key={x.id} href={link(x.id)}>
                      {x.number}
                    </a>
                  ),
              )}
            </div>
            {s.lines.map((l) => (
              <div className="entry" key={l.code}>
                <div className="bar">
                  <strong>{l.name}</strong>
                  <b>{usd(l.amount)}</b>
                </div>
                {l.qty} × {usd(l.unit)}
                {l.recommendation ? " · Reviewed change" : ""}
                {!!l.lineDiscount && (
                  <small>Discount {usd(l.lineDiscount)}</small>
                )}
                {!!l.lineTax && <small>Tax {usd(l.lineTax)}</small>}
                {l.description && (
                  <details>
                    <summary>Description</summary>
                    {l.description}
                  </details>
                )}
              </div>
            ))}
            <div className="entry">
              {[
                ["Subtotal", usd(s.subtotal)],
                ["Discount " + s.policy, usd(s.discount)],
                ["Fees " + s.feeNote, usd(s.fees)],
                [
                  s.bps === null
                    ? "Tax policy pending"
                    : "Test tax · " + s.bps + " bps",
                  usd(s.tax),
                ],
                ["Total USD", usd(s.total)],
              ].map(([k, v]) => (
                <div className="bar" key={k}>
                  <span>{k}</span>
                  <b>{v}</b>
                </div>
              ))}
            </div>
            <h3>Terms</h3>
            <p>{s.terms}</p>
            {s.notes && (
              <details>
                <summary>Notes</summary>
                {s.notes}
              </details>
            )}
          </section>
          {d.payments.length > 0 && (
            <section className="paper">
              <h2>Payment history</h2>
              {d.payments.map((p) => (
                <div className="entry" id={p.number} tabIndex={-1} key={p.id}>
                  <div className="bar">
                    <b>
                      {title(p.kind)} · {usd(p.amount)}
                    </b>
                    {p.day}
                  </div>
                  {p.method} · {p.reference} · {p.number}
                  <small>Recorded by {p.actor}</small>
                  {p.note}
                  {p.original ? (
                    <p>
                      Against{" "}
                      {d.payments.find((o) => o.id === p.original)?.number}
                    </p>
                  ) : (
                    <div className="tools">
                      <ShareDocument
                        number={p.number}
                        file={() => file(p.id)}
                      />
                      {owner && d.state === "ISSUED" && (
                        <Simulate d={d} payment={p.id} number={p.number} />
                      )}
                      {p.totalPaid != null && (
                        <span>
                          Balance at receipt · {usd(d.total - p.totalPaid)}
                        </span>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </section>
          )}
        </div>
        <div>
          <section className="paper">
            <div className="sum">
              {est || state === "DRAFT"
                ? "Document total"
                : "Outstanding balance"}
              <strong>{usd(state === "VOID" ? 0 : d.total - d.paid)}</strong>
              {!est && "Net payments " + usd(d.paid)}
            </div>
            {state === "ISSUED" && (
              <p>
                Issued · {paymentStatus}
                {d.status === "OVERDUE" ? " · Overdue" : ""}
                {!!refunds && (
                  <>
                    <br />
                    {d.paid ? "Partially refunded" : "Refunded"} ·{" "}
                    {usd(refunds)}
                  </>
                )}
              </p>
            )}
            {s.reviewRequired && (
              <p>
                Review copied items, prices, tax and discount eligibility. Save
                the new draft before issuing.
              </p>
            )}
            {choices.map((a) => (
              <button
                className={
                  ["void", "cancel", "reverse", "decline"].includes(a)
                    ? "quiet"
                    : ""
                }
                key={a}
                onClick={() => edit(a)}
              >
                {actions[a]}
              </button>
            ))}
            {state === "PENDING" && !choices.includes("approve") && (
              <p>Owner approval required.</p>
            )}
          </section>
          <section className="paper">
            {d.deliveries.length > 0 && (
              <>
                <h2>Mock delivery</h2>
                {d.deliveries.map((x) => (
                  <p key={[x.version, x.document, x.at, x.attempt].join("-")}>
                    {x.document} · v{x.version} · Test {x.attempt}
                    <small>{local(new Date(x.at))}</small>
                  </p>
                ))}
              </>
            )}
            <h2>History</h2>
            {d.entries.map((e) => (
              <details className="entry" key={e.version}>
                <summary>
                  v{e.version} · {actions[e.operation] || title(e.operation)}
                  <small>{local(new Date(e.at))}</small>
                </summary>
                {e.reason}
                <small>{e.actor}</small>
                <p>
                  {e.snapshot.state} · {usd(e.snapshot.snapshot.total)} ·{" "}
                  {e.snapshot.due}
                </p>
                {e.snapshot.snapshot.lines.map((l) => (
                  <p key={l.code}>
                    {l.name} · {l.qty} × {usd(l.unit)}
                  </p>
                ))}
                {e.snapshot.snapshot.terms}
              </details>
            ))}
          </section>
        </div>
      </div>
    </>
  );
}

export function Finance({
  role,
  job,
  item,
  tab,
  customer = "",
  newDocument = "",
  embedded = false,
}: {
  role: string;
  job: string;
  item: string;
  tab: string;
  customer?: string;
  newDocument?: string;
  embedded?: boolean;
}) {
  const [d, load] = useState<DocumentView>(),
    [error, warn] = useState(""),
    [action, edit] = useState(
      role === "OWNER" && ["invoice", "estimate", "sale"].includes(newDocument)
        ? newDocument
        : job
          ? "create"
          : role === "OWNER" && tab === "settings"
            ? "tax"
            : "",
    );
  const Main = embedded ? "div" : "main";
  const close = () =>
    job
      ? location.assign("/admin/crm/jobs/" + job)
      : !item
        ? location.assign(home + (customer ? "?customer=" + customer : ""))
        : edit("");
  const catalog = tab === "catalog" && role === "OWNER";
  useEffect(() => {
    if (item)
      api("detail", { id: item })
        .then(load)
        .catch((e) => warn(e.message));
  }, [item]);
  return (
    <div className="fin">
      {!embedded && (
        <div className="mast">
          <a href="/admin">
            <BrandImage />
          </a>
          <a href={home}>Finance</a>
          {role !== "ACCOUNTANT" && <a href="/admin/crm/dashboard">CRM</a>}
          <a href="/admin">My workspace</a>
        </div>
      )}
      <Main className="finance-page">
        <div className="bar">
          <div>
            <small>Internal review · {title(role)}</small>
            <h1>
              {d
                ? title(d.kind)
                : action
                  ? actions[action]
                  : catalog
                    ? "Item catalog"
                    : "Financial overview"}
            </h1>
          </div>
          {(catalog || action || item) && <a href={home}>All finances</a>}
          {!catalog && !action && !item && (
            <div className="tools">
              {role === "OWNER" && (
                <>
                  <a
                    className="button"
                    href={home + "?new=invoice&customer=" + customer}
                  >
                    + New invoice
                  </a>
                  <a
                    className="button quiet"
                    href={home + "?new=estimate&customer=" + customer}
                  >
                    + New estimate
                  </a>
                  <a
                    className="button quiet"
                    href={home + "?new=sale&customer=" + customer}
                  >
                    Quick sale
                  </a>
                  <a
                    className="button quiet"
                    href={home + "?tab=Receivables&customer=" + customer}
                  >
                    Record payment
                  </a>
                  <a
                    className="button quiet"
                    href={home + "?tab=catalog&new=item"}
                  >
                    + New catalog item
                  </a>
                </>
              )}
              {role === "MANAGER" && (
                <a className="button" href="/admin/crm/jobs">
                  Select a job to estimate →
                </a>
              )}
            </div>
          )}
        </div>
        {error ? (
          <p role="alert">{error}</p>
        ) : catalog ? (
          <ItemCatalog create={newDocument === "item"} />
        ) : ["invoice", "sale", "estimate", "editLines"].includes(action) ? (
          <Composer
            job={job}
            customer={customer}
            mode={action}
            doc={d}
            options={options}
            save={(b) => api(d ? "editLines" : "compose", b)}
            close={close}
          />
        ) : action ? (
          <Editor job={d?.jobId || job} action={action} d={d} close={close} />
        ) : item ? (
          d ? (
            <Document d={d} role={role} edit={edit} />
          ) : (
            <p role="status">Loading record…</p>
          )
        ) : (
          <Ledger role={role} customer={customer} initial={tab} />
        )}
      </Main>
    </div>
  );
}
