"use client";
import { useEffect, useState, type FormEvent } from "react";
import { today } from "./time.ts";
import { money } from "./operations.ts";
import {
  contactLabel,
  discounts,
  usd,
  type DocumentView,
  type Line,
  type Report,
} from "./finance.ts";
import { useUnsaved } from "./unsaved.ts";
import {
  dollars,
  lineAmount,
  newLine,
  totalLines,
  types,
  type InputLine,
  type Options,
} from "./finance-lines.ts";
import type { Data } from "./shared.ts";

type Props = {
  saleHistory: (
    b: Data,
  ) => Promise<
    Awaited<
      ReturnType<typeof import("../server/crm/finance-compose.ts").saleHistory>
    >
  >;
  job: string;
  customer: string;
  mode: string;
  doc?: DocumentView;
  options: (b: Data) => Promise<Options>;
  lookup: (b: Data) => Promise<Report>;
  save: (b: Data) => Promise<{ id: string }>;
  close: () => void;
};
const regions = ["CT", "MA", "RI"];
function preview(
  rows: InputLine[],
  o: Options,
  policy: string,
  fixed: string,
  bps: number | null,
) {
  try {
    const lines =
      o.job?.lines ??
      rows.map((x, i): Line => {
        const item = o.items.find((a) => a.id === x.item);
        const service = o.items.find((a) => a.id === item?.serviceCode);
        const unit = money(x.price);
        return {
          code: service?.id || "item-" + i,
          unit,
          amount: lineAmount(x.qty, unit),
          qty: Number(x.qty),
          description: x.description,
          name: x.name,
          type: x.type,
          kind: service?.kind ?? item?.kind ?? "QUOTE",
          cents: service?.cents ?? null,
          linePolicy: x.linePolicy,
          effectiveFrom: "",
          recommendation: "",
        };
      });
    return totalLines(
      lines,
      o.job?.policy ?? policy,
      money(fixed),
      bps,
      o.job?.discount,
    );
  } catch {
    return null;
  }
}

export function Composer({
  job,
  customer,
  doc,
  mode,
  options,
  lookup,
  saleHistory,
  save,
  close,
}: Props) {
  const [o, load] = useState<Options>(),
    [error, warn] = useState("");
  const [requestKey] = useState(() => crypto.randomUUID());
  const [busy, wait] = useState(false);
  const [dirty, mark] = useState(false);
  const [dates, editDates] = useState<Record<string, string>>({});
  const [editedAddress, flagAddress] = useState(false);
  const [existing, showInvoice] = useState("");
  const [matches, showMatches] = useState<Options["customers"]>();
  const [finding, looking] = useState(false);
  const saved = useUnsaved(dirty);
  function back() {
    if (dirty && !confirm("Discard these unsaved changes?")) return;
    saved();
    close();
  }
  const s = doc?.snapshot,
    kind = doc?.kind ?? (mode === "estimate" ? "ESTIMATE" : "INVOICE");
  const [person, select] = useState(doc?.customerId || customer);
  const [property, place] = useState(doc?.propertyId || "");
  const [history, reviewHistory] =
    useState<Awaited<ReturnType<Props["saleHistory"]>>>();
  useEffect(() => {
    if (mode !== "sale" || !person || person === "new") return;
    let active = true;
    saleHistory({ customer: person, property })
      .then((result) => {
        if (active) reviewHistory(result);
      })
      .catch((e) => {
        if (active) warn(e.message);
      });
    return () => {
      active = false;
    };
  }, [mode, person, property, saleHistory, o]);
  const [q, search] = useState(""),
    [term, filter] = useState(""),
    [category, choose] = useState("");
  const [region, locate] = useState(s?.region || "");
  const [policy, setPolicy] = useState(
    s?.reviewRequired || s?.lines.some((l) => l.linePolicy)
      ? ""
      : s?.policy || "",
  );
  const [fixed, setFixed] = useState(
    !s?.reviewRequired && s?.fixed ? dollars(s.fixed) : "",
  );
  const [tax, setTax] = useState(s?.rule || "");
  const [rows, updateRows] = useState<InputLine[]>(
    () =>
      s?.lines
        .map((l) => ({
          ...newLine(l.type),
          item: l.item ?? (l.type ? "" : l.code),
          version: String(l.version || 1),
          priceRevision: l.effectiveFrom,
          name: l.name,
          price: dollars(l.unit),
          qty: String(l.qty),
          description: l.description,
          tax: l.tax || "",
          linePolicy: s.reviewRequired ? "" : l.linePolicy || "",
        }))
        .concat(
          s.fees
            ? [
                {
                  ...newLine("Other approved charge"),
                  name: "Additional charge",
                  price: dollars(s.fees),
                  description: s.feeNote,
                  priceRevision: "",
                  version: "1",
                },
              ]
            : [],
        ) ?? [],
  );
  function set(next: InputLine[]) {
    mark(true);
    updateRows(next);
  }
  useEffect(() => {
    let live = true;
    options({ mode: "compose", job, customer: doc?.customerId || customer })
      .then((data) => {
        if (live) {
          load(data);
          if (!doc && customer && data.customers[0]?.properties.length === 1)
            place(data.customers[0].properties[0].id);
        }
      })
      .catch((e) => {
        if (live) {
          warn(e.message);
          if (job)
            void lookup({ job, tab: "Invoices" })
              .then((r) => {
                if (live) showInvoice(r.jobAction?.invoice || "");
              })
              .catch(() => {});
        }
      });
    return () => {
      live = false;
    };
  }, [job, customer, doc, options, lookup]);
  useEffect(() => {
    if (q.trim().length < 2 || finding || matches || busy || job || doc) return;
    let live = true;
    const timer = window.setTimeout(() => {
      void options({ mode: "compose", q })
        .then((data) => {
          if (live) showMatches(data.customers);
        })
        .catch((e) => {
          if (live) warn(e.message);
        });
    }, 350);
    return () => {
      live = false;
      window.clearTimeout(timer);
    };
  }, [q, finding, matches, busy, job, doc, options]);
  if (!o)
    return error ? (
      <div className="paper">
        <p role="alert">{error}</p>
        {existing && (
          <a className="button" href={"/admin/finance?item=" + existing}>
            Open existing invoice
          </a>
        )}
        <button onClick={close}>Back</button>
      </div>
    ) : (
      <p role="status">Preparing document…</p>
    );
  const customers = [...(matches ?? o.customers)];
  const current = o.customers.find((c) => c.id === person);
  if (current && !customers.some((c) => c.id === current.id))
    customers.push(current);
  const selected = current ?? customers.find((c) => c.id === person);
  const site = selected?.properties.find((p) => p.id === property);
  const state = o.job?.region || site?.region || region;
  const rule = o.rules.find((r) => r.region === state);
  const summary = preview(
    rows,
    o,
    policy,
    fixed,
    tax === rule?.id ? rule.bps : null,
  );
  const available = o.items.filter(
    (i) =>
      (!category || category === i.category) &&
      [i.name, i.sku, i.description]
        .join(" ")
        .toLowerCase()
        .includes(term.trim().toLowerCase()),
  );
  const special = rows.some((l) =>
    ["fresh-home", "deodorize"].includes(
      o.items.find((i) => i.id === l.item)?.serviceCode || "",
    ),
  );
  function selectCustomer(id: string) {
    if (person === id || !o) return;
    if (
      (editedAddress || rows.length || (person && dirty)) &&
      !confirm(
        "Change customer? Discard all unsaved lines, notes, discounts, terms and address details for this draft.",
      )
    )
      return;
    const choice = customers.find((c) => c.id === id);
    if (choice)
      load({
        ...o,
        customers: [...o.customers.filter((c) => c.id !== choice.id), choice],
      });
    select(id);
    updateRows([]);
    setFixed("");
    setPolicy("");
    filter("");
    choose("");
    setTax("");
    place(choice?.properties.length === 1 ? choice.properties[0].id : "");
    locate("");
    flagAddress(false);
    mark(true);
    showMatches(undefined);
    search("");
  }
  async function find() {
    if (finding || busy) return;
    if (!q.trim()) {
      showMatches(undefined);
      return;
    }
    looking(true);
    warn("");
    try {
      const data = await options({ mode: "compose", q });
      showMatches(data.customers);
    } catch (e) {
      warn((e as Error).message);
    } finally {
      looking(false);
    }
  }
  async function refresh() {
    if (busy || finding) return;
    wait(true);
    try {
      const fresh = await options({
        mode: "compose",
        job,
        customer: person === "new" ? "" : person,
      });
      if (
        !job &&
        person &&
        person !== "new" &&
        (!fresh.customers.length ||
          (property &&
            !fresh.customers[0].properties.some((p) => p.id === property)))
      ) {
        warn(
          "This customer or property is no longer available. Check the original record before continuing.",
        );
        return;
      }
      load(fresh);
      search("");
      showMatches(undefined);
      warn(
        "Updated. Check the customer, service address, items and totals before saving.",
      );
      window.scrollTo({ top: 0 });
    } catch (e) {
      warn((e as Error).message);
    } finally {
      wait(false);
    }
  }
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy || finding || !o) return;
    const data = Object.fromEntries(new FormData(e.currentTarget)) as Data;
    wait(true);
    warn("");
    try {
      const result = await save({
        ...data,
        requestKey,
        kind,
        reason: doc
          ? "Owner revised draft"
          : mode === "sale"
            ? "Owner quick sale"
            : "Owner created draft",
        ...(doc ? { id: doc.id, version: String(doc.version) } : {}),
        ...(o.job
          ? {
              job,
              revision: String(o.job.revision),
              jobStamp: o.job.jobStamp,
              customerStamp: o.job.customerStamp,
              propertyStamp: o.job.propertyStamp,
              serviceDays: JSON.stringify(
                o.job.serviceDays.map(
                  (day) => dates[day.visit] ?? day.reported,
                ),
              ),
            }
          : {
              customer: person === "new" ? "" : person,
              property,
              customerStamp: selected?.stamp || "",
              propertyStamp: site?.stamp || "",
              region: state,
              policy,
              fixed,
              lines: JSON.stringify(rows),
            }),
        rule: tax === rule?.id ? tax : "",
      });
      saved();
      location.replace(
        "/admin/finance?item=" +
          result.id +
          (mode === "sale" ? "&new=receipt" : ""),
      );
    } catch (e) {
      warn((e as Error).message);
      wait(false);
      if (job)
        void lookup({ job, tab: "Invoices" })
          .then((r) => showInvoice(r.jobAction?.invoice || ""))
          .catch(() => {});
    }
  }
  return (
    <form
      key={person + ":" + property}
      className="composer"
      method="post"
      onSubmit={submit}
      onChange={(e) => {
        if (e.target instanceof HTMLInputElement && e.target.type === "search")
          return;
        mark(true);
        if ((e.target as Element).closest(".contact-fields")) flagAddress(true);
      }}
    >
      <div className="split" inert={busy}>
        <div>
          <section className="paper">
            <h2>{o.job ? "Completed job" : "Customer"}</h2>
            {o.job ? (
              <>
                <strong>
                  {o.job.name} · {o.job.reference}
                </strong>
                <p>{o.job.address}</p>
                <p>{contactLabel(o.job.contact)}</p>
                {o.job.serviceDays.map((day, i) => (
                  <label key={day.visit}>
                    Actual service date · Visit {i + 1}
                    <small>
                      Scheduled {day.scheduled} · Reported service date{" "}
                      {day.reported || "not recorded"}
                    </small>
                    <input
                      required
                      type="date"
                      max={today()}
                      value={dates[day.visit] ?? day.reported}
                      onChange={(e) =>
                        editDates({ ...dates, [day.visit]: e.target.value })
                      }
                    />
                  </label>
                ))}
                {o.job.serviceDays.some(
                  (d) =>
                    !d.reported ||
                    (dates[d.visit] ?? d.reported) !== d.reported,
                ) && (
                  <label>
                    How did you verify these service dates?
                    <input name="dateReason" maxLength={300} required />
                  </label>
                )}
              </>
            ) : (
              <>
                {!doc && (
                  <>
                    <div className="tools">
                      <label>
                        Find a customer
                        <input
                          type="search"
                          value={q}
                          placeholder="Name, phone or email"
                          disabled={finding || busy}
                          onChange={(e) => {
                            search(e.target.value);
                            showMatches(undefined);
                          }}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              e.preventDefault();
                              void find();
                            }
                          }}
                        />
                      </label>
                      <button
                        type="button"
                        className="quiet"
                        onClick={find}
                        disabled={busy || finding}
                      >
                        {finding ? "Searching…" : "Search"}
                      </button>
                      <button
                        type="button"
                        disabled={finding || busy}
                        onClick={() => selectCustomer("new")}
                      >
                        + New customer
                      </button>
                    </div>
                    {matches && (
                      <p role="status">
                        {matches.length
                          ? (matches.length === 20
                              ? "First 20 matches"
                              : matches.length === 1
                                ? "1 match"
                                : matches.length + " matches") +
                            " · Select a customer"
                          : "No matches. Check the spelling or create a new customer."}
                      </p>
                    )}
                    {!matches &&
                      !person &&
                      !q &&
                      !!o.recentCustomerIds?.length && (
                        <small>Recent customers</small>
                      )}
                    {(matches || (!person && !q)) && (
                      <div className="tools">
                        {(
                          matches ??
                          o.customers.filter((c) =>
                            o.recentCustomerIds?.includes(c.id),
                          )
                        )
                          .slice(0, 3)
                          .map((c) => (
                            <button
                              className="quiet"
                              disabled={busy || finding}
                              type="button"
                              key={c.id}
                              onClick={() => selectCustomer(c.id)}
                            >
                              {c.name}
                              <small>{contactLabel(c.contact)}</small>
                            </button>
                          ))}
                      </div>
                    )}
                  </>
                )}
                <label>
                  Customer
                  <select
                    required
                    disabled={!!doc || busy || finding}
                    value={person}
                    onChange={(e) => selectCustomer(e.target.value)}
                  >
                    <option value="">Choose a customer</option>
                    {customers.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} · {contactLabel(c.contact)}
                      </option>
                    ))}
                    <option value="new">New customer</option>
                  </select>
                </label>
                <div className="contact-fields" key={person}>
                  {person === "new" && (
                    <>
                      <p>Enter a first name and a US phone or email.</p>
                      <div className="grid">
                        <label>
                          First name
                          <input name="firstName" required maxLength={80} />
                        </label>
                        <label>
                          Last name
                          <input name="lastName" maxLength={80} />
                        </label>
                        <label>
                          Phone
                          <input type="tel" name="phone" />
                        </label>
                        <label>
                          Email
                          <input type="email" name="email" />
                        </label>
                      </div>
                    </>
                  )}
                  {!!selected?.properties.length && (
                    <label>
                      Property
                      <select
                        disabled={!!doc}
                        value={property}
                        onChange={(e) => {
                          if (
                            (rows.length || editedAddress) &&
                            !confirm(
                              "Switch property and clear this draft’s services, adjustments, terms and notes?",
                            )
                          )
                            return;
                          place(e.target.value);
                          updateRows([]);
                          setFixed("");
                          setPolicy("");
                          locate("");
                          setTax("");
                        }}
                      >
                        <option value="">
                          Use another address for this document
                        </option>
                        {selected.properties.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.address}
                          </option>
                        ))}
                      </select>
                    </label>
                  )}
                  {!!person && !site && (
                    <div className="grid">
                      <label>
                        Service address
                        <input
                          name="address"
                          defaultValue={s?.address}
                          maxLength={400}
                          required
                        />
                      </label>
                      <label>
                        Service state
                        <select
                          value={region}
                          required
                          onChange={(e) => {
                            locate(e.target.value);
                            setTax("");
                          }}
                        >
                          <option value="">Choose state</option>
                          {regions.map((r) => (
                            <option key={r}>{r}</option>
                          ))}
                        </select>
                      </label>
                    </div>
                  )}
                </div>
              </>
            )}
            {(person || o.job) && (
              <label className="contact-fields" key={person}>
                Billing address
                <input
                  name="billing"
                  defaultValue={s?.billing}
                  maxLength={400}
                  placeholder={
                    o.job?.address || site?.address || "Same as service address"
                  }
                />
              </label>
            )}
          </section>
          <section className="paper">
            <h2>Items</h2>
            {o.job ? (
              <>
                <p>
                  Agreed work is locked to the job. Review completed services,
                  materials and additions. If anything is missing, stop and
                  reconcile the customer agreement before billing.
                </p>
                {o.job.lines.map((l) => (
                  <div key={l.code} className="entry">
                    <div className="bar">
                      <strong>{l.name}</strong>
                      <b>{usd(l.amount)}</b>
                    </div>
                    {l.qty} × {usd(l.unit)}
                    <p>{l.description}</p>
                  </div>
                ))}
              </>
            ) : (
              <>
                {!term && !category && (
                  <div className="tools">
                    {[
                      ...new Set([
                        ...o.recent.slice(0, 2),
                        ...o.frequent,
                        ...o.recent,
                      ]),
                    ]
                      .filter((id) => !rows.some((l) => l.item === id))
                      .slice(0, 3)
                      .map((id) => {
                        const item = o.items.find((x) => x.id === id);
                        return (
                          item && (
                            <button
                              className="quiet"
                              type="button"
                              key={id}
                              onClick={() =>
                                set([...rows, newLine(item.type, item)])
                              }
                            >
                              + {item.name}
                              <small>
                                {item.cents
                                  ? usd(item.cents)
                                  : "Individual quote"}{" "}
                                ·{" "}
                                {item.id === item.serviceCode
                                  ? "Published"
                                  : "Internal"}
                              </small>
                            </button>
                          )
                        );
                      })}
                  </div>
                )}
                <div className="grid">
                  <label>
                    Search catalog
                    <input
                      type="search"
                      value={term}
                      placeholder="Service, item or SKU"
                      onChange={(e) => filter(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") e.preventDefault();
                      }}
                    />
                  </label>
                  <label>
                    Category
                    <select
                      value={category}
                      onChange={(e) => choose(e.target.value)}
                    >
                      <option value="">All categories</option>
                      {[...new Set(o.items.map((i) => i.category))].map((c) => (
                        <option key={c}>{c}</option>
                      ))}
                    </select>
                  </label>
                </div>
                <label>
                  Add item
                  <select
                    value=""
                    onChange={(e) => {
                      const item = o.items.find((i) => i.id === e.target.value);
                      if (item) set([...rows, newLine(item.type, item)]);
                    }}
                  >
                    <option value="">
                      {available.length
                        ? "Choose from the catalog"
                        : "No matching items"}
                    </option>
                    {available.map((i) => (
                      <option key={i.id} value={i.id}>
                        {i.name} · {i.cents ? usd(i.cents) : "Individual quote"}{" "}
                        · {i.id === i.serviceCode ? "Published" : "Internal"}
                      </option>
                    ))}
                  </select>
                </label>
                {term.trim() && (
                  <div className="tools" aria-live="polite">
                    {available.slice(0, 3).map((item) => (
                      <button
                        type="button"
                        className="quiet"
                        key={item.id}
                        onClick={() => {
                          set([...rows, newLine(item.type, item)]);
                          filter("");
                        }}
                      >
                        + {item.name} ·{" "}
                        {item.cents ? usd(item.cents) : "Individual quote"}
                      </button>
                    ))}
                  </div>
                )}
                {[
                  { title: "Recent", ids: o.recent },
                  { title: "Frequent", ids: o.frequent },
                ]
                  .filter((g) => g.ids.length)
                  .map((g) => (
                    <details key={g.title}>
                      <summary>{g.title} items</summary>
                      <div className="tools">
                        {g.ids.map((id) => {
                          const item = o.items.find((i) => i.id === id);
                          return (
                            item && (
                              <button
                                type="button"
                                key={id}
                                className="quiet"
                                onClick={() =>
                                  set([...rows, newLine(item.type, item)])
                                }
                              >
                                {item.name}
                              </button>
                            )
                          );
                        })}
                      </div>
                    </details>
                  ))}
                <div className="tools">
                  {["Service", "Material", "Other approved charge"].map((t) => (
                    <button
                      key={t}
                      type="button"
                      className="quiet"
                      onClick={() => set([...rows, newLine(t)])}
                    >
                      +{" "}
                      {t === "Service"
                        ? "Custom item"
                        : t === "Material"
                          ? t
                          : "Approved charge"}
                    </button>
                  ))}
                </div>
                {rows.map((l, i) => {
                  const item = o.items.find((it) => it.id === l.item);
                  const update = (patch: Partial<InputLine>) =>
                    set(rows.map((r, n) => (n === i ? { ...r, ...patch } : r)));
                  const move = (to: number) => {
                    const next = [...rows];
                    next.splice(i, 1);
                    next.splice(to, 0, l);
                    set(next);
                  };
                  const locked = item?.serviceCode === "fresh-home";
                  let amount = "—";
                  try {
                    amount = usd(lineAmount(l.qty, money(l.price)));
                  } catch {}
                  return (
                    <fieldset key={i}>
                      <legend>
                        {i + 1}. {l.name || l.type} · {amount}
                      </legend>
                      {!!l.item &&
                        (!item ||
                          String(item.version) !== l.version ||
                          (item.priceRevision &&
                            item.priceRevision !== l.priceRevision)) && (
                          <p role="alert">
                            This catalog item has changed. Remove and reselect
                            it before saving.
                          </p>
                        )}
                      {!l.item && (
                        <div className="grid">
                          <label>
                            Item name
                            <input
                              required
                              value={l.name}
                              maxLength={120}
                              onChange={(e) => update({ name: e.target.value })}
                            />
                          </label>
                          <label>
                            Item type
                            <select
                              value={l.type}
                              onChange={(e) => update({ type: e.target.value })}
                            >
                              {types.map((t) => (
                                <option key={t}>{t}</option>
                              ))}
                            </select>
                          </label>
                        </div>
                      )}
                      <label>
                        Description
                        <textarea
                          value={l.description}
                          maxLength={l.save ? 600 : 1000}
                          required={!!l.save}
                          onChange={(e) =>
                            update({ description: e.target.value })
                          }
                        />
                      </label>
                      {!locked && Number.isInteger(Number(l.qty)) && (
                        <div className="tools">
                          <button
                            className="quiet"
                            type="button"
                            aria-label={
                              "Decrease quantity of " + (l.name || l.type)
                            }
                            disabled={Number(l.qty) <= 1}
                            onClick={() =>
                              update({ qty: String(Number(l.qty) - 1) })
                            }
                          >
                            −1
                          </button>
                          <button
                            className="quiet"
                            type="button"
                            aria-label={
                              "Increase quantity of " + (l.name || l.type)
                            }
                            disabled={Number(l.qty) >= 999}
                            onClick={() =>
                              update({ qty: String(Number(l.qty) + 1) })
                            }
                          >
                            +1
                          </button>
                        </div>
                      )}
                      <div className="grid quantity-price">
                        <label>
                          Quantity {item?.unit && "(" + item.unit + ")"}
                          <input
                            required
                            disabled={locked}
                            inputMode="decimal"
                            value={l.qty}
                            onChange={(e) => update({ qty: e.target.value })}
                          />
                        </label>
                        <label>
                          Unit price (USD)
                          <input
                            required
                            disabled={locked}
                            inputMode="decimal"
                            value={l.price}
                            onChange={(e) => update({ price: e.target.value })}
                          />
                        </label>
                      </div>
                      <div className="grid">
                        <label>
                          Tax classification
                          <input
                            value={l.tax}
                            maxLength={64}
                            onChange={(e) => update({ tax: e.target.value })}
                          />
                        </label>
                        {item?.serviceCode && item.kind === "STARTING" && (
                          <label>
                            Line discount
                            <select
                              value={l.linePolicy}
                              onChange={(e) =>
                                update({ linePolicy: e.target.value })
                              }
                            >
                              <option value="">No line discount</option>
                              {discounts.map((v) => (
                                <option key={v} value={v}>
                                  {v} · 10%
                                </option>
                              ))}
                            </select>
                          </label>
                        )}
                      </div>
                      {!l.item && (
                        <label className="confirm">
                          <input
                            type="checkbox"
                            checked={!!l.save}
                            onChange={(e) =>
                              update({ save: e.target.checked ? "yes" : "" })
                            }
                          />
                          Save to catalog
                        </label>
                      )}
                      <div className="tools">
                        <button
                          type="button"
                          className="quiet"
                          onClick={() => move(i - 1)}
                          disabled={i === 0}
                        >
                          Move up
                        </button>
                        <button
                          type="button"
                          className="quiet"
                          onClick={() => move(i + 1)}
                          disabled={i === rows.length - 1}
                        >
                          Move down
                        </button>
                        <button
                          type="button"
                          className="quiet"
                          onClick={() => set([...rows, { ...l, save: "" }])}
                        >
                          Duplicate
                        </button>
                        <button
                          type="button"
                          className="quiet"
                          onClick={() => set(rows.filter((_, n) => n !== i))}
                        >
                          Remove
                        </button>
                      </div>
                    </fieldset>
                  );
                })}
                {special && (
                  <label className="confirm">
                    <input
                      key={[
                        person,
                        property,
                        state,
                        rows.map((r) => r.item).join(","),
                      ].join(":")}
                      name="verified"
                      type="checkbox"
                      value="yes"
                      required
                    />
                    I confirmed the applicable conditions. Bundle requires one
                    residential HVAC system up to 1,000 sq ft and a standard
                    dryer. Odor control only after cleaning.
                  </label>
                )}
                <div className="grid">
                  <label>
                    Eligible service discount
                    <select
                      value={policy}
                      onChange={(e) => setPolicy(e.target.value)}
                    >
                      <option value="">No document discount</option>
                      {discounts.map((d) => (
                        <option key={d} value={d}>
                          {d} · 10%
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Fixed equivalent (optional)
                    <input
                      value={fixed}
                      inputMode="decimal"
                      placeholder="Must equal 10%"
                      onChange={(e) => setFixed(e.target.value)}
                    />
                  </label>
                </div>
                <small>
                  Confirm eligibility for one discount. Packages, individual
                  pricing and materials are excluded.
                </small>
              </>
            )}
          </section>
          <section className="paper">
            <h2>Document details</h2>
            {(mode === "sale" || s?.saleDate) && (
              <label>
                Actual service date
                <input
                  type="date"
                  name="saleDate"
                  required
                  defaultValue={s?.saleDate || today()}
                  max={today()}
                />
              </label>
            )}
            {mode === "sale" &&
              person &&
              person !== "new" &&
              history?.stamp && (
                <div className="entry" key={history.stamp}>
                  <strong>Check for an existing bill</strong>
                  <p>
                    This customer has prior records. Review the latest matches
                    before creating a separate sale.
                  </p>
                  <div className="tools">
                    {history.job && (
                      <a
                        target="_blank"
                        rel="noopener"
                        href={"/admin/crm/jobs/" + history.job.id}
                      >
                        Job {history.job.reference}
                      </a>
                    )}
                    {history.doc && (
                      <a
                        target="_blank"
                        rel="noopener"
                        href={"/admin/finance?item=" + history.doc.id}
                      >
                        {history.doc.number}
                      </a>
                    )}
                    <a
                      target="_blank"
                      rel="noopener"
                      href={"/admin/finance?customer=" + person}
                    >
                      All documents
                    </a>
                  </div>
                  <label className="confirm">
                    <input
                      required
                      type="checkbox"
                      name="separateSale"
                      value={history.stamp}
                    />
                    This is separate work.
                  </label>
                </div>
              )}
            <div className="grid">
              <label>
                {kind === "INVOICE" ? "Due date" : "Valid through"}
                <input
                  type="date"
                  name="due"
                  required
                  defaultValue={doc?.due || today()}
                />
              </label>
              <label>
                Synthetic tax
                <select
                  value={tax === rule?.id ? tax : ""}
                  onChange={(e) => setTax(e.target.value)}
                >
                  <option value="">Pending · not configured</option>
                  {rule && (
                    <option value={rule.id}>
                      Test · {rule.region} · {rule.bps} bps
                    </option>
                  )}
                </select>
              </label>
            </div>
            <small>
              The test rule applies to the full discounted amount.
              Classifications are descriptive only.
            </small>
            <label>
              Terms
              <textarea
                name="terms"
                required
                maxLength={1800}
                defaultValue={
                  s?.terms || "Sample for review only. No payment required."
                }
              />
            </label>
            <label>
              Customer-facing notes
              <textarea name="notes" maxLength={1200} defaultValue={s?.notes} />
            </label>
          </section>
        </div>
        <aside className="review">
          <section className="paper">
            <strong>Test document · USD</strong>
            {summary ? (
              <>
                <div className="bar">
                  Subtotal <b>{usd(summary.subtotal)}</b>
                </div>
                <div className="bar">
                  Discount <b>{usd(summary.discount)}</b>
                </div>
                <div className="bar">
                  Tax{" "}
                  <b>{summary.bps === null ? "Pending" : usd(summary.tax)}</b>
                </div>
              </>
            ) : (
              <p>Check item prices, quantities and discounts.</p>
            )}
            <p>
              Save to preview. A draft does not issue a document or record a
              payment.
            </p>
          </section>
        </aside>
      </div>
      <div className="sticky-total">
        {error && (
          <p role="alert">
            {error}{" "}
            {error.includes("Information has changed") && (
              <button type="button" disabled={busy} onClick={refresh}>
                Review updated details
              </button>
            )}
            <a
              href={
                existing
                  ? "/admin/finance?item=" + existing
                  : "/admin/finance?tab=" +
                    (kind === "INVOICE" ? "Invoices" : "Estimates")
              }
              target="_blank"
              rel="noopener"
            >
              {existing
                ? "Open existing invoice"
                : "Check history in a new tab"}
            </a>
          </p>
        )}
        <div className="bar">
          <strong aria-live="polite">
            Total {summary ? usd(summary.total) : "—"}
          </strong>
          <div className="tools">
            <button disabled={busy || finding || !!existing}>
              {busy
                ? "Saving…"
                : mode === "sale"
                  ? "Save draft & review payment"
                  : "Save draft & preview"}
            </button>
            <button
              type="button"
              disabled={busy}
              className="quiet"
              onClick={back}
            >
              Back
            </button>
          </div>
        </div>
      </div>
    </form>
  );
}
