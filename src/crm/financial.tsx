"use client";
import { useState, useEffect, useRef, type FormEvent } from "react";
import { BrandImage } from "../brand/image.tsx";
import {
  access,
  type Payment,
  contactLabel,
  usd,
  refundable,
  receiptState,
  serviceLabel,
  lineDates,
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
import { QuickReceipt, receiptLink } from "./quick-receipt.tsx";
import { ShareDocument, PdfFailure } from "./share-document.tsx";
import { ItemCatalog } from "./item-catalog.tsx";
import { dollars } from "./finance-lines.ts";
import { money as cents } from "./operations.ts";
import { useUnsaved } from "./unsaved.ts";
import "./finance.css";

const home = "/admin/finance";
async function request(action: string, data: Data) {
  const r = await fetch("/api/crm", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ area: "finance", action, ...data }),
  }).catch(() => {
    if (action === "pdf") throw new PdfFailure(0);
    throw Error("Connection lost. Check the record before retrying.");
  });
  if (action === "pdf" && !r.ok)
    throw new PdfFailure(r.status, r.headers.get("retry-after"));
  if (r.status === 409)
    throw Error(
      "Information has changed since you opened this record. Review the updated information before continuing.",
    );
  if (r.status === 401 || r.status === 403)
    throw Error(
      "Check access and your password. If your session expired, sign in again in another tab.",
    );
  if (r.status >= 500)
    throw Error("Service unavailable. Check the record before retrying.");
  if (!r.ok)
    throw Error(
      (await r.json().catch(() => null))?.error ||
        "Check this record and try again.",
    );
  return r;
}
async function api(action: string, data: Data) {
  return (await request(action, data)).json().catch(() => {
    throw Error("Response interrupted. Check the record before retrying.");
  });
}
const options = (b: Data) => api("options", b);
const lookup = (b: Data) => api("list", b);
const saleHistory = (b: Data) => api("saleHistory", b);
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
  const [result, show] = useState<{
    id?: string;
    label: string;
    receipt?: string;
  }>();
  useEffect(() => {
    let active = true;
    api("list", { job, tab: "Invoices" })
      .then((report: Report) => {
        if (report.rows.length > 1 || report.jobAction?.accepted) {
          if (active)
            show({ label: "Review invoices & receipts", id: "choose" });
          return;
        }
        const bill = report.rows[0];
        if (active)
          show(
            bill
              ? {
                  id: bill.id,
                  receipt:
                    bill.status === "PAID"
                      ? "View receipt"
                      : bill.status === "VOID"
                        ? ""
                        : "Create Receipt",
                  label:
                    "Open invoice · " +
                    bill.number +
                    " · " +
                    title(bill.status) +
                    (bill.balance === null
                      ? ""
                      : " · Balance " + usd(bill.balance)),
                }
              : report.jobAction?.estimate
                ? { label: "Start with an estimate below", id: "" }
                : { label: "Create invoice", receipt: "Create Receipt" },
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
  const href = home + "?new=receipt&job=" + job;
  if (result.id === "choose")
    return (
      <a className="primary" href={href}>
        {result.label}
      </a>
    );
  return (
    <div className="job-bill-actions">
      {result.receipt && (
        <a className="primary" href={href}>
          {result.receipt}
        </a>
      )}
      <a
        className={result.receipt ? "" : "primary"}
        href={
          result.id ? link(result.id) : home + "?job=" + job + "&new=invoice"
        }
      >
        {result.label}
      </a>
    </div>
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
      {compact && role === "OWNER" && customer && (
        <a className="button" href={home + "?new=receipt&customer=" + customer}>
          Create Receipt
        </a>
      )}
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
                <span>
                  {k === "Received"
                    ? "Payments received"
                    : k === "Outstanding"
                      ? "Outstanding balance"
                      : k}
                </span>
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
                <option key={f} value={f}>
                  {title(f)}
                </option>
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
              <span>
                {b.tab === "Receipts"
                  ? "Balance at receipt"
                  : b.tab === "Payments"
                    ? "Balance after entry"
                    : "Balance"}
              </span>
            </div>
            {report.rows.map((r) => (
              <a
                href={
                  link(r.id) +
                  (b.tab === "Receipts"
                    ? "#receipt-number-" + r.number
                    : r.method
                      ? "#" + r.number
                      : "")
                }
                className="record"
                key={r.number}
              >
                <strong>
                  {r.number}
                  {r.method && <small>Invoice {r.parent}</small>}
                  {r.receipt && <small>Receipt {r.receipt}</small>}
                </strong>
                <span>
                  {r.name}
                  <small>{[r.job, r.method].filter(Boolean).join(" · ")}</small>
                  {r.actor ? (
                    <small>Recorded by {r.actor}</small>
                  ) : (
                    <small>{r.address}</small>
                  )}
                </span>
                <span>
                  {r.method ? (
                    r.day
                  ) : (
                    <>
                      {r.issued ? "Issued " : "Created "}
                      {r.day}
                      <small>
                        {b.tab === "Estimates" ? "Valid through" : "Due"}{" "}
                        {r.due}
                      </small>
                    </>
                  )}
                </span>
                <span>
                  <em data-state={r.status}>{title(r.status)}</em>
                  {r.paymentState && r.paymentState !== r.status && (
                    <small>{title(r.paymentState)}</small>
                  )}
                </span>
                <b>
                  {usd(r.amount)}
                  {!r.method && r.issued && <small>Paid {usd(r.paid)}</small>}
                </b>
                <span>{r.balance === null ? "—" : usd(r.balance)}</span>
              </a>
            ))}
            {!report.rows.length && (
              <p className="empty">
                No matching{" "}
                {b.tab === "Overview"
                  ? "invoices"
                  : b.tab === "Receivables"
                    ? "outstanding invoices"
                    : b.tab.toLowerCase()}
                .{" "}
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
  receipt: "Create Receipt",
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
  const [dirty, mark] = useState(false);
  const saved = useUnsaved(dirty);
  const [originalId, chooseOriginal] = useState("");
  const payable = action === "pay" || action === "issuePay";
  const eligible =
    d?.payments.filter(
      (p) => p.kind === "PAYMENT" && refundable(d.payments, p) > 0,
    ) ?? [];
  const original = payable
    ? undefined
    : (eligible.find((p) => p.id === originalId) ?? eligible[0]);
  const limit = d
    ? original
      ? refundable(d.payments, original)
      : d.total - d.paid
    : 0;
  const [amount, setAmount] = useState(
    d && (payable || action === "reverse") ? dollars(limit) : "",
  );
  const [method, setMethod] = useState("");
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
    if (busy) return;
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
        ...(quote
          ? { lines: JSON.stringify(lines), scopeStamp: opts?.scopeStamp || "" }
          : {}),
        ...(["issue", "issuePay"].includes(action)
          ? { reviewStamp: d?.review?.stamp || "" }
          : {}),
        ...(action === "create" ? { job } : {}),
      });
      saved();
      location.assign(action === "tax" ? home : link(result.id));
    } catch (e) {
      warn((e as Error).message);
      wait(false);
    }
  }
  return (
    <form
      className="paper"
      method="post"
      onKeyDown={(e) => {
        if (
          e.key === "Enter" &&
          e.target instanceof HTMLInputElement &&
          critical.includes(action)
        )
          e.preventDefault();
      }}
      onSubmit={save}
      inert={busy}
      onChange={(e) => {
        mark(true);
        if (
          e.target instanceof HTMLInputElement ||
          e.target instanceof HTMLSelectElement
        ) {
          if (!["confirm", "password"].includes(e.target.name)) {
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
      {d && ["issue", "issuePay"].includes(action) && (
        <div className="entry">
          <b>{d.snapshot.name}</b> · {contactLabel(d.snapshot.contact)}
          <br />
          Service · {d.snapshot.address}
          <br />
          Billing · {d.snapshot.billing}
          <p>{serviceLabel(d.snapshot)}</p>
          {d.snapshot.lines.map((l) => (
            <div className="bar" key={l.code}>
              <span>
                {l.qty} × {l.name}
              </span>
              <b>{usd(l.amount)}</b>
            </div>
          ))}
          {d.review?.changed && (
            <>
              <p role="alert">
                The customer record has changed. Current details ·{" "}
                {d.review.current}
              </p>
              <label className="confirm">
                <input
                  name="retainSnapshot"
                  type="checkbox"
                  required
                  value="yes"
                />
                I checked the changes and want to issue with the original draft
                details.
              </label>
            </>
          )}
        </div>
      )}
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
                  onClick={() => {
                    mark(true);
                    update(lines.filter((_, n) => i !== n));
                  }}
                >
                  Remove service
                </button>
              </fieldset>
            );
          })}
          <button
            type="button"
            disabled={lines.length >= 12}
            onClick={() => {
              mark(true);
              update([
                ...lines,
                {
                  qty: "1",
                  price: "",
                  code: "",
                  description: "",
                  recommendation: "",
                },
              ]);
            }}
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
          {d && (
            <p>
              <b>
                {s?.name} · {d.number}
              </b>
              <br />
              Balance {usd(d.total - d.paid)} of {usd(d.total)}
            </p>
          )}
          <small>
            {payable
              ? "Record each amount actually received separately. Card payments are external. No charge is made here."
              : action === "reverse"
                ? "Correct a recording error by reversing the remaining payment. The original stays in history."
                : "Record the amount already returned against this payment. The invoice balance will increase."}
          </small>
          <div className="grid">
            {action === "pay" || action === "issuePay" ? (
              <label>
                Method
                <select
                  name="method"
                  required
                  onChange={(e) => setMethod(e.target.value)}
                >
                  <option value="">Choose method</option>
                  {methods.map((m) => (
                    <option key={m}>{m}</option>
                  ))}
                </select>
              </label>
            ) : (
              <label>
                Original payment
                <select
                  required
                  name="original"
                  value={original?.id}
                  onChange={(e) => {
                    const selected = eligible.find(
                      (p) => p.id === e.target.value,
                    );
                    chooseOriginal(e.target.value);
                    setAmount(
                      action === "reverse" && selected && d
                        ? dollars(refundable(d.payments, selected))
                        : "",
                    );
                  }}
                >
                  {d &&
                    eligible.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.number} · {p.method} ·{" "}
                        {usd(refundable(d.payments, p))} remaining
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
                value={amount}
                readOnly={action === "reverse"}
                required
              />
            </label>
            <label>
              Transaction date
              <input
                type="date"
                name="day"
                min={original?.day || d?.issued || today()}
                max={today()}
                defaultValue={today()}
                required
              />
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
      {d && !money && (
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
        <input
          name="reason"
          required
          maxLength={500}
          defaultValue={
            payable
              ? "Manual payment record"
              : action === "issue"
                ? "Reviewed draft for issue"
                : ""
          }
        />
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
                {actions[action]} · {cents(amount) ? usd(cents(amount)) : "—"}{" "}
                {original?.method || method} · {d?.number}
              </strong>
              {original && <> · Against {original.number}</>}
              <br />
              {d && cents(amount) > 0 && cents(amount) <= limit
                ? "Balance after entry " +
                  usd(d.total - d.paid + (payable ? -1 : 1) * cents(amount))
                : "Enter an amount above zero and up to " + usd(limit) + "."}
            </p>
          )}
          <label className="confirm">
            <input type="checkbox" name="confirm" value="yes" required />I
            confirm this internal record. No message or funds will be sent.
          </label>
        </>
      )}
      {error && (
        <p role="alert">
          {error}{" "}
          <a target="_blank" rel="noopener" href={d ? link(d.id) : home}>
            Check history in a new tab
          </a>
        </p>
      )}
      <div className="bar">
        <button
          disabled={
            busy ||
            (quote && !lines.length) ||
            (money && (!cents(amount) || cents(amount) > limit))
          }
        >
          {busy ? "Saving…" : actions[action]}
        </button>
        <button
          type="button"
          disabled={busy}
          className="quiet"
          onClick={() => {
            if (!dirty || confirm("Discard unsaved changes?")) {
              saved();
              close();
            }
          }}
        >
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
    [busy, set] = useState(false),
    [checked, review] = useState(false);
  const commands = d.deliveries.filter(
    (x) => x.document === number && x.version === d.version,
  );
  const latest = commands[0],
    current = latest?.attempts[0]?.state;
  const pending = current === "QUEUED" || current === "RETRY";
  const recipient = d.recipient;
  async function cancel() {
    if (!pending || busy) return;
    set(true);
    try {
      await api("cancelMock", { requestKey: latest.requestKey });
      location.reload();
    } catch {
      warn("Check delivery history before trying again.");
      set(false);
    }
  }
  async function send() {
    if (busy || (!pending && !checked)) return;
    set(true);
    warn("");
    try {
      const requestKey = pending ? latest.requestKey : key;
      if (!pending)
        await api(commands.length ? "resend" : "mock", {
          requestKey,
          reason: "Owner reviewed the sample email",
          previous: String(commands.length),
          version: String(d.version),
          id: d.id,
          payment,
          recipient: recipient || "",
          recipientReviewed: "yes",
          recipientStamp: d.recipientStamp || "",
        });
      for (let n = 0; n < 3; n++) {
        const r = await api("processMock", { requestKey });
        if (r.state !== "RETRY") break;
        await new Promise((resolve) => setTimeout(resolve, 500 * (n + 1)));
      }
      location.reload();
    } catch {
      warn(
        "Check the delivery history before trying again. No external email is enabled.",
      );
      set(false);
    }
  }
  return (
    <details>
      <summary>
        {pending ? "Resume email simulation" : "Preview test email"}
      </summary>
      <p>Test only · No email will leave Cleanbury.</p>
      <p role="status">
        {busy
          ? "Preparing"
          : pending
            ? "Queued"
            : current === "SIMULATED"
              ? "Simulated"
              : current === "FAILED"
                ? "Failed"
                : current === "CANCELLED"
                  ? "Cancelled"
                  : "Not sent"}
      </p>
      {pending && (
        <button type="button" disabled={busy} onClick={cancel}>
          Cancel simulation
        </button>
      )}
      {recipient ? (
        <>
          <p>
            To · {recipient}
            {!d.snapshot.contact.split(" · ").includes(recipient) && (
              <strong>
                {" "}
                · The customer email has changed. Verify this address before
                continuing.
              </strong>
            )}
            <br />
            Subject · Cleanbury {number}
          </p>
          <p>
            Thank you for choosing Cleanbury. Please review your{" "}
            {payment
              ? "receipt"
              : d.kind === "ESTIMATE"
                ? "estimate"
                : "invoice"}{" "}
            {number}.
          </p>
          <p>
            Sample PDF · {number} · Version {d.version}
          </p>
          {!pending && (
            <label>
              <input
                type="checkbox"
                checked={checked}
                onChange={(e) => review(e.target.checked)}
              />
              I reviewed the address and{" "}
              {commands.length ? "want another simulation" : "document"}.
            </label>
          )}
          <button
            type="button"
            disabled={busy || (!pending && !checked)}
            onClick={send}
          >
            {busy
              ? "Processing…"
              : pending
                ? "Resume simulation"
                : commands.length
                  ? "Repeat mock delivery"
                  : "Simulate email"}
          </button>
        </>
      ) : (
        <p>No active customer email is available.</p>
      )}
      {error && <p role="alert">{error}</p>}
    </details>
  );
}
function CustomerView({
  d,
  receipt,
  auto = false,
}: {
  d: DocumentView;
  receipt?: Payment;
  auto?: boolean;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (
      auto &&
      receipt &&
      (location.hash === "#receipt-" + receipt.id ||
        location.hash === "#receipt-number-" + receipt.number) &&
      !dialog.current?.open
    ) {
      opener.current?.focus({ preventScroll: true });
      dialog.current?.showModal();
    }
  }, [auto, receipt]);
  const payment = receipt && receiptState(d, receipt);
  const s = d.snapshot;
  return (
    <>
      <button
        type="button"
        className="quiet"
        ref={opener}
        onClick={() => dialog.current?.showModal()}
      >
        {receipt
          ? !auto && d.payments.length > 1
            ? "View latest receipt · " + receipt.number
            : "View receipt"
          : "Customer view"}
      </button>
      <dialog
        ref={dialog}
        onClose={() => {
          opener.current?.focus();
          opener.current?.scrollIntoView({ block: "center" });
        }}
        aria-label={receipt ? "Customer receipt" : "Customer document"}
      >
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
          {receipt && payment ? (
            <>
              <h2>Sample receipt · {receipt.number}</h2>
              <p>
                {s.name}
                <br />
                Invoice {d.number} · Current status · {title(d.status)}
              </p>
              <p>
                {receipt.day} · {receipt.method}
              </p>
              <div className="sum" data-payment={payment.status}>
                Current payment status<strong>{payment.status}</strong>
                Original payment {usd(receipt.amount)}
                <br />
                Refunded {usd(payment.refunded)}
                <br />
                {!!payment.reversed && (
                  <>
                    Reversed {usd(payment.reversed)}
                    <br />
                  </>
                )}
                Net payment {usd(payment.net)}
              </div>
              <div className="entry" data-invoice={d.state}>
                <b>Current invoice status · {d.status}</b>
                <br />
                Current balance {usd(payment.balance)}
              </div>
              <p>{serviceLabel(s)}</p>
              <h3>Payment at time of receipt</h3>
              <p>
                Invoice total {usd(s.total)}
                <br />
                Previously paid {usd(payment.paid - receipt.amount)}
                <br />
                Original payment {usd(receipt.amount)}
                <br />
                Balance at receipt {usd(s.total - payment.paid)}
              </p>
              {!!payment.changes.length && (
                <>
                  <h3>Subsequent adjustments and payments on this invoice</h3>
                  {payment.changes.map((text, i) => (
                    <p key={i}>{text}</p>
                  ))}
                </>
              )}
              <ShareDocument
                number={receipt.number}
                file={async () =>
                  (
                    await request("pdf", { id: d.id, payment: receipt.id })
                  ).blob()
                }
              />
              <p>{s.company?.thanks}</p>
            </>
          ) : (
            <>
              <p>
                Sample · {title(d.kind)} · {d.number} · {title(d.status)}
              </p>
              <h2>{s.name}</h2>
              <p>
                Billing · {s.billing}
                <br />
                Service · {s.address}
                {serviceLabel(s) && (
                  <>
                    <br />
                    {serviceLabel(s)}
                  </>
                )}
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
                  {lineDates(s, l.code) && (
                    <small>{lineDates(s, l.code)}</small>
                  )}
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
              <div className="sum" data-invoice={d.state}>
                Total USD<strong>{usd(s.total)}</strong>
                {d.state === "VOID" && "Void · No balance due"}
                {d.state === "ISSUED" && (
                  <>
                    Paid {usd(d.paid)} · Balance {usd(s.total - d.paid)}
                  </>
                )}
              </div>
              <p>{s.terms}</p>
              <p>{s.notes}</p>
            </>
          )}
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
      if (!s.reviewRequired && d.review?.active && !d.review.changedItems) {
        choices.push("issue");
        if (owner) choices.unshift("issuePay");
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
  const latest = d.payments.at(-1);
  return (
    <>
      <div className="bar">
        <a href={home + "?tab=" + (est ? "Estimates" : "Invoices")}>
          ← All {est ? "estimates" : "invoices"}
        </a>
        <CustomerView d={d} />
      </div>
      <div className="split document-layout">
        <div className="document-body">
          <section className="paper">
            <div className="bar">
              <b>
                {d.number} · v{d.version}
              </b>
              <em data-state={d.status}>{title(d.status)}</em>
            </div>
            <h2>{s.name}</h2>
            <div className="tools">
              {owner &&
                (choices.includes("issuePay") || choices.includes("pay")) && (
                  <a className="button" href={receiptLink(d.id)}>
                    Create Receipt
                  </a>
                )}
              {owner &&
                !est &&
                d.status === "PAID" &&
                latest?.kind === "PAYMENT" && (
                  <CustomerView d={d} receipt={latest} />
                )}
              <ShareDocument number={d.number} file={() => file()} />
              {owner &&
                [
                  "APPROVED",
                  "SENT",
                  "ACCEPTED",
                  "ISSUED",
                  "CONVERTED",
                ].includes(state) && <Simulate d={d} />}
            </div>
            <p>
              {contactLabel(s.contact)}
              <br />
              Billing · {s.billing}
              <br />
              Service · {s.address}
              {serviceLabel(s) && (
                <>
                  <br />
                  {serviceLabel(s)}
                </>
              )}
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
                {lineDates(s, l.code) && <small>{lineDates(s, l.code)}</small>}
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
                  s.bps === null ? "Pending" : usd(s.tax),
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
                  {p.method} · {p.number}
                  {p.kind === "PAYMENT" && (
                    <small>{receiptState(d, p).status}</small>
                  )}
                  {!p.reference.startsWith("AUTO-") && (
                    <small>Reference {p.reference}</small>
                  )}
                  <small>
                    Recorded by {p.actor} · {local(new Date(p.at))} ET
                  </small>
                  {p.totalPaid != null && (
                    <p>
                      {p.original
                        ? "Balance after entry"
                        : "Balance at receipt"}{" "}
                      · {usd(d.total - p.totalPaid)}
                    </p>
                  )}
                  {p.note}
                  {p.original ? (
                    <p>
                      Against{" "}
                      {d.payments.find((o) => o.id === p.original)?.number}
                    </p>
                  ) : (
                    <div className="tools">
                      <CustomerView d={d} receipt={p} auto />
                      <ShareDocument
                        number={p.number}
                        file={() => file(p.id)}
                      />
                      {owner && d.state === "ISSUED" && (
                        <Simulate d={d} payment={p.id} number={p.number} />
                      )}
                    </div>
                  )}
                </div>
              ))}
            </section>
          )}
        </div>
        <section className="paper document-actions">
          <b>
            {s.name} · {d.number}
          </b>
          <div>{s.address}</div>
          <div className="sum" data-invoice={d.state}>
            {state === "VOID" && <strong>VOID</strong>}
            {est || state === "DRAFT"
              ? "Document total"
              : "Outstanding balance"}
            <strong>{usd(state === "VOID" ? 0 : d.total - d.paid)}</strong>
            {!est &&
              state === "ISSUED" &&
              "Paid " + usd(d.paid) + " of " + usd(d.total)}
          </div>
          {state === "ISSUED" && (
            <p>
              Issued · {paymentStatus}
              {d.status === "OVERDUE" ? " · Overdue" : ""}
              {!!refunds && (
                <>
                  <br />
                  Refunds recorded · {usd(refunds)}
                </>
              )}
            </p>
          )}
          {state === "VOID" && !!refunds && (
            <p>Total refunded · {usd(refunds)}</p>
          )}
          {latest && (
            <div className="entry">
              <strong>
                Latest payment activity · {title(latest.kind)} recorded ·{" "}
                {usd(latest.amount)} · {latest.method}
              </strong>
              <div className="tools">
                {latest.kind === "PAYMENT" &&
                  !(owner && d.status === "PAID") && (
                    <CustomerView d={d} receipt={latest} />
                  )}
                <a href={"#" + latest.number}>Payment history</a>
              </div>
            </div>
          )}
          {state === "DRAFT" && (
            <p>
              Draft saved.{" "}
              {est
                ? "Review before submitting."
                : "Issue only after reviewing the amounts."}
            </p>
          )}
          {d.review && !d.review.active && (
            <p role="alert">
              Check the customer, property and job status before issuing.
            </p>
          )}
          {d.review?.changedItems && (
            <p role="alert">
              An item changed. Edit the draft and review the latest catalog
              prices before issuing.
            </p>
          )}
          {s.reviewRequired && (
            <p>
              Review copied items, prices, tax and discount eligibility. Save
              the new draft before issuing.
            </p>
          )}
          {choices
            .filter(
              (a) => !["duplicate", "refund", "reverse", "void"].includes(a),
            )
            .map((a) => (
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
          {choices.includes("duplicate") && (
            <details>
              <summary>Corrections &amp; repeat sales</summary>
              {d.jobId && (
                <p>
                  Closed job prices, quantities and materials are locked. Stop
                  if any work is missing or incorrect. Review the agreement with
                  the customer and accounting before billing. Do not duplicate
                  the job to change its scope.
                </p>
              )}
              {state === "ISSUED" && (
                <p>
                  Refund only money already returned. Reverse an incorrect entry
                  to record a replacement. Voiding requires zero net payments.
                </p>
              )}
              {state === "VOID" && (
                <p>
                  A linked correction keeps the original items and prices. Only
                  billing details, due date, terms and notes may change.
                </p>
              )}
              <p>Duplicate only for new work.</p>
              {choices
                .filter((a) =>
                  ["duplicate", "refund", "reverse", "void"].includes(a),
                )
                .map((a) => (
                  <button key={a} className="quiet" onClick={() => edit(a)}>
                    {actions[a]}
                  </button>
                ))}
            </details>
          )}
          {state === "PENDING" && !choices.includes("approve") && (
            <p>Owner approval required.</p>
          )}
        </section>
        <section className="paper document-history">
          {d.deliveries.length > 0 && (
            <>
              <h2>Mock delivery</h2>
              {d.deliveries.map((x) => (
                <p key={[x.version, x.document, x.at, x.attempt].join("-")}>
                  {x.document} · v{x.version} · Test {x.attempt}
                  <small>
                    {x.attempts.length
                      ? x.attempts
                          .map(
                            (a) =>
                              ({
                                QUEUED: "Queued",
                                SIMULATED: "Simulation complete",
                                RETRY: "Provider unavailable · Retry",
                                FAILED: "Test failed",
                                SUPERSEDED: "Document or contact changed",
                                CANCELLED: "Cancelled",
                              })[a.state] || "Unknown",
                          )
                          .reverse()
                          .join(" → ")
                      : "Previous simulation"}
                  </small>
                  <small>{local(new Date(x.at))}</small>
                </p>
              ))}
            </>
          )}
          <h2>History</h2>
          {d.entries.map((e) => {
            const p = e.transaction;
            return (
              <details className="entry" key={e.version}>
                <summary>
                  v{e.version} ·{" "}
                  {p
                    ? [title(p.kind), usd(p.amount), p.method].join(" · ")
                    : actions[e.operation] || "Document updated"}
                  <small>
                    {local(new Date(e.at))} ET · {e.actor}
                  </small>
                </summary>
                {e.reason}
                {p && (
                  <p>
                    <a href={"#" + p.number}>{p.number}</a>
                  </p>
                )}
                <p>
                  {title(e.snapshot.state)} · {usd(e.snapshot.snapshot.total)} ·{" "}
                  {e.snapshot.due}
                </p>
                {e.snapshot.snapshot.lines.map((l) => (
                  <p key={l.code}>
                    {l.name} · {l.qty} × {usd(l.unit)}
                  </p>
                ))}
                {serviceLabel(e.snapshot.snapshot)}
                <br />
                {e.snapshot.snapshot.terms}
              </details>
            );
          })}
        </section>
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
      role === "OWNER" &&
        ["invoice", "estimate", "sale", "receipt"].includes(newDocument)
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
    if (item && (role !== "OWNER" || newDocument !== "receipt"))
      api("detail", { id: item })
        .then(load)
        .catch((e) => warn(e.message));
  }, [item, newDocument, role]);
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
      <Main
        className={
          action === "receipt" ? "finance-page receipt-page" : "finance-page"
        }
      >
        <div className="bar">
          <div>
            <small>Internal review · {title(role)}</small>
            <h1>
              {d
                ? title(d.kind)
                : action
                  ? action === "receipt"
                    ? "Receipts"
                    : actions[action]
                  : catalog
                    ? "Item catalog"
                    : customer
                      ? "Customer financial overview"
                      : "Financial overview"}
            </h1>
            {customer && !action && !item && !catalog && (
              <p>
                Totals and records for{" "}
                <a href={"/admin/crm/customers/" + customer}>this customer</a>{" "}
                only.
              </p>
            )}
          </div>
          {(catalog || action || item || customer) && (
            <a href={home}>All finances</a>
          )}
          {!catalog && !action && !item && (
            <div className="tools">
              {role === "OWNER" && (
                <>
                  <a
                    className="button"
                    href={home + "?new=receipt&customer=" + customer}
                  >
                    Create Receipt
                  </a>
                  <a
                    className="button quiet"
                    href={home + "?tab=Receipts&customer=" + customer}
                  >
                    Receipts
                  </a>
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
        ) : action === "receipt" ? (
          <QuickReceipt api={api} job={job} item={item} customer={customer} />
        ) : ["invoice", "sale", "estimate", "editLines"].includes(action) ? (
          <Composer
            job={job}
            customer={customer}
            mode={action}
            doc={d}
            options={options}
            saleHistory={saleHistory}
            lookup={lookup}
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
