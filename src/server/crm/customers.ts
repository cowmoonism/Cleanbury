import "server-only";
import { financeEnabled } from "../release.ts";
import { Prisma } from "../../../generated/prisma/client.ts";
import { today } from "../../crm/time.ts";
import { allowed, pageSize, type View } from "../../crm/shared.ts";
import type { Summary } from "../../crm/notes.ts";
import { check } from "./mutations.ts";
import type { Tx } from "../staff/runtime.ts";

const { sql } = Prisma;

type CustomerRow = {
  id: string;
  name: string;
  phone: string;
  email: string;
  archived: boolean;
  address: string;
  properties: number;
  jobs: number;
  last: Date | null;
  next: Date | null;
  started: boolean;
  open: number;
  underway: boolean;
  follow: boolean;
  pinned: boolean;
  invoices: number;
  outstanding: bigint;
  net: bigint;
  partial: boolean;
  overdue: boolean;
};
const money = (cents: bigint) =>
  "$" +
  (cents / 100n).toLocaleString("en-US") +
  "." +
  String(cents % 100n).padStart(2, "0");

export async function customers(
  tx: Tx,
  role: string,
  q: string,
  filter: string,
  page: number,
  key?: string,
): Promise<View> {
  const owner = role === "OWNER",
    finance = owner && financeEnabled(),
    jobs = allowed(role, "jobs");
  const visibleNotes = sql`
    FROM "TeamNote" n
    CROSS JOIN LATERAL (SELECT r.pinned,r.action FROM "TeamNoteRevision" r WHERE r."noteId"=n.id ORDER BY r.version DESC LIMIT 1) cur
    LEFT JOIN "Visit" note_visit ON note_visit.id=n."visitId"
    LEFT JOIN "Job" note_job ON note_job.id=coalesce(n."jobId",note_visit."jobId")
    LEFT JOIN "Property" note_site ON note_site.id=coalesce(n."propertyId",note_job."propertyId")
    WHERE ((n."propertyId" IS NULL AND n."jobId" IS NULL AND n."visitId" IS NULL) OR n."addressVersion"=note_site."addressVersion")
    AND (${owner} OR n.visibility<>'Owner Only') AND cur.action<>'archive'
    AND (${finance} OR n.category<>'Financial')
    AND (n."customerId"=c.id OR n."leadId" IN (SELECT id FROM "Lead" WHERE "customerId"=c.id)
      OR n."propertyId" IN (SELECT id FROM "Property" WHERE "customerId"=c.id)
      OR (${jobs} AND n."jobId" IN (SELECT id FROM "Job" WHERE "customerId"=c.id))
      OR n."visitId" IN (SELECT v.id FROM "Visit" v JOIN "Job" j ON j.id=v."jobId" WHERE j."customerId"=c.id))`;
  const filters: Record<string, Prisma.Sql> = {
    "": sql`TRUE`,
    ACTIVE: sql`c."archivedAt" IS NULL`,
    ARCHIVED: sql`c."archivedAt" IS NOT NULL`,
    NEW: sql`c."archivedAt" IS NULL AND NOT EXISTS(SELECT FROM "Job" j WHERE j."customerId"=c.id AND j.stage='COMPLETED')
      AND NOT EXISTS(SELECT FROM "Visit" v JOIN "Job" j ON j.id=v."jobId" WHERE j."customerId"=c.id AND v.stage='COMPLETED')`,
    UPCOMING_VISITS: sql`EXISTS(SELECT FROM "Job" j JOIN "Visit" v ON v."jobId"=j.id WHERE j."customerId"=c.id AND v.stage IN ('SCHEDULED','CONFIRMED') AND v.start>=now())`,
    FOLLOW_UP: sql`(EXISTS(SELECT FROM "Lead" l LEFT JOIN "LeadWork" w ON w."leadId"=l.id WHERE l."customerId"=c.id AND
     (w."followUp" IS NOT NULL OR EXISTS(SELECT FROM "Callback" k WHERE k."leadId"=l.id AND k.state IN ('Open','Snoozed'))))
     OR EXISTS(SELECT ${visibleNotes} AND cur.pinned AND n.category='Follow-up'))`,
    ...(jobs
      ? {
          OPEN_JOBS: sql`EXISTS(SELECT FROM "Job" j WHERE j."customerId"=c.id AND j.stage IN ('OPEN','IN_PROGRESS'))`,
        }
      : {}),
    ...(finance
      ? {
          BALANCE_DUE: sql`EXISTS(SELECT FROM "FinanceDoc" d WHERE d."customerId"=c.id AND d.kind='INVOICE' AND d.state='ISSUED' AND d.paid<d.total)`,
        }
      : {}),
  };
  check(Object.hasOwn(filters, filter));
  const where = key
    ? sql`c.id=${key}::uuid`
    : sql`${filters[filter]} ${
        q
          ? sql`AND
   (strpos(lower(concat_ws(' ',c."firstName",c."lastName",c.phone,c.email)),lower(${q}::text))>0
   OR EXISTS(SELECT FROM "Property" p WHERE p."customerId"=c.id AND strpos(lower(concat_ws(' ',p.street,p.city,p.state,p.zip)),lower(${q}::text))>0))`
          : Prisma.empty
      }`;
  const total = key
    ? 1
    : (
        await tx.$queryRaw<{ n: number }[]>(
          sql`SELECT count(*)::int n FROM "Customer" c WHERE ${where}`,
        )
      )[0].n;
  const data = await tx.$queryRaw<CustomerRow[]>(sql`
 WITH page AS (SELECT c.* FROM "Customer" c WHERE ${where} ORDER BY c."createdAt" DESC,c.id DESC LIMIT ${pageSize} OFFSET ${(page - 1) * pageSize})
 SELECT c.id, concat_ws(' ',c."firstName",c."lastName") AS name,c.phone,c.email,c."archivedAt" IS NOT NULL AS archived,
 (SELECT count(*)::int FROM "Property" p WHERE p."customerId"=c.id) AS properties,
 (SELECT concat_ws(', ',p.street,p.unit,p.city,p.state,p.zip) FROM "Property" p WHERE p."customerId"=c.id AND p."archivedAt" IS NULL
   ORDER BY p."createdAt",p.id LIMIT 1) AS address,
 j.*,v.*, ${filters.FOLLOW_UP} AS follow,
 EXISTS(SELECT ${visibleNotes} AND (cur.pinned OR n.category='Important')) AS pinned
 ${finance ? sql`,f.*` : Prisma.empty}
 FROM page c
 CROSS JOIN LATERAL (
   SELECT count(*)::int jobs,count(*) FILTER (WHERE stage IN ('OPEN','IN_PROGRESS'))::int AS open,bool_or(stage='IN_PROGRESS') underway,
   max("updatedAt") FILTER (WHERE stage='COMPLETED') AS completed FROM "Job" WHERE "customerId"=c.id
 ) j
 CROSS JOIN LATERAL (
   SELECT coalesce(max(coalesce(v.finished,v."updatedAt")) FILTER (WHERE v.stage='COMPLETED'),j.completed) AS last,
    min(v.start) FILTER (WHERE v.stage IN ('SCHEDULED','CONFIRMED') AND v.start>=now()) AS next,
    bool_or(v.stage IN ('ARRIVED','EN_ROUTE','IN_PROGRESS','PAUSED')) AS started
    FROM "Job" a JOIN "Visit" v ON v."jobId"=a.id WHERE a."customerId"=c.id
 ) v
 ${
   finance
     ? sql`CROSS JOIN LATERAL (
    SELECT count(*)::int AS invoices,coalesce(sum(total-paid),0) AS outstanding,coalesce(sum(paid),0) AS net,
      bool_or(due<${today()} AND paid<total) AS overdue,bool_or(paid>0 AND paid<total) AS partial
    FROM "FinanceDoc" WHERE "customerId"=c.id AND kind='INVOICE' AND state='ISSUED'
 ) f`
     : Prisma.empty
 }
 ORDER BY c."createdAt" DESC,c.id DESC`);
  const summaries: Summary[] = data.map((r) => ({
    id: r.id,
    address: r.address || "",
    properties: r.properties,
    jobs: jobs ? r.jobs : 0,
    open: jobs ? r.open : 0,
    pinned: r.pinned,
    last: r.last?.toISOString() || null,
    next: r.next?.toISOString() || null,
    service: [
      jobs && !r.jobs && "No jobs yet",
      (r.started || (jobs && r.underway)) && "In progress",
      r.next && "Upcoming visit",
      r.follow && "Follow-up required",
      r.last && !r.next && !r.started && (!jobs || !r.open) && "Completed",
    ].filter((s): s is string => !!s),
    ...(finance
      ? {
          finance: {
            balance: money(r.outstanding),
            received: money(r.net),
            status: !r.invoices
              ? "No Invoices"
              : !r.outstanding
                ? "Paid"
                : r.overdue
                  ? "Overdue"
                  : r.partial
                    ? "Partially Paid"
                    : "Unpaid",
          },
        }
      : {}),
  }));
  return {
    title: "Customers",
    total,
    summaries,
    columns: ["Customer", "Phone", "Email", "Properties"],
    rows: data.map((r) => ({
      id: r.id,
      cells: [r.name, r.phone || "—", r.email || "—", String(r.properties)],
      status: r.archived ? "ARCHIVED" : "ACTIVE",
    })),
  };
}
