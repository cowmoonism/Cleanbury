"use client";
import { local } from "./time.ts";
import { useRef, useState } from "react";
import { useUnsaved } from "./unsaved.ts";
import type { JobInfo } from "../server/crm/operations.ts";
import {
  approvalMethods,
  preliminary,
  partialPrice,
  independentAdditions,
  parseRates,
  dollars,
  selectData,
  type Offer,
  type Quote,
} from "./operations.ts";
import { displayText, readable, type Data } from "./shared.ts";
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
function PartialSummary({
  before,
  proposal,
  accepted,
  extra,
}: {
  before: Quote;
  proposal: Calc;
  accepted: Calc;
  extra: number;
}) {
  const additions = independentAdditions(before, proposal);
  const chosen = (code: string) => accepted.lines.some((l) => l.code === code);
  const list = (items: Calc["lines"]) =>
    items.map((l) => l.name + " · " + dollars(l.agreed)).join(", ");
  return (
    <div className="price-summary">
      <p>
        Original total <b>{dollars(before.total + extra)}</b>
      </p>
      <p>Proposed additional work · {list(additions)}</p>
      <p>Accepted items · {list(additions.filter((l) => chosen(l.code)))}</p>
      <p>Declined items · {list(additions.filter((l) => !chosen(l.code)))}</p>
      <p>
        Additional amount <b>{dollars(accepted.total - before.total)}</b>
      </p>
      <h3>New approved total {dollars(accepted.total + extra)}</h3>
    </div>
  );
}
function historicalAuthor(record: { actorName?: string; actorRole?: string }) {
  return record.actorName
    ? displayText(record.actorName) +
        (record.actorRole ? " · " + readable(record.actorRole) : "")
    : "Author not recorded";
}
function decisionTime(at?: string) {
  if (!at) return "";
  const time = new Date(at);
  return Number.isFinite(time.getTime())
    ? local(time) + " ET"
    : "Time not recorded";
}
export function History({ q }: { q: NonNullable<JobInfo["provisional"]> }) {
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
          {q.approved.method} · {decisionTime(q.approved.at)} ·{" "}
          {historicalAuthor(q.approved)}
        </p>
      )}
      {q.history?.map((h, i) => (
        <details key={i}>
          <summary>
            {h.decision} · {decisionTime(h.at)}
          </summary>
          <p>
            Previous · {summary(h.before)} · {h.before.explanation}{" "}
            {h.before.materialNote}
          </p>
          <p>
            {decisionTime(h.before.approved?.at)} {h.before.approved?.method}
          </p>
          {h.accepted ? (
            <PartialSummary
              before={h.before}
              proposal={h.proposed}
              accepted={h.accepted}
              extra={h.extras}
            />
          ) : (
            <Difference q={h.before} p={h.proposed} extra={h.extras} />
          )}
          <p>
            {h.reason} · {h.proposed.explanation} · {h.method} ·{" "}
            {historicalAuthor(h)}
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
  changed,
  inVisit,
}: {
  j: JobInfo;
  q: Quote;
  done: () => void;
  changed: () => void;
  inVisit: boolean;
}) {
  const [b, set] = useState(() => orderDraft(q)),
    [error, fail] = useState(""),
    [busy, lock] = useState(false),
    [review, show] = useState(false);
  const display = useRef<HTMLDialogElement>(null),
    intent = useRef("");
  const p = preliminary(j.choices, b),
    codes = b.codes.split(",").filter(Boolean);
  const additions = independentAdditions(q, p);
  const simple =
    inVisit &&
    additions.length === 1 &&
    !review &&
    !p.lines.some((l) => l.code === "fresh-home" || l.code === "deodorize");
  const partial = b.decision === "Partial";
  const declined = b.declinedCodes?.split(",").filter(Boolean) || [];
  const chosen = partial ? partialPrice(j.choices, b, q, p) : undefined;
  const extra = j.additions
    .filter((x) => x.decision === "Approved" && !x.withdrawal)
    .reduce((n, x) => n + x.cents, 0);
  function change(k: string, v: string) {
    changed();
    fail("");
    show(false);
    set((old) => ({
      ...old,
      ...resetRates(k, v, old, j.choices),
      decision: "",
      declinedCodes: "",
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
  async function save(inPerson = false) {
    if (busy || (partial && !chosen)) return;
    if (inPerson && (!simple || !b.reason?.trim())) return;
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
      ...(chosen
        ? {
            declinedCodes: b.declinedCodes,
            approvedTotal: String(chosen.total + extra),
          }
        : {}),
      quote: JSON.stringify(p.lines.map((l) => l.revision)),
      ...(inPerson && {
        decision: "Approved",
        approvalMethod: "In person",
        consent: "yes",
      }),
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
    <div className="price-tools" inert={busy} aria-busy={busy}>
      <h3>{inVisit ? "Update services" : "Edit Pricing"}</h3>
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
        <summary>Change quantities</summary>
        {p.lines.map((l) =>
          l.code === "fresh-home" ? (
            <p key={l.code}>{l.name} · One package only</p>
          ) : (
            <label key={l.code}>
              Units · {l.name}
              <input
                inputMode="numeric"
                maxLength={3}
                value={parseRates(b.quantities)[l.code] ?? "1"}
                onChange={(e) =>
                  change(
                    "quantities",
                    JSON.stringify({
                      ...parseRates(b.quantities),
                      [l.code]: e.target.value,
                    }),
                  )
                }
              />
            </label>
          ),
        )}
      </details>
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
      {simple && (
        <section
          className="price-summary"
          aria-label="Review additional service"
        >
          <p>Original total · {dollars(q.total + extra)}</p>
          <p>
            Additional service · {additions[0].name} ·{" "}
            {dollars(additions[0].agreed)}
          </p>
          {!!p.discount && (
            <p>
              Discount · {p.policy} · −{dollars(p.discount)}
            </p>
          )}
          <p>
            New total <b>{dollars(p.total + extra)}</b> · Difference +
            {dollars(p.total - q.total)}
          </p>
          <p>
            Use only if the customer approved these services and this exact
            total in person. For a refusal or another method, review the full
            quote below.
          </p>
          <button
            type="button"
            disabled={busy || !b.reason?.trim()}
            onClick={() => void save(true)}
          >
            Record in-person approval · {dollars(p.total + extra)}
          </button>
        </section>
      )}
      {p.error ? (
        <p role="status">{p.error}</p>
      ) : (
        <button
          type="button"
          disabled={!b.reason?.trim()}
          onClick={() => show(true)}
        >
          {simple
            ? "Full quote & other decisions"
            : "Review Updated Total · " + dollars(p.total + extra)}
        </button>
      )}
      {review && (
        <>
          {!partial && <Difference q={q} p={p} extra={extra} />}
          <button
            type="button"
            disabled={partial && !chosen}
            onClick={() => display.current?.showModal()}
          >
            Show customer summary
          </button>
          <dialog
            ref={display}
            className="customer-quote"
            aria-label="Customer summary"
          >
            <h2>Cleanbury · Service estimate</h2>
            {chosen ? (
              <PartialSummary
                before={q}
                proposal={p}
                accepted={chosen}
                extra={extra}
              />
            ) : (
              <Difference q={q} p={p} extra={extra} />
            )}
            <button type="button" onClick={() => display.current?.close()}>
              Return to Owner
            </button>
          </dialog>
          <label>
            Customer decision
            <select
              value={b.decision || ""}
              onChange={(e) =>
                set({
                  ...b,
                  decision: e.target.value,
                  consent: "",
                  declinedCodes: "",
                })
              }
            >
              <option value="">Select decision</option>
              <option>Approved</option>
              {additions.length > 1 && (
                <option value="Partial">Approve some additions</option>
              )}
              <option>Declined</option>
            </select>
          </label>
          {partial && (
            <fieldset>
              <legend>Select the additions the customer declined</legend>
              <p>
                All other services stay in the order. Review the new total
                together.
              </p>
              {additions.map((l) => (
                <label key={l.code} className="tick">
                  <input
                    type="checkbox"
                    checked={declined.includes(l.code)}
                    onChange={(e) =>
                      set({
                        ...b,
                        consent: "",
                        declinedCodes: (e.target.checked
                          ? [...declined, l.code]
                          : declined.filter((code) => code !== l.code)
                        ).join(","),
                      })
                    }
                  />
                  Decline {l.name} · {dollars(l.agreed)}
                </label>
              ))}
              {chosen ? (
                <PartialSummary
                  before={q}
                  proposal={p}
                  accepted={chosen}
                  extra={extra}
                />
              ) : (
                <p role="status">
                  Decline at least one addition and keep at least one, or change
                  the customer decision.
                </p>
              )}
            </fieldset>
          )}
          <ApprovalMethod
            value={b.approvalMethod}
            change={(k, v) => set({ ...b, [k]: v, consent: "" })}
          />
          {!partial && (
            <p className="decision-total" role="status">
              {b.decision === "Declined" ? (
                <>
                  Keep original total{" "}
                  <strong>{dollars(q.total + extra)}</strong>
                </>
              ) : (
                <>
                  Updated total for approval{" "}
                  <strong>{dollars(p.total + extra)}</strong>
                </>
              )}
            </p>
          )}
          <label>
            <input
              type="checkbox"
              disabled={partial && !chosen}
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
              busy ||
              (partial && !chosen) ||
              !b.approvalMethod ||
              !b.decision ||
              b.consent !== "yes"
            }
            onClick={() => void save()}
          >
            {partial
              ? "Record Partial Approval"
              : b.decision === "Declined"
                ? "Record refusal · keep original"
                : "Record Customer Approval"}
          </button>
        </>
      )}
      {error && (
        <p role="alert">
          {error}{" "}
          <a href={"/admin/crm/jobs/" + j.id} target="_blank" rel="noreferrer">
            Check saved decisions in a new tab
          </a>
        </p>
      )}
    </div>
  );
}
export function OrderChanges({
  jobId,
  job,
  done,
  ready,
  inVisit = false,
}: {
  jobId: string;
  job?: JobInfo;
  done: () => void;
  ready?: () => boolean;
  inVisit?: boolean;
}) {
  const [current, set] = useState<JobInfo>(),
    [saved, confirmSave] = useState(false),
    [error, fail] = useState("");
  const [dirty, mark] = useState(false);
  const savedChanges = useUnsaved(dirty);
  return (
    <div
      className="price-tools"
      data-editing={!!current?.provisional}
      data-dirty={dirty}
      onChange={() => {
        mark(true);
      }}
    >
      <button
        type="button"
        onClick={async () => {
          if (current) {
            if (dirty && !confirm("Discard this unsaved change to the job?"))
              return;
            mark(false);
            set(undefined);
            return;
          }
          if (ready && !ready()) return;
          try {
            fail("");
            confirmSave(false);
            mark(false);
            set(job ?? (await api<JobInfo>("job", { id: jobId })));
          } catch (e) {
            fail((e as Error).message);
          }
        }}
      >
        {current ? "Cancel change" : "+ Add Service / Edit Pricing"}
      </button>
      {error && <p role="alert">{error}</p>}
      {dirty && <p role="status">Unsaved service changes</p>}
      {saved && (
        <p role="status">
          Decision saved. Check agreed scope and change history.
        </p>
      )}
      {current?.provisional && (
        <OrderEditor
          inVisit={inVisit}
          changed={() => mark(true)}
          j={current}
          q={current.provisional}
          done={() => {
            savedChanges();
            mark(false);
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
