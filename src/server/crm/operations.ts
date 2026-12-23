import { expandedDesk } from "../release.ts";
import {
  unfinishedCodes,
  type Report,
  type Template,
} from "../../crm/field.ts";
import { allowed } from "../../crm/shared.ts";
import {
  remind,
  reminders,
  reviewReminders,
  linkReminders,
} from "./reminders.ts";
import { templates } from "./checklist.ts";
import "server-only";
import { createHash, randomUUID } from "node:crypto";
import { check, Conflict, fields, id, mutate } from "./mutations.ts";
import { read } from "./query.ts";
import {
  visitStamp,
  present,
  writeSchedule,
  scheduleAudit,
} from "./schedule.ts";
import { operatorEnabled, ownerWork, v2 } from "./operator.ts";
import { verified, siteFields } from "./site.ts";
import { heldServices } from "../launch.ts";
import type { Tx } from "../staff/runtime.ts";
import type { Data } from "../../crm/shared.ts";
import {
  details,
  outcomes,
  personKeys,
  postal,
  preliminary,
  partialPrice,
  agreedItems,
  approvalMethods,
  quoteFields,
  restrictedWork,
  money,
  type Quote,
  type Offer,
  type QuoteChange,
  selectData,
  specs,
} from "../../crm/operations.ts";
import { today, instant, local, openStages, add } from "../../crm/time.ts";
import { direct } from "./direct.ts";
import { noteText } from "./note-text.ts";

export const enabled = v2;
const own = "OWNER";
const stages = ["Open", "Snoozed"];
async function writer(tx: Tx, actor: string) {
  const user = await tx.user.findUniqueOrThrow({
    where: { id: actor, enabled: true },
    select: { name: true, role: true },
  });
  return { actorName: user.name, actorRole: user.role };
}
async function offers(tx: Tx) {
  const rows = await tx.service.findMany({
    where: { active: true, code: { notIn: heldServices } },
    select: {
      code: true,
      name: true,
      prices: {
        where: { effectiveFrom: { lte: new Date() } },
        take: 1,
        orderBy: { effectiveFrom: "desc" },
        select: { cents: true, kind: true, effectiveFrom: true },
      },
    },
    orderBy: { name: "asc" },
  });
  const base = rows.find((s) => s.code === "duct")?.prices[0];
  return rows.flatMap(({ code, name, prices }) =>
    prices
      .filter(
        () =>
          code !== "residential-duct" ||
          (base?.kind === "STARTING" && base.cents !== null),
      )
      .map((p) => ({
        ...(code === "residential-duct" && base
          ? {
              cents: base.cents,
              kind: String(base.kind),
              revision:
                p.effectiveFrom.toISOString() +
                "/" +
                base.effectiveFrom.toISOString(),
            }
          : {
              cents: p.cents,
              kind: String(p.kind),
              revision: p.effectiveFrom.toISOString(),
            }),
        code,
        name,
      })),
  );
}
const people = { firstName: true, lastName: true, phone: true, email: true };
const name = (p: { firstName: string; lastName: string | null }) =>
  [p.firstName, p.lastName].filter(Boolean).join(" ");
const location = (p: {
  street: string;
  unit: string | null;
  city: string;
  state: string;
  zip: string;
}) => [p.street, p.unit, p.city, p.state, p.zip].filter(Boolean).join(", ");
async function overview(tx: Tx, actor: string, personal: boolean) {
  const day = today(),
    now = new Date();
  const fresh = personal
    ? []
    : await tx.lead.findMany({
        where: { status: "NEW" },
        select: {
          id: true,
          firstName: true,
          lastName: true,
          work: { select: { working: true } },
          requested: { select: { name: true } },
        },
        orderBy: { createdAt: "asc" },
      });
  const calls = personal
    ? []
    : await tx.callback.findMany({
        where: { state: { in: stages }, leadId: { not: null } },
        orderBy: { due: "asc" },
        select: {
          leadId: true,
          due: true,
          note: true,
          operation: true,
          reason: true,
        },
      });
  const leads = personal
    ? []
    : await tx.lead.findMany({
        where: { id: { in: calls.map((c) => c.leadId!) } },
        select: {
          id: true,
          firstName: true,
          lastName: true,
          work: { select: { working: true } },
        },
      });
  const unscheduled = personal
    ? []
    : await tx.job.findMany({
        where: {
          stage: { in: ["OPEN", "IN_PROGRESS"] },
          visits: { none: { stage: { in: openStages } } },
        },
        select: {
          id: true,
          items: { select: { name: true, serviceCode: true } },
          provisional: true,
          property: { select: { customer: { select: people } } },
          visits: {
            where: { stage: "COMPLETED" },
            take: 1,
            select: { id: true },
          },
        },
      });
  const visits = await tx.visit.findMany({
    where: {
      ...(personal
        ? {
            assignments: {
              some: { released: null, technician: { userId: actor } },
            },
          }
        : {}),
      OR: [
        { stage: { in: openStages } },
        {
          stage: "COMPLETED",
          start: {
            gte: instant(day, "00:00")!,
            lt: instant(add(day, 1), "00:00")!,
          },
        },
      ],
    },
    orderBy: { start: "asc" },
    select: {
      id: true,
      jobId: true,
      closedSite: true,
      stage: true,
      start: true,
      end: true,
      version: true,
      assignments: {
        where: { released: null },
        select: {
          technician: { select: { name: true, userId: true, active: true } },
        },
      },
      job: {
        select: {
          provisional: true,
          items: { select: { name: true, serviceCode: true } },
          property: { select: { ...siteFields, customer: { select: people } } },
        },
      },
    },
  });
  const amounts = await tx.workAddition.groupBy({
    by: ["jobId"],
    where: {
      jobId: { in: visits.map((v) => v.jobId) },
      decision: "Approved",
      withdrawal: null,
    },
    _sum: { cents: true },
  });
  const alerts = personal
    ? []
    : await tx.outboxEvent.findMany({
        where: {
          state: "FAILED",
          OR: [
            { type: "lead.created" },
            ...(expandedDesk()
              ? [
                  {
                    type: "lead.followup",
                    operation: { in: calls.map((c) => c.operation) },
                  },
                ]
              : []),
          ],
        },
        select: { id: true, type: true, leadId: true },
      });
  const byLead = new Map(leads.map((l) => [l.id, l]));
  return {
    asOf: +now,
    day,
    fresh: fresh.map((l) => ({
      id: l.id,
      title: name((l.work?.working as typeof l) || l),
      text: l.requested.name,
    })),
    calls: calls.map((c) => {
      const l = byLead.get(c.leadId!)!;
      return {
        id: c.leadId!,
        title: name((l.work?.working as typeof l) || l),
        text: local(c.due) + " ET · " + (c.note || c.reason),
        dueAt: +c.due,
        overdue: c.due <= now,
        today: local(c.due).startsWith(day),
      };
    }),
    jobs: unscheduled.map((j) => ({
      id: j.id,
      title: name(j.property.customer),
      text: agreedItems(j)
        .map((item) => item.name)
        .join(", "),
      done: !!j.visits.length,
    })),
    alerts,
    visits: visits.map((v) => {
      const p = v.job.property;
      return {
        id: v.id,
        job: v.jobId,
        stage: v.stage,
        start: local(v.start),
        end: local(v.end),
        startsAt: +v.start,
        own: v.assignments.some((a) => a.technician.userId === actor),
        solo:
          operatorEnabled() &&
          v.assignments.length === 1 &&
          v.assignments[0].technician.active &&
          v.assignments[0].technician.userId === actor,
        amount: v.job.provisional
          ? (v.job.provisional as Quote).total +
            (amounts.find((a) => a.jobId === v.jobId)?._sum.cents || 0)
          : null,
        team: v.assignments.map((a) => a.technician.name).join(", "),
        issue:
          (v.start < now &&
            ["SCHEDULED", "CONFIRMED", "EN_ROUTE", "ARRIVED"].includes(
              v.stage,
            )) ||
          !verified(p) ||
          !v.assignments.length ||
          v.assignments.some((a) => !a.technician.active),
        title: name(p.customer),
        phone: personal ? p.customer.phone : null,
        address: personal ? v.closedSite || location(p) : "",
        text: agreedItems(v.job)
          .map((i) => i.name)
          .join(", "),
      };
    }),
  };
}
export type Overview = Awaited<ReturnType<typeof overview>>;

async function replacementFor(tx: Tx, key: string) {
  const receipt = await tx.crmIntent.findFirst({
    where: { result: { path: ["previousJob"], equals: key } },
    select: { result: true },
  });
  return (receipt?.result as Data | null)?.jobId;
}
async function canReturn(tx: Tx, key: string) {
  const seen = new Set<string>();
  for (;;) {
    if (seen.has(key)) return false;
    seen.add(key);
    const job = await tx.job.findUniqueOrThrow({
      where: { id: key },
      select: { stage: true },
    });
    if (job.stage !== "CANCELLED") return false;
    const next = await replacementFor(tx, key);
    if (!next) return true;
    key = next;
  }
}
async function jobInfo(tx: Tx, key: string, actor?: string) {
  const j = await tx.job.findUniqueOrThrow({
    where: { id: key },
    select: {
      id: true,
      revision: true,
      stage: true,
      reference: true,
      provisional: true,
      property: { select: { version: true, addressVersion: true } },
      items: { select: { name: true, serviceCode: true } },
      visits: {
        orderBy: { id: "asc" },
        select: {
          id: true,
          start: true,
          end: true,
          arrived: true,
          finished: true,
          stage: true,
          version: true,
          assignments: {
            where: { released: null },
            select: { technician: { select: { userId: true, active: true } } },
          },
        },
      },
    },
  });
  const additions = await tx.workAddition.findMany({
    where: { jobId: key },
    orderBy: { createdAt: "asc" },
    select: {
      id: true,
      body: true,
      cents: true,
      decision: true,
      evidence: true,
      createdAt: true,
      performedVisit: true,
      withdrawal: true,
    },
  });
  const reports = await tx.fieldEntry.findMany({
    where: {
      action: "submit",
      OR: j.visits
        .filter((v) => v.stage === "COMPLETED")
        .map((v) => ({ visitId: v.id, version: v.version - 1 })),
    },
    select: { payload: true, visitId: true, at: true },
  });
  const closed =
    j.stage === "COMPLETED"
      ? await tx.activity.findFirst({
          where: {
            entity: "jobs",
            target: key,
            action: "COMPLETED",
            success: true,
          },
          orderBy: { createdAt: "desc" },
          select: { createdAt: true },
        })
      : null;
  const done = reports.flatMap((entry) => {
    const { report, templates } = entry.payload as unknown as {
      report: Report;
      templates?: Template[];
    };
    // Preserve closed history. A contradictory older report cannot satisfy
    // the remaining scope of an open job or a subsequent return visit.
    if (!["OPEN", "IN_PROGRESS"].includes(j.stage) || !templates)
      return report.services;
    const unfinished = unfinishedCodes(templates, report);
    return report.services.filter((code) => !unfinished.has(code));
  });
  const items = agreedItems(j);
  const provisional = j.provisional as
    (Quote & { history?: QuoteChange[] }) | null;
  const completed = items
    .filter((i) => done.includes(i.serviceCode))
    .map((i) => i.name);
  const replacedBy =
    j.stage === "CANCELLED" ? await replacementFor(tx, key) : undefined;
  return {
    replacedBy,
    canReturn:
      j.stage === "CANCELLED" &&
      (!replacedBy || (await canReturn(tx, replacedBy))),
    choices:
      ["OPEN", "IN_PROGRESS"].includes(j.stage) && j.provisional
        ? await offers(tx)
        : [],
    completed,
    completedCodes: [...new Set(done)],
    ...j,
    items,
    provisional,
    stamp: visitStamp(j.visits, j),
    closedAt: closed ? local(closed.createdAt) : undefined,
    visits: j.visits.map(({ assignments, arrived, end, finished, ...v }) => {
      const submission = reports.find((r) => r.visitId === v.id);
      const evidence = submission?.payload as
        | {
            report?: { serviceDate?: string };
            dateCorrection?: { reason: string };
            startRecordedAt?: string;
            actualStart?: string;
          }
        | undefined;
      const started = evidence?.startRecordedAt ?? evidence?.actualStart;
      return {
        ...v,
        own:
          operatorEnabled() &&
          !!actor &&
          assignments.length === 1 &&
          assignments[0].technician.active &&
          assignments[0].technician.userId === actor,
        start: local(v.start),
        serviceDate: evidence?.report?.serviceDate,
        times:
          v.stage === "COMPLETED"
            ? {
                scheduledEnd: local(end),
                arrival: arrived && local(arrived),
                start: started && local(new Date(started)),
                reported: submission && local(submission.at),
                approved: finished && local(finished),
                correction: evidence?.dateCorrection?.reason,
              }
            : undefined,
      };
    }),
    additions,
  };
}
export type JobInfo = Awaited<ReturnType<typeof jobInfo>>;
async function detail(tx: Tx, actor: string, key: string) {
  const view = await read(tx, own, "leads", { id: key });
  const contacts = await tx.contactLog.findMany({
    where: { leadId: key },
    orderBy: { createdAt: "desc" },
  });
  const calls = await tx.callback.findMany({
    where: { leadId: key },
    orderBy: { due: "asc" },
  });
  const crew = await tx.technician.findMany({
    where: present,
    select: { id: true, name: true, userId: true },
  });
  const job = view.related?.find((r) => r.area === "jobs");
  const original = await tx.lead.findUniqueOrThrow({
    where: { id: key },
    select: { firstName: true, lastName: true },
  });
  return {
    view,
    original: name(original),
    successor: (await tx.returnInquiry.findUnique({ where: { previous: key } }))
      ?.successor,
    catalog: await offers(tx),
    crew: crew.map((t) => ({
      id: t.id,
      name: t.name,
      self: t.userId === actor,
    })),
    job: job ? await jobInfo(tx, job.id, actor) : null,
    contacts: contacts.map((c) => ({
      ...c,
      actor: c.actorName || "Author not recorded",
      createdAt: local(c.createdAt),
    })),
    calls: calls.map((c) => ({
      id: c.id,
      due: local(c.due),
      state: c.state,
      note: c.note || c.reason,
      version: c.version,
      late: c.due <= new Date(),
    })),
  };
}
export type Detail = Awaited<ReturnType<typeof detail>>;
async function customers(tx: Tx, b: Data, focus?: string) {
  const contains = {
    contains: b.q?.replace(/[\\%_]/g, "\\$&"),
    mode: "insensitive" as const,
  };
  // A digit in an email or name must not match unrelated phone numbers.
  const digits = /^[+\d().\s-]+$/.test(b.q) ? b.q.replace(/\D/g, "") : "";
  const parts = contains.contains?.split(/\s+/) || [];
  return tx.customer
    .findMany({
      where: {
        archivedAt: null,
        id: focus,
        OR: focus
          ? undefined
          : b.q
            ? [
                { firstName: contains },
                { lastName: contains },
                ...(parts.length > 1
                  ? [
                      {
                        firstName: { ...contains, contains: parts[0] },
                        lastName: {
                          ...contains,
                          contains: parts.slice(1).join(" "),
                        },
                      },
                    ]
                  : []),
                ...(digits ? [{ phone: { contains: digits } }] : []),
                { email: contains },
              ]
            : [
                ...(b.phone
                  ? [{ phone: "+1" + b.phone.replace(/\D/g, "").slice(-10) }]
                  : []),
                ...(b.email
                  ? [
                      {
                        email: {
                          equals: b.email,
                          mode: "insensitive" as const,
                        },
                      },
                    ]
                  : []),
              ],
      },
      take: 15,
      select: {
        id: true,
        ...people,
        updatedAt: true,
        properties: {
          where: { archivedAt: null },
          select: {
            ...siteFields,
            sizeSqFt: true,
            hvac: true,
            dryer: true,
            chimney: true,
            access: true,
          },
        },
      },
    })
    .then((rows) =>
      rows.map((c) => ({
        ...c,
        updatedAt: c.updatedAt.toISOString(),
        properties: c.properties.map((p) => ({
          ...selectData(
            { ...p, sizeSqFt: String(p.sizeSqFt || "") } as unknown as Data,
            "id street unit city state zip " + specs,
          ),
          id: p.id,
          version: String(p.version),
          verified: verified(p) ? "yes" : "",
          label: location(p),
        })),
      })),
    );
}
export type Matches = Awaited<ReturnType<typeof customers>>;

// Resolve only the reusable scope. Price, consent and site confirmation are
// checked by the normal direct booking transaction, independent of this read.
async function repeatScope(tx: Tx, key: string, catalog: Offer[]) {
  const source = await tx.job.findFirst({
    where: {
      id: key,
      property: { archivedAt: null, customer: { archivedAt: null } },
    },
    select: {
      customerId: true,
      propertyId: true,
      stage: true,
      provisional: true,
      items: { select: { serviceCode: true, name: true } },
      visits: {
        where: { stage: "COMPLETED" },
        select: { id: true, version: true, start: true, end: true },
      },
    },
  });
  check(
    source,
    "This job or address is unavailable. Review the customer before booking.",
  );
  const quote = source.provisional as Quote | null;
  const reports = source.visits.length
    ? await tx.fieldEntry.findMany({
        where: {
          action: "submit",
          OR: source.visits.map((v) => ({
            visitId: v.id,
            version: v.version - 1,
          })),
        },
        select: { payload: true },
      })
    : [];
  const performed = new Set(
    reports.flatMap(
      (row) =>
        (row.payload as { report: { services: string[] } }).report.services,
    ),
  );
  const services = agreedItems(source);
  const reusable = services.filter(
    (item) =>
      (source.stage !== "COMPLETED" || performed.has(item.serviceCode)) &&
      catalog.some((offer) => offer.code === item.serviceCode) &&
      !["sanitize", "other"].includes(item.serviceCode),
  );
  const prior =
    source.visits.length === 1 &&
    reusable.length === services.length &&
    reusable.every((item) => performed.has(item.serviceCode))
      ? source.visits[0]
      : null;
  return {
    customerId: source.customerId,
    propertyId: source.propertyId,
    previousTotal: quote?.total,
    kind: quote?.scope?.kind || "",
    codes: reusable.map((i) => i.serviceCode).join(","),
    quantities: JSON.stringify(
      Object.fromEntries(
        reusable.map((i) => [
          i.serviceCode,
          String(
            quote?.lines?.find((l) => l.code === i.serviceCode)?.quantity || 1,
          ),
        ]),
      ),
    ),
    omitted: services.length - reusable.length,
    duration: prior ? String((+prior.end - +prior.start) / 60000) : "",
  };
}
export type RepeatScope = Awaited<ReturnType<typeof repeatScope>>;

function due(b: Data) {
  const d = instant(b.day, b.time);
  check(
    d && d > new Date(),
    "Choose a future, unambiguous Eastern date and time.",
  );
  return d;
}
async function change(
  tx: Tx,
  actor: string,
  a: string,
  b: Data,
): Promise<Data> {
  if (a === "complete") {
    if (!expandedDesk() || !operatorEnabled()) throw Error();
    fields(
      b,
      "id version jobVersion stamp requestKey confirm templates report additions assignment early dateCorrection correctionReason outcome",
    );
    check(
      b.confirm === "yes" &&
        ["complete", "followup", "parts", "incomplete"].includes(b.outcome),
      "Confirm your own work and report.",
    );
    const v = await tx.visit.findUniqueOrThrow({
      where: { id: id(b.id) },
      select: { jobId: true, version: true },
    });
    const j = await jobInfo(tx, v.jobId, actor);
    if (!j.visits.some((s) => s.id === b.id && s.own)) throw Error();
    if (
      String(v.version) !== b.version ||
      j.stamp !== b.stamp ||
      String(j.revision) !== b.jobVersion
    )
      throw new Conflict(
        "Work, address or schedule changed. Review the job again.",
      );
    const quote = j.provisional;
    check(
      quote &&
        !quote.error &&
        (quote.approved || quote.approval) &&
        quote.lines.length &&
        quote.lines.every((l) => l.agreed && !heldServices.includes(l.code)),
      "Review the approved service scope and pricing first.",
    );
    check(
      !j.additions.some((x) => x.decision === "Proposed"),
      "Open additional work and record approval or a decline first.",
    );
    const approved = j.additions.filter(
      (x) => x.decision === "Approved" && !x.withdrawal,
    );
    const due = approved.filter((x) => !x.performedVisit);
    const performed: unknown = JSON.parse(b.additions);
    check(
      Array.isArray(performed) &&
        new Set(performed).size === performed.length &&
        performed.every((x) => due.some((a) => a.id === x)),
      "Review the current approved additions.",
    );
    const otherOpen = j.visits.some(
      (s) => s.id !== b.id && openStages.includes(s.stage),
    );
    const close = b.outcome === "complete" && !otherOpen;
    check(
      !close || performed.length === due.length,
      "Confirm completed additions or schedule a return.",
    );
    const evidence = {
      outcome: b.outcome,
      performedAdditions: performed,
      jobRevision: j.revision,
      originalCents: quote.history?.[0]?.before.total ?? quote.total,
      agreedCents: quote.total + approved.reduce((n, x) => n + x.cents, 0),
      scope: quote.lines.map((l) => l.code),
      additions: approved.map((a) => ({ id: a.id, cents: a.cents })),
      priceApproval: quote.approved?.at ?? null,
    };
    const quick = { input: b, evidence, completedCodes: j.completedCodes };
    // Keep submit and approve consecutive. Invoice generation looks up the
    // exact predecessor of an approved visit, even after a correction.
    const submission = await ownerWork(
      tx,
      actor,
      own,
      "submitWork",
      {
        id: b.id,
        version: b.version,
        templates: b.templates,
        report: b.report,
      },
      quick,
    );
    const report = JSON.parse(b.report) as import("../../crm/field.ts").Report;
    if (b.outcome === "complete")
      check(
        !report.results.some((x) => x.result === "Not done") &&
          !report.incomplete.trim() &&
          (report.services.length > 0 ||
            performed.length > 0 ||
            approved.some((a) => a.performedVisit === b.id)),
        "Choose incomplete work or a return visit for outstanding items.",
      );
    for (const addition of performed) {
      await tx.workAddition.update({
        where: {
          id: addition,
          jobId: j.id,
          decision: "Approved",
          performedVisit: null,
          withdrawal: null,
        },
        data: {
          performedVisit: b.id,
          performedBy: actor,
          performedAt: new Date(),
        },
      });
    }
    const approval = await ownerWork(
      tx,
      actor,
      own,
      "approveMyWork",
      { id: b.id, version: String(v.version + 1), confirm: "yes" },
      quick,
    );
    for (const event of [submission, approval])
      await scheduleAudit(
        tx,
        actor,
        randomUUID(),
        "jobs",
        j.id,
        "visit_status",
        event.id + " " + event.summary,
      );
    if (close) {
      const updated = await jobInfo(tx, j.id);
      check(
        updated.completed.length === updated.items.length,
        "Review remaining services or schedule a return.",
      );
      await change(tx, actor, "close", {
        id: j.id,
        version: b.jobVersion,
        status: "COMPLETED",
        body: "",
      });
    } else {
      await tx.job.update({
        where: { id: j.id, revision: j.revision },
        data: { revision: { increment: 1 } },
      });
    }
    return { id: j.id, visitId: b.id, closed: close ? "yes" : "no" };
  }
  if (a === "direct") {
    const { customerId, propertyId, price } = await direct(
      tx,
      actor,
      b,
      await offers(tx),
    );
    const result = await commitBooking(
      tx,
      actor,
      b,
      price,
      customerId,
      propertyId,
    );
    if (b.notes || b.preference) {
      const { timeline } = await import("./timeline.ts");
      const correlation = randomUUID();
      if (b.notes)
        await timeline(
          tx,
          actor,
          own,
          "add",
          {
            job: result.jobId,
            body: b.notes,
            category: "Job",
            visibility: "Office Only",
            requestKey: randomUUID(),
          },
          correlation,
        );
      if (b.preference)
        await timeline(
          tx,
          actor,
          own,
          "add",
          {
            customer: customerId,
            body: b.preference,
            category: "Customer Preference",
            visibility: "Office Only",
            requestKey: randomUUID(),
          },
          correlation,
        );
    }
    return { ...result, customerId, propertyId };
  }
  const key = id(b.id);
  const note = (
    body: string,
    area: "jobs" | "leads" = "leads",
    ...links: string[]
  ) =>
    mutate(
      tx,
      actor,
      own,
      area,
      "note",
      { id: key, body },
      randomUUID(),
      links,
    );
  if (a === "changeOrder") {
    fields(
      b,
      "id version requestKey codes total quote custom explanation policy odor reason consent decision declinedCodes approvedTotal slots siteVersion sizeSqFt hvac dryer chimney " +
        quoteFields,
    );
    const j = await jobInfo(tx, key);
    const active = j.visits.filter(
      (v) => !["CANCELLED", "NO_SHOW"].includes(v.stage),
    );
    if (
      String(j.revision) !== b.version ||
      String(j.property.version) !== b.siteVersion ||
      JSON.stringify(active.map((v) => [v.id, v.version])) !== b.slots
    )
      throw new Conflict("Job or visit changed. Review the current total.");
    check(
      j.provisional &&
        ["OPEN", "IN_PROGRESS"].includes(j.stage) &&
        active.every((v) =>
          [
            "CONFIRMED",
            "SCHEDULED",
            "EN_ROUTE",
            "ARRIVED",
            "IN_PROGRESS",
            "PAUSED",
          ].includes(v.stage),
        ),
      "Use Correct my work before revising a submitted report. Approved work is locked.",
    );
    check(
      !j.additions.some((x) => x.decision === "Proposed"),
      "Resolve pending extra work first.",
    );
    check(
      b.reason?.trim() &&
        b.reason.length <= 400 &&
        !restrictedWork(b.reason) &&
        approvalMethods.includes(b.approvalMethod) &&
        ["Approved", "Declined", "Partial"].includes(b.decision) &&
        b.consent === "yes",
      "Record the customer decision, method and reason.",
    );
    const { history = [], ...before } = j.provisional;
    const scope = {
      ...before.scope,
      ...selectData(b, "sizeSqFt hvac dryer chimney odor"),
    };
    check(
      (!b.sizeSqFt || /^[1-9]\d{0,7}$/.test(b.sizeSqFt)) &&
        (!b.hvac ||
          /^[1-9]\d?$/.test(b.hvac) ||
          b.hvac === before.scope.hvac) &&
        [b.dryer, b.chimney].every((x) => !x || x.length <= 300),
      "Verify the property details.",
    );
    const price = preliminary(j.choices, { ...b, ...scope });
    check(
      !price.error &&
        String(price.total) === b.total &&
        JSON.stringify(price.lines.map((x) => x.revision)) === b.quote,
      price.error || "Price changed. Refresh and review.",
    );
    const accepted = b.decision !== "Declined";
    const partial = b.decision === "Partial";
    const chosen = partial
      ? partialPrice(j.choices, { ...b, ...scope }, before, price)
      : price;
    check(
      chosen && (partial || (!b.declinedCodes && !b.approvedTotal)),
      "Check which additions the customer accepted.",
    );
    const at = new Date().toISOString();
    const method = b.approvalMethod;
    const author = await writer(tx, actor);
    const agreed = {
      ...chosen,
      scope,
      ...(accepted ? { approved: { actor, at, method, ...author } } : {}),
      ...(before.previousJob ? { previousJob: before.previousJob } : {}),
    };
    const extras = j.additions
      .filter((x) => x.decision === "Approved" && !x.withdrawal)
      .reduce((sum, x) => sum + x.cents, 0);
    if (partial)
      check(
        String(agreed.total + extras) === b.approvedTotal,
        "Check the new approved total.",
      );
    const visit = active.find(
      (v) => v.stage === "IN_PROGRESS" || v.stage === "PAUSED",
    );
    if (accepted && visit) {
      const assignment = await tx.visit.findFirst({
        where: {
          id: visit.id,
          assignments: {
            some: {
              released: null,
              technician: { active: true, userId: actor },
            },
          },
        },
        select: { id: true },
      });
      check(assignment, "Active work requires your own assignment.");
      const list = await templates(
        tx,
        agreedItems({ items: [], provisional: agreed }),
      );
      check(
        !list.some((t) => t.items.some((i) => i.photo)),
        "The new checklist requires a photo.",
      );
    }
    // Invalidate open checklists on every assigned phone, even before travel.
    if (accepted)
      for (const slot of active) {
        await tx.visit.update({
          where: { id: slot.id, version: slot.version },
          data: { version: { increment: 1 } },
        });
      }
    const entry = {
      before,
      proposed: partial ? { ...price, scope } : agreed,
      ...(partial ? { accepted: agreed } : {}),
      decision: b.decision,
      method,
      actor,
      ...author,
      at,
      reason: b.reason,
      extras,
      visitId: visit?.id || "",
    };
    await tx.job.update({
      where: { id: key, revision: j.revision },
      data: {
        revision: { increment: 1 },
        provisional: {
          ...(accepted ? agreed : before),
          history: [...history, entry],
        },
      },
    });
    await note(
      b.decision +
        " change order · " +
        method +
        " · " +
        (before.total + extras) +
        " to " +
        (agreed.total + extras) +
        " cents",
      "jobs",
    );
    return { id: key };
  }
  if (a === "revise") {
    fields(
      b,
      "id version requestKey codes total quote custom explanation policy odor reason consent slots siteVersion " +
        quoteFields,
    );
    const source = await tx.job.findUniqueOrThrow({
      where: { id: key },
      select: {
        customerId: true,
        propertyId: true,
        property: {
          select: {
            ...siteFields,
            sizeSqFt: true,
            hvac: true,
            dryer: true,
            chimney: true,
          },
        },
        revision: true,
        stage: true,
        provisional: true,
        visits: {
          orderBy: { id: "asc" },
          select: {
            id: true,
            version: true,
            start: true,
            end: true,
            before: true,
            after: true,
            stage: true,
            notes: true,
            instructions: true,
            arrived: true,
            assignments: {
              where: { released: null },
              select: { technicianId: true },
            },
          },
        },
      },
    });
    const slots = source.visits.filter(
      (v) => v.stage !== "CANCELLED" && v.stage !== "NO_SHOW",
    );
    if (
      String(source.revision) !== b.version ||
      String(source.property.version) !== b.siteVersion ||
      b.slots !== JSON.stringify(slots.map((v) => [v.id, v.version]))
    )
      throw new Conflict("Job or schedule changed. Refresh and review.");
    check(
      source.stage === "OPEN" &&
        source.provisional &&
        !source.visits.some((v) => v.arrived) &&
        slots.every((v) => ["SCHEDULED", "CONFIRMED"].includes(v.stage)) &&
        slots.length <= 1 &&
        verified(source.property),
      "Only an unstarted quote with one or no appointment and no financial documents can be replaced.",
    );
    check(
      b.reason &&
        b.reason.length <= 400 &&
        !restrictedWork(b.reason) &&
        approvalMethods.includes(b.approvalMethod) &&
        b.consent === "yes",
      "Record the reason and confirm customer approval.",
    );
    const scope = (source.provisional as { scope: Data }).scope;
    const p = source.property;
    for (const k of ["sizeSqFt", "hvac", "dryer", "chimney"] as const)
      check(
        String(p[k] || "") === String(scope[k] || ""),
        "Property details changed. Review a new booking.",
      );
    const price = preliminary(await offers(tx), {
      ...scope,
      ...b,
      odor: b.odor || "",
    });
    check(
      !price.error &&
        b.total === String(price.total) &&
        b.quote === JSON.stringify(price.lines.map((x) => x.revision)),
      price.error || "Quote changed. Refresh and review.",
    );
    const reason = "Service scope changed. See the replacement job.";
    const schedule = (action: string, data: Data) =>
      writeSchedule(tx, actor, own, action, data, randomUUID(), true);
    for (const v of slots)
      await schedule("transition", {
        id: v.id,
        version: String(v.version),
        status: "CANCELLED",
        reason,
      });
    await change(tx, actor, "close", {
      id: key,
      status: "CANCELLED",
      version: b.version,
      body: reason,
      requestKey: b.requestKey,
    });
    const creationKey = randomUUID();
    const jobId = await mutate(
      tx,
      actor,
      own,
      "jobs",
      "create",
      {
        propertyId: source.propertyId,
        customerId: source.customerId,
        codes: b.codes,
        requestKey: creationKey,
      },
      randomUUID(),
    );
    await tx.job.update({
      where: {
        id: jobId,
        createdBy: actor,
        requestKey: creationKey,
        stage: "OPEN",
        revision: 1,
      },
      data: {
        provisional: {
          ...price,
          scope: { ...scope, odor: b.odor || "" },
          previousJob: key,
          approval: b.reason,
          approved: {
            actor,
            ...(await writer(tx, actor)),
            at: new Date().toISOString(),
            method: b.approvalMethod,
          },
        },
      },
    });
    await note("Replaced by", "jobs", jobId);
    await mutate(
      tx,
      actor,
      own,
      "jobs",
      "note",
      {
        id: jobId,
        body: "Customer approved replacement of",
      },
      randomUUID(),
      [key],
    );
    for (const v of slots) {
      const [day, time] = local(v.start).split(" ");
      const visit = await schedule("book", {
        jobId,
        requestKey: randomUUID(),
        day,
        time,
        duration: String((+v.end - +v.start) / 60000),
        before: String(v.before),
        after: String(v.after),
        team: v.assignments.map((x) => x.technicianId).join(","),
        instructions: v.instructions,
        notes: v.notes,
      });
      if (v.stage === "CONFIRMED") {
        const row = await tx.visit.findUniqueOrThrow({
          where: { id: visit },
          select: { version: true },
        });
        await schedule("transition", {
          id: visit,
          version: String(row.version),
          status: "CONFIRMED",
        });
      }
    }
    return { jobId, previousJob: key };
  }
  if (a === "return") {
    fields(b, "id version requestKey");
    const old = await tx.lead.findUniqueOrThrow({
      where: { id: key },
      select: {
        status: true,
        job: { select: { id: true, stage: true } },
        work: { select: { version: true } },
      },
    });
    check(
      old.status === "LOST" || old.job?.stage === "CANCELLED",
      "Only closed inquiries can return.",
    );
    if (old.job)
      check(
        await canReturn(tx, old.job.id),
        "A replacement job already exists. Review it first.",
      );
    const prior = await tx.returnInquiry.findUnique({
      where: { previous: key },
    });
    if (prior) return { successor: prior.successor };
    check(String(old.work?.version || 0) === b.version);
    const view = await read(tx, own, "leads", { id: key });
    const f = view.fields!;
    const successor = await mutate(
      tx,
      actor,
      own,
      "leads",
      "create",
      {
        ...selectData(f, personKeys),
        requestedCode: f.requestedCode,
        requestKey: b.requestKey,
        comments: "Returning inquiry from " + view.title,
      },
      randomUUID(),
    );
    await tx.leadWork.create({
      data: {
        leadId: successor,
        working: { ...selectData(f, details), access: "" },
      },
    });
    await tx.returnInquiry.create({ data: { previous: key, successor } });
    await note("New qualification", "leads", successor);
    return { successor };
  }
  if (["propose", "decide", "withdraw", "perform", "close"].includes(a)) {
    fields(
      b,
      "id requestKey version body amount addition decision evidence status visitId visitVersion" +
        (a === "close" ? " confirmPartial" : ""),
    );
    const j = await jobInfo(tx, key);
    if (
      String(j.revision) !== b.version ||
      !["OPEN", "IN_PROGRESS"].includes(j.stage)
    )
      throw new Conflict("Job changed. Refresh before saving.");
    if (a === "propose") {
      check(
        b.body &&
          b.body.length <= 500 &&
          /^\d{1,7}(\.\d{1,2})?$/.test(b.amount) &&
          +b.amount > 0,
        "Describe the proposed work and quote in dollars.",
      );
      check(!restrictedWork(b.body), "Restricted treatments cannot be added.");
      await tx.workAddition.create({
        data: {
          jobId: key,
          actor,
          body: b.body,
          cents: money(b.amount),
        },
      });
      await note("Additional work proposed", "jobs");
    } else if (a === "withdraw") {
      check(
        b.evidence && b.evidence.length <= 500,
        "Document the withdrawal before continuing.",
      );
      await tx.workAddition.update({
        where: {
          id: id(b.addition),
          jobId: key,
          decision: "Approved",
          performedVisit: null,
          withdrawal: null,
        },
        data: { withdrawal: b.evidence },
      });
      await note("Customer withdrew", "jobs", b.addition);
    } else if (a === "perform") {
      const live = j.visits.filter((v) => v.stage === "IN_PROGRESS");
      check(
        live.length === 1 &&
          live[0].id === b.visitId &&
          String(live[0].version) === b.visitVersion,
        "Record additional work during the active visit.",
      );
      await tx.workAddition.update({
        where: {
          id: id(b.addition),
          jobId: key,
          decision: "Approved",
          performedVisit: null,
          withdrawal: null,
        },
        data: {
          performedVisit: live[0].id,
          performedAt: new Date(),
          performedBy: actor,
        },
      });
      await note("Additional work performed", "jobs", b.addition, live[0].id);
    } else if (a === "decide") {
      check(
        ["Approved", "Declined"].includes(b.decision) &&
          b.evidence &&
          b.evidence.length <= 500,
        "Record the customer decision and how it was confirmed.",
      );
      await tx.workAddition.update({
        where: { id: id(b.addition), jobId: key, decision: "Proposed" },
        data: { decision: b.decision, evidence: b.evidence },
      });
      await note(b.decision, "jobs", b.addition);
    } else {
      check(["COMPLETED", "CANCELLED"].includes(b.status));
      check(
        !j.additions.some((x) => x.decision === "Proposed"),
        "Resolve all proposed work first.",
      );
      check(
        !j.additions.some(
          (x) =>
            x.decision === "Approved" &&
            !x.withdrawal &&
            !j.visits.some(
              (v) => v.id === x.performedVisit && v.stage === "COMPLETED",
            ),
        ),
        "Approved additions require a performed record and approved visit. Schedule a return if needed.",
      );
      if (b.status === "COMPLETED" && j.completed.length !== j.items.length) {
        check(
          b.confirmPartial === "yes" && b.body?.trim() && b.body.length <= 500,
          "Record the customer decision on remaining services or schedule a return visit.",
        );
        await note("Remaining services · " + b.body, "jobs");
      }
      if (b.status === "CANCELLED") {
        check(
          b.body &&
            b.body.length <= 500 &&
            !j.visits.some((v) => v.stage === "COMPLETED"),
          "Enter a reason. Approved visits must be closed as completed.",
        );
        await note("Cancellation · " + b.body, "jobs");
      }
      if (j.stage === "OPEN" && b.status === "COMPLETED") {
        await mutate(
          tx,
          actor,
          own,
          "jobs",
          "status",
          { id: key, status: "IN_PROGRESS", from: "OPEN" },
          randomUUID(),
        );
        j.stage = "IN_PROGRESS";
      }
      await mutate(
        tx,
        actor,
        own,
        "jobs",
        "status",
        { id: key, status: b.status, from: j.stage },
        randomUUID(),
      );
    }
    if (a !== "close")
      await tx.job.update({
        where: { id: key, revision: j.revision },
        data: { revision: { increment: 1 } },
      });
    return { id: key };
  }
  const lead = await tx.lead.findUniqueOrThrow({
    where: { id: key },
    select: { status: true, work: { select: { version: true } } },
  });
  if (
    ["CONVERTED", "LOST"].includes(lead.status) ||
    String(lead.work?.version || 0) !== b.version
  )
    throw new Conflict("Lead changed. Refresh before saving.");
  const status = (status: string) =>
    mutate(
      tx,
      actor,
      own,
      "leads",
      "status",
      { id: key, status },
      randomUUID(),
    );
  if (a === "contact" || a === "callback") {
    fields(
      b,
      "id version requestKey outcome refusal note nextStep day time callback revision mode",
    );
    if (a === "contact") {
      check(
        outcomes.includes(b.outcome) &&
          b.nextStep &&
          b.nextStep.length <= 300 &&
          b.note.length <= 1000,
        "Select the result and give the next step.",
      );
      const declined = ["Declined service", "Not interested"].includes(
        b.outcome,
      );
      if (declined)
        check(
          b.note && ["Partial", "Final"].includes(b.refusal),
          "Choose partial or final refusal and record the reason.",
        );
      const lost = declined && b.refusal === "Final";
      check(
        !lost || (!b.time && !b.day),
        "Remove the callback before closing this lead.",
      );
      if (b.note) noteText(b.note);
      if (b.nextStep) noteText(b.nextStep);
      await tx.contactLog.create({
        data: {
          leadId: key,
          actor,
          outcome: declined ? b.outcome + " · " + b.refusal : b.outcome,
          note: b.note,
          nextStep: b.nextStep,
        },
      });
      if (lost) await status("LOST");
      else if (lead.status === "NEW") await status("CONTACTED");
      if (b.day || b.time || b.outcome === "Call back later")
        await tx.callback.create({
          data: { actor, leadId: key, due: due(b), note: b.nextStep },
        });
      await note(b.outcome);
    } else {
      check(["Complete", "Cancel", "Snooze", "Reschedule"].includes(b.mode));
      const old = await tx.callback.findFirstOrThrow({
        where: {
          id: id(b.callback),
          leadId: key,
          version: +b.revision,
          state: { in: stages },
        },
      });
      const closed = b.mode === "Complete" || b.mode === "Cancel";
      const d = closed
        ? old.due
        : b.mode === "Snooze"
          ? new Date(Math.max(+old.due, Date.now()) + 15 * 60000)
          : due(b);
      await tx.callback.update({
        where: { id: old.id, version: old.version },
        data: {
          due: d,
          state:
            b.mode === "Complete"
              ? "Completed"
              : b.mode === "Cancel"
                ? "Cancelled"
                : b.mode === "Snooze"
                  ? "Snoozed"
                  : "Open",
          actor,
          operation: randomUUID(),
          version: { increment: 1 },
        },
      });
      await note(
        b.mode +
          " callback · " +
          local(old.due) +
          (closed ? "" : " → " + local(d)) +
          " ET",
      );
    }
    await tx.leadWork.upsert({
      where: { leadId: key },
      create: { leadId: key },
      update: { version: { increment: 1 } },
    });
    return { id: key };
  }
  check(a === "save" || a === "book");
  fields(
    b,
    details +
      " id version requestKey assigneeId codes day time duration before after team outside outsideReason confirmed reviewed customerId propertyId customerVersion siteVersion policy explanation custom total odor checked review quote reminders " +
      quoteFields,
  );
  check(
    !b.sizeSqFt || /^[1-9]\d{0,7}$/.test(b.sizeSqFt),
    "Enter a positive square footage.",
  );
  check(
    !b.hvac ||
      /^[1-9]\d?$/.test(b.hvac) ||
      (a === "book" && b.propertyId && b.hvac.length <= 300),
    "Enter the number of HVAC systems.",
  );
  check(
    (!b.kind || b.kind.length <= 100) &&
      [b.chimney, b.dryer].every(
        (x) => !x || x.length <= (a === "book" && b.propertyId ? 300 : 100),
      ) &&
      (!b.access || b.access.length <= 500),
  );
  const base = selectData(b, personKeys);
  await mutate(
    tx,
    actor,
    own,
    "leads",
    "edit",
    { id: key, version: b.version, ...base },
    randomUUID(),
  );
  const current = await tx.leadWork.findUniqueOrThrow({
    where: { leadId: key },
  });
  await tx.leadWork.update({
    where: { leadId: key },
    data: {
      working: {
        ...(current.working as Data),
        ...selectData(b, specs + " kind"),
      },
    },
  });
  if ((current.assigneeId || "") !== (b.assigneeId || ""))
    await mutate(
      tx,
      actor,
      own,
      "leads",
      "assign",
      {
        id: key,
        version: String(current.version),
        assigneeId: b.assigneeId || "",
        followUp: current.followUp?.toISOString().slice(0, 10) || "",
      },
      randomUUID(),
    );
  if (a === "save") return { id: key };
  check(lead.status !== "NEW", "Record the contact result before booking.");
  check(
    b.review === "yes" &&
      approvalMethods.includes(b.approvalMethod) &&
      b.confirmed === "yes",
    "Confirm the address and booking summary.",
  );
  const warning = postal(b.zip, b.state);
  check(
    !warning || (warning.startsWith("Verify") && b.checked === "yes"),
    warning,
  );
  check(
    await tx.contactLog.count({
      where: {
        leadId: key,
        outcome: {
          in: ["Reached customer", "Interested", "Declined service · Partial"],
        },
      },
    }),
    "Confirm a conversation with the customer first.",
  );
  if (b.customerId) {
    const c = await tx.customer.findUniqueOrThrow({
      where: { id: id(b.customerId) },
      select: { updatedAt: true },
    });
    check(
      c.updatedAt.toISOString() === b.customerVersion,
      "Customer changed. Select again.",
    );
  }
  if (b.propertyId) {
    const site = await tx.property.findFirstOrThrow({
      where: {
        id: id(b.propertyId),
        customerId: id(b.customerId),
        archivedAt: null,
      },
    });
    check(
      String(site.version) === b.siteVersion &&
        (["sizeSqFt", "hvac", "dryer", "chimney"] as const).every(
          (k) => String(site[k] || "") === String(b[k] || ""),
        ) &&
        ["street", "unit", "city", "state", "zip"].every(
          (k) => String(site[k as keyof typeof site] || "") === b[k],
        ),
      "Existing property details changed. Update the property, then select it again.",
    );
    if (!verified(site))
      await mutate(
        tx,
        actor,
        own,
        "properties",
        "confirmSite",
        { id: site.id, version: b.siteVersion, customerId: b.customerId },
        randomUUID(),
      );
  }
  const price = preliminary(await offers(tx), b);
  check(!price.error, price.error);
  check(
    String(price.total) === b.total &&
      JSON.stringify(price.lines.map((l) => l.revision)) === b.quote,
    "Prices changed. Reload and review.",
  );
  const decisions = await reviewReminders(tx, key, b.reminders);
  if (lead.status === "CONTACTED") await status("QUALIFIED");
  const latest = await tx.leadWork.findUniqueOrThrow({
    where: { leadId: key },
  });
  await mutate(
    tx,
    actor,
    own,
    "leads",
    "convert",
    {
      ...base,
      ...selectData(b, specs + " customerId propertyId reviewed confirmed"),
      id: key,
      version: String(latest.version),
    },
    randomUUID(),
  );
  const linked = await tx.lead.findUniqueOrThrow({
    where: { id: key },
    select: { customerId: true, propertyId: true },
  });
  const booking = await commitBooking(
    tx,
    actor,
    b,
    price,
    linked.customerId!,
    linked.propertyId!,
    key,
  );
  await linkReminders(tx, actor, decisions, booking.jobId, booking.visitId);
  return booking;
}
async function commitBooking(
  tx: Tx,
  actor: string,
  b: Data,
  price: ReturnType<typeof preliminary>,
  customerId: string,
  propertyId: string,
  leadId = "",
) {
  const creationKey = randomUUID();
  const jobId = await mutate(
    tx,
    actor,
    own,
    "jobs",
    "create",
    {
      customerId,
      propertyId,
      leadId,
      codes: b.codes,
      requestKey: creationKey,
    },
    randomUUID(),
  );
  await tx.job.update({
    where: {
      id: jobId,
      createdBy: actor,
      requestKey: creationKey,
      stage: "OPEN",
      revision: 1,
    },
    data: {
      provisional: {
        ...price,
        scope: {
          ...selectData(b, specs + " kind odor checked"),
          accessVersion: String(
            (
              await tx.property.findUniqueOrThrow({
                where: { id: propertyId },
                select: { addressVersion: true },
              })
            ).addressVersion,
          ),
        },
        approved: {
          actor,
          ...(await writer(tx, actor)),
          at: new Date().toISOString(),
          method: b.approvalMethod,
        },
      },
    },
  });
  let visitId = "";
  if (b.day || b.time) {
    visitId = await writeSchedule(
      tx,
      actor,
      own,
      "book",
      {
        ...selectData(b, "day time duration before after team"),
        ...(b.outside
          ? { outside: b.outside, outsideReason: b.outsideReason }
          : {}),
        requestKey: randomUUID(),
        jobId,
        instructions: b.access || "",
      },
      randomUUID(),
      true,
    );
    if (b.team) {
      const v = await tx.visit.findUniqueOrThrow({ where: { id: visitId } });
      await writeSchedule(
        tx,
        actor,
        own,
        "transition",
        { id: visitId, version: String(v.version), status: "CONFIRMED" },
        randomUUID(),
      );
    }
  }
  return { id: leadId || jobId, jobId, visitId, day: b.day || "" };
}
export async function operations(
  tx: Tx,
  actor: string,
  role: string,
  a: string,
  b: Data,
) {
  const reminder = ["reminders", "reminderTargets", "remind"].includes(a);
  if (
    !enabled() ||
    (reminder ? !expandedDesk() || !allowed(role, "customers") : role !== own)
  )
    throw Error();
  if (a === "reminders") return reminders(tx, actor, role, b);
  if (a === "reminderTargets") {
    fields(b, "q");
    check(b.q && b.q.length <= 100);
    const matches = await customers(tx, b);
    return {
      matches: matches.map((c) => ({
        id: c.id,
        label:
          name(c) +
          " · " +
          (c.properties[0]?.label || c.phone || c.email || "No address"),
      })),
    };
  }
  if ((a === "direct" || a === "clients") && !expandedDesk()) throw Error();
  if (a === "overview") return overview(tx, actor, b.id === "mine");
  if (a === "detail") return detail(tx, actor, id(b.id));
  if (a === "customers") return { matches: await customers(tx, b) };
  if (a === "clients") {
    fields(b, "q customerId repeat");
    check(!b.q || b.q.length <= 120);
    check(!b.repeat || (!b.customerId && !b.q));
    const catalog = await offers(tx);
    const repeat = b.repeat
      ? await repeatScope(tx, id(b.repeat), catalog)
      : undefined;
    const customerId = repeat?.customerId || b.customerId;
    return {
      matches:
        customerId || b.q
          ? (
              await customers(tx, b, customerId ? id(customerId) : undefined)
            ).map((c) => ({
              ...c,
              properties: c.properties.map((p) => ({ ...p, access: "" })),
            }))
          : [],
      offers: catalog,
      repeat,
    };
  }
  if (a === "job") return jobInfo(tx, id(b.id), actor);
  const key = id(b.requestKey);
  const digest = createHash("sha256")
    .update(
      JSON.stringify([
        a,
        Object.entries(b).sort(([x], [y]) => x.localeCompare(y)),
      ]),
    )
    .digest("hex");
  const old = await tx.crmIntent.findUnique({
    where: { actor_key: { actor, key } },
  });
  if (old) {
    if (old.digest !== digest)
      throw new Conflict("Request changed. Refresh and review the record.");
    return old.result as Data;
  }
  if (a === "book" || a === "contact")
    await tx.$queryRaw`SELECT set_config('cleanbury.reminder_actor',${actor},true)`;
  const result =
    a === "remind"
      ? await remind(tx, actor, role, b)
      : await change(tx, actor, a, b);
  await tx.crmIntent.create({ data: { actor, key, digest, result } });
  return result;
}
