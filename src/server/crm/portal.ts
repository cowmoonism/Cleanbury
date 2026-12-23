import { agreedItems } from "../../crm/operations.ts";
import "server-only";
import { createHash, randomBytes } from "node:crypto";
import type { Tx } from "../staff/runtime.ts";
import { fingerprint } from "../staff/runtime.ts";
import type { Data } from "../../crm/shared.ts";
import {
  emptyReport,
  type Report,
  type Template,
  type Sheet,
  type Board,
  type Stop,
  type Picture,
  type Revision,
} from "../../crm/field.ts";
import {
  today,
  add,
  validDay,
  period,
  instant,
  local,
} from "../../crm/time.ts";
import { check, fields, id } from "./mutations.ts";
import { Conflict, leadsTeam } from "./schedule.ts";
import { record } from "./field-log.ts";
import {
  sameChecklist,
  templates,
  validateItems,
  validateReport,
} from "./checklist.ts";
import type { Upload } from "./field-storage.ts";
import {
  directStages,
  completionEvidence,
  technicianScope,
  checkPendingDate,
  workTimes,
} from "./completion.ts";
import { expandedDesk } from "../release.ts";
import { v2 } from "./operator.ts";
import { siteFields, verified } from "./site.ts";
const signingKey = randomBytes(32).toString("hex");
function allow(ok: unknown): asserts ok {
  if (!ok) throw Error();
}
function fresh(ok: unknown): asserts ok {
  if (!ok)
    throw new Conflict(
      "This visit or template changed. Refresh before continuing.",
    );
}
const shape = {
  id: true,
  closedSite: true,
  stage: true,
  version: true,
  start: true,
  end: true,
  assignments: {
    where: { released: null },
    select: { technician: { select: { name: true } } },
  },
  job: {
    select: {
      reference: true,
      provisional: true,
      items: {
        orderBy: { serviceCode: "asc" as const },
        select: { serviceCode: true, name: true },
      },
      property: {
        select: {
          street: true,
          unit: true,
          city: true,
          state: true,
          zip: true,
        },
      },
    },
  },
};
type Row =
  import("../../../generated/prisma/client.ts").Prisma.VisitGetPayload<{
    select: typeof shape;
  }>;
function summary(v: Row, field: boolean): Stop {
  const p = v.job.property;
  return {
    id: v.id,
    number: v.job.reference,
    stage: v.stage,
    version: v.version,
    start: local(v.start),
    end: local(v.end),
    services: agreedItems(v.job).map((i) => i.name),
    crew: v.assignments.map((a) => a.technician.name),
    address:
      field && ["COMPLETED", "CANCELLED", "NO_SHOW"].includes(v.stage)
        ? ""
        : v.closedSite ||
          [p.street, p.unit, p.city, p.state, p.zip].filter(Boolean).join(", "),
  };
}
export async function portal(
  tx: Tx,
  actor: string,
  session: string,
  role: string,
  action: string,
  b: Data,
  upload?: Upload,
) {
  const field = role === "TECHNICIAN";
  const quick = field && v2() && expandedDesk();
  const manage = leadsTeam(role);
  allow(field || manage);
  const mine = { active: true, userId: actor };
  const scope = field
    ? { assignments: { some: { released: null, technician: mine } } }
    : {};
  if (action === "templates" || action === "publish") {
    allow(["OWNER", "ADMINISTRATOR"].includes(role));
    fields(b, action === "templates" ? "" : "code version items");
    const current = await templates(tx);
    if (action === "templates") return { templates: current };
    const found = current.find((t) => t.code === b.code);
    fresh(found && String(found.version) === b.version);
    const items = JSON.parse(b.items);
    validateItems(items);
    await tx.fieldTemplate.create({
      data: { actor, version: found.version + 1, code: found.code, items },
    });
    return { saved: true };
  }
  if (action === "board") {
    fields(b, "day mode page");
    const page = Number(b.page || 1);
    check(Number.isInteger(page) && page > 0 && page <= 10000);
    const day = b.day || today();
    check(
      validDay(day) &&
        ["day", "week", "month", "home", "queue"].includes(b.mode),
    );
    const { start, end } = period(day, b.mode);
    const home = b.mode === "home";
    const where = {
      ...scope,
      ...(b.mode === "queue"
        ? { stage: "SUBMITTED" }
        : home
          ? {
              OR: [
                {
                  start: {
                    gte: instant(today(), "00:00")!,
                    lt: instant(add(today(), 31), "00:00")!,
                  },
                },
                {
                  stage: {
                    in: [
                      "EN_ROUTE",
                      "ARRIVED",
                      "IN_PROGRESS",
                      "PAUSED",
                      "SUBMITTED",
                    ],
                  },
                },
                ...(quick
                  ? [
                      {
                        start: { lt: instant(today(), "00:00")! },
                        stage: { in: ["SCHEDULED", "CONFIRMED"] },
                      },
                    ]
                  : []),
                {
                  stage: "COMPLETED",
                  finished: { gte: instant(add(today(), -14), "00:00")! },
                },
              ],
            }
          : {
              start: {
                gte: instant(start, "00:00")!,
                lt: instant(end, "00:00")!,
              },
            }),
    };
    const rows = await tx.visit.findMany({
      where,
      select: shape,
      orderBy: [{ start: "asc" }, { id: "asc" }],
      skip: (page - 1) * 250,
      take: 251,
    });
    const notices: string[] = [];
    if (home && field) {
      const changes = await tx.assignment.findMany({
        where: { technician: mine },
        orderBy: { assigned: "desc" },
        take: 10,
        select: {
          released: true,
          assigned: true,
          visit: {
            select: {
              start: true,
              entries: {
                where: { action: { in: ["move", "changes", "reject"] } },
                orderBy: { version: "desc" },
                take: 1,
                select: { action: true, at: true },
              },
            },
          },
        },
      });
      for (const a of changes) {
        const e = a.visit.entries[0];
        if (a.released)
          notices.push("Assignment removed · " + local(a.released));
        else
          notices.push(
            (e && e.at >= a.assigned
              ? e.action === "move"
                ? "Schedule or crew updated"
                : "Report needs attention"
              : "Assigned") +
              " · " +
              local(a.visit.start),
          );
      }
    }
    return {
      visits: rows.slice(0, 250).map((r) => summary(r, field)),
      page,
      total:
        page > 1 || rows.length > 250
          ? await tx.visit.count({ where })
          : rows.length,
      truncated: rows.length > 250,
      notices,
    } satisfies Board;
  }
  const visitId = id(b.id);
  const visit = await tx.visit.findFirstOrThrow({
    where: { id: visitId, ...scope },
    select: {
      ...shape,
      jobId: true,
      instructions: true,
      arrived: true,
      finished: true,
      job: {
        select: {
          ...shape.job.select,
          stage: true,
          property: {
            select: {
              ...shape.job.select.property.select,
              ...siteFields,
              archivedAt: true,
              customer: {
                select: {
                  firstName: true,
                  lastName: true,
                  phone: true,
                  email: true,
                  archivedAt: true,
                },
              },
            },
          },
        },
      },
    },
  });
  const closed = ["COMPLETED", "NO_SHOW", "CANCELLED"].includes(visit.stage);
  const canRead = !field || !closed;
  const ticket = (photo: string, expires: number) =>
    fingerprint(signingKey, [session, visit.id, photo, expires].join(":"));
  if (action === "preflight") {
    allow(
      field &&
        [
          ...(quick ? ["SCHEDULED"] : []),
          "CONFIRMED",
          "EN_ROUTE",
          "ARRIVED",
          "IN_PROGRESS",
          "PAUSED",
        ].includes(visit.stage),
    );
    return { ready: true };
  }
  if (action === "picture") {
    fields(b, "id photo expires ticket");
    allow(
      canRead &&
        Number(b.expires) > Date.now() &&
        ticket(id(b.photo), Number(b.expires)) === b.ticket,
    );
    const { storage } = await import("./field-storage.ts");
    return storage.get(tx, visitId, b.photo);
  }

  const entries = await tx.fieldEntry.findMany({
    where: { visitId },
    orderBy: { version: "asc" },
  });
  const latest = entries.findLast((e) =>
    ["draft", "submit"].includes(e.action),
  );
  const pinned = (
    latest?.payload as unknown as { templates: Template[] } | undefined
  )?.templates;
  const scopeItems = agreedItems(visit.job);
  const sameScope = pinned && sameChecklist(pinned, scopeItems);
  // Historical reports retain their exact templates. Never carry checks to different work.
  const retain = sameScope || closed || visit.stage === "SUBMITTED";
  const previous = retain ? latest : undefined;
  const list = retain && pinned ? pinned : await templates(tx, scopeItems);
  const photos = canRead
    ? await tx.fieldPhoto.findMany({
        where: { visitId },
        select: { id: true, category: true, at: true },
        orderBy: { at: "asc" },
      })
    : [];

  const readReport = (e: (typeof entries)[number]) =>
    (e.payload as unknown as { report: Report }).report;
  const reason = (e: (typeof entries)[number]) =>
    (e.payload as { reason?: string }).reason || "";
  if (action === "detail") {
    fields(b, "id");
    const expires = Date.now() + 120000;
    const pics: Picture[] = photos.map((p) => ({
      id: p.id,
      category: p.category,
      at: local(p.at),
      ticket: ticket(p.id, expires),
    }));
    const revisions: Revision[] = entries
      .filter((e) => e.action === "submit")
      .map((e) => {
        const d = entries.find(
          (x) =>
            x.version > e.version &&
            ["reject", "changes", "approve"].includes(x.action),
        );
        return {
          version: e.version,
          report: readReport(e),
          templates: (e.payload as unknown as { templates: Template[] })
            .templates,
          photos: pics.filter((p) =>
            (e.payload as { photos: string[] }).photos.includes(p.id),
          ),
          time: local(e.at),
          decision: d?.action || "Pending",
          reason: d ? reason(d) : "",
        };
      });
    const c = visit.job.property.customer;
    return {
      ...summary(visit, field),
      workTimes: canRead && field ? await workTimes(tx, visit) : undefined,
      quick,
      ownSubmission: previous?.action === "submit" && previous.actor === actor,
      expires,
      photos: pics,
      templates:
        canRead && previous
          ? (previous.payload as unknown as { templates: Template[] }).templates
          : list,
      report: canRead && previous ? readReport(previous) : emptyReport(list),
      revisions: canRead ? revisions : [],
      instructions: canRead ? visit.instructions : "",
      customer: canRead
        ? [c.firstName, c.lastName].filter(Boolean).join(" ")
        : "",
      phone: canRead ? c.phone || "" : "",
      email: canRead ? c.email || "" : "",
      log: entries.map((e) => ({
        version: e.version,
        time: local(e.at),
        stage: e.stage,
        actor: e.actorName || "Author not recorded",
        action: e.action,
        reason:
          canRead && ["changes", "reject", "approve"].includes(e.action)
            ? reason(e)
            : "",
      })),
    } satisfies Sheet;
  }
  const isReport = action === "draft" || action === "submit";
  const isReview = ["approve", "changes", "reject"].includes(action);
  const isPhoto = action === "photo";
  allow(isReview ? manage : field && (isReport || isPhoto));
  fields(
    b,
    "id version requestKey" +
      (isReport
        ? " report templateVersions" +
          (action === "submit" ? (quick ? " assignment early" : " early") : "")
        : isReview
          ? " reason"
          : ""),
  );
  const key = id(b.requestKey);
  const digest = createHash("sha256")
    .update(JSON.stringify([action, b, upload?.category]))
    .update(upload?.bytes ?? "")
    .digest("hex");
  const old = await tx.fieldEntry.findUnique({
    where: { actor_requestKey: { actor, requestKey: key } },
  });
  if (old) {
    fresh(old.visitId === visitId && old.digest === digest);
    return { version: old.version, replay: true };
  }
  fresh(String(visit.version) === b.version);
  allow(
    !visit.job.property.customer.archivedAt &&
      ["OPEN", "IN_PROGRESS"].includes(visit.job.stage),
  );
  const direct =
    quick &&
    directStages.includes(visit.stage) &&
    visit.stage !== "IN_PROGRESS";
  let stage = visit.stage;
  let payload: object = {};
  let agreed: ReturnType<typeof technicianScope> | undefined;
  if (isReview) {
    allow(
      stage === "SUBMITTED" &&
        previous?.action === "submit" &&
        previous.actor !== actor,
    );
    check(
      b.reason.length <= 500 && (action === "approve" || b.reason.trim()),
      "Explain the requested changes or rejection.",
    );
    if (action === "approve")
      await checkPendingDate(tx, visit, previous.payload);
    stage = action === "approve" ? "COMPLETED" : "IN_PROGRESS";
    payload = { reason: b.reason, revision: previous.version };
  } else if (isReport) {
    allow(
      stage === "IN_PROGRESS" ||
        stage === "PAUSED" ||
        (direct && action === "submit"),
    );
    fresh(JSON.stringify(list.map((t) => t.version)) === b.templateVersions);
    const report = JSON.parse(b.report);
    validateReport(
      report,
      list,
      photos.map((p) => p.id),
      action === "submit",
    );
    if (action === "submit") {
      check(
        direct || stage === "IN_PROGRESS",
        "Resume work before submitting.",
      );
      if (quick) {
        const p = visit.job.property;
        check(
          !p.archivedAt &&
            verified(p) &&
            (p.customer.phone || p.customer.email),
          "Check the address and contact before submitting.",
        );
        check(
          agreedItems(visit.job)
            .map((x) => x.serviceCode)
            .sort()
            .join() ===
            list
              .map((x) => x.code)
              .sort()
              .join(),
          "Review the updated services and checklist.",
        );
        agreed = technicianScope(
          visitId,
          (visit.job.provisional as { total?: number } | null)?.total,
          await tx.workAddition.findMany({
            where: {
              jobId: visit.jobId,
              decision: { in: ["Proposed", "Approved"] },
            },
            select: {
              id: true,
              decision: true,
              withdrawal: true,
              performedVisit: true,
              cents: true,
            },
          }),
        );
      }
      stage = "SUBMITTED";
    }
    payload = {
      report,
      templates: list,
      photos: photos.map((p) => p.id),
      ...(action === "submit"
        ? {
            ...(await completionEvidence(tx, visit, report, b, role)),
            ...(quick ? { scope: list.map((t) => t.code) } : {}),
            ...agreed,
          }
        : {}),
    };
  } else {
    allow(
      upload &&
        [
          ...(quick ? ["SCHEDULED"] : []),
          "CONFIRMED",
          "EN_ROUTE",
          "ARRIVED",
          "IN_PROGRESS",
          "PAUSED",
        ].includes(stage),
    );
    check(photos.length < 20, "The limit is 20 photos per visit.");
    const { storage } = await import("./field-storage.ts");
    const photo = await storage.put(tx, visitId, actor, upload);
    payload = { photo: photo.id, category: upload.category };
  }
  const saved = await tx.visit.update({
    where: { id: visitId, version: visit.version },
    data: {
      stage,
      version: { increment: 1 },
      ...(stage === "COMPLETED" ? { finished: new Date() } : {}),
    },
  });
  await record(tx, saved, actor, action, payload, { requestKey: key, digest });
  return { version: saved.version };
}
