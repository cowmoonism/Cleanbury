import { expandedDesk } from "../release.ts";
import { agreedItems } from "../../crm/operations.ts";
import "server-only";
import { operatorEnabled, v2, ownerSubmission } from "./operator.ts";
import { verified, siteFields } from "./site.ts";
import { sameChecklist, templates } from "./checklist.ts";
import { workTimes } from "./completion.ts";
import { serviceFilter } from "../launch.ts";
import {
  openStages,
  period,
  instant,
  validDay,
  today,
  local,
  clock,
} from "../../crm/time.ts";
import { plans, civil, employee, present } from "./schedule.ts";
import type { Tx } from "../staff/runtime.ts";
import type { Data } from "../../crm/shared.ts";
import { check, id, fields } from "./mutations.ts";

const live = { stage: { in: openStages } };
export async function dispatchCounts(tx: Tx) {
  const day = today();
  const range = period(day, "day");
  const start = {
    gte: instant(day, "00:00")!,
    lt: instant(range.end, "00:00")!,
  };
  return [
    [
      "Today's visits",
      await tx.visit.count({
        where: { start, stage: { notIn: ["CANCELLED", "NO_SHOW"] } },
      }),
    ],
    [
      "Unassigned visits",
      await tx.visit.count({
        where: { ...live, assignments: { none: { released: null } } },
      }),
    ],
    [
      "Unscheduled jobs",
      await tx.job.count({
        where: {
          stage: { in: ["OPEN", "IN_PROGRESS"] },
          visits: { none: live },
        },
      }),
    ],
    [
      "Inactive crew alerts",
      await tx.visit.count({
        where: {
          ...live,
          assignments: {
            some: { released: null, technician: { NOT: present } },
          },
        },
      }),
    ],
    ["In progress", await tx.visit.count({ where: { stage: "IN_PROGRESS" } })],
    [
      "Completed visits",
      await tx.visit.count({ where: { stage: "COMPLETED" } }),
    ],
  ] as [string, number][];
}
export const work = {
  provisional: true,
  id: true,
  reference: true,
  items: { select: { name: true, serviceCode: true } },
  property: {
    select: {
      ...siteFields,
      unit: true,
      city: true,
      state: true,
      zip: true,
      customer: {
        select: {
          id: true,
          firstName: true,
          lastName: true,
          phone: true,
          email: true,
        },
      },
    },
  },
  lead: {
    select: { preferredDate: true, preferredStart: true, preferredEnd: true },
  },
} as const;
type Work = {
  provisional: unknown;
  id: string;
  reference: string;
  items: { name: string; serviceCode: string }[];
  property: {
    id: string;
    confirmedAt: Date | null;
    confirmedBy: string | null;
    addressVersion: number;
    confirmedVersion: number | null;
    street: string;
    unit: string | null;
    city: string;
    state: string;
    zip: string;
    customer: {
      id: string;
      firstName: string;
      lastName: string | null;
      phone: string | null;
      email: string | null;
    };
  };
  lead: {
    preferredDate: Date | null;
    preferredStart: number | null;
    preferredEnd: number | null;
  } | null;
};
export function workInfo(j: Work, field: boolean, owner = false, extra = 0) {
  const p = j.property,
    c = p.customer,
    l = j.lead;
  return {
    amount:
      owner && j.provisional
        ? (j.provisional as { total: number }).total + extra
        : undefined,
    propertyId: field ? "" : p.id,
    confirmed: verified(p),
    jobId: field ? "" : j.id,
    ref: j.reference,
    service: agreedItems(j)
      .map((x) => x.name)
      .join(", "),
    codes: agreedItems(j).map((x) => x.serviceCode),
    city: p.city,
    state: p.state,
    address: [p.street, p.unit, p.city, p.state, p.zip]
      .filter(Boolean)
      .join(", "),
    customerId: field ? "" : c.id,
    customer: [c.firstName, c.lastName].filter(Boolean).join(" "),
    contact: c.phone || c.email || "",
    preference:
      !field && l?.preferredDate
        ? [
            l.preferredDate.toISOString().slice(0, 10),
            l.preferredStart !== null && l.preferredEnd !== null
              ? clock(l.preferredStart) + "-" + clock(l.preferredEnd)
              : "",
          ].join(" ")
        : "",
  };
}
export async function board(tx: Tx, actor: string, role: string, b: Data) {
  const field = role === "TECHNICIAN";
  if (!field && !plans(role)) throw Error();
  fields(
    b,
    field ? "day mode id" : "day mode tech status service region focus id page",
  );
  const day = b.day || today(),
    mode = b.mode || (field ? "upcoming" : "day");
  check(
    validDay(day) &&
      (field
        ? ["day", "upcoming"]
        : ["day", "week", "month", "upcoming"]
      ).includes(mode),
  );
  const { start, end } = period(day, mode);
  const from = instant(start, "00:00")!,
    until = instant(end, "00:00")!;
  check(from && until);
  const mine = { userId: actor, active: true };
  const team = field
    ? []
    : await tx.technician.findMany({
        orderBy: { name: "asc" },
        include: {
          user: {
            select: { enabled: true, role: true, twoFactorEnabled: true },
          },
          hours: {
            where: {
              removed: null,
              OR: [
                { kind: { in: ["WEEKLY", "OFF"] } },
                { day: { gte: new Date(start), lt: new Date(end) } },
              ],
            },
            orderBy: { day: "desc" },
          },
        },
      });
  const unassigned = b.status === "UNASSIGNED";
  check(!(unassigned && b.tech), "Unassigned visits have no technician.");
  const region = b.region ? { state: b.region } : {};
  const jobFilter = {
    property: region,
    ...(b.service ? { items: { some: { serviceCode: b.service } } } : {}),
  };
  const selectCrew = field
    ? { technician: mine }
    : b.tech
      ? { technicianId: id(b.tech) }
      : null;
  const visits = await tx.visit.findMany({
    where: {
      ...(b.id ? { id: id(b.id) } : { start: { gte: from, lt: until } }),
      ...(field
        ? { stage: { in: openStages } }
        : b.status && !unassigned
          ? { stage: b.status }
          : {}),
      ...(selectCrew
        ? { assignments: { some: { released: null, ...selectCrew } } }
        : unassigned
          ? { assignments: { none: { released: null } } }
          : {}),
      job: jobFilter,
    },
    orderBy: [{ start: "asc" }, { id: "asc" }],
    take: 501,
    select: {
      id: true,
      start: true,
      end: true,
      stage: true,
      closedSite: true,
      version: true,
      before: true,
      after: true,
      instructions: true,
      notes: !field,
      reason: !field,
      arrived: true,
      finished: true,
      cancelled: true,
      job: { select: { ...work, stage: true } },
      assignments: {
        where: { released: null, ...(field ? { technician: mine } : {}) },
        select: {
          technicianId: true,
          technician: {
            select: {
              name: true,
              userId: true,
              active: true,
              user: {
                select: { role: true, enabled: true, twoFactorEnabled: true },
              },
            },
          },
        },
      },
    },
  });
  if (b.id && !visits.length) throw Error();
  const page = Number(b.page || 1);
  check(Number.isInteger(page) && page >= 1 && page <= 10000);
  const jobs = field
    ? []
    : await tx.job.findMany({
        where: {
          ...jobFilter,
          stage: { in: ["OPEN", "IN_PROGRESS"] },
          property: { ...region, customer: { archivedAt: null } },
          ...(b.focus ? { id: id(b.focus) } : { visits: { none: live } }),
        },
        select: work,
        take: 21,
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * 20,
      });
  const users =
    !field && ["OWNER", "ADMINISTRATOR"].includes(role)
      ? await tx.user.findMany({
          where: employee,
          select: { id: true, name: true },
          orderBy: { name: "asc" },
        })
      : [];
  const events = field
    ? []
    : await tx.activity.findMany({
        where: b.id
          ? {
              entity: "jobs",
              target: visits[0].job.id,
              action: {
                in: [
                  "visit_created",
                  "visit_moved",
                  "crew_changed",
                  "visit_status",
                ],
              },
            }
          : { entity: "technicians" },
        select: {
          actorName: true,
          target: true,
          action: true,
          createdAt: true,
          note: { select: { body: true } },
        },
        take: 100,
        orderBy: { createdAt: "desc" },
      });
  const services = field
    ? []
    : await tx.service.findMany({
        where: serviceFilter(process.env),
        select: { code: true, name: true },
        orderBy: { name: "asc" },
      });
  const enabled = (t: {
    active: boolean;
    user: { enabled: boolean; role: string; twoFactorEnabled: boolean } | null;
  }) =>
    t.active &&
    (!t.user ||
      (t.user.enabled &&
        t.user.twoFactorEnabled &&
        (t.user.role === "TECHNICIAN" ||
          (t.user.role === "OWNER" && operatorEnabled()))));
  const amounts =
    role === "OWNER" && v2()
      ? await tx.workAddition.groupBy({
          by: ["jobId"],
          where: {
            decision: "Approved",
            withdrawal: null,
            jobId: { in: visits.map((v) => v.job.id) },
          },
          _sum: { cents: true },
        })
      : [];
  const operator = role === "OWNER" && operatorEnabled();
  if (operator) users.push({ id: actor, name: "My Owner account" });
  const visit = b.id && visits[0];
  const own =
    operator &&
    visit &&
    visit.assignments.length === 1 &&
    visit.assignments[0].technician.userId === actor;
  const submitted =
    own &&
    (visit.stage === "SUBMITTED" || (v2() && visit.stage === "IN_PROGRESS"))
      ? await ownerSubmission(
          tx,
          actor,
          visit.id,
          visit.stage === "SUBMITTED" ? visit.version : undefined,
        )
      : undefined;
  const reuse =
    submitted &&
    visit &&
    sameChecklist(submitted.templates, agreedItems(visit.job));
  const list = reuse
    ? submitted.templates
    : own &&
        (visit.stage === "IN_PROGRESS" ||
          (v2() &&
            ["SCHEDULED", "CONFIRMED", "EN_ROUTE", "ARRIVED"].includes(
              visit.stage,
            )))
      ? await templates(tx, agreedItems(visit.job))
      : [];
  return {
    day,
    start,
    end,
    mode,
    users,
    services,
    more: jobs.length > 20,
    limited: visits.length > 500,
    events: events.map((e) => ({
      target: e.target,
      actor: e.actorName || "Author not recorded",
      action: e.action,
      at: local(e.createdAt),
      body:
        e.action === "crew_changed"
          ? e.note?.body.replace(
              /[0-9a-f-]{36}/g,
              (key) =>
                team.find((t) => t.id === key)?.name ?? "Previous crew member",
            )
          : e.note?.body,
    })),
    correction:
      visit && visit.stage === "IN_PROGRESS"
        ? reuse
          ? submitted.report
          : null
        : null,
    checklist: list,
    workTimes: own && visit ? await workTimes(tx, visit) : undefined,
    correctionReason:
      own && visit && visit.stage === "SUBMITTED"
        ? submitted?.dateCorrection?.reason
        : undefined,
    quick: v2() && expandedDesk(),
    report:
      visit && visit.stage === "SUBMITTED" ? (submitted?.report ?? null) : null,
    operator,
    ownerProfile: operator
      ? team.find((t) => t.userId === actor)?.id || ""
      : "",
    jobs: jobs.slice(0, 20).map((j) => workInfo(j, false)),
    team: team.map((t) => ({
      id: t.id,
      name: t.name,
      userId: users.length ? t.userId : null,
      linked: Boolean(t.userId),
      version: t.version,
      active: t.active,
      enabled: enabled(t),
      regions: t.regions,
      skills: t.skills,
      notes: t.notes,
      hours: t.hours.map(civil),
    })),
    visits: visits.slice(0, 500).map((v) => ({
      ...workInfo(
        v.job,
        field,
        role === "OWNER" && v2(),
        amounts.find((a) => a.jobId === v.job.id)?._sum.cents || 0,
      ),
      ...(v.closedSite ? { address: v.closedSite } : {}),
      canCloseJob: operator && ["OPEN", "IN_PROGRESS"].includes(v.job.stage),
      own:
        operator &&
        v.assignments.length === 1 &&
        v.assignments[0].technician.userId === actor,
      id: v.id,
      version: v.version,
      stage: v.stage,
      day: local(v.start).slice(0, 10),
      time: local(v.start).slice(11),
      end: local(v.end).slice(11),
      duration: (+v.end - +v.start) / 60000,
      before: v.before,
      after: v.after,
      notes: field ? "" : v.notes,
      instructions: v.instructions,
      reason: field ? "" : v.reason,
      arrived: v.arrived && local(v.arrived),
      finished: v.finished && local(v.finished),
      cancelled: v.cancelled && local(v.cancelled),
      crew: v.assignments.map((a) => ({
        id: a.technicianId,
        name: a.technician.name,
        enabled: enabled(a.technician),
      })),
    })),
  };
}
export type Board = Awaited<ReturnType<typeof board>>;
