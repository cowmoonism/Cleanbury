import "server-only";
import { serviceLabel, type Snapshot } from "../../crm/finance.ts";
import type { Data } from "../../crm/shared.ts";
import { digest, type Tx } from "../staff/runtime.ts";
import {
  billingReview,
  compose,
  composeOptions,
  current,
} from "./finance-compose.ts";
import { check, fields, id } from "./mutations.ts";
import { totalLines } from "../../crm/finance-lines.ts";

const terms = "Sample for review only. No payment required.";

// An existing invoice can originate from the earlier estimate workflow.
// A direct receipt must never turn such a draft into payment for open work.
export function jobReview(jobId: string | null, stage?: string) {
  return jobId && stage !== "COMPLETED"
    ? "This job is not complete. Review the work and close the job before creating a receipt."
    : "";
}

async function jobScope(tx: Tx, job: string, now: string) {
  const source = (await composeOptions(tx, { mode: "compose", job: id(job) }))
    .job!;
  const { jobStamp, customerStamp, propertyStamp, revision } = source;
  const stamps = {
    jobStamp,
    customerStamp,
    propertyStamp,
    revision: String(revision),
  };
  return {
    source,
    stamps,
    stamp: digest(JSON.stringify([job, stamps, now, terms])),
  };
}

// The chooser never silently picks a document for a customer or a job with
// multiple settlements. Once selected, the write pins the exact document.
export async function receiptOptions(tx: Tx, b: Data, now: string) {
  fields(b, "job id customer");
  check(!b.customer || (!b.job && !b.id));
  const job = b.job ? id(b.job) : "";
  let invoice = b.id ? id(b.id) : "";
  if (!invoice) {
    const customerId = b.customer ? id(b.customer) : undefined;
    const docs = await tx.financeDoc.findMany({
      where: {
        customerId,
        jobId: job || undefined,
        OR: [{ kind: "INVOICE" }, { state: "ACCEPTED" }],
      },
      orderBy: [{ created: "desc" }, { id: "desc" }],
      take: 21,
      select: {
        id: true,
        number: true,
        snapshot: true,
        state: true,
        total: true,
        paid: true,
        kind: true,
      },
    });
    if (!job || docs.length > 1 || docs[0]?.kind === "ESTIMATE") {
      const jobs = job
        ? []
        : await tx.job.findMany({
            where: {
              customerId,
              stage: "COMPLETED",
              finance: {
                none: { OR: [{ kind: "INVOICE" }, { state: "ACCEPTED" }] },
              },
            },
            orderBy: [{ updatedAt: "desc" }, { id: "desc" }],
            take: 21,
            select: {
              id: true,
              reference: true,
              closedSite: true,
              property: {
                select: {
                  customer: { select: { firstName: true, lastName: true } },
                },
              },
            },
          });
      return {
        kind: "choose" as const,
        more: docs.length > 20 || jobs.length > 20,
        jobs: jobs.slice(0, 20).map((j) => ({
          id: j.id,
          reference: j.reference,
          address: j.closedSite,
          name: [j.property.customer.firstName, j.property.customer.lastName]
            .filter(Boolean)
            .join(" "),
        })),
        invoices: docs.slice(0, 20).map(({ snapshot, ...doc }) => {
          const { name, address, job } = snapshot as unknown as Snapshot;
          return { ...doc, name, address, job };
        }),
      };
    }
    invoice = docs[0]?.id || "";
  }
  if (!invoice) {
    const { source, stamp } = await jobScope(tx, job, now);
    const { name, address, lines, policy, discount, serviceDays, reference } =
      source;
    const { total } = totalLines(lines, policy, 0, null, discount);
    return {
      kind: "ready" as const,
      job,
      id: "",
      version: "",
      stamp,
      name,
      address,
      billing: address,
      terms,
      due: now,
      lines,
      discount,
      total,
      paid: 0,
      serviceDays,
      reference,
      now,
      tax: 0,
      bps: null,
      fees: 0,
      number: "",
      state: "NEW",
      issued: null,
      receipts: [],
      adjusted: false,
      review: "",
      serviceLabel: "",
      earlierService: false,
    };
  }
  const doc = await tx.financeDoc.findFirstOrThrow({
    where: { id: invoice, jobId: job || undefined, kind: "INVOICE" },
    include: {
      job: { select: { stage: true } },
      payments: {
        orderBy: [{ at: "desc" }, { number: "desc" }],
        select: {
          id: true,
          number: true,
          kind: true,
          amount: true,
          day: true,
          method: true,
        },
      },
    },
  });
  const {
    name,
    address,
    billing,
    terms: invoiceTerms,
    lines,
    discount,
    tax,
    bps,
    fees,
    job: reference,
    reviewRequired,
    saleDate,
    serviceDays,
  } = doc.snapshot as unknown as Snapshot;
  const review = doc.state === "DRAFT" ? await billingReview(tx, doc) : null;
  return {
    kind: "ready" as const,
    job: doc.jobId || "",
    id: invoice,
    version: String(doc.version),
    stamp: review?.stamp || "",
    name,
    address,
    billing,
    terms: invoiceTerms,
    due: doc.due,
    lines,
    discount,
    total: doc.total,
    paid: doc.paid,
    serviceDays: [],
    earlierService: Boolean(
      (saleDate && saleDate < (doc.issued || now)) ||
      serviceDays?.some((s) => s.date < (doc.issued || now)),
    ),
    reference,
    now,
    tax,
    bps,
    fees,
    number: doc.number,
    state: doc.state,
    issued: doc.issued,
    receipts: doc.payments.filter((p) => p.kind === "PAYMENT"),
    adjusted: doc.payments.some((p) => p.kind !== "PAYMENT"),
    review:
      jobReview(doc.jobId, doc.job?.stage) ||
      (review &&
      (!review.active ||
        review.changed ||
        review.changedItems ||
        reviewRequired ||
        doc.due < now)
        ? "Review billing details, items and due date on this draft before issue."
        : ""),
    serviceLabel: serviceLabel(doc.snapshot as unknown as Snapshot),
  };
}

export async function receiptDraft(
  tx: Tx,
  actor: string,
  b: Data,
  now: string,
) {
  check(!b.id && !b.version && b.job);
  const { stamps, stamp } = await jobScope(tx, b.job, now);
  current(stamp === b.stamp);
  return compose(tx, actor, {
    ...stamps,
    kind: "INVOICE",
    job: b.job,
    serviceDays: b.serviceDays,
    dateReason: b.dateReason,
    terms,
    due: now,
  });
}
