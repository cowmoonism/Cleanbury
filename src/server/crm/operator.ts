import { agreedItems } from "../../crm/operations.ts";
import "server-only";
import { deskEnabled } from "../launch.ts";
import type { Tx } from "../staff/runtime.ts";
import type { Data } from "../../crm/shared.ts";
import type { Report, Template } from "../../crm/field.ts";
import { sameChecklist, templates, validateReport } from "./checklist.ts";
import { record } from "./field-log.ts";
import { check, Conflict, fields, id } from "./mutations.ts";
import { checkPendingDate, completionEvidence } from "./completion.ts";
import { siteFields, verified } from "./site.ts";

export const operatorEnabled = () => process.env.OWNER_OPERATOR === "enabled";
export { restrictedCRM } from "../release.ts";

// A correction must answer the same questions as the submitted revision.
export async function ownerSubmission(
  tx: Tx,
  actor: string,
  visitId: string,
  version?: number,
) {
  const entry = await tx.fieldEntry.findFirst({
    where: {
      visitId,
      actor,
      action: "submit",
      ...(version !== undefined ? { version } : {}),
    },
    orderBy: { version: "desc" },
    select: { payload: true },
  });
  const payload = entry?.payload as
    | {
        operator?: boolean;
        report: Report;
        templates: Template[];
        dateCorrection?: { reason: string };
      }
    | undefined;
  return payload?.operator ? payload : undefined;
}

export async function ownerWork(
  tx: Tx,
  actor: string,
  role: string,
  action: string,
  b: Data,
  quick?: { input: Data; evidence: object; completedCodes: string[] },
) {
  if (!operatorEnabled() || role !== "OWNER") throw Error();
  const submit = action === "submitWork";
  const correct = action === "correctMyWork" && v2();
  fields(
    b,
    correct
      ? "id version reason"
      : submit
        ? "id version report templates early dateCorrection correctionReason"
        : "id version confirm",
  );
  const v = await tx.visit.findFirstOrThrow({
    where: { id: id(b.id) },
    select: {
      id: true,
      stage: true,
      start: true,
      end: true,
      arrived: true,
      version: true,
      assignments: {
        where: { released: null },
        select: { technician: { select: { active: true, userId: true } } },
      },
      job: {
        select: {
          id: true,
          stage: true,
          provisional: true,
          items: {
            select: { name: true, serviceCode: true },
            orderBy: { serviceCode: "asc" },
          },
          property: {
            select: {
              ...siteFields,
              archivedAt: true,
              customer: {
                select: { archivedAt: true, phone: true, email: true },
              },
            },
          },
        },
      },
    },
  });
  if (
    v.assignments.length !== 1 ||
    v.assignments[0].technician.userId !== actor ||
    !v.assignments[0].technician.active
  )
    throw Error();
  if (String(v.version) !== b.version)
    throw new Conflict("Visit changed. Review the latest report.");
  check(
    !v.job.property.customer.archivedAt &&
      !v.job.property.archivedAt &&
      (!quick ||
        v.job.property.customer.phone ||
        v.job.property.customer.email) &&
      ["OPEN", "IN_PROGRESS"].includes(v.job.stage) &&
      verified(v.job.property),
    "Review the job and confirm the service address first.",
  );
  let payload: object;
  if (submit) {
    check(
      quick || v.stage === "IN_PROGRESS",
      "Start or resume this visit first.",
    );
    const previous = v2() ? await ownerSubmission(tx, actor, v.id) : undefined;
    const items = agreedItems(v.job);
    const list =
      previous && sameChecklist(previous.templates, items)
        ? previous.templates
        : await templates(tx, items);
    check(
      b.templates === JSON.stringify(list.map((t) => t.version)),
      "Reload the current checklist.",
    );
    const report: Report = JSON.parse(b.report);
    validateReport(report, list, [], true, quick?.completedCodes);
    check(
      quick || report.notes.trim(),
      "Describe the work performed or the reason for a return visit.",
    );
    payload = {
      report,
      templates: list,
      photos: [],
      operator: true,
      ...quick?.evidence,
      ...(await completionEvidence(
        tx,
        v,
        report,
        quick?.input ?? b,
        role,
        !!quick,
      )),
    };
  } else {
    if (
      (!correct && (action !== "approveMyWork" || b.confirm !== "yes")) ||
      v.stage !== "SUBMITTED"
    )
      throw Error();
    const entry = await tx.fieldEntry.findUniqueOrThrow({
      where: { visitId_version: { visitId: v.id, version: v.version } },
    });
    if (
      entry.actor !== actor ||
      entry.action !== "submit" ||
      !(entry.payload as { operator?: boolean }).operator
    )
      throw Error();
    if (!correct && !quick) await checkPendingDate(tx, v, entry.payload);
    if (correct) {
      check(
        b.reason && b.reason.length <= 500,
        "Explain what needs to change.",
      );
      check(
        !(await tx.visit.findFirst({
          where: {
            stage: "IN_PROGRESS",
            assignments: {
              some: { released: null, technician: { userId: actor } },
            },
          },
          select: { id: true },
        })),
        "Pause your active visit before correcting this report.",
      );
    }
    payload = correct
      ? { from: v.stage, revision: v.version, reason: b.reason, operator: true }
      : {
          from: v.stage,
          selfApproval: true,
          role,
          approvedAt: new Date().toISOString(),
          ...(quick ? { mode: "owner-direct" } : {}),
          revision: v.version,
          reason: "Owner explicitly approved own field work.",
        };
  }
  const stage = submit ? "SUBMITTED" : correct ? "IN_PROGRESS" : "COMPLETED";
  const next = await tx.visit.update({
    where: { id: v.id, version: v.version },
    data: {
      stage,
      version: { increment: 1 },
      ...(stage === "COMPLETED" ? { finished: new Date() } : {}),
    },
  });
  await record(
    tx,
    next,
    actor,
    submit ? "submit" : correct ? "changes" : "approve",
    {
      ...payload,
      to: stage,
      addressVersion: v.job.property.addressVersion,
    },
  );
  return {
    id: v.id,
    jobId: v.job.id,
    summary:
      v.stage +
      " to " +
      stage +
      (correct
        ? " · Owner requested correction"
        : submit
          ? " · Owner field report"
          : " · Owner self-approval"),
  };
}

export const v2 = () => deskEnabled(process.env);
