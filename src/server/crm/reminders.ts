import "server-only";
import { randomUUID } from "node:crypto";
import { Prisma } from "../../../generated/prisma/client.ts";
import { allowed, displayText, type Data } from "../../crm/shared.ts";
import { local, today, instant, add } from "../../crm/time.ts";
import {
  reasons,
  buckets,
  reminderChange,
  reviewDecisions,
  futureReminder,
} from "../../crm/reminders.ts";
import type { Tx } from "../staff/runtime.ts";
import { check, Conflict, fields, id } from "./mutations.ts";
import { context } from "./timeline.ts";
import { noteText } from "./note-text.ts";

const { sql } = Prisma;
const active = ["Open", "Snoozed"];
const targets = "customer property job visit lead";
const office = ["OWNER", "ADMINISTRATOR", "MANAGER", "DISPATCHER"] as const;
const staffWhere = { enabled: true, role: { in: [...office] } };
const dueError = "Choose a future, unambiguous Eastern date and time.";
const stale = "Reminders changed. Refresh before saving.";

export async function reviewReminders(tx: Tx, leadId: string, input?: string) {
  const calls = await tx.callback.findMany({
    where: { leadId, state: { in: active } },
    select: { id: true, version: true, due: true },
  });
  const choices = reviewDecisions(input, calls);
  if (!choices) throw new Conflict(stale);
  const dates = new Map(calls.map((c) => [c.id, c.due]));
  return choices.map((c) => {
    const data = reminderChange(
      c.mode,
      dates.get(c.id)!,
      c.day || "",
      c.time || "",
    );
    check(data, dueError);
    return { id: c.id, version: c.version, data };
  });
}

export async function linkReminders(
  tx: Tx,
  actor: string,
  choices: Awaited<ReturnType<typeof reviewReminders>>,
  jobId: string,
  visitId: string,
) {
  // The conversion trigger has already attached the customer and property and
  // advanced each version by one. Keeping the operation preserves its attempt history.
  for (const c of choices) {
    const result = await tx.callback.updateMany({
      where: { id: c.id, version: c.version + 1, state: { in: active } },
      data: {
        ...c.data,
        actor,
        jobId,
        visitId: visitId || null,
        version: { increment: 1 },
        ...(c.data.due ? { operation: randomUUID() } : {}),
      },
    });
    if (result.count !== 1) throw new Conflict(stale);
  }
}

type Row = {
  id: string;
  version: number;
  due: Date;
  originalDue: Date | null;
  state: string;
  note: string;
  reason: string;
  leadId: string | null;
  customerId: string | null;
  jobId: string | null;
  propertyId: string | null;
  visitId: string | null;
  start: Date | null;
  title: string;
  assigned: string | null;
  archived: boolean;
  disabled: boolean;
  address: string | null;
  stage: string | null;
};
const targetColumn = {
  lead: sql`r."leadId"`,
  customer: sql`r."customerId"`,
  property: sql`r."propertyId"`,
  visit: sql`r."visitId"`,
  job: sql`r."jobId"`,
};
export async function reminders(tx: Tx, actor: string, role: string, b: Data) {
  fields(b, targets + " bucket page");
  const hasTarget = targets.split(" ").some((k) => b[k]);
  const c = hasTarget ? await context(tx, actor, role, b) : null;
  check(!b.bucket || buckets.includes(b.bucket) || b.bucket === "Cancelled");
  const page = Number(b.page || "1");
  check(Number.isInteger(page) && page >= 1 && page <= 100000);
  const end = instant(add(today(), 1), "00:00")!;
  const jobs = allowed(role, "jobs");
  const open = sql`r.state IN ('Open','Snoozed')`;
  const period = ["Completed", "Cancelled"].includes(b.bucket)
    ? sql`r.state=${b.bucket}`
    : b.bucket === "Overdue"
      ? sql`${open} AND r.due<=now()`
      : b.bucket === "Due Today"
        ? sql`${open} AND r.due>now() AND r.due<${end}`
        : b.bucket === "Upcoming"
          ? sql`${open} AND r.due>=${end}`
          : open;
  const rows = await tx.$queryRaw<Row[]>(sql`
 SELECT r.id,r.version,r.due,r."originalDue",r.state,r.note,r.reason,r."leadId",r."customerId",
 ${jobs ? sql`r."jobId"` : sql`NULL AS "jobId"`},r."propertyId",r."visitId",v.start,
 coalesce(nullif(concat_ws(' ',p."firstName",p."lastName"),''),concat_ws(' ',l."firstName",l."lastName")) AS title,
 u.name AS assigned, (p."archivedAt" IS NOT NULL OR s."archivedAt" IS NOT NULL) AS archived,
 (u.id IS NULL OR NOT u.enabled OR u.role NOT IN ('OWNER','ADMINISTRATOR','MANAGER','DISPATCHER')) AS disabled,
 coalesce(v."closedSite",j."closedSite",concat_ws(', ',s.street,s.unit,s.city,s.state,s.zip)) AS address,
 ${jobs ? sql`j.stage::text` : sql`NULL`} AS stage
 FROM "Callback" r LEFT JOIN "Lead" l ON l.id=r."leadId"
 LEFT JOIN "Customer" p ON p.id=r."customerId" LEFT JOIN "Property" s ON s.id=r."propertyId"
 LEFT JOIN "Job" j ON j.id=r."jobId" LEFT JOIN "Visit" v ON v.id=r."visitId"
 LEFT JOIN "User" u ON u.id=r.assignee
 WHERE ${period} ${c ? sql`AND ${targetColumn[c.direct as keyof typeof targetColumn]}=${c.key}::uuid` : Prisma.empty}
 ORDER BY ${b.bucket === "Completed" ? sql`r.due DESC` : sql`r.due ASC`},r.id LIMIT 13 OFFSET ${(page - 1) * 12}`);
  const list = rows.slice(0, 12);
  const revisions = list.length
    ? await tx.callbackRevision.findMany({
        where: { callbackId: { in: list.map((r) => r.id) } },
        orderBy: { version: "desc" },
        select: {
          callbackId: true,
          action: true,
          at: true,
          due: true,
          actorName: true,
          actorRole: true,
          assignedName: true,
          state: true,
        },
      })
    : [];
  const staff = await tx.user.findMany({
    where: staffWhere,
    select: { name: true, id: true, role: true },
    orderBy: { name: "asc" },
  });
  const lost =
    c?.lead &&
    (
      await tx.lead.findUniqueOrThrow({
        where: { id: c.lead },
        select: { status: true },
      })
    ).status === "LOST";
  return {
    closed: !!c?.closed || !!lost,
    staff: staff.map((s) => ({
      id: s.id,
      name: displayText(s.name) + " · " + s.role.toLowerCase(),
      self: s.id === actor,
    })),
    more: rows.length > 12,
    rows: list.map((r) => ({
      ...r,
      due: local(r.due),
      late: r.due <= new Date(),
      originalDue: r.originalDue && local(r.originalDue),
      start: r.start && local(r.start),
      history: revisions
        .filter((h) => h.callbackId === r.id)
        .map((h) => ({ ...h, at: local(h.at), due: local(h.due) })),
    })),
  };
}
export type ReminderList = Awaited<ReturnType<typeof reminders>>;

async function resolveTarget(tx: Tx, actor: string, role: string, b: Data) {
  let scope = b;
  if (b.teamNote) {
    check(!targets.split(" ").some((k) => b[k]));
    const n = await tx.teamNote.findUniqueOrThrow({
      where: { id: id(b.teamNote) },
      include: { revisions: { take: 1, orderBy: { version: "desc" } } },
    });
    // Reminders are shared with the office. Private finance and management
    // material must never become visible through this secondary projection.
    if (
      n.visibility === "Owner Only" ||
      n.category === "Financial" ||
      n.revisions[0]?.action === "archive"
    )
      throw Error();
    scope = {
      customer: n.customerId || "",
      property: n.propertyId || "",
      job: n.jobId || "",
      visit: n.visitId || "",
      lead: n.leadId || "",
    };
  }
  const c = await context(tx, actor, role, scope);
  check(
    !c.closed,
    "Restore the customer and property before adding a reminder.",
  );
  let { lead: leadId, job: jobId, property: propertyId } = c;
  if (jobId)
    leadId = (
      await tx.job.findUniqueOrThrow({
        where: { id: jobId },
        select: { leadId: true },
      })
    ).leadId;
  if (leadId) {
    const l = await tx.lead.findUniqueOrThrow({
      where: { id: leadId },
      select: { status: true, propertyId: true },
    });
    check(
      l.status !== "LOST",
      "Start a returning inquiry before adding a reminder.",
    );
    propertyId = l.propertyId;
    if (!jobId)
      jobId =
        (await tx.job.findUnique({ where: { leadId }, select: { id: true } }))
          ?.id || null;
  }
  return {
    jobId,
    leadId,
    propertyId,
    customerId: c.customer,
    visitId: c.visit,
    teamNoteId: b.teamNote || null,
  };
}
export async function remind(tx: Tx, actor: string, role: string, b: Data) {
  if (b.assignee)
    await tx.user.findFirstOrThrow({
      where: { id: b.assignee, ...staffWhere },
      select: { id: true },
    });
  if (b.mode === "Add") {
    fields(
      b,
      targets + " teamNote requestKey mode day time reason note assignee",
    );
    check(reasons.includes(b.reason), "Choose the reason for this reminder.");
    const due = futureReminder(b.day, b.time);
    check(due, dueError);
    const target = await resolveTarget(tx, actor, role, b);
    return tx.callback.create({
      data: {
        ...target,
        actor,
        assignee: b.assignee || actor,
        due,
        reason: b.reason,
        note: b.note ? noteText(b.note) : "",
      },
      select: { id: true },
    });
  }
  fields(b, "id version mode requestKey day time assignee");
  const current = await tx.callback.findUniqueOrThrow({
    where: { id: id(b.id) },
  });
  if (!active.includes(current.state) || String(current.version) !== b.version)
    throw new Conflict(stale);
  check(
    b.mode !== "Reassign" || b.assignee !== current.assignee,
    "Choose a different employee to reassign this reminder.",
  );
  if (current.customerId && !["Complete", "Cancel"].includes(b.mode)) {
    const c = await tx.customer.findUniqueOrThrow({
      where: { id: current.customerId },
      select: { archivedAt: true },
    });
    check(!c.archivedAt, "Restore the customer before changing this reminder.");
  }
  const data =
    b.mode === "Reassign" && b.assignee
      ? { assignee: b.assignee }
      : b.mode !== "Keep" && reminderChange(b.mode, current.due, b.day, b.time);
  check(data, dueError);
  return tx.callback.update({
    where: { id: current.id, version: current.version },
    data: {
      ...data,
      actor,
      version: { increment: 1 },
      ...("due" in data && data.due ? { operation: randomUUID() } : {}),
    },
    select: { id: true },
  });
}
