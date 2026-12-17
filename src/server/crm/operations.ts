import "server-only";
import { createHash, randomUUID } from "node:crypto";
import { check, Conflict, fields, id, mutate } from "./mutations.ts";
import { read } from "./query.ts";
import { present, writeSchedule } from "./schedule.ts";
import { v2 } from "./operator.ts";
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
  selectData,
  specs,
} from "../../crm/operations.ts";
import { today, instant, local, openStages, add } from "../../crm/time.ts";

export const enabled = v2;
const own = "OWNER";
const stages = ["Open", "Snoozed"];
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
  return rows.flatMap(({ code, name, prices }) =>
    prices.map((p) => ({
      code,
      name,
      cents: p.cents,
      kind: String(p.kind),
      revision: p.effectiveFrom.toISOString(),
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
async function overview(tx: Tx, actor: string) {
  const day = today(),
    now = new Date();
  const fresh = await tx.lead.findMany({
    where: { status: "NEW" },
    select: {
      id: true,
      reference: true,
      firstName: true,
      lastName: true,
      work: { select: { working: true } },
      requested: { select: { name: true } },
    },
    orderBy: { createdAt: "asc" },
  });
  const calls = await tx.callback.findMany({
    where: { state: { in: stages } },
    orderBy: { due: "asc" },
    select: { leadId: true, due: true, note: true },
  });
  const leads = await tx.lead.findMany({
    where: { id: { in: calls.map((c) => c.leadId) } },
    select: {
      id: true,
      firstName: true,
      lastName: true,
      work: { select: { working: true } },
    },
  });
  const unscheduled = await tx.job.findMany({
    where: {
      stage: { in: ["OPEN", "IN_PROGRESS"] },
      visits: { none: { stage: { in: openStages } } },
    },
    select: {
      id: true,
      reference: true,
      property: { select: { customer: { select: people } } },
      visits: { where: { stage: "COMPLETED" }, take: 1, select: { id: true } },
    },
  });
  const visits = await tx.visit.findMany({
    where: {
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
          items: { select: { name: true, serviceCode: true } },
          property: { select: { ...siteFields, customer: { select: people } } },
        },
      },
    },
  });
  const alerts = await tx.outboxEvent.findMany({
    where: { state: "FAILED", type: { in: ["lead.created", "lead.followup"] } },
    select: { id: true, type: true, leadId: true },
  });
  return {
    day,
    fresh: fresh.map((l) => ({
      id: l.id,
      title: name((l.work?.working as typeof l) || l),
      text: l.requested.name + " · " + l.reference,
    })),
    calls: calls.map((c) => {
      const l = leads.find((x) => x.id === c.leadId)!;
      return {
        id: c.leadId,
        title: name((l.work?.working as typeof l) || l),
        text: local(c.due) + " ET · " + c.note,
        overdue: c.due <= now,
        today: local(c.due).startsWith(day),
      };
    }),
    jobs: unscheduled.map((j) => ({
      id: j.id,
      title: name(j.property.customer),
      text: j.reference,
      done: !!j.visits.length,
    })),
    alerts,
    visits: visits.map((v) => {
      const p = v.job.property;
      return {
        id: v.id,
        job: v.jobId,
        version: v.version,
        stage: v.stage,
        start: local(v.start),
        end: local(v.end),
        future: v.start > now,
        own: v.assignments.some((a) => a.technician.userId === actor),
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
        phone: p.customer.phone,
        address: v.closedSite || location(p),
        text: v.job.items.map((i) => i.name).join(", "),
      };
    }),
  };
}
export type Overview = Awaited<ReturnType<typeof overview>>;

async function jobInfo(tx: Tx, key: string) {
  const j = await tx.job.findUniqueOrThrow({
    where: { id: key },
    select: {
      id: true,
      revision: true,
      stage: true,
      reference: true,
      provisional: true,
      items: { select: { name: true, serviceCode: true } },
      visits: {
        orderBy: { start: "asc" },
        select: { id: true, start: true, stage: true, version: true },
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
    select: { payload: true },
  });
  const done = reports.flatMap(
    (e) => (e.payload as { report: { services: string[] } }).report.services,
  );
  const completed = j.items
    .filter((i) => done.includes(i.serviceCode))
    .map((i) => i.name);
  return {
    completed,
    ...j,
    provisional: j.provisional as ReturnType<typeof preliminary> | null,
    visits: j.visits.map((v) => ({ ...v, start: local(v.start) })),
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
  const staff = await tx.user.findMany({
    where: { id: { in: contacts.map((c) => c.actor) } },
    select: { id: true, name: true },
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
    job: job ? await jobInfo(tx, job.id) : null,
    contacts: contacts.map((c) => ({
      ...c,
      actor: staff.find((u) => u.id === c.actor)?.name || "Staff",
      createdAt: local(c.createdAt),
    })),
    calls: calls.map((c) => ({
      id: c.id,
      due: local(c.due),
      state: c.state,
      note: c.note,
      version: c.version,
      late: c.due <= new Date(),
    })),
  };
}
export type Detail = Awaited<ReturnType<typeof detail>>;
async function customers(tx: Tx, b: Data) {
  const contains = { contains: b.q, mode: "insensitive" as const };
  return tx.customer
    .findMany({
      where: {
        archivedAt: null,
        OR: b.q
          ? [
              { firstName: contains },
              { lastName: contains },
              { phone: { contains: b.q.replace(/[^\d+]/g, "") || b.q } },
              { email: contains },
            ]
          : [
              ...(b.phone
                ? [{ phone: "+1" + b.phone.replace(/\D/g, "").slice(-10) }]
                : []),
              ...(b.email
                ? [{ email: { equals: b.email, mode: "insensitive" as const } }]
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
  const key = id(b.id);
  const note = (body: string, area: "jobs" | "leads" = "leads") =>
    mutate(tx, actor, own, area, "note", { id: key, body }, randomUUID());
  if (a === "return") {
    fields(b, "id version requestKey");
    const old = await tx.lead.findUniqueOrThrow({
      where: { id: key },
      select: {
        status: true,
        job: { select: { stage: true } },
        work: { select: { version: true } },
      },
    });
    check(
      old.status === "LOST" || old.job?.stage === "CANCELLED",
      "Only closed inquiries can return.",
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
      data: { leadId: successor, working: selectData(f, details) },
    });
    await tx.returnInquiry.create({ data: { previous: key, successor } });
    await note("New qualification · " + successor);
    return { successor };
  }
  if (["propose", "decide", "withdraw", "perform", "close"].includes(a)) {
    fields(
      b,
      "id requestKey version body amount addition decision evidence status visitId visitVersion",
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
      check(
        !/envirocon|sanitiz|antimicrobial|disinfect/i.test(b.body),
        "Restricted treatments cannot be added.",
      );
      await tx.workAddition.create({
        data: {
          jobId: key,
          actor,
          body: b.body,
          cents: Math.round(+b.amount * 100),
        },
      });
      await note(
        "Additional work proposed · " + b.body + " · $" + b.amount,
        "jobs",
      );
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
      await note(
        "Customer withdrew · " + b.addition + " · " + b.evidence,
        "jobs",
      );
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
      await note(
        "Additional work performed · " + b.addition + " · " + live[0].id,
        "jobs",
      );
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
      await note(b.decision + " · " + b.addition + " · " + b.evidence, "jobs");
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
          b.body && b.body.length <= 500,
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
      await note(b.outcome + " · " + b.nextStep);
    } else {
      check(["Complete", "Snooze", "Reschedule"].includes(b.mode));
      const old = await tx.callback.findFirstOrThrow({
        where: {
          id: id(b.callback),
          leadId: key,
          version: +b.revision,
          state: { in: stages },
        },
      });
      const d =
        b.mode === "Complete"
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
              : b.mode === "Snooze"
                ? "Snoozed"
                : "Open",
          actor,
          operation: randomUUID(),
          version: { increment: 1 },
        },
      });
      await note(
        b.mode + " callback · " + local(old.due) + " → " + local(d) + " ET",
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
      " id version requestKey assigneeId codes day time duration before after team confirmed reviewed customerId propertyId customerVersion siteVersion policy explanation custom total odor checked review quote",
  );
  check(
    !b.sizeSqFt || /^[1-9]\d{0,7}$/.test(b.sizeSqFt),
    "Enter a positive square footage.",
  );
  check(
    !b.hvac || /^[1-9]\d?$/.test(b.hvac),
    "Enter the number of HVAC systems.",
  );
  check(
    [b.chimney, b.kind, b.dryer].every((x) => !x || x.length <= 100) &&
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
    b.review === "yes" && b.confirmed === "yes",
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
        ["street", "unit", "city", "state", "zip"].every(
          (k) => String(site[k as keyof typeof site] || "") === b[k],
        ),
      "Existing address changed. Select it again or add a new property.",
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
  const jobId = await mutate(
    tx,
    actor,
    own,
    "jobs",
    "create",
    {
      customerId: linked.customerId!,
      propertyId: linked.propertyId!,
      leadId: key,
      codes: b.codes,
      requestKey: b.requestKey,
    },
    randomUUID(),
  );
  await tx.job.update({
    where: { id: jobId },
    data: {
      provisional: {
        ...price,
        scope: selectData(b, specs + " kind odor checked"),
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
        ...selectData(b, "day time duration before after team requestKey"),
        jobId,
        instructions: b.access || "",
      },
      randomUUID(),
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
  return { id: key, jobId, visitId, day: b.day || "" };
}
export async function operations(
  tx: Tx,
  actor: string,
  role: string,
  a: string,
  b: Data,
) {
  if (!enabled() || role !== own) throw Error();
  if (a === "overview") return overview(tx, actor);
  if (a === "detail") return detail(tx, actor, id(b.id));
  if (a === "customers") return { matches: await customers(tx, b) };
  if (a === "job") return jobInfo(tx, id(b.id));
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
  const result = await change(tx, actor, a, b);
  await tx.crmIntent.create({ data: { actor, key, digest, result } });
  return result;
}
