import "server-only";
import type { Tx } from "../staff/runtime.ts";
import type { Report } from "../../crm/field.ts";
import { local, today, validDay } from "../../crm/time.ts";
import type { Data } from "../../crm/shared.ts";
import { check } from "./mutations.ts";

export const directStages = [
  "SCHEDULED",
  "CONFIRMED",
  "EN_ROUTE",
  "ARRIVED",
  "IN_PROGRESS",
];
const optional = ["EN_ROUTE", "ARRIVED", "IN_PROGRESS"];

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
  v: { id: string; stage: string; start: Date },
  r: Report,
  b: Data,
  role: string,
) {
  const transitions = await tx.fieldEntry.findMany({
    where: { visitId: v.id, action: "transition", stage: "IN_PROGRESS" },
    orderBy: { version: "asc" },
    take: 1,
    select: { at: true },
  });
  return {
    ...requireActualWork(v, r, b),
    role,
    mode: role === "OWNER" ? "owner-direct" : "technician-report",
    from: v.stage,
    to: "SUBMITTED",
    skipped: await missedSteps(tx, v.id, "SUBMITTED"),
    actualStart: transitions[0]?.at.toISOString() ?? null,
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
    "Ask the office to resolve proposals and record performed additions before submitting. Use an active visit for approved extras.",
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
