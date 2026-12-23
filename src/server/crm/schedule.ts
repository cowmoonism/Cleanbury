import { expandedDesk } from "../release.ts";
import { restrictedCRM } from "../release.ts";
import { agreedItems } from "../../crm/operations.ts";
import "server-only";
import { v2, operatorEnabled, ownerSubmission, ownerWork } from "./operator.ts";
import { verified, siteFields, complete } from "./site.ts";
import { sameChecklist, templates } from "./checklist.ts";
import { missedSteps } from "./completion.ts";
import { record } from "./field-log.ts";
import { createHash } from "node:crypto";
import type { Tx } from "../staff/runtime.ts";
import type { Data } from "../../crm/shared.ts";
import {
  fieldSteps,
  local,
  validDay,
  weekday,
  nextStages,
  instant,
  clock,
  minute,
  openStages,
  hours,
} from "../../crm/time.ts";
import { check, fields, id, Conflict } from "./mutations.ts";
import { noteText } from "./note-text.ts";

export { Conflict };
function requireFree(ok: unknown, message: string): asserts ok {
  if (!ok) throw new Conflict(message);
}
function authorize(ok: unknown): asserts ok {
  if (!ok) throw Error();
}
const current = { released: null };
const active = { stage: { in: openStages } };
const planners = ["OWNER", "ADMINISTRATOR", "MANAGER", "DISPATCHER"];
export const leadsTeam = (role: string) => planners.slice(0, 3).includes(role);
export const plans = (role: string) => planners.includes(role);
const stale =
  "The record has changed. Close this form and refresh before trying again.";
function int(s: string, max: number, min = 0) {
  check(
    /^\d{1,8}$/.test(s) && +s >= min && +s <= max,
    "Enter a valid number of minutes.",
  );
  return +s;
}
export const employee = {
  enabled: true,
  twoFactorEnabled: true,
  role: "TECHNICIAN" as const,
};
export const present = {
  active: true,
  OR: [
    { userId: null },
    { user: employee },
    ...(operatorEnabled()
      ? [{ user: { ...employee, role: "OWNER" as const } }]
      : []),
  ],
};
export const rules = {
  where: { removed: null },
  orderBy: { day: "desc" as const },
};
export function civil(r: {
  day: Date;
  weekday: number;
  kind: string;
  start: number;
  end: number;
  id: string;
}) {
  return {
    id: r.id,
    day: r.day.toISOString().slice(0, 10),
    weekday: r.weekday,
    kind: r.kind,
    start: r.start,
    end: r.end,
  };
}
type Slot = { start: Date; end: Date; before: number; after: number };
const buffered = (s: Slot) => [
  +s.start - s.before * 60000,
  +s.end + s.after * 60000,
];
function within(s: Slot, list: ReturnType<typeof civil>[], outside = false) {
  const [a, b] = buffered(s);
  const day = local(s.start).slice(0, 10);
  const { shift, blocks } = hours(list, day);
  const left = local(new Date(a)),
    right = local(new Date(b));
  if (!left.startsWith(day) || !right.startsWith(day)) return false;
  const lo = minute(left.slice(11)),
    hi = minute(right.slice(11));
  return (
    (outside || !!(shift && lo >= shift.start && hi <= shift.end)) &&
    !blocks.some((x) => x.start < hi && lo < x.end)
  );
}
export function slot(b: Data) {
  const start = instant(b.day, b.time);
  check(start, "Choose a valid, unambiguous Eastern date and time.");
  const duration = int(b.duration, 1439, 1);
  const before = int(b.before, 240),
    after = int(b.after, 240);
  const end = new Date(+start + duration * 60000);
  const lo = minute(b.time) - before,
    hi = lo + before + duration + after;
  check(
    lo >= 0 &&
      hi < 1440 &&
      +instant(b.day, clock(lo))! === +start - before * 60000 &&
      +instant(b.day, clock(hi))! === +end + after * 60000 &&
      +instant(b.day, clock(hi - after))! === +end,
    "Visit and buffers must fit one Eastern date without a clock change.",
  );
  check((b.notes || "").length <= 500 && (b.instructions || "").length <= 500);
  if (b.notes) noteText(b.notes);
  if (b.instructions) noteText(b.instructions);
  return {
    start,
    end,
    before,
    after,
    notes: b.notes || "",
    instructions: b.instructions || "",
  };
}
export class SlotConflict extends Conflict {}
function requireSlot(ok: unknown, message: string) {
  if (!ok) throw new SlotConflict(message);
}
async function available(
  tx: Tx,
  s: Slot,
  crew: string[],
  jobId: string,
  except?: string,
  outsideActor?: string,
) {
  const [a, b] = buffered(s);
  const team = await tx.technician.findMany({
    where: { id: { in: crew }, ...present },
    include: { hours: rules },
  });
  requireSlot(
    team.length === crew.length,
    "Choose active technicians with valid staff access.",
  );
  if (outsideActor)
    authorize(team.length === 1 && team[0].userId === outsideActor);
  for (const t of team)
    requireSlot(
      within(s, t.hours.map(civil), !!outsideActor),
      t.name +
        " is outside working hours or unavailable. Check breaks and travel buffers.",
    );
  const neighbors = await tx.visit.findMany({
    where: {
      ...active,
      id: { not: except },
      start: { lt: new Date(b + 240 * 60000) },
      end: { gt: new Date(a - 240 * 60000) },
      OR: [
        { jobId },
        { assignments: { some: { ...current, technicianId: { in: crew } } } },
      ],
    },
    select: { start: true, end: true, before: true, after: true, jobId: true },
  });
  for (const other of neighbors) {
    const [c, d] = buffered(other);
    requireSlot(
      d <= a || b <= c,
      (jobId === other.jobId ? "This job" : "A technician") +
        " already has an overlapping visit or travel buffer at " +
        local(other.start) +
        " ET.",
    );
  }
}
export function visitStamp(
  visits: { id: string; version: number }[],
  job: { property: { addressVersion: number }; provisional: unknown },
) {
  return createHash("sha256")
    .update(JSON.stringify([job.property.addressVersion, job.provisional]))
    .update(JSON.stringify(visits.map((v) => v.id + ":" + v.version).sort()))
    .digest("hex");
}
export async function scheduleAudit(
  tx: Tx,
  actor: string,
  correlationId: string,
  entity: string,
  target: string,
  event: string,
  body: string,
) {
  const a = await tx.activity.create({
    data: {
      actor,
      entity,
      target,
      action: event,
      success: true,
      correlationId,
    },
    select: { id: true },
  });
  await tx.recordNote.create({ data: { activityId: a.id, body } });
}
export async function writeSchedule(
  tx: Tx,
  actor: string,
  role: string,
  action: string,
  b: Data,
  correlationId: string,
  newJobInTransaction = false,
) {
  // All writers hold the same transaction lock as staff revocation and job changes.
  const field = role === "TECHNICIAN";
  authorize(plans(role) || (field && action === "transition"));
  const audit = scheduleAudit.bind(null, tx, actor, correlationId);
  if (
    action === "submitWork" ||
    action === "approveMyWork" ||
    (v2() && action === "correctMyWork")
  ) {
    const result = await ownerWork(tx, actor, role, action, b);
    await audit(
      "jobs",
      result.jobId,
      "visit_status",
      result.id + " " + result.summary,
    );
    return result.id;
  }
  if (action === "profile" || action === "hours") {
    const create = action === "profile" && !b.id;
    if (action === "profile") authorize(leadsTeam(role));
    const t = create
      ? null
      : await tx.technician.findUniqueOrThrow({ where: { id: id(b.id) } });
    if (t) requireFree(String(t.version) === b.version, stale);
    let key = t?.id,
      record = "";
    if (action === "profile") {
      fields(b, "id version name userId skills regions notes active");
      check(
        b.name &&
          b.name.length <= 80 &&
          ["yes", "no"].includes(b.active) &&
          [b.skills, b.regions, b.notes].every((v) => !v || v.length <= 500),
      );
      if (role === "MANAGER" && t?.userId && !b.userId) b.userId = t.userId;
      if (b.userId) {
        authorize(
          role === "OWNER" ||
            role === "ADMINISTRATOR" ||
            t?.userId === b.userId,
        );
        await tx.user.findFirstOrThrow({
          where: {
            id: b.userId,
            ...employee,
            ...(operatorEnabled() && actor === b.userId && role === "OWNER"
              ? { role: "OWNER" }
              : {}),
          },
          select: { id: true },
        });
        requireFree(
          !(await tx.technician.count({
            where: { userId: b.userId, id: { not: key } },
          })),
          "This account already has a profile.",
        );
      }
      if (t?.userId && !b.userId)
        authorize(role === "OWNER" || role === "ADMINISTRATOR");
      const profile = {
        name: b.name,
        active: b.active === "yes",
        skills: b.skills || "",
        regions: b.regions || "",
        notes: b.notes || "",
        userId: b.userId || null,
      };
      if (t) {
        if (t.userId && profile.userId !== t.userId)
          requireFree(
            !(await tx.assignment.count({
              where: { technicianId: t.id, ...current },
            })),
            "Retain the linked identity for assignment history. Use a new profile.",
          );
        await tx.technician.update({
          where: { id: t.id, version: t.version },
          data: { ...profile, version: { increment: 1 } },
        });
      } else key = (await tx.technician.create({ data: profile })).id;
      record =
        (profile.active ? "Active" : "Inactive") +
        " profile. " +
        (t?.userId !== profile.userId
          ? "Account link updated."
          : "Details updated.");
    } else {
      fields(b, "id version kind weekday day start end remove");
      check(t);
      if (b.remove) {
        const result = await tx.shift.updateMany({
          where: { id: id(b.remove), technicianId: t.id, removed: null },
          data: { removed: new Date() },
        });
        requireFree(result.count === 1, stale);
        record = "Removed availability rule " + b.remove;
      } else {
        check(
          validDay(b.day) &&
            ["WEEKLY", "OFF", "EXTRA", "BLOCK"].includes(b.kind),
        );
        const weekly = ["WEEKLY", "OFF"].includes(b.kind);
        const wd = weekly ? int(b.weekday, 6) : weekday(b.day);
        const off =
          b.kind === "OFF" || (!b.start && !b.end && b.kind === "BLOCK");
        const start = off ? 0 : minute(b.start),
          end = off ? 1440 : minute(b.end);
        check(start < end, "End must follow start on the same day.");
        if (!weekly && !off)
          check(
            instant(b.day, b.start) && instant(b.day, b.end),
            "Choose unambiguous Eastern hours.",
          );
        const day = new Date(b.day + "T00:00Z");
        const match = { technicianId: t.id, removed: null, day };
        if (b.kind === "BLOCK")
          requireFree(
            !(await tx.shift.count({
              where: {
                ...match,
                kind: "BLOCK",
                start: { lt: end },
                end: { gt: start },
              },
            })),
            "An unavailable period already covers this time.",
          );
        else
          await tx.shift.updateMany({
            where: {
              ...match,
              weekday: wd,
              kind: weekly ? { in: ["WEEKLY", "OFF"] } : "EXTRA",
            },
            data: { removed: new Date() },
          });
        await tx.shift.create({
          data: {
            kind: b.kind,
            day,
            weekday: wd,
            start,
            end,
            technicianId: t.id,
          },
        });
        record = [b.kind, b.day, "weekday", wd, clock(start), clock(end)].join(
          " ",
        );
      }
      await tx.technician.update({
        where: { id: t.id, version: t.version },
        data: { version: { increment: 1 } },
      });
    }
    check(key);
    const changed = await tx.technician.findUniqueOrThrow({
      where: { id: key },
      include: {
        hours: rules,
        assignments: {
          where: { ...current, visit: active },
          select: {
            visit: {
              select: {
                start: true,
                end: true,
                before: true,
                after: true,
                entries: {
                  where: { action: { in: ["book", "move"] } },
                  orderBy: { version: "desc" },
                  take: 1,
                  select: { actor: true, payload: true },
                },
                job: { select: { reference: true } },
              },
            },
          },
        },
      },
    });
    const affected = changed.assignments.filter(({ visit }) => {
      // An approved exception follows only the same assignment and latest slot.
      // A subsequent block or deactivation must still force a review.
      const entry = visit.entries[0];
      const exception =
        entry?.actor === changed.userId &&
        (entry?.payload as { outsideConfirmed?: boolean } | null)
          ?.outsideConfirmed === true;
      return (
        !changed.active || !within(visit, changed.hours.map(civil), exception)
      );
    });
    requireFree(
      !affected.length,
      "Resolve " +
        affected.length +
        " affected visit(s) first: " +
        affected
          .slice(0, 3)
          .map(({ visit: v }) => v.job.reference + " " + local(v.start))
          .join(", "),
    );
    await audit(
      "technicians",
      key,
      create ? "created" : action === "hours" ? "availability" : "edited",
      record,
    );
    return key;
  }

  const create = action === "book";
  const transition = action === "transition";
  check(create || action === "move" || transition);
  const visitFields =
    "day time duration before after notes instructions team outside outsideReason";
  fields(
    b,
    create
      ? "jobId requestKey expected additional " + visitFields
      : transition
        ? "id version status reason assignment"
        : "id version reason " + visitFields,
  );
  const old = create
    ? null
    : await tx.visit.findFirstOrThrow({
        where: {
          id: id(b.id),
          ...(field
            ? {
                stage: { in: openStages },
                assignments: {
                  some: {
                    ...current,
                    technician: { userId: actor, active: true },
                  },
                },
              }
            : {}),
        },
        include: { assignments: { where: current } },
      });
  if (old) requireFree(String(old.version) === b.version, stale);
  const jobId = old?.jobId ?? id(b.jobId);
  // The actor has live planner access to all jobs. A retry returns the original
  // receipt even if the slot or job has since changed.
  const crew = b.team ? b.team.split(",").map(id).sort() : [];
  if (b.outside)
    authorize(
      b.outside === "yes" &&
        operatorEnabled() &&
        role === "OWNER" &&
        v2() &&
        expandedDesk(),
    );
  const outsideReason = b.outsideReason?.trim() || "";
  const booking = create
    ? {
        actor,
        requestKey: id(b.requestKey),
        digest: createHash("sha256")
          .update(
            JSON.stringify([
              "book",
              jobId,
              slot(b),
              crew,
              ...(b.outside || b.expected || b.additional
                ? [b.outside || "", b.expected || "", b.additional || ""]
                : []),
              ...(outsideReason ? [outsideReason] : []),
            ]),
          )
          .digest("hex"),
      }
    : null;
  if (booking) {
    const receipt = await tx.bookingReceipt.findUnique({
      where: { actor_requestKey: { actor, requestKey: booking.requestKey } },
    });
    if (receipt) {
      requireFree(
        receipt.digest === booking.digest,
        "This booking was already submitted with different details. Check the calendar before starting a new visit.",
      );
      return receipt.visitId;
    }
  }
  check(
    b.outside ? outsideReason && outsideReason.length <= 240 : !outsideReason,
    "Give a reason for working outside your shift.",
  );
  if (outsideReason) noteText(outsideReason);
  const job = await tx.job.findFirstOrThrow({
    where: { id: jobId },
    select: {
      provisional: true,
      stage: true,
      property: {
        select: {
          ...siteFields,
          customer: { select: { archivedAt: true, phone: true, email: true } },
        },
      },
    },
  });
  requireFree(
    ["OPEN", "IN_PROGRESS"].includes(job.stage) &&
      !job.property.customer.archivedAt,
    "The job or customer is closed.",
  );
  const previous = old?.assignments.map((a) => a.technicianId).sort() ?? [];
  const reason = b.reason || "";
  check(reason.length <= 240);
  const now = new Date();
  if (transition) {
    check(
      old && nextStages[old.stage]?.includes(b.status),
      "This status change is unavailable.",
    );
    if (field) authorize(fieldSteps.includes(b.status));
    const direct =
      (old.stage === "SCHEDULED" && fieldSteps.includes(b.status)) ||
      (["CONFIRMED", "EN_ROUTE"].includes(old.stage) &&
        b.status === "IN_PROGRESS");
    if (direct) {
      authorize(
        v2() &&
          expandedDesk() &&
          (field ||
            (role === "OWNER" &&
              operatorEnabled() &&
              previous.length === 1 &&
              !!(await tx.technician.count({
                where: { id: previous[0], active: true, userId: actor },
              })))),
      );
      if (old.stage === "SCHEDULED")
        check(
          b.assignment === "yes",
          "Confirm your assignment before continuing.",
        );
    }
    if (!["CANCELLED", "NO_SHOW", "PAUSED"].includes(b.status)) {
      check(
        complete(job.property) &&
          !!(job.property.customer.email || job.property.customer.phone),
        "Please enter the complete service address before confirming this appointment.",
      );
      check(
        verified(job.property),
        b.status === "CONFIRMED"
          ? "Please confirm the service address before confirming this appointment."
          : "Please confirm the service address before starting this visit.",
      );
    }
    if (v2() && b.status === "CONFIRMED")
      check(
        old.start > now,
        "Move this visit to a future time before confirming.",
      );
    if (b.status === "IN_PROGRESS") {
      if (v2()) {
        if (old.stage !== "PAUSED")
          check(
            local(old.start).slice(0, 10) === local(now).slice(0, 10),
            "Start a visit on its scheduled Eastern date.",
          );
        requireFree(
          !(await tx.visit.count({
            where: {
              stage: "IN_PROGRESS",
              assignments: {
                some: { released: null, technicianId: { in: previous } },
              },
            },
          })),
          "An assigned technician already has an active visit. Open My Day to resume or pause it.",
        );
      }
      const assigned = await tx.technician.findMany({
        where: { id: { in: previous } },
        select: { userId: true, user: { select: { role: true } } },
      });
      const own =
        role === "OWNER" &&
        operatorEnabled() &&
        assigned.length === 1 &&
        assigned[0].userId === actor;
      check(
        own ||
          (!restrictedCRM() &&
            assigned.some((t) => t.user?.role === "TECHNICIAN")),
        "Assign a linked technician or enable Owner-Operator and assign only yourself before starting.",
      );
      if (own) {
        const prior =
          v2() && old.stage === "PAUSED"
            ? await ownerSubmission(tx, actor, old.id)
            : undefined;
        const items = agreedItems({
          provisional: job.provisional,
          items: await tx.jobLine.findMany({
            where: { jobId },
            select: { name: true, serviceCode: true },
            orderBy: { serviceCode: "asc" },
          }),
        });
        const list =
          prior && sameChecklist(prior.templates, items)
            ? prior.templates
            : await templates(tx, items);
        check(
          !list.some((t) => t.items.some((i) => i.photo)),
          "A required photo cannot be collected in Owner mode. Review the checklist before starting.",
        );
      }
    }
    check(
      previous.length || b.status === "CANCELLED",
      "Assign a technician first.",
    );
    if (["CANCELLED", "NO_SHOW"].includes(b.status))
      check(reason, "Provide a reason.");
    if (!["CANCELLED", "NO_SHOW"].includes(b.status))
      requireFree(
        (await tx.technician.count({
          where: { ...present, id: { in: previous } },
        })) === previous.length,
        "Resolve inactive assignments first.",
      );
    const next = await tx.visit.update({
      where: { id: old.id, version: old.version },
      data: {
        stage: b.status,
        version: { increment: 1 },
        ...(b.status === "ARRIVED" ? { arrived: now } : {}),

        ...(["CANCELLED", "NO_SHOW"].includes(b.status)
          ? { cancelled: now, cancelledBy: actor, reason }
          : {}),
      },
    });
    await record(tx, next, actor, "transition", {
      from: old.stage,
      to: b.status,
      role,
      reason,
      ...(direct
        ? {
            mode: "direct",
            assignmentConfirmed: old.stage === "SCHEDULED",
            skipped: await missedSteps(tx, old.id, b.status),
          }
        : {}),
    });
    await audit(
      "jobs",
      jobId,
      "visit_status",
      old.id + " " + old.stage + " to " + b.status + " " + reason,
    );
    return old.id;
  }
  if (old)
    check(
      ["SCHEDULED", "CONFIRMED"].includes(old.stage) && reason,
      "Give a reason for the change before travel begins.",
    );
  check(
    crew.length <= 12 && crew.length === new Set(crew).size,
    "Select each technician once.",
  );
  const s = slot(b);
  if (v2())
    check(
      +s.start - s.before * 60000 > Date.now(),
      "Choose a future visit time with room for preparation in Eastern time.",
    );
  await available(tx, s, crew, jobId, old?.id, b.outside ? actor : undefined);
  if (create && (b.expected || v2())) {
    const existing = await tx.visit.findMany({
      where: { jobId, ...active },
      select: { id: true, version: true },
    });
    requireFree(
      (!existing.length &&
        !b.expected &&
        (newJobInTransaction || !v2() || !expandedDesk())) ||
        (b.expected === visitStamp(existing, job) &&
          (!existing.length || b.additional === "yes")),
      "Visit, address or scope changed. Review the current schedule and explicitly choose Add Additional Visit if needed.",
    );
  }
  const changed = !old || +s.start !== +old.start || +s.end !== +old.end;
  const visit = old
    ? await tx.visit.update({
        where: { id: old.id, version: old.version },
        data: {
          ...s,
          stage:
            changed ||
            !crew.length ||
            !verified(job.property) ||
            previous.join() !== crew.join()
              ? "SCHEDULED"
              : old.stage,
          version: { increment: 1 },
        },
      })
    : await tx.visit.create({ data: { jobId, ...s } });
  const removed = previous.filter((x) => !crew.includes(x)),
    added = crew.filter((x) => !previous.includes(x));
  if (removed.length)
    await tx.assignment.updateMany({
      where: { visitId: visit.id, technicianId: { in: removed }, ...current },
      data: { released: now },
    });
  if (added.length)
    await tx.assignment.createMany({
      data: added.map((technicianId) => ({ technicianId, visitId: visit.id })),
    });
  await record(tx, visit, actor, action, {
    ...(b.outside ? { outsideConfirmed: true, outsideReason } : {}),
    assigned: added.length > 0,
    moved: !!old && changed,
    removed,
    added,
  });
  const describe = (v: Slot & { stage: string }) =>
    local(v.start) +
    "-" +
    local(v.end).slice(11) +
    " ET (" +
    v.before +
    "/" +
    v.after +
    " min) " +
    v.stage;
  await audit(
    "jobs",
    jobId,
    create ? "visit_created" : "visit_moved",
    [
      visit.id,
      old ? describe(old) + " to " : "",
      describe(visit),
      reason,
      ...(b.outside
        ? [
            "Owner confirmed an exception to personal working hours.",
            outsideReason,
          ]
        : []),
    ].join(" "),
  );
  if (removed.length || added.length)
    await audit(
      "jobs",
      jobId,
      "crew_changed",
      visit.id +
        " removed [" +
        removed.join(", ") +
        "] assigned [" +
        added.join(", ") +
        "] " +
        reason,
    );
  if (booking)
    await tx.bookingReceipt.create({ data: { ...booking, visitId: visit.id } });
  return visit.id;
}
