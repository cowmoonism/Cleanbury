import { financeEnabled } from "../../src/server/release.ts";
import { methods } from "../../src/crm/finance.ts";
import { local, validDay } from "../../src/crm/time.ts";
import { cents, paymentTiming } from "../../src/server/crm/money.ts";

// Synthetic option B. There is deliberately no storage adapter, write
// permission, API handler, allocation, numbering or posting implementation.
type Observation = {
  evidence: string;
  received: string;
  amount: string;
  method: string;
};
type Review = {
  service: string;
  invoiceIssued: string;
  balance: string;
  recordedAt: Date;
  observations: Observation[];
  reconciledEvidence: ReadonlySet<string>;
  openPeriods: ReadonlySet<string>;
};

export function previewCollections(
  env: Parameters<typeof financeEnabled>[0],
  review: Review,
) {
  if (!env || !financeEnabled(env)) throw Error("Finance Test only");
  const now = local(review.recordedAt).slice(0, 10);
  if (
    !validDay(review.service) ||
    !validDay(review.invoiceIssued) ||
    review.service > review.invoiceIssued ||
    !review.observations.length
  )
    throw Error("Review service and issue dates");
  const seen = new Set(review.reconciledEvidence);
  let available = cents(review.balance);
  return review.observations.map((observation) => {
    const { received, evidence, amount, method } = observation;
    const key = evidence.trim().toUpperCase();
    if (!key || seen.has(key)) throw Error("Missing or duplicate evidence");
    seen.add(key);
    if (!methods.includes(method) || !validDay(received))
      throw Error("Invalid method or date");
    const timing = paymentTiming(received, review.invoiceIssued, now);
    if (timing === "future") throw Error("Future collection");
    const amountCents = cents(amount);
    available -= amountCents;
    if (available < 0n) throw Error("Over-allocation");
    const closed = [received, review.invoiceIssued, now].some(
      (d) => !review.openPeriods.has(d.slice(0, 7)),
    );
    return {
      status: closed
        ? "period review"
        : received < review.service
          ? "deposit review"
          : timing === "pre-issue"
            ? "historical review"
            : "invoice review",
      evidence: key,
      method,
      amountCents,
      service: review.service,
      received,
      invoiceIssued: review.invoiceIssued,
      recordedAt: review.recordedAt.toISOString(),
      receiptIssued: null,
      ledgerPosting: null,
      correctionDate: null,
      accountingPeriod: null,
    };
  });
}
