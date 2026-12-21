"use client";
import { useRef, useState } from "react";
import type { JobInfo } from "../server/crm/operations.ts";
import {
  approvalMethods,
  preliminary,
  parseRates,
  dollars,
  selectData,
  type Offer,
  type Quote,
} from "./operations.ts";
import type { Data } from "./shared.ts";
import { discounts } from "./finance.ts";
import { api } from "./order-api.ts";
import "./order.css";

type Calc = ReturnType<typeof preliminary>;
type Edit = (name: string, value: string) => void;
const usd = (amount: number) => (amount ? (amount / 100).toFixed(2) : "");
const active = (j: JobInfo) =>
  j.visits.filter((v) => !["CANCELLED", "NO_SHOW"].includes(v.stage));
function summary(q: Calc) {
  return q.lines
    .map(
      (x) =>
        (x.quantity > 1 ? x.quantity + " × " : "") +
        x.name +
        " · " +
        (x.agreed ? dollars(x.agreed) : "Individual"),
    )
    .join(" / ");
}
export function ApprovalMethod({
  value,
  change,
}: {
  value: string;
  change: Edit;
}) {
  return (
    <label>
      Customer confirmation method
      <select
        required
        name="approvalMethod"
        value={value || ""}
        onChange={(e) => change("approvalMethod", e.target.value)}
      >
        <option value="">Select method</option>
        {approvalMethods.map((x) => (
          <option key={x}>{x}</option>
        ))}
      </select>
    </label>
  );
}
export function Pricing({ b, p, change }: { b: Data; p: Calc; change: Edit }) {
  const manual = p.lines.filter((x) => x.amount === null),
    overrides = b.overrides?.split(",").filter(Boolean) || [],
    rates = parseRates(b.rates);
  const parts = p.lines.some((l) =>
    ["PLUS_PARTS", "PARTS_LABOR"].includes(l.kind),
  );
  const codes = p.lines.map((x) => x.code);
  const duct = codes.some((c) => c === "duct" || c === "residential-duct");
  const suggest =
    duct &&
    p.lines.every((x) => x.quantity === 1) &&
    codes.includes("dryer") &&
    b.kind === "Residential" &&
    Number(b.sizeSqFt) > 0 &&
    Number(b.sizeSqFt) <= 1000 &&
    b.hvac === "1" &&
    b.dryer === "Standard" &&
    !b.policy &&
    !overrides.length;
  return (
    <div className="price-tools">
      {suggest && (
        <aside>
          Standard home and dryer vent. Confirm that both services meet all
          bundle conditions.
          <button
            type="button"
            onClick={() =>
              change(
                "codes",
                [
                  ...codes.filter(
                    (c) => !["dryer", "duct", "residential-duct"].includes(c),
                  ),
                  "fresh-home",
                ].join(","),
              )
            }
          >
            Apply Eligible Bundle · $279
          </button>
        </aside>
      )}
      {p.lines
        .filter(
          (x) =>
            x.kind === "STARTING" &&
            (x.amount !== null || overrides.includes(x.code)),
        )
        .map((l) => (
          <label className="tick" key={l.code}>
            <input
              type="checkbox"
              checked={overrides.includes(l.code)}
              onChange={(e) =>
                change(
                  "overrides",
                  (e.target.checked
                    ? [...overrides, l.code]
                    : overrides.filter((c) => c !== l.code)
                  ).join(","),
                )
              }
            />{" "}
            Individual pricing · {l.name}
          </label>
        ))}
      {manual.map((l) => (
        <label key={l.code}>
          {l.name} ·{" "}
          {["PLUS_PARTS", "PARTS_LABOR"].includes(l.kind)
            ? "Labor"
            : "Individual price"}{" "}
          (USD{l.quantity > 1 ? " per unit" : ""})
          {l.cents ? " · from " + dollars(l.cents) : ""}
          <input
            required
            name={manual.length === 1 ? "custom" : "line-" + l.code}
            inputMode="decimal"
            value={(manual.length === 1 ? b.custom : rates[l.code]) || ""}
            onChange={(e) =>
              manual.length === 1
                ? change("custom", e.target.value)
                : change(
                    "rates",
                    JSON.stringify({ ...rates, [l.code]: e.target.value }),
                  )
            }
          />
        </label>
      ))}
      {p.manual && (
        <label>
          Scope and quote basis
          {codes.includes("deep") ? " · note the condition assessed" : ""}
          <input
            name="explanation"
            required
            maxLength={400}
            value={b.explanation || ""}
            onChange={(e) => change("explanation", e.target.value)}
          />
        </label>
      )}
      <details open={parts || !!b.materials || !!b.materialNote}>
        <summary>Add Materials</summary>
        <label>
          Parts or materials (USD)
          <input
            name="materials"
            required={parts}
            inputMode="decimal"
            value={b.materials || ""}
            onChange={(e) => change("materials", e.target.value)}
          />
        </label>
        <label>
          Parts or materials included
          <input
            name="materialNote"
            required={parts}
            maxLength={400}
            value={b.materialNote || ""}
            onChange={(e) => change("materialNote", e.target.value)}
          />
        </label>
      </details>
    </div>
  );
}
function Difference({ q, p, extra }: { q: Calc; p: Calc; extra: number }) {
  const bundled = (a: Calc) => a.lines.some((l) => l.code === "fresh-home");
  const components = (a: Calc) =>
    a.lines.flatMap((l) =>
      l.code === "fresh-home"
        ? [
            { code: "duct", name: "Air Duct Cleaning" },
            { code: "dryer", name: "Dryer Vent Cleaning" },
          ]
        : [
            {
              code: l.code === "residential-duct" ? "duct" : l.code,
              name: l.name,
            },
          ],
    );
  const changed = (a: Calc, z: Calc) =>
    components(a)
      .filter((l) => !components(z).some((x) => x.code === l.code))
      .map((l) => l.name)
      .join(", ") || "None";
  return (
    <div className="price-summary">
      <p>
        Original total <b>{dollars(q.total + extra)}</b>
      </p>
      <p>Added services · {changed(p, q)}</p>
      <p>Removed services · {changed(q, p)}</p>
      <p>
        Price adjustments ·{" "}
        {p.lines
          .flatMap((l) => {
            const old = q.lines.find((x) => x.code === l.code);
            return old && old.agreed !== l.agreed
              ? [
                  l.name +
                    " " +
                    (old.agreed ? dollars(old.agreed) : "Individual") +
                    " → " +
                    dollars(l.agreed),
                ]
              : [];
          })
          .join(", ") || "None"}
      </p>
      {bundled(p) && (
        <p>
          Fresh Home Bundle includes Air Duct Cleaning and Dryer Vent Cleaning.
          Both are priced together.
        </p>
      )}
      <p>Updated services · {summary(p)}</p>
      <p>
        Materials · {dollars(q.materials || 0)} → {dollars(p.materials || 0)}{" "}
        {p.materialNote}
      </p>
      {extra > 0 && <p>Already approved extras · {dollars(extra)}</p>}
      <p>
        Discount · {dollars(q.discount)} → {dollars(p.discount)} {p.policy}
      </p>
      <h3>Updated total {dollars(p.total + extra)}</h3>
      <b>
        Difference {p.total >= q.total ? "+" : "−"}
        {dollars(Math.abs(p.total - q.total))}
      </b>
    </div>
  );
}
export function History({
  q,
  authors,
}: {
  q: NonNullable<JobInfo["provisional"]>;
  authors: JobInfo["authors"];
}) {
  return (
    <details className="price-tools">
      <summary>Agreed scope &amp; change history</summary>
      <p>{summary(q)}</p>
      <p>{q.explanation}</p>
      {q.materials > 0 && (
        <p>
          Materials · {q.materialNote} · {dollars(q.materials)}
        </p>
      )}
      {q.approved && (
        <p>
          {q.approved.method} · {q.approved.at} ·{" "}
          {authors[q.approved.actor] || "Staff member unavailable"}
        </p>
      )}
      {q.history?.map((h, i) => (
        <details key={i}>
          <summary>
            {h.decision} · {h.at}
          </summary>
          <p>
            Previous · {summary(h.before)} · {h.before.explanation}{" "}
            {h.before.materialNote}
          </p>
          <p>
            {h.before.approved?.at} {h.before.approved?.method}
          </p>
          <Difference q={h.before} p={h.proposed} extra={h.extras} />
          <p>
            {h.reason} · {h.proposed.explanation} · {h.method} ·{" "}
            {authors[h.actor] || "Staff member unavailable"}
          </p>
        </details>
      ))}
    </details>
  );
}
export function orderDraft(q: Quote): Data {
  const manual = q.lines.filter((x) => x.amount === null);
  return {
    ...selectData(q.scope, "sizeSqFt hvac dryer chimney kind odor"),
    codes: q.lines.map((x) => x.code).join(","),
    policy: q.policy,
    quantities: JSON.stringify(
      Object.fromEntries(q.lines.map((l) => [l.code, String(l.quantity || 1)])),
    ),
    custom:
      manual.length === 1 ? usd(q.custom / (manual[0].quantity || 1)) : "",
    rates: JSON.stringify(
      Object.fromEntries(
        manual
          .filter(() => manual.length > 1)
          .map((x) => [x.code, usd(x.agreed / (x.quantity || 1))]),
      ),
    ),
    overrides: manual
      .filter((x) => x.kind === "STARTING")
      .map((x) => x.code)
      .join(","),
    explanation: q.explanation || "",
    materials: usd(q.materials),
    materialNote: q.materialNote || "",
  };
}
export function resetRates(
  k: string,
  v: string,
  old: Data,
  offers: Offer[],
): Data {
  if (k === "codes" || k === "overrides" || k === "quantities") {
    const codes = (k === "codes" ? v : old.codes || "").split(",");
    const overrides = (k === "overrides" ? v : old.overrides || "")
      .split(",")
      .filter((c) => codes.includes(c))
      .join(",");
    const manual = (b: Data) =>
      preliminary(offers, b).lines.filter((x) => x.amount === null);
    const before = manual(old),
      after = manual({ ...old, [k]: v, overrides });
    const values = parseRates(old.rates);
    const retained = Object.fromEntries(
      after.map((x) => [
        x.code,
        before.length === 1 && before[0].code === x.code
          ? old.custom
          : values[x.code],
      ]),
    );
    return {
      overrides,
      ...(old.quantities
        ? {
            quantities: JSON.stringify(
              Object.fromEntries(
                Object.entries(
                  parseRates(k === "quantities" ? v : old.quantities),
                ).filter(([key]) => codes.includes(key)),
              ),
            ),
          }
        : {}),
      custom: after.length === 1 ? retained[after[0].code] || "" : "",
      rates: after.length > 1 ? JSON.stringify(retained) : "",
      explanation: after.some((x) => before.some((l) => l.code === x.code))
        ? old.explanation || ""
        : "",
    };
  }
  return ["sizeSqFt", "hvac", "dryer", "chimney", "kind"].includes(k)
    ? {
        rates: "",
        custom: "",
        explanation: "",
      }
    : {};
}
function OrderEditor({
  j,
  q,
  done,
}: {
  j: JobInfo;
  q: Quote;
  done: () => void;
}) {
  const [b, set] = useState(() => orderDraft(q)),
    [error, fail] = useState(""),
    [busy, lock] = useState(false),
    [review, show] = useState(false);
  const display = useRef<HTMLDialogElement>(null),
    intent = useRef("");
  const p = preliminary(j.choices, b),
    codes = b.codes.split(",").filter(Boolean);
  const extra = j.additions
    .filter((x) => x.decision === "Approved" && !x.withdrawal)
    .reduce((n, x) => n + x.cents, 0);
  function change(k: string, v: string) {
    fail("");
    show(false);
    set((old) => ({
      ...old,
      ...resetRates(k, v, old, j.choices),
      decision: "",
      consent: "",
      approvalMethod: "",
      [k]: v,
    }));
  }
  const toggle = (code: string) =>
    change(
      "codes",
      (codes.includes(code)
        ? codes.filter((x) => x !== code)
        : [...codes, code]
      ).join(","),
    );
  async function save() {
    if (busy) return;
    const payload = {
      ...selectData(
        b,
        "sizeSqFt hvac dryer chimney codes rates custom overrides materials materialNote explanation odor policy reason approvalMethod consent decision quantities",
      ),
      id: j.id,
      version: String(j.revision),
      siteVersion: String(j.property.version),
      slots: JSON.stringify(active(j).map((v) => [v.id, v.version])),
      total: String(p.total),
      quote: JSON.stringify(p.lines.map((l) => l.revision)),
    };
    if (!intent.current) intent.current = crypto.randomUUID();
    lock(true);
    fail("");
    try {
      await api("changeOrder", { ...payload, requestKey: intent.current });
      done();
    } catch (e) {
      fail((e as Error).message);
    } finally {
      lock(false);
    }
  }
  return (
    <div className="price-tools">
      <h3>Edit Pricing</h3>
      {p.lines.map((l) => (
        <div key={l.code}>
          {l.quantity > 1 ? l.quantity + " × " : ""}
          {l.name} · {l.agreed ? dollars(l.agreed) : "Quote needed"}{" "}
          <button
            type="button"
            aria-label={"Remove Service · " + l.name}
            onClick={() => toggle(l.code)}
          >
            Remove Service
          </button>
        </div>
      ))}
      <label>
        + Add Service
        <select value="" onChange={(e) => toggle(e.target.value)}>
          <option value="" disabled>
            Choose a service
          </option>
          {j.choices
            .filter((x) => !codes.includes(x.code))
            .map((x) => (
              <option key={x.code} value={x.code}>
                {x.name}
              </option>
            ))}
        </select>
      </label>
      <details>
        <summary>On-site conditions</summary>
        <label>
          Area (sq ft)
          <input
            value={b.sizeSqFt}
            inputMode="numeric"
            onChange={(e) => change("sizeSqFt", e.target.value)}
          />
        </label>
        <label>
          HVAC systems
          <input
            value={b.hvac}
            inputMode="numeric"
            onChange={(e) => change("hvac", e.target.value)}
          />
        </label>
        {(["dryer", "chimney"] as const).map((k) => (
          <label key={k}>
            {k === "dryer" ? "Dryer vent" : "Chimney"}
            <select value={b[k]} onChange={(e) => change(k, e.target.value)}>
              <option value="">Unknown</option>
              <option>{k === "dryer" ? "Standard" : "One wood-burning"}</option>
              <option>Other</option>
            </select>
          </label>
        ))}
      </details>
      {codes.includes("deodorize") && (
        <label>
          <input
            type="checkbox"
            checked={b.odor === "yes"}
            onChange={(e) => change("odor", e.target.checked ? "yes" : "")}
          />{" "}
          Confirm permitted non-antimicrobial odor control after cleaning
        </label>
      )}
      <Pricing b={b} change={change} p={p} />
      <label>
        Apply Eligible Discount
        <select
          value={b.policy || ""}
          onChange={(e) => change("policy", e.target.value)}
        >
          <option value="">No discount</option>
          {b.policy && (p.manual || codes.includes("fresh-home")) && (
            <option value={b.policy}>{b.policy} · remove to continue</option>
          )}
          {!p.manual &&
            !codes.includes("fresh-home") &&
            discounts.map((d) => <option key={d}>{d}</option>)}
        </select>
      </label>
      <label>
        Reason for change
        <input
          maxLength={400}
          value={b.reason || ""}
          onChange={(e) => change("reason", e.target.value)}
        />
      </label>
      {p.error ? (
        <p role="status">{p.error}</p>
      ) : (
        <button
          type="button"
          disabled={!b.reason?.trim()}
          onClick={() => show(true)}
        >
          Review Updated Total · {dollars(p.total + extra)}
        </button>
      )}
      {review && (
        <>
          <Difference q={q} p={p} extra={extra} />
          <button type="button" onClick={() => display.current?.showModal()}>
            Show customer summary
          </button>
          <dialog
            ref={display}
            className="customer-quote"
            aria-label="Customer summary"
          >
            <h2>Cleanbury · Service estimate</h2>
            <Difference q={q} p={p} extra={extra} />
            <button type="button" onClick={() => display.current?.close()}>
              Return to Owner
            </button>
          </dialog>
          <label>
            Customer decision
            <select
              value={b.decision || ""}
              onChange={(e) =>
                set({ ...b, decision: e.target.value, consent: "" })
              }
            >
              <option value="">Select decision</option>
              <option>Approved</option>
              <option>Declined</option>
            </select>
          </label>
          <ApprovalMethod
            value={b.approvalMethod}
            change={(k, v) => set({ ...b, [k]: v, consent: "" })}
          />
          <p className="decision-total" role="status">
            {b.decision === "Declined" ? (
              <>
                Keep original total <strong>{dollars(q.total + extra)}</strong>
              </>
            ) : (
              <>
                Updated total for approval{" "}
                <strong>{dollars(p.total + extra)}</strong>
              </>
            )}
          </p>
          <label>
            <input
              type="checkbox"
              checked={b.consent === "yes"}
              onChange={(e) =>
                set({ ...b, consent: e.target.checked ? "yes" : "" })
              }
            />{" "}
            I confirm the customer's decision on this exact scope and total
          </label>
          <button
            type="button"
            disabled={
              busy || !b.approvalMethod || !b.decision || b.consent !== "yes"
            }
            onClick={() => void save()}
          >
            {b.decision === "Declined"
              ? "Record refusal · keep original"
              : "Record Customer Approval"}
          </button>
        </>
      )}
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
export function OrderChanges({
  jobId,
  job,
  done,
  ready,
}: {
  jobId: string;
  job?: JobInfo;
  done: () => void;
  ready?: () => boolean;
}) {
  const [current, set] = useState<JobInfo>(),
    [saved, confirmSave] = useState(false),
    [error, fail] = useState("");
  const dirty = useRef(false);
  return (
    <div
      className="price-tools"
      data-editing={!!current?.provisional}
      onChange={() => {
        dirty.current = true;
      }}
    >
      <button
        type="button"
        onClick={async () => {
          if (current) {
            if (
              dirty.current &&
              !confirm("Discard this unsaved change to the job?")
            )
              return;
            set(undefined);
            return;
          }
          if (ready && !ready()) return;
          try {
            fail("");
            confirmSave(false);
            dirty.current = false;
            set(job ?? (await api<JobInfo>("job", { id: jobId })));
          } catch (e) {
            fail((e as Error).message);
          }
        }}
      >
        {current ? "Cancel change" : "+ Add Service / Edit Pricing"}
      </button>
      {error && <p role="alert">{error}</p>}
      {saved && (
        <p role="status">
          Decision saved. Check agreed scope and change history.
        </p>
      )}
      {current?.provisional && (
        <OrderEditor
          j={current}
          q={current.provisional}
          done={() => {
            set(undefined);
            confirmSave(true);
            done();
          }}
        />
      )}
      {current && !current.provisional && (
        <p>This job has no reviewed quote.</p>
      )}
    </div>
  );
}
