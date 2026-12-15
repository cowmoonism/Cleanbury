import "server-only";
import { randomUUID, randomBytes } from "node:crypto";
import type { FinanceDoc, Prisma } from "../../../generated/prisma/client.ts";
import { digest, type Tx } from "../staff/runtime.ts";
import type { Data } from "../../crm/shared.ts";
import {
  access,
  methods,
  status,
  type Snapshot,
  type Scope,
  type DocumentView,
} from "../../crm/finance.ts";
import { today } from "../../crm/time.ts";
import { check, fields, id } from "./mutations.ts";
import { calculate, cents, day, safe, uniqueServices } from "./money.ts";
import { list } from "./finance-list.ts";
import { Conflict } from "./schedule.ts";

const number = (prefix: string) =>
  prefix + "-" + randomBytes(6).toString("hex").toUpperCase();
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
    job.stage !== "CANCELLED" && !p.archivedAt && !c.archivedAt,
    "This job is inactive.",
  );
  const offers = (
    await tx.service.findMany({
      where: { active: true },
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
    options,
    client: {
      name: c.firstName + " " + c.lastName,
      contact: [c.phone, c.email].filter(Boolean).join(" · "),
      address,
      job: job.reference,
    },
  };
}
async function proposal(tx: Tx, jobId: string, b: Data) {
  const { options, client } = await scope(tx, jobId);
  const snapshot = {
    ...client,
    ...calculate(b, options),
    terms: safe(b.terms, 1800),
    notes: safe(b.notes, 1200),
    billing: safe(b.billing, 300) || client.address,
  };
  check(
    snapshot.terms && day(b.due) >= today(),
    "Supply terms and a current expiration date.",
  );
  return { due: b.due, snapshot, total: snapshot.total };
}

export async function finance(
  tx: Tx,
  actor: string,
  role: string,
  action: string,
  b: Data,
) {
  allow(access(role));
  const manager = role === "MANAGER",
    books = role === "ACCOUNTANT",
    owner = role === "OWNER",
    now = today();
  if (action === "list") return list(tx, role, b, now);
  if (action === "options") {
    allow(!books);
    fields(b, "job");
    return (await scope(tx, b.job)).options;
  }
  if (action === "detail" || action === "pdf") {
    fields(b, action === "pdf" ? "id payment" : "id");
    const doc = await tx.financeDoc.findUniqueOrThrow({
      where: { id: id(b.id) },
      include: {
        job: { select: { customerId: true } },
        source: { select: { id: true, number: true } },
        derived: { select: { id: true, number: true } },
        entries: {
          orderBy: { version: "desc" },
          select: {
            actor: true,
            reason: true,
            version: true,
            at: true,
            operation: true,
            snapshot: true,
          },
        },
        payments: { orderBy: { at: "asc" } },
      },
    });
    allow(
      doc.kind === "ESTIMATE"
        ? !books || ["ACCEPTED", "CONVERTED"].includes(doc.state)
        : !manager,
    );
    const view = {
      ...doc,
      derived: manager ? null : doc.derived,
      customerId: doc.job.customerId,
      status: status(doc, now),
    } as unknown as DocumentView;
    if (action === "detail") return view;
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
    quote = " lines policy rule fees feeNote due terms notes billing";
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
      doc: { select: { kind: true, derived: { select: { id: true } } } },
    },
  });
  if (old) {
    allow(
      old.digest === hash &&
        (old.doc.kind === "INVOICE" || action === "convert"
          ? !manager
          : !books),
    );
    return { id: action === "convert" ? old.doc.derived!.id : old.docId };
  }
  async function journal(d: FinanceDoc, op = action, k = key) {
    await tx.$executeRaw`INSERT INTO "FinanceEvent"("docId",actor,operation,reason,version,"requestKey",digest,snapshot)
 SELECT id,${actor},${op},${reason},version,${k}::uuid,${hash},to_jsonb(d) FROM "FinanceDoc" d WHERE id=${d.id}::uuid`;
    return { id: d.id };
  }
  if (action === "create") {
    allow(!books);
    fields(b, base + " job" + quote);
    const data = await proposal(tx, b.job, b);
    return journal(
      await tx.financeDoc.create({
        data: {
          ...data,
          number: number("EST"),
          kind: "ESTIMATE",
          state: "DRAFT",
          jobId: b.job,
        },
      }),
    );
  }
  const d = await tx.financeDoc.findUniqueOrThrow({ where: { id: id(b.id) } });
  const estimate = d.kind === "ESTIMATE",
    s = d.snapshot as unknown as Snapshot;
  allow(estimate ? (action === "convert" ? !manager : !books) : !manager);
  if (String(d.version) !== b.version)
    throw new Conflict("Refresh this document before continuing.");
  const expired = status(d, now) === "EXPIRED";
  const update = (data: Prisma.FinanceDocUpdateInput) =>
    tx.financeDoc.update({
      where: { id: d.id, version: d.version },
      data: { ...data, version: { increment: 1 } },
    });
  if (action === "revise") {
    fields(b, common + quote);
    allow(estimate && d.state === "DRAFT");
    return journal(await update(await proposal(tx, d.jobId, b)));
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
      billing: safe(b.billing, 300) || s.billing,
    };
    if (action === "amend")
      return journal(await update({ due: b.due, snapshot }));
    if (estimate) await journal(await update({ state: "CONVERTED" }));
    const draft = await tx.financeDoc.create({
      data: {
        kind: "INVOICE",
        state: "DRAFT",
        number: number("INV"),
        jobId: d.jobId,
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
    if (action === "accept") {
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
  if (action === "issue") {
    fields(b, common);
    allow(d.state === "DRAFT" && d.due >= now);
    return journal(await update({ state: "ISSUED", issued: now }));
  }
  if (action === "void") {
    fields(b, common);
    allow(owner && d.state === "ISSUED" && d.paid === 0);
    return journal(await update({ state: "VOID" }));
  }
  allow(
    d.state === "ISSUED" &&
      (action === "pay" || (owner && ["refund", "reverse"].includes(action))),
  );
  fields(
    b,
    common +
      " day amount reference note " +
      (action === "pay" ? "method" : "original"),
  );
  const amount = Number(cents(b.amount)),
    reference = safe(b.reference).toUpperCase();
  check(
    day(b.day) >= d.issued! &&
      b.day <= now &&
      /^[A-Z][A-Z0-9-]{2,39}$/.test(reference) &&
      !/[0-9]{7}/.test(reference),
    "Check date and use a short unique non-bank reference.",
  );
  const original =
    action === "pay"
      ? null
      : await tx.paymentEntry.findFirstOrThrow({
          where: { id: id(b.original), docId: d.id, kind: "PAYMENT" },
        });
  const method = original?.method ?? b.method,
    paid = d.paid + (original ? -amount : amount);
  check(
    methods.includes(method) && paid >= 0 && paid <= d.total,
    "Check payment method and remaining amount.",
  );
  check(
    !(await tx.paymentEntry.findUnique({ where: { reference } })),
    "That reference is already recorded.",
  );
  await tx.paymentEntry.create({
    data: {
      number: number(original ? "ADJ" : "RCT"),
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
      note: safe(b.note),
    },
  });
  return journal(await update({ paid }));
}
