"use client";
import { useState, useEffect, type FormEvent } from "react";
import { BrandImage } from "../brand/image.tsx";
import {
  access,
  usd,
  methods,
  discounts,
  critical,
  type Scope,
  type Report,
  type DocumentView,
} from "./finance.ts";
import { type Data, priceText } from "./shared.ts";
import { local } from "./time.ts";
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
const link = (id: string) => home + "?item=" + id;
const pick = (form: HTMLFormElement) =>
  Object.fromEntries(new FormData(form)) as Data;
const tabs = ["Estimates", "Invoices", "Payments", "Receivables"];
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
  ["DRAFT", "ISSUED", "PARTIALLY PAID", "PAID", "OVERDUE", "VOID"],
  ["PAYMENT", "REFUND", "REVERSAL"],
  ["ISSUED", "PARTIALLY PAID", "OVERDUE"],
];
const title = (s: string) => s[0] + s.slice(1).toLowerCase();
function dates() {
  return (
    <>
      <label>
        From
        <input type="date" name="from" />
      </label>
      <label>
        Through
        <input type="date" name="to" />
      </label>
    </>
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
    tab: tabs.includes(initial) && role !== "MANAGER" ? initial : tabs[0],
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
  return (
    <div className={"fin " + (compact ? "compact" : "")}>
      {compact && <h2>Financial history</h2>}
      {job && role !== "ACCOUNTANT" && (
        <a className="button" href={home + "?job=" + job}>
          New estimate
        </a>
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
              Balances reflect current activity. All dates Eastern.
            </p>
          )}
        </>
      )}
      <div className="paper">
        <div className="switch">
          {tabs
            .filter((t) => role !== "MANAGER" || t === "Estimates")
            .map((tab) => (
              <button
                key={tab}
                aria-pressed={b.tab === tab}
                onClick={() => change({ tab, filter: "" })}
              >
                {tab === "Receivables" ? "Accounts receivable" : tab}
              </button>
            ))}
        </div>
        <form
          className="filters"
          onSubmit={(e) => {
            e.preventDefault();
            change(pick(e.currentTarget));
          }}
        >
          <label>
            Search
            <input name="q" type="search" placeholder="Name, job or number" />
          </label>
          <label>
            Status
            <select key={b.tab} name="filter">
              <option value="">All statuses</option>
              {filters[tabs.indexOf(b.tab)].map((f) => (
                <option key={f}>{f}</option>
              ))}
            </select>
          </label>
          {!compact && dates()}
          <label>
            Sort
            <select name="sort">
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
              <a href={link(r.id)} className="record" key={r.number}>
                <strong>{r.number}</strong>
                <span>
                  {r.name}
                  <small>{r.job}</small>
                </span>
                <span>{r.day}</span>
                <span>
                  <em data-state={r.status}>{title(r.status)}</em>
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
  const [opts, load] = useState<Scope>(),
    [error, warn] = useState(""),
    [busy, wait] = useState(false);
  const [key] = useState(() => crypto.randomUUID()),
    s = d?.snapshot;
  const quote = ["create", "revise"].includes(action),
    invoice = ["convert", "correct", "amend"].includes(action),
    money = ["pay", "refund", "reverse"].includes(action);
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
    <form className="paper" onSubmit={save}>
      <h2>{actions[action]}</h2>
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
            {action === "pay" ? (
              <label>
                Method
                <select name="method">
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
                    .filter((p) => p.kind === "PAYMENT")
                    .map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.number} · {usd(p.amount)}
                      </option>
                    ))}
                </select>
              </label>
            )}
            <label>
              Amount (USD)
              <input inputMode="decimal" name="amount" required />
            </label>
            <label>
              Transaction date
              <input type="date" name="day" required />
            </label>
            <label>
              Unique reference
              <input
                name="reference"
                required
                placeholder="TEST-ABC"
                maxLength={40}
              />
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
function Document({
  d,
  role,
  edit,
}: {
  d: DocumentView;
  role: string;
  edit: (s: string) => void;
}) {
  const [error, warn] = useState("");
  const s = d.snapshot,
    owner = role === "OWNER",
    est = d.kind === "ESTIMATE",
    state = d.state;
  const choices: string[] = [];
  if (est) {
    if (role !== "ACCOUNTANT") {
      if (state === "DRAFT") choices.push("revise");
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
    if (state === "DRAFT") choices.push("issue", "amend");
    if (state === "ISSUED") {
      if (d.total > d.paid) choices.push("pay");
      if (owner) choices.push(...(d.paid ? ["refund", "reverse"] : ["void"]));
    }
    if (owner && state === "VOID" && !d.derived) choices.push("correct");
  }
  async function print(download: boolean, payment = "", number = d.number) {
    const w = download ? null : window.open("about:blank", "_blank");
    if (w) w.opener = null;
    try {
      const pdf = await request("pdf", { id: d.id, payment });
      const url = URL.createObjectURL(await pdf.blob());
      if (w) w.location.href = url;
      else {
        const a = document.createElement("a");
        a.download = number + ".pdf";
        a.href = url;
        a.click();
      }
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch (e) {
      w?.close();
      warn((e as Error).message);
    }
  }
  return (
    <>
      <div className="bar">
        <a href={home + "?tab=" + (est ? "Estimates" : "Invoices")}>
          ← All {est ? "estimates" : "invoices"}
        </a>
        <div className="tools">
          <button className="quiet" onClick={() => print(false)}>
            View PDF
          </button>
          <button onClick={() => print(true)}>Download PDF</button>
        </div>
      </div>
      {error && <p role="alert">{error}</p>}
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
                  <a href={"/admin/crm/jobs/" + d.jobId}>{s.job}</a>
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
                <div className="entry" key={p.id}>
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
                      <button
                        className="quiet"
                        onClick={() => print(false, p.id)}
                      >
                        View receipt
                      </button>
                      <button onClick={() => print(true, p.id, p.number)}>
                        Download receipt
                      </button>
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
}: {
  role: string;
  job: string;
  item: string;
  tab: string;
}) {
  const [d, load] = useState<DocumentView>(),
    [error, warn] = useState(""),
    [action, edit] = useState(job ? "create" : "");
  useEffect(() => {
    if (item)
      api("detail", { id: item })
        .then(load)
        .catch((e) => warn(e.message));
  }, [item]);
  return (
    <div className="fin">
      <div className="mast">
        <a href="/admin">
          <BrandImage />
        </a>
        <a href={home}>Finance</a>
        {role !== "ACCOUNTANT" && <a href="/admin/crm/dashboard">CRM</a>}
        <a href="/admin">My workspace</a>
      </div>
      <main>
        <div className="bar">
          <div>
            <small>Internal review · {title(role)}</small>
            <h1>
              {d
                ? title(d.kind)
                : action
                  ? actions[action]
                  : "Financial overview"}
            </h1>
          </div>
          {!action && !item && (
            <div className="tools">
              {role === "OWNER" && (
                <button className="quiet" onClick={() => edit("tax")}>
                  Tax settings
                </button>
              )}
              {role !== "ACCOUNTANT" && (
                <a className="button" href="/admin/crm/jobs">
                  Select a job to estimate →
                </a>
              )}
            </div>
          )}
        </div>
        {error ? (
          <p role="alert">{error}</p>
        ) : action ? (
          <Editor
            job={d?.jobId || job}
            action={action}
            d={d}
            close={() =>
              job ? location.assign("/admin/crm/jobs/" + job) : edit("")
            }
          />
        ) : item ? (
          d ? (
            <Document d={d} role={role} edit={edit} />
          ) : (
            <p role="status">Loading record…</p>
          )
        ) : (
          <Ledger role={role} initial={tab} />
        )}
      </main>
    </div>
  );
}
