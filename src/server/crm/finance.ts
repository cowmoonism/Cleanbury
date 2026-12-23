import "server-only";
import { randomUUID, randomBytes } from "node:crypto";
import type { FinanceDoc, Prisma } from "../../../generated/prisma/client.ts";
import { digest, type Tx } from "../staff/runtime.ts";
import type { Data } from "../../crm/shared.ts";
import {
  access,
  methods,
  transactionHistory,
  status,
  type Snapshot,
  type Scope,
  type DocumentView,
} from "../../crm/finance.ts";
import { today } from "../../crm/time.ts";
import { check, fields, id } from "./mutations.ts";
import {
  calculate,
  cents,
  day,
  paymentTiming,
  safe,
  uniqueServices,
} from "./money.ts";
import { list, staffLabels } from "./finance-list.ts";
import { Conflict } from "./schedule.ts";
import {
  compose,
  composeFields,
  composeOptions,
  saleHistory,
  billingReview,
  current as checkCurrent,
  stale,
} from "./finance-compose.ts";
import { company } from "../../crm/items.ts";
import { checkItemText } from "./items.ts";
import { financeEnabled } from "../release.ts";
import { allocate, recipientReview, runMock } from "./document-delivery.ts";
import { heldServices } from "../launch.ts";
import { receiptOptions, receiptDraft, jobReview } from "./quick-receipt.ts";

function allow(ok: unknown): asserts ok {
  if (!ok) throw Error();
}
async function scope(tx: Tx, jobId: string) {
  const job = await tx.job.findUniqueOrThrow({
    where: { id: id(jobId) },
    include: {
      items: true,
      property: { include: { customer: true } },
      visits: {
        where: { stage: "COMPLETED" },
        select: {
          id: true,
          entries: {
            where: { action: { in: ["submit", "approve"] } },
            select: { action: true, version: true, payload: true },
          },
        },
      },
    },
  });
  const p = job.property,
    c = p.customer;
  check(
    !job.provisional,
    "This job already has agreed pricing. Use the completed job invoice or review a change order.",
  );
  check(
    !(await tx.financeDoc.count({
      where: { jobId, kind: "INVOICE", sourceId: null },
    })),
    "Review the existing job invoice.",
  );
  check(
    job.stage !== "CANCELLED" && !p.archivedAt && !c.archivedAt,
    "This job is inactive.",
  );
  const offers = (
    await tx.service.findMany({
      where: { active: true, code: { notIn: heldServices } },
      select: {
        code: true,
        name: true,
        prices: {
          where: { effectiveFrom: { lte: new Date() } },
          orderBy: { effectiveFrom: "desc" },
          take: 1,
          select: {
            kind: true,
            cents: true,
            effectiveFrom: true,
            currency: true,
          },
        },
      },
    })
  ).flatMap(({ code, name, prices: [v] }) =>
    v?.currency === "USD"
      ? [
          {
            code,
            name,
            kind: v.kind,
            cents: v.cents,
            effectiveFrom: v.effectiveFrom.toISOString(),
          },
        ]
      : [],
  );
  const suggestions = job.visits.flatMap((v) =>
    v.entries.flatMap((e) => {
      if (
        e.action !== "submit" ||
        !v.entries.some(
          (a) =>
            a.action === "approve" &&
            (a.payload as { revision: number }).revision === e.version,
        )
      )
        return [];
      const { report } = e.payload as {
        report: { suggestions: { service: string }[] };
      };
      return report.suggestions.map((s, i) => ({
        key: v.id + ":" + e.version + ":" + i,
        service: s.service,
      }));
    }),
  );
  const options: Scope = {
    reference: job.reference,
    codes: job.items.map((i) => i.serviceCode),
    offers,
    suggestions,
    region: p.state,
    rules: await tx.financeTax.findMany({
      where: { region: p.state },
      orderBy: { at: "desc" },
      take: 1,
      select: { id: true, bps: true },
    }),
  };
  const address = [p.street, p.unit, p.city, p.state, p.zip]
    .filter(Boolean)
    .join(", ");
  return {
    options: {
      ...options,
      scopeStamp: digest(
        JSON.stringify([
          job.id,
          job.updatedAt,
          p.updatedAt,
          c.updatedAt,
          options.offers.map((o) => [o.code, o.effectiveFrom]).sort(),
          options.codes.toSorted(),
          options.suggestions.map((v) => v.key).sort(),
        ]),
      ),
    },
    customerId: c.id,
    propertyId: p.id,
    client: {
      name: [c.firstName, c.lastName].filter(Boolean).join(" "),
      contact: [c.phone, c.email].filter(Boolean).join(" · "),
      address,
      job: job.reference,
    },
  };
}
async function proposal(tx: Tx, jobId: string, b: Data) {
  const { options, client, customerId, propertyId } = await scope(tx, jobId);
  checkCurrent(b.scopeStamp === options.scopeStamp);
  const snapshot = {
    company,
    region: options.region,
    ...client,
    ...calculate(b, options),
    terms: safe(b.terms, 1800),
    notes: safe(b.notes, 1200),
    billing: safe(b.billing, 400) || client.address,
  };
  check(
    snapshot.terms && day(b.due) >= today(),
    "Supply terms and a current expiration date.",
  );
  for (const line of snapshot.lines)
    checkItemText(line.name + " " + line.description);
  checkItemText(snapshot.feeNote + " " + snapshot.terms + " " + snapshot.notes);
  return {
    due: b.due,
    snapshot,
    total: snapshot.total,
    customerId,
    propertyId,
  };
}

export async function finance(
  tx: Tx,
  actor: string,
  role: string,
  action: string,
  b: Data,
) {
  allow(financeEnabled() && access(role));
  if (action === "processMock" || action === "cancelMock") {
    allow(role === "OWNER");
    fields(b, "requestKey");
    return runMock(tx, actor, id(b.requestKey), action === "cancelMock");
  }
  const manager = role === "MANAGER",
    books = role === "ACCOUNTANT",
    owner = role === "OWNER",
    now = today();
  if (action === "list") return list(tx, role, b, now);
  const quick = action === "quickReceipt";
  if (action === "saleHistory") {
    allow(owner);
    return saleHistory(tx, b);
  }
  if (quick || action === "receiptOptions") {
    allow(owner);
    if (!quick) return receiptOptions(tx, b, now);
  }
  if (action === "options") {
    if (b.mode === "compose") {
      allow(owner);
      return composeOptions(tx, b);
    }
    allow(!books);
    fields(b, "job");
    return (await scope(tx, b.job)).options;
  }
  if (action === "detail" || action === "pdf") {
    fields(b, action === "pdf" ? "id payment" : "id");
    const doc = await tx.financeDoc.findUniqueOrThrow({
      where: { id: id(b.id) },
      include: {
        source: { select: { id: true, number: true } },
        derived: { select: { id: true, number: true } },
        entries: {
          orderBy: { version: "desc" },
          select: {
            actor: true,
            actorName: true,
            actorRole: true,
            reason: true,
            version: true,
            at: true,
            operation: true,
            snapshot: true,
          },
        },
        payments: { orderBy: [{ at: "asc" }, { number: "asc" }] },
      },
    });
    allow(owner || !doc.ownerOnly);
    allow(
      doc.kind === "ESTIMATE"
        ? !books || ["ACCEPTED", "CONVERTED"].includes(doc.state)
        : !manager,
    );
    const view = {
      ...doc,
      derived: manager ? null : doc.derived,
      deliveries:
        owner && action === "detail"
          ? await tx.financeDelivery.findMany({
              where: { docId: doc.id },
              select: {
                document: true,
                version: true,
                attempt: true,
                requestKey: true,
                attempts: {
                  select: { attempt: true, state: true, at: true },
                  orderBy: { attempt: "desc" },
                },
                actor: true,
                at: true,
              },
              orderBy: { at: "desc" },
            })
          : [],
      status: status(doc, now),
    } as unknown as DocumentView;
    if (action === "detail") {
      if (doc.state === "DRAFT" && doc.kind === "INVOICE")
        view.review = await billingReview(tx, doc);
      if (owner) Object.assign(view, await recipientReview(tx, doc.customerId));
      const transactions = transactionHistory(view);
      for (const entry of view.entries) {
        const p = transactions?.get(entry.version);
        if (p)
          entry.transaction = {
            number: p.number,
            method: p.method,
            amount: p.amount,
            kind: p.kind,
          };
      }
      const label = await staffLabels(
        tx,
        view.deliveries.map((row) => row.actor),
      );
      for (const row of view.deliveries) row.actor = label(row.actor);
      for (const row of [...doc.entries, ...doc.payments])
        row.actor =
          row.actorName && row.actorRole
            ? row.actorName +
              " · " +
              row.actorRole[0] +
              row.actorRole.slice(1).toLowerCase()
            : "Author not recorded";
      return view;
    }
    if (b.payment)
      allow(
        doc.payments.some(
          (p) => p.id === id(b.payment) && p.kind === "PAYMENT",
        ),
      );
    return { print: view, payment: b.payment };
  }
  const key = id(b.requestKey),
    reason = safe(b.reason),
    hash = digest(
      JSON.stringify([
        action,
        Object.entries(b).sort(([a], [c]) => a.localeCompare(c)),
      ]),
    );
  check(reason, "Give the reason or evidence for this entry.");
  const base = "requestKey reason",
    common = base + " id version",
    quote =
      " scopeStamp lines policy rule fees feeNote due terms notes billing";
  if (
    [
      "compose",
      "editLines",
      "duplicate",
      "issuePay",
      "mock",
      "resend",
    ].includes(action)
  )
    allow(owner);
  if (action === "mock" || action === "resend") {
    fields(
      b,
      common + " payment previous recipient recipientReviewed recipientStamp",
    );
    const prior = await tx.financeDelivery.findUnique({
      where: { requestKey: key },
    });
    if (prior) {
      allow(prior.actor === actor && prior.digest === hash);
      return { id: prior.docId };
    }
    const d = await tx.financeDoc.findUniqueOrThrow({
      where: { id: id(b.id) },
    });
    check(
      String(d.version) === b.version &&
        ["APPROVED", "SENT", "ACCEPTED", "ISSUED", "CONVERTED"].includes(
          d.state,
        ),
      "Refresh or approve this document before testing delivery.",
    );
    const { recipient, recipientStamp } = await recipientReview(
      tx,
      d.customerId,
    );
    checkCurrent(b.recipientStamp === recipientStamp);
    check(
      recipient && b.recipientReviewed === "yes" && b.recipient === recipient,
      "Review the current customer email before continuing.",
    );
    const document = b.payment
      ? (
          await tx.paymentEntry.findFirstOrThrow({
            where: { id: id(b.payment), docId: d.id, kind: "PAYMENT" },
          })
        ).number
      : d.number;
    const where = { docId: d.id, version: d.version, document };
    const count = await tx.financeDelivery.count({ where });
    check(
      action === "mock"
        ? count === 0
        : count > 0 && String(count) === b.previous,
      "Already simulated. Refresh to request another test.",
    );
    const last = await tx.financeDelivery.findFirst({
      where,
      orderBy: { attempt: "desc" },
      include: { attempts: { orderBy: { attempt: "desc" }, take: 1 } },
    });
    check(
      !["QUEUED", "RETRY"].includes(last?.attempts[0]?.state ?? ""),
      "Resolve the pending simulation before repeating it.",
    );
    await tx.financeDelivery.create({
      data: {
        ...where,
        recipientStamp,
        actor,
        reason,
        attempt: count + 1,
        attempts: { create: { attempt: 0, state: "QUEUED" } },
        requestKey: key,
        digest: hash,
      },
    });
    return { id: d.id };
  }
  if (action === "tax") {
    allow(owner);
    fields(b, base + " region bps");
    check(
      ["CT", "MA", "RI"].includes(b.region) &&
        /^(0|[1-9]\d{0,3}|10000)$/.test(b.bps),
    );
    const prior = await tx.financeTax.findUnique({
      where: { requestKey: key },
    });
    if (prior) {
      check(prior.actor === actor && prior.digest === hash);
      return { id: prior.id };
    }
    return tx.financeTax.create({
      data: {
        requestKey: key,
        digest: hash,
        region: b.region,
        bps: Number(b.bps),
        actor,
        note: reason,
      },
      select: { id: true },
    });
  }
  const old = await tx.financeEvent.findUnique({
    where: { actor_requestKey: { actor, requestKey: key } },
    include: {
      doc: {
        select: {
          ownerOnly: true,
          kind: true,
          derived: { select: { id: true } },
        },
      },
    },
  });
  if (old) {
    allow(
      (owner || !old.doc.ownerOnly) &&
        old.digest === hash &&
        (old.doc.kind === "INVOICE" || action === "convert"
          ? !manager
          : !books),
    );
    if (quick) {
      const p = await tx.paymentEntry.findFirstOrThrow({
        where: { id: key, actor, docId: old.docId, kind: "PAYMENT" },
        select: { id: true },
      });
      return { id: old.docId, payment: p.id };
    }
    return { id: action === "convert" ? old.doc.derived!.id : old.docId };
  }
  async function journal(d: FinanceDoc, op = action, k = key) {
    const evidence =
      op === "compose" && b.job && b.dateReason
        ? safe(reason + " · Service dates: " + safe(b.dateReason, 300))
        : op === "issue" && b.retainSnapshot === "yes"
          ? safe(reason + " · Original draft details reconfirmed")
          : reason;
    await tx.$executeRaw`INSERT INTO "FinanceEvent"("docId",actor,operation,reason,version,"requestKey",digest,snapshot)
 SELECT id,${actor},${op},${evidence},version,${k}::uuid,${hash},to_jsonb(d) FROM "FinanceDoc" d WHERE id=${d.id}::uuid`;
    return { id: d.id };
  }
  if (quick) {
    fields(
      b,
      common +
        " job stamp serviceDays dateReason day amount reference note method",
    );
  }
  let prepared: FinanceDoc | undefined;
  if (action === "compose" || (quick && !b.id)) {
    if (!quick) fields(b, base + composeFields);
    const data = quick
      ? await receiptDraft(tx, actor, b, now)
      : await compose(tx, actor, b);
    prepared = await tx.financeDoc.create({
      data: {
        ...data,
        number: await allocate(tx, data.kind === "ESTIMATE" ? "EST" : "INV"),
        state: "DRAFT",
        ownerOnly: true,
      },
    });
    const result = await journal(
      prepared,
      data.kind === "ESTIMATE" ? "create" : "compose",
      quick ? randomUUID() : key,
    );
    if (!quick) return result;
  }
  if (action === "create") {
    allow(!books);
    fields(b, base + " job" + quote);
    const data = await proposal(tx, b.job, b);
    return journal(
      await tx.financeDoc.create({
        data: {
          ...data,
          number: await allocate(tx, "EST"),
          kind: "ESTIMATE",
          state: "DRAFT",
          jobId: b.job,
        },
      }),
    );
  }
  const d =
    prepared ??
    (await tx.financeDoc.findUniqueOrThrow({ where: { id: id(b.id) } }));
  allow(owner || !d.ownerOnly);
  const estimate = d.kind === "ESTIMATE",
    s = d.snapshot as unknown as Snapshot;
  allow(estimate ? (action === "convert" ? !manager : !books) : !manager);
  if (quick) {
    check(
      !estimate &&
        (d.jobId ?? "") === b.job &&
        (d.state === "DRAFT" || d.state === "ISSUED") &&
        d.paid < d.total,
      "Check the selected invoice and its remaining balance.",
    );
    if (d.jobId && !prepared) {
      const job = await tx.job.findUniqueOrThrow({
        where: { id: d.jobId },
        select: { stage: true },
      });
      const review = jobReview(d.jobId, job.stage);
      check(!review, review);
    }
    action = d.state === "DRAFT" ? "issuePay" : "pay";
    const { day, amount, reference, note, method } = b;
    b = {
      requestKey: key,
      reason,
      id: d.id,
      version: prepared ? String(d.version) : b.version,
      day,
      amount,
      reference,
      note,
      method,
      ...(action === "issuePay"
        ? {
            reviewStamp: prepared
              ? (await billingReview(tx, d)).stamp
              : b.stamp,
          }
        : {}),
    };
  }
  if (String(d.version) !== b.version) throw new Conflict(stale);
  const expired = status(d, now) === "EXPIRED";
  const update = (data: Prisma.FinanceDocUpdateInput) =>
    tx.financeDoc.update({
      where: { id: d.id, version: d.version },
      data: { ...data, version: { increment: 1 } },
    });
  if (action === "editLines") {
    allow(d.ownerOnly && d.state === "DRAFT" && !d.jobId && !d.sourceId);
    fields(b, common + composeFields);
    const { due, snapshot, total } = await compose(tx, actor, b, d);
    return journal(await update({ due, snapshot, total }));
  }
  if (action === "duplicate") {
    allow(!estimate);
    fields(b, common);
    const c = await tx.customer.findFirstOrThrow({
      where: { id: d.customerId, archivedAt: null },
    });
    const snapshot = {
      ...s,
      job: "",
      reviewRequired: true,
      notes: "",
      revision: 0,
      company,
      name: [c.firstName, c.lastName].filter(Boolean).join(" "),
      contact: [c.phone, c.email].filter(Boolean).join(" · "),
      lines: s.lines.map((l, i) => ({
        ...l,
        code: l.code.startsWith("addition-") ? "copy-" + i : l.code,
        recommendation: "",
      })),
    };
    delete snapshot.serviceDate;
    delete snapshot.saleDate;
    delete snapshot.serviceDays;
    return journal(
      await tx.financeDoc.create({
        data: {
          snapshot,
          customerId: d.customerId,
          propertyId: d.propertyId,
          kind: "INVOICE",
          state: "DRAFT",
          total: d.total,
          due: now,
          number: await allocate(tx, "INV"),
          ownerOnly: true,
        },
      }),
    );
  }
  if (action === "revise") {
    fields(b, common + quote);
    allow(estimate && d.state === "DRAFT" && d.jobId);
    const { due, total, snapshot } = await proposal(tx, d.jobId, b);
    return journal(await update({ due, total, snapshot }));
  }
  if (action === "convert" || action === "correct" || action === "amend") {
    fields(b, common + " due terms notes billing");
    allow(
      action === "convert"
        ? estimate && d.state === "ACCEPTED"
        : action === "amend"
          ? !estimate && d.state === "DRAFT"
          : owner && !estimate && d.state === "VOID",
    );
    check(
      day(b.due) >= now && safe(b.terms, 1800),
      "Enter payment terms and a valid due date.",
    );
    const snapshot = {
      ...s,
      terms: safe(b.terms, 1800),
      notes: safe(b.notes, 1200),
      billing: safe(b.billing, 400) || s.billing,
    };
    checkItemText(snapshot.terms + " " + snapshot.notes);
    if (action === "amend")
      return journal(await update({ due: b.due, snapshot }));
    if (estimate) await journal(await update({ state: "CONVERTED" }));
    const draft = await tx.financeDoc.create({
      data: {
        kind: "INVOICE",
        state: "DRAFT",
        number: await allocate(tx, "INV"),
        jobId: d.jobId,
        customerId: d.customerId,
        propertyId: d.propertyId,
        ownerOnly: d.ownerOnly,
        sourceId: d.id,
        due: b.due,
        total: s.total,
        snapshot,
      },
    });
    return journal(
      draft,
      estimate ? "draft" : "correct",
      estimate ? randomUUID() : key,
    );
  }
  if (estimate) {
    fields(b, common);
    const transitions: Record<string, [string[], string]> = {
      submit: [["DRAFT"], "PENDING"],
      approve: [["PENDING"], "APPROVED"],
      sent: [["APPROVED"], "SENT"],
      reopen: [["PENDING", "APPROVED", "SENT"], "DRAFT"],
      accept: [["APPROVED", "SENT"], "ACCEPTED"],
      decline: [["APPROVED", "SENT"], "DECLINED"],
      cancel: [["DRAFT", "PENDING", "APPROVED", "SENT"], "CANCELLED"],
    };
    allow(
      Object.hasOwn(transitions, action) &&
        transitions[action][0].includes(d.state) &&
        (!expired || ["cancel", "reopen"].includes(action)),
    );
    if (
      action === "approve" &&
      (s.discount || s.fees || s.lines.some((l) => l.unit !== l.cents))
    )
      allow(owner);
    if (action === "accept" && d.jobId) {
      const { options } = await scope(tx, d.jobId);
      const existing = await tx.serviceReservation.findMany({
        where: { jobId: d.jobId },
      });
      uniqueServices([
        ...existing.map((r) => r.code),
        ...s.lines.map((l) => l.code),
      ]);
      for (const l of s.lines) {
        if (l.recommendation) {
          check(
            options.suggestions.some((o) => o.key === l.recommendation) &&
              !options.codes.includes(l.code),
          );
          uniqueServices([...options.codes, l.code]);
          await tx.jobLine.create({
            data: {
              jobId: d.jobId,
              serviceCode: l.code,
              name: l.name,
              kind: l.kind as Prisma.JobLineUncheckedCreateInput["kind"],
              currency: "USD",
              effectiveFrom: new Date(l.effectiveFrom),
              cents: l.cents,
            },
          });
        }
        await tx.serviceReservation.create({
          data: {
            jobId: d.jobId,
            code: l.code,
            estimateId: d.id,
            recommendation: l.recommendation || null,
          },
        });
      }
    }
    return journal(await update({ state: transitions[action][1] }));
  }
  let current = d;
  if (action === "issue" || action === "issuePay") {
    check(
      !s.reviewRequired,
      "Review copied items, discount eligibility and tax before issuing.",
    );
    if (action === "issue") fields(b, common + " reviewStamp retainSnapshot");
    check(
      d.state === "DRAFT" && d.due >= now,
      "Review draft status and due date.",
    );
    check(
      !s.lines.some((l) => heldServices.includes(l.code)),
      "Restricted treatments cannot be issued.",
    );
    for (const l of s.lines) checkItemText(l.name + " " + l.description);
    checkItemText(s.terms + " " + s.notes + " " + s.feeNote);
    const review = await billingReview(tx, d);
    checkCurrent(review.active && review.stamp === b.reviewStamp);
    check(
      !review.changedItems,
      "The item catalog changed. Review your lines and save the updated draft before issue.",
    );
    check(
      !review.changed || b.retainSnapshot === "yes",
      "Review the updated customer and property before keeping the original document details.",
    );
    current = await update({ state: "ISSUED", issued: now });
    if (action === "issue") return journal(current);
    await journal(current, "issue", quick ? randomUUID() : key);
  }
  if (action === "void") {
    fields(b, common);
    allow(owner && d.state === "ISSUED" && d.paid === 0);
    return journal(await update({ state: "VOID" }));
  }
  const paying = action === "pay" || action === "issuePay";
  allow(
    current.state === "ISSUED" &&
      (paying || (owner && ["refund", "reverse"].includes(action))),
  );
  fields(
    b,
    common +
      (action === "issuePay" ? " reviewStamp retainSnapshot" : "") +
      " day amount reference note " +
      (paying ? "method" : "original"),
  );
  const amount = Number(cents(b.amount)),
    reference =
      safe(b.reference).toUpperCase() ||
      "AUTO-" +
        randomBytes(12)
          .toString("hex")
          .toUpperCase()
          .replace(/\d/g, (n) => String.fromCharCode(71 + Number(n)));
  check(
    paymentTiming(b.day, current.issued, now) === "within-window",
    "Use the actual date between invoice issue and today (Eastern time). If you received money earlier, stop and ask for accounting review. Do not change the payment date.",
  );
  check(
    /^[A-Z][A-Z0-9-]{2,39}$/.test(reference) &&
      !/[0-9]{7}/.test(reference.replaceAll("-", "")),
    "Use a short unique non-bank reference.",
  );
  const original = paying
    ? null
    : await tx.paymentEntry.findFirstOrThrow({
        where: { id: id(b.original), docId: d.id, kind: "PAYMENT" },
      });
  const method = original?.method ?? b.method,
    paid = d.paid + (original ? -amount : amount);
  if (original) {
    const used = await tx.paymentEntry.aggregate({
      _sum: { amount: true },
      where: { original: original.id },
    });
    const remaining = original.amount - (used._sum.amount || 0);
    check(
      b.day >= original.day &&
        amount <= remaining &&
        (action !== "reverse" || amount === remaining),
      "Check original payment date and refundable amount. Reverse the full remaining amount.",
    );
  }
  check(
    methods.includes(method) && paid >= 0 && paid <= d.total,
    "Check payment method and remaining amount.",
  );
  check(
    !(await tx.paymentEntry.findUnique({ where: { reference } })),
    "That reference is already recorded.",
  );
  const note = safe(b.note);
  check(
    !/\d{7}|\b(?:security code|passcode|bank account|expiration date|expiry date)\b/i.test(
      note.replace(/[.-]/g, ""),
    ),
    "Do not enter payment credentials or account details.",
  );
  const payment = await tx.paymentEntry.create({
    data: {
      // A replay resolves the exact receipt even after later payments or refunds.
      ...(quick ? { id: key } : {}),
      number: await allocate(tx, original ? "ADJ" : "RCT"),
      actor,
      docId: d.id,
      kind: original
        ? action === "refund"
          ? "REFUND"
          : "REVERSAL"
        : "PAYMENT",
      original: original?.id,
      day: b.day,
      amount,
      reference,
      method,
      note,
    },
  });
  if (action === "issuePay" || quick) {
    const updated = await tx.financeDoc.update({
      where: { id: d.id, version: current.version },
      data: { paid, version: { increment: 1 } },
    });
    const result = await journal(updated, "pay", quick ? key : randomUUID());
    return quick ? { ...result, payment: payment.id } : result;
  }
  return journal(await update({ paid }));
}
