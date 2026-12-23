"use client";
import { useEffect, useRef, useState, type FormEvent } from "react";
import type { receiptOptions } from "../server/crm/quick-receipt.ts";
import { methods, usd } from "./finance.ts";
import { dollars } from "./finance-lines.ts";
import { money } from "./operations.ts";
import type { Data } from "./shared.ts";
import { useUnsaved, useConnectionNotice } from "./unsaved.ts";

type Review = Awaited<ReturnType<typeof receiptOptions>>;
type Props = {
  job: string;
  item: string;
  customer: string;
  api: (action: string, b: Data) => Promise<unknown>;
};
const home = "/admin/finance";
const invoice = (id: string) => home + "?item=" + id;
export const receiptLink = (id: string) => invoice(id) + "&new=receipt";
export const viewReceipt = (id: string, payment: string) =>
  invoice(id) + "#receipt-" + payment;

export function QuickReceipt({ job, item, customer, api }: Props) {
  const [review, set] = useState<Review>(),
    [error, warn] = useState("");
  const back = item
    ? invoice(item)
    : job
      ? "/admin/crm/jobs/" + job
      : customer
        ? "/admin/crm/customers/" + customer
        : home;
  useEffect(() => {
    let live = true;
    api("receiptOptions", { job, id: item, customer })
      .then((data) => {
        if (!live) return;
        const result = data as Review;
        if (
          result.kind === "ready" &&
          result.state === "ISSUED" &&
          result.paid > 0 &&
          result.total === result.paid &&
          !result.adjusted &&
          result.receipts.length === 1
        ) {
          location.replace(viewReceipt(result.id, result.receipts[0].id));
          return;
        }
        set(result);
      })
      .catch((e) => {
        if (live) warn(e.message);
      });
    return () => {
      live = false;
    };
  }, [api, item, job, customer]);
  if (error)
    return (
      <div className="paper">
        <p role="alert">{error}</p>
        <a href={back}>Back to record</a>
      </div>
    );
  if (!review)
    return <p role="status">Checking existing invoices and receipts…</p>;
  if (review.kind === "ready")
    return <PaymentForm api={api} r={review} back={back} />;
  return (
    <section className="paper">
      <h2>
        {job
          ? "Choose the document for this job"
          : "Choose a completed job or invoice"}
      </h2>
      {job && (
        <p>
          Review the documents below. Convert any accepted estimate before
          recording payment.
        </p>
      )}
      {!job && (
        <div className="tools">
          <a className="button" href={home + "?new=sale&customer=" + customer}>
            Quick sale · no job
          </a>
          <a href={home + "?tab=Invoices&customer=" + customer}>
            Search all invoices
          </a>
          <a href="/admin/crm/jobs">Find job</a>
        </div>
      )}
      {review.more && (
        <p>Showing the latest 20 of each type. Search for older records.</p>
      )}
      {review.jobs.map((j) => (
        <div className="entry" key={j.id}>
          <a href={home + "?new=receipt&job=" + j.id}>
            {j.name} · Job {j.reference}
          </a>
          <small>{j.address}</small>
        </div>
      ))}
      {review.invoices.map((d) => (
        <div key={d.id} className="entry">
          <a href={d.kind === "INVOICE" ? receiptLink(d.id) : invoice(d.id)}>
            {d.name} · {d.number} ·{" "}
            {d.state === "VOID"
              ? "Void"
              : d.paid === d.total
                ? "View receipt"
                : (d.paid > 0 ? "Partially paid" : d.state) +
                  " · " +
                  usd(d.total - d.paid)}
          </a>
          <small>{[d.job, d.address].filter(Boolean).join(" · ")}</small>
        </div>
      ))}
      {!review.jobs.length && !review.invoices.length && (
        <p>No matching records.</p>
      )}
      <p>
        <a href={back}>Cancel</a>
      </p>
    </section>
  );
}

function PaymentForm({
  r,
  back,
  api,
}: {
  r: Extract<Review, { kind: "ready" }>;
  back: string;
  api: Props["api"];
}) {
  const [key] = useState(() => crypto.randomUUID());
  const [busy, wait] = useState(false),
    [error, warn] = useState(""),
    [dirty, mark] = useState(false);
  const [dates, change] = useState(() => r.serviceDays.map((d) => d.reported));
  const saved = useUnsaved(dirty),
    notice = useConnectionNotice();
  const feedback = useRef<HTMLParagraphElement>(null);
  const balance = r.state === "VOID" ? 0 : r.total - r.paid;
  const [amount, setAmount] = useState(dollars(balance));
  const valid =
    money(amount) > 0 && money(amount) <= balance && !/^0\d/.test(amount);
  const issue = r.state !== "ISSUED";
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy || !valid) return;
    const form = e.currentTarget;
    const button = (e.nativeEvent as SubmitEvent).submitter;
    if (!(button instanceof HTMLButtonElement) || button.name !== "confirm")
      return;
    const data = Object.fromEntries(new FormData(form, button)) as Data;
    form.querySelector<HTMLInputElement>("[name=password]")!.value = "";
    wait(true);
    warn("");
    try {
      const result = (await api("quickReceipt", {
        ...data,
        requestKey: key,
        job: r.job,
        id: r.id,
        version: r.version,
        stamp: r.stamp,
        serviceDays: JSON.stringify(dates),
        reason: "Owner confirmed receipt of a synthetic payment",
      })) as { id: string; payment: string };
      saved();
      location.replace(viewReceipt(result.id, result.payment));
    } catch (e) {
      warn((e as Error).message);
      wait(false);
      requestAnimationFrame(() => feedback.current?.focus());
    }
  }
  return (
    <div className="paper receipt-form">
      <b>{r.name}</b> · {r.reference || r.number}
      <small>{r.address}</small>
      {r.serviceLabel && <small>{r.serviceLabel}</small>}
      {r.lines.map((l) => (
        <div key={l.code} className="bar">
          <span>
            {l.qty !== 1 && l.qty + " × "}
            {l.name}
          </span>
          <b>{usd(l.amount)}</b>
        </div>
      ))}
      {!!r.discount && (
        <div className="bar">
          Discount <b>−{usd(r.discount)}</b>
        </div>
      )}
      {!!r.fees && (
        <div className="bar">
          Fees <b>{usd(r.fees)}</b>
        </div>
      )}
      {r.bps === null ? (
        <small>Sample · tax pending</small>
      ) : (
        <div className="bar">
          Sample tax <b>{usd(r.tax)}</b>
        </div>
      )}
      <div className="sum">
        <div className="bar">
          Total <b>{usd(r.total)}</b>
        </div>
        <div className="bar">
          Previously paid (net) <b>{usd(r.paid)}</b>
        </div>
        <div className="bar">
          Balance due <strong>{usd(balance)}</strong>
        </div>
      </div>
      {r.id && (
        <a href={invoice(r.id)}>
          {r.number} ·{" "}
          {r.state === "VOID"
            ? "Voided"
            : !balance
              ? "Paid"
              : r.paid > 0
                ? "Partially paid"
                : r.state}
        </a>
      )}
      {r.adjusted && (
        <p role="status">
          This invoice has adjustments. Check refunds and reversals before
          recording another payment.
        </p>
      )}
      {r.receipts.map((p) => (
        <div className="bar" key={p.id}>
          <a className="button quiet" href={viewReceipt(r.id, p.id)}>
            View receipt · {p.number}
          </a>
          <small>
            {p.day} · {p.method} · {usd(p.amount)}
          </small>
        </div>
      ))}
      {r.review && <p role="alert">{r.review}</p>}
      {balance > 0 && !r.review ? (
        <form
          method="post"
          onKeyDown={(e) => {
            if (
              e.key === "Enter" &&
              e.target instanceof HTMLInputElement &&
              ["text", "password", "radio"].includes(e.target.type)
            )
              e.preventDefault();
          }}
          onSubmit={submit}
          aria-busy={busy}
          onChange={() => mark(true)}
        >
          {/* Native implicit submission targets the first submitter. Keep date-picker Enter local. */}
          <button type="submit" hidden disabled aria-hidden="true" />
          <div inert={busy}>
            {r.serviceDays.map((d, i) => (
              <label key={d.visit}>
                Service date {dates.length > 1 ? "· Visit " + (i + 1) : ""}
                <input
                  type="date"
                  required
                  max={r.now}
                  value={dates[i]}
                  onChange={(e) =>
                    change(dates.map((v, k) => (i === k ? e.target.value : v)))
                  }
                />
              </label>
            ))}
            {r.serviceDays.some(
              (d, i) => !d.reported || d.reported !== dates[i],
            ) && (
              <label>
                How did you verify the date?
                <input name="dateReason" maxLength={300} required />
              </label>
            )}
            {issue && (
              <details>
                <summary>Invoice details · due {r.due}</summary>
                <p>Bill to {r.billing}</p>
                <p>{r.terms}</p>
              </details>
            )}
            <fieldset>
              <legend>Payment method</legend>
              <div className="tenders">
                {methods.map((m) => (
                  <label key={m}>
                    <input type="radio" name="method" required value={m} />
                    {m}
                  </label>
                ))}
              </div>
            </fieldset>
            <div className="grid">
              <label>
                Amount received (USD)
                <input
                  name="amount"
                  aria-invalid={!valid}
                  aria-describedby="receipt-amount-status"
                  inputMode="decimal"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  required
                />
              </label>
              <label>
                Payment date (ET)
                <input
                  type="date"
                  name="day"
                  min={r.issued || r.now}
                  max={r.now}
                  required
                  defaultValue={r.now}
                />
              </label>
            </div>
            <small id="receipt-amount-status" aria-live="polite">
              {valid
                ? "Balance after payment " + usd(balance - money(amount))
                : !/^(0|[1-9]\d{0,6})(\.\d{1,2})?$/.test(amount)
                  ? "Use dollars and up to two decimal places, for example 80.00."
                  : "Enter more than zero, up to " + usd(balance) + "."}
            </small>
            <details>
              <summary>Optional reference and notes</summary>
              <label>
                Non-bank reference
                <input name="reference" autoComplete="off" maxLength={40} />
              </label>
              <label>
                Internal notes
                <input name="note" autoComplete="off" maxLength={500} />
              </label>
            </details>
            <small>Manual test only. Never enter card or bank details.</small>
            <label>
              Current staff password
              <input
                name="password"
                type="password"
                autoComplete="current-password"
                required
              />
            </label>
            <p>
              Confirm you received {valid ? usd(money(amount)) : "the payment"}.{" "}
              {issue
                ? "This issues the sample invoice and records payment. "
                : ""}
              No money or messages are sent.
            </p>
          </div>
          {notice && <p role="status">{notice}</p>}
          {error && (
            <p role="alert" tabIndex={-1} ref={feedback}>
              {error}{" "}
              <a
                target="_blank"
                rel="noopener"
                href={r.id ? invoice(r.id) : back}
              >
                Check history in a new tab
              </a>
            </p>
          )}
          <div className="tools">
            <button disabled={busy || !valid} name="confirm" value="yes">
              {busy ? "Saving…" : "Confirm Payment & Create Receipt"}
            </button>
            <button
              type="button"
              className="quiet"
              disabled={busy}
              onClick={() => {
                saved();
                location.assign(back);
              }}
            >
              Cancel
            </button>
          </div>
        </form>
      ) : (
        <p>
          <a href={back}>Back to record</a>
        </p>
      )}
    </div>
  );
}
