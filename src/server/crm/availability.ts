import "server-only";
import {
  add,
  clock,
  hours,
  instant,
  local,
  minute,
  openStages,
  today,
  validDay,
  type Rule,
} from "../../crm/time.ts";
import type { Data } from "../../crm/shared.ts";
import type { Tx } from "../staff/runtime.ts";
import { check, fields, id, Invalid } from "./mutations.ts";
import { civil, plans, present, rules, slot, visitStamp } from "./schedule.ts";
import { work, workInfo } from "./board.ts";
import { v2 } from "./operator.ts";

async function lookupJobs(tx: Tx, role: string, b: Data) {
  fields(b, "q page jobId");
  const q = (b.q || "").trim().toLowerCase(),
    page = Number(b.page || 1);
  check(
    q.length <= 120 && Number.isInteger(page) && page >= 1 && page <= 10000,
  );
  const digits = /^[+\d().\s-]+$/.test(q) ? q.replace(/\D/g, "") : "";
  const focus = b.jobId ? id(b.jobId) : null;
  // Search the agreed lines after change orders. No price, quote history or notes are searchable.
  const matches = await tx.$queryRaw<{ id: string }[]>`
 SELECT j.id FROM "Job" j JOIN "Property" p ON p.id=j."propertyId"
 JOIN "Customer" c ON c.id=p."customerId"
 WHERE j.stage IN ('OPEN','IN_PROGRESS') AND c."archivedAt" IS NULL AND p."archivedAt" IS NULL
 AND (${focus}::uuid IS NULL OR j.id=${focus}::uuid)
 AND (${q}='' OR strpos(lower(concat_ws(' ',j.reference,c."firstName",c."lastName",p.street,p.unit,p.city,p.state,p.zip)),${q})>0
 OR (${digits}<>'' AND strpos(c.phone,${digits})>0)
 OR CASE WHEN j.provisional->'lines' IS NULL THEN EXISTS (
 SELECT 1 FROM "JobLine" l WHERE l."jobId"=j.id AND strpos(lower(l.name),${q})>0)
 ELSE EXISTS (SELECT 1 FROM jsonb_array_elements(j.provisional->'lines') l WHERE strpos(lower(l->>'name'),${q})>0) END)
 ORDER BY j."createdAt" DESC, j.id ASC LIMIT 11 OFFSET ${(page - 1) * 10}`;
  const ids = matches.slice(0, 10).map((j) => j.id);
  const rows = await tx.job.findMany({
    where: { id: { in: ids } },
    orderBy: [{ createdAt: "desc" }, { id: "asc" }],
    select: {
      ...work,
      stage: true,
      visits: {
        where: { stage: { in: openStages } },
        orderBy: { start: "asc" },
        select: {
          id: true,
          version: true,
          start: true,
          end: true,
          stage: true,
        },
      },
    },
  });
  const owner = role === "OWNER" && v2();
  const extras = owner
    ? await tx.workAddition.groupBy({
        by: ["jobId"],
        where: { jobId: { in: ids }, decision: "Approved", withdrawal: null },
        _sum: { cents: true },
      })
    : [];
  return {
    more: matches.length > 10,
    jobs: rows.map((j) => ({
      ...workInfo(
        j,
        false,
        owner,
        extras.find((x) => x.jobId === j.id)?._sum.cents || 0,
      ),
      instructions:
        (j.provisional as { scope?: Data } | null)?.scope?.accessVersion ===
        String(j.property.addressVersion)
          ? (j.provisional as { scope: Data }).scope.access || ""
          : "",
      status: j.stage,
      expected: visitStamp(j.visits, j),
      visits: j.visits.map((v) => ({
        id: v.id,
        start: local(v.start),
        end: local(v.end).slice(11),
        stage: v.stage,
      })),
    })),
  };
}
export type JobResults = Awaited<ReturnType<typeof lookupJobs>>;

type Window = { day: string; start: number; end: number };
export function openings(b: Data, team: Rule[][], busy: Window[], now: Date) {
  const length = Number(b.duration),
    before = Number(b.before),
    after = Number(b.after);
  check(
    [b.duration, b.before, b.after].every((x) => /^\d{1,4}$/.test(x)) &&
      length >= 1 &&
      length < 1440 &&
      before <= 240 &&
      after <= 240,
    "Check duration and buffers.",
  );
  const suggestions: { day: string; time: string; end: string }[] = [];
  let off = false,
    outside = false,
    blocked = false,
    overlap = false;
  const first = local(now);
  for (let n = 0; n < 31 && suggestions.length < 3; n++) {
    const day = add(b.day, n);
    if (!validDay(day)) break;
    const roster = team.map((list) => hours(list, day));
    const shifts = roster.flatMap((r) => (r.shift ? [r.shift] : []));
    const start = Math.max(0, ...shifts.map((s) => s.start));
    const end = Math.min(1439, ...shifts.map((s) => s.end));
    const blocks = roster.flatMap((r) => r.blocks),
      visits = busy.filter((v) => v.day === day);
    const away = shifts.length !== team.length || end <= start;
    if (!n) {
      off = away;
      const a = minute(b.time) - before,
        z = a + before + length + after;
      outside = off || a < start || z > end;
      blocked = blocks.some((w) => a < w.end && z > w.start);
      overlap = visits.some((w) => a < w.end && z > w.start);
    }
    if (away) continue;
    const exclusions = [...blocks, ...visits].sort((a, b) => a.start - b.start);
    let cursor = Math.max(
      start + before,
      day === first.slice(0, 10) ? minute(first.slice(11)) + before + 1 : 0,
    );
    while (cursor + length + after <= end && suggestions.length < 3) {
      const occupied = exclusions.find(
        (w) => cursor - before < w.end && cursor + length + after > w.start,
      );
      if (occupied) {
        cursor = occupied.end + before;
        continue;
      }
      const time = clock(cursor);
      try {
        const candidate = slot({ ...b, day, time });
        if (candidate.start > now) {
          suggestions.push({ day, time, end: clock(cursor + length) });
          // Give distinct options with enough room for preparation and travel.
          cursor += Math.max(15, length + before + after);
          continue;
        }
      } catch (error) {
        if (!(error instanceof Invalid)) throw error;
      }
      cursor++;
    }
  }
  return { off, outside, blocked, overlap, suggestions };
}
export type Openings = ReturnType<typeof openings>;
async function suggest(tx: Tx, b: Data) {
  fields(b, "day time duration before after team jobId visitId");
  const crew = (b.team || "").split(",").filter(Boolean).map(id);
  check(
    crew.length > 0 && crew.length <= 12 && validDay(b.day) && b.day >= today(),
    "Select an active technician and a current or future date.",
  );
  const team = await tx.technician.findMany({
    where: { id: { in: crew }, ...present },
    select: { hours: rules },
  });
  check(team.length === crew.length, "Choose active technicians.");
  const from = instant(b.day, "00:00")!;
  const to = instant(add(b.day, 31), "00:00") || new Date("2200-01-01T05:00Z");
  const jobId = b.jobId ? id(b.jobId) : "";
  if (b.visitId) {
    await tx.visit.findFirstOrThrow({
      where: {
        id: id(b.visitId),
        jobId: id(jobId),
        stage: { in: ["SCHEDULED", "CONFIRMED"] },
      },
      select: { id: true },
    });
  }
  const neighbors = await tx.visit.findMany({
    where: {
      stage: { in: openStages },
      id: { not: b.visitId || undefined },
      start: { gte: from, lt: to },
      OR: [
        ...(jobId ? [{ jobId }] : []),
        {
          assignments: { some: { released: null, technicianId: { in: crew } } },
        },
      ],
    },
    select: { start: true, end: true, before: true, after: true },
  });
  return openings(
    b,
    team.map((t) => t.hours.map(civil)),
    neighbors.map((v) => ({
      day: local(v.start).slice(0, 10),
      start: minute(local(v.start).slice(11)) - v.before,
      end: minute(local(v.end).slice(11)) + v.after,
    })),
    new Date(),
  );
}
export async function lookup(
  tx: Tx,
  _actor: string,
  role: string,
  action: string,
  b: Data,
) {
  if (!plans(role)) throw Error();
  if (action === "jobLookup") return lookupJobs(tx, role, b);
  check(action === "suggest");
  return suggest(tx, b);
}
