import "server-only";
import type { Tx } from "../staff/runtime.ts";
import type { Report } from "../../crm/field.ts";
import { local, today, validDay } from "../../crm/time.ts";
import type { Data } from "../../crm/shared.ts";
import { check } from "./mutations.ts";
import { noteText } from "./note-text.ts";

export const directStages = [
  "SCHEDULED",
  "CONFIRMED",
  "EN_ROUTE",
  "ARRIVED",
  "IN_PROGRESS",
];
const optional = ["EN_ROUTE", "ARRIVED", "IN_PROGRESS"];

// Only a first start is evidence of when work began. Neither a resume nor a
// return for corrections establishes an unknown start on an earlier report.
export async function workTimes(
  tx: Tx,
  v: { id: string; arrived?: Date | null },
) {
  const transitions = await tx.fieldEntry.findMany({
    where: {
      visitId: v.id,
      action: "transition",
      stage: { in: ["IN_PROGRESS", "ARRIVED"] },
    },
    orderBy: { version: "asc" },
    select: { at: true, stage: true, payload: true },
  });
  const start = transitions.find(
    (e) =>
      e.stage === "IN_PROGRESS" &&
      (e.payload as { from?: string })?.from !== "PAUSED",
  )?.at;
  const arrival =
    v.arrived ?? transitions.find((e) => e.stage === "ARRIVED")?.at;
  return {
    arrivalRecordedAt: arrival?.toISOString() ?? null,
    startRecordedAt: start?.toISOString() ?? null,
  };
}

type Times = Awaited<ReturnType<typeof workTimes>>;

function hasReason(value: unknown) {
  return (
    typeof value === "string" &&
    value.length <= 500 &&
    /[\p{L}\p{N}]/u.test(
      value.replace(/\p{Default_Ignorable_Code_Point}/gu, ""),
    )
  );
}

function inconsistent(day: string, times: Times) {
  return Object.values(times).some(
    (at) => at && local(new Date(at)).slice(0, 10) > day,
  );
}

// A report waiting for review at upgrade may predate this validation.
// Leave missing historical times unknown and return conflicts for revision.
export async function checkPendingDate(
  tx: Tx,
  v: { id: string; arrived: Date | null },
  payload: unknown,
) {
  const prior = payload as {
    report: Report;
    operator?: boolean;
    dateCorrection?: { reason: string; serviceDate: string };
  };
  const day = prior.report.serviceDate;
  if (!day) return;
  check(
    validDay(day) &&
      day <= today() &&
      (!inconsistent(day, await workTimes(tx, v)) ||
        (prior.operator &&
          prior.dateCorrection?.serviceDate === day &&
          hasReason(prior.dateCorrection.reason))),
    "The service date conflicts with the visit history. Return this report for correction before approval.",
  );
}

// Use the field log, not the current status, to distinguish a skipped step
// from one that happened before a pause, correction or checklist revision.
export async function missedSteps(tx: Tx, visitId: string, to: string) {
  const history = await tx.fieldEntry.findMany({
    where: { visitId, action: "transition" },
    select: { stage: true },
  });
  const until = to === "SUBMITTED" ? optional.length : optional.indexOf(to);
  return optional
    .slice(0, until)
    .filter((step) => !history.some((e) => e.stage === step));
}
export function requireActualWork(
  v: { stage: string; start: Date },
  r: Report,
  b: Data,
) {
  check(
    directStages.includes(v.stage),
    "Open an assigned visit or resume paused work before submitting.",
  );
  check(
    v.stage !== "SCHEDULED" || b.assignment === "yes",
    "Confirm your assignment. This does not confirm a customer appointment.",
  );
  check(
    r.serviceDate && validDay(r.serviceDate) && r.serviceDate <= today(),
    "Enter the actual Eastern date of completed work.",
  );
  const early =
    v.start > new Date() || r.serviceDate < local(v.start).slice(0, 10);
  check(
    !early || b.early === "yes",
    "Confirm the work actually took place before the scheduled appointment.",
  );
  return {
    assignmentConfirmed: v.stage === "SCHEDULED",
    early,
    scheduled: local(v.start),
    serviceDate: r.serviceDate,
  };
}
export async function completionEvidence(
  tx: Tx,
  v: {
    id: string;
    stage: string;
    start: Date;
    end: Date;
    arrived: Date | null;
  },
  r: Report,
  b: Data,
  role: string,
  direct = true,
) {
  const actual = requireActualWork(v, r, b);
  const times = await workTimes(tx, v);
  const conflict = inconsistent(actual.serviceDate, times);
  if (conflict) {
    check(
      role === "OWNER",
      "The service date precedes a recorded arrival or work start. Check the Eastern date or contact the office to review the recorded times.",
    );
    check(
      b.dateCorrection === "yes" && hasReason(b.correctionReason),
      "The service date precedes a recorded arrival or work start. Check the date or confirm the incorrect time and explain why.",
    );
  } else {
    check(
      !b.dateCorrection && !b.correctionReason,
      "Review the service date. No time correction applies.",
    );
  }
  return {
    ...actual,
    ...times,
    scheduledStart: v.start.toISOString(),
    scheduledEnd: v.end.toISOString(),
    dateCorrection: conflict
      ? {
          reason: noteText(b.correctionReason),
          serviceDate: actual.serviceDate,
        }
      : null,
    role,
    mode:
      role === "OWNER"
        ? direct
          ? "owner-direct"
          : "owner-report"
        : "technician-report",
    from: v.stage,
    to: "SUBMITTED",
    skipped: await missedSteps(tx, v.id, "SUBMITTED"),
    actualStart: conflict ? null : times.startRecordedAt,
    actualFinish: null,
    recordedAt: new Date().toISOString(),
  };
}

// Keep commercial history in the server evidence, outside the technician DTO.
export function technicianScope(
  visit: string,
  base: number | undefined,
  rows: {
    id: string;
    decision: string;
    withdrawal: string | null;
    performedVisit: string | null;
    cents: number;
  }[],
) {
  const approved = rows.filter(
    (x) => x.decision === "Approved" && x.withdrawal === null,
  );
  check(
    !rows.some((x) => x.decision === "Proposed") &&
      approved.every((x) => x.performedVisit !== null),
    "Contact the office to resolve pending proposals and verify any approved extras. Keep historical work open for review if evidence is missing. Do not create a new start for past work.",
  );
  return {
    agreedCents:
      base == null ? null : base + approved.reduce((n, x) => n + x.cents, 0),
    additions: approved.map(({ id, cents }) => ({ id, cents })),
    performedAdditions: approved
      .filter((x) => x.performedVisit === visit)
      .map((x) => x.id),
  };
}
