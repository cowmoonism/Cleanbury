import type { Tx } from "../staff/runtime.ts";
import type { Data } from "../../crm/shared.ts";
import type { Row } from "../../crm/finance.ts";
import { check, fields, id } from "./mutations.ts";
import { day, cents } from "./money.ts";
// Resolve current directory labels only after applying document permissions.
// Journal rows keep the original actor ID, even after a name or role changes.
export async function staffLabels(tx: Tx, actors: string[]) {
  const staff = await tx.user.findMany({
    where: { id: { in: [...new Set(actors)] } },
    select: { id: true, name: true, role: true },
  });
  const labels = new Map(
    staff
      .filter((u) => u.name.trim() && u.name !== u.id)
      .map((u) => [
        u.id,
        u.name.trim() + " · " + u.role[0] + u.role.slice(1).toLowerCase(),
      ]),
  );
  return (id: string) => labels.get(id) || "Staff member unavailable";
}
export async function list(tx: Tx, role: string, b: Data, today: string) {
  fields(
    b,
    "tab q filter page sort from to customer job property method min max",
  );
  const { tab = "Estimates", q = "", filter = "", sort = "Latest" } = b,
    page = b.page || "1";
  check(
    [
      "Estimates",
      "Invoices",
      "Payments",
      "Receivables",
      "Receipts",
      "Overview",
    ].includes(tab) &&
      /^[1-9]\d{0,4}$/.test(page) &&
      q.length < 100,
  );
  const manager = role === "MANAGER",
    books = role === "ACCOUNTANT",
    owner = role === "OWNER";
  if (manager && tab !== "Estimates") throw Error();
  if (!owner && ["Receipts", "Overview"].includes(tab)) throw Error();
  const job = b.job ? id(b.job) : null,
    customer = b.customer ? id(b.customer) : null;
  const start = b.from ? day(b.from) : "0001-01-01",
    end = b.to ? day(b.to) : "9999-12-31";
  const property = b.property ? id(b.property) : null,
    method = b.method || "",
    min = b.min ? Number(cents(b.min)) : 0,
    max = b.max ? Number(cents(b.max)) : 999999999;
  check(end >= start && min <= max);
  let metrics: Record<string, string> = {};
  let breakdown = {};
  if (!manager) {
    if (owner) await tx.$queryRaw`SELECT public.observe_overdue()`;
    [metrics] = await tx.$queryRaw<Record<string, string>[]>`
 WITH docs AS (SELECT d.* FROM "FinanceDoc" d WHERE d.kind='INVOICE' AND (${owner} OR NOT d."ownerOnly")
 AND (${job}::uuid IS NULL OR d."jobId"=${job}::uuid) AND (${customer}::uuid IS NULL OR d."customerId"=${customer}::uuid)
 AND (${property}::uuid IS NULL OR d."propertyId"=${property}::uuid)),
 invoices AS (SELECT * FROM docs WHERE state='ISSUED' AND issued BETWEEN ${start} AND ${end}),
 ledger AS (SELECT p.* FROM "PaymentEntry" p JOIN docs ON docs.id=p."docId" WHERE day BETWEEN ${start} AND ${end})
 SELECT coalesce(sum(total),0)::text AS "Invoiced",coalesce(round(avg(total)),0)::text AS "Average invoice",
 coalesce(sum(total-paid),0)::text AS "Outstanding",coalesce(sum(total-paid) FILTER(WHERE due<${today}),0)::text AS "Overdue",
 (SELECT coalesce(sum(amount),0)::text FROM ledger WHERE kind='PAYMENT') AS "Received",
 (SELECT coalesce(sum(amount),0)::text FROM ledger WHERE kind='REFUND') AS "Refunds",
 (SELECT coalesce(sum(CASE WHEN kind='PAYMENT' THEN amount ELSE -amount END),0)::text FROM ledger) AS "Net payments",
 (SELECT coalesce(sum(amount),0)::text FROM ledger WHERE kind='REVERSAL') AS "Reversals" FROM invoices`;
    if (owner && tab === "Overview") {
      const [data] = await tx.$queryRaw<
        {
          partial: string;
          extra: string;
          approvedWork: string;
          services: { name: string; amount: string }[];
          byMethod: { name: string; amount: string }[];
        }[]
      >`
 WITH docs AS (SELECT d.* FROM "FinanceDoc" d WHERE d.kind='INVOICE'
 AND (${job}::uuid IS NULL OR d."jobId"=${job}::uuid) AND (${customer}::uuid IS NULL OR d."customerId"=${customer}::uuid)
 AND (${property}::uuid IS NULL OR d."propertyId"=${property}::uuid)),
 invoices AS (SELECT * FROM docs WHERE state='ISSUED' AND issued BETWEEN ${start} AND ${end}),
 lines AS (SELECT x->>'code' AS code,x->>'recommendation' AS recommendation,x->>'name' AS name,x->>'type' AS type,(x->>'amount')::bigint AS amount FROM invoices CROSS JOIN LATERAL jsonb_array_elements(snapshot->'lines') AS x),
 services AS (SELECT name,sum(amount)::text AS amount FROM lines WHERE coalesce(type,'Service')='Service' GROUP BY name ORDER BY sum(amount) DESC,name LIMIT 25),
 payments AS (SELECT p.method AS name,sum(p.amount)::text AS amount FROM "PaymentEntry" p JOIN docs ON docs.id=p."docId" WHERE p.kind='PAYMENT' AND day BETWEEN ${start} AND ${end} GROUP BY p.method ORDER BY sum(p.amount) DESC,p.method)
 SELECT (SELECT count(*)::text FROM invoices WHERE paid>0 AND paid<total) AS partial,
 (SELECT coalesce(sum(amount),0)::text FROM lines WHERE type='Other approved charge') AS extra,
 (SELECT coalesce(sum(amount),0)::text FROM lines WHERE code LIKE 'addition-%' OR (code NOT LIKE 'copy-%' AND coalesce(recommendation,'')<>'')) AS "approvedWork",
 (SELECT coalesce(jsonb_agg(services),'[]') FROM services) AS services,
 (SELECT coalesce(jsonb_agg(payments),'[]') FROM payments) AS "byMethod"`;
      metrics["Approved charges"] = data.extra;
      metrics["Additional approved work"] = data.approvedWork;
      breakdown = {
        partial: data.partial,
        services: data.services,
        byMethod: data.byMethod,
      };
    }
  }
  const payments = tab === "Payments" || tab === "Receipts";
  const rows = await tx.$queryRaw<Row[]>`
 WITH records AS (SELECT d.id,coalesce(p.number,d.number) AS number,d.snapshot->>'name' AS name,d.snapshot->>'job' AS job,d.snapshot->>'address' AS address,p.method,
 CASE WHEN p.kind='PAYMENT' THEN
   CASE WHEN EXISTS (SELECT FROM "PaymentEntry" a WHERE a.original=p.id AND a.kind='REVERSAL') THEN 'REVERSED'
   WHEN p.amount=(SELECT sum(a.amount) FROM "PaymentEntry" a WHERE a.original=p.id AND a.kind='REFUND') THEN 'REFUNDED IN FULL'
   WHEN EXISTS (SELECT FROM "PaymentEntry" a WHERE a.original=p.id AND a.kind='REFUND') THEN 'PARTIALLY REFUNDED'
   ELSE 'PAYMENT RECEIVED' END
 WHEN d.state='ISSUED' AND p.id IS NULL THEN
  CASE WHEN d.paid=d.total THEN 'PAID' WHEN EXISTS(SELECT FROM "PaymentEntry" r WHERE r."docId"=d.id AND r.kind='REFUND') THEN
    CASE WHEN d.paid=0 THEN 'REFUNDED' ELSE 'PARTIALLY REFUNDED' END
   WHEN d.paid=0 THEN 'UNPAID' ELSE 'PARTIALLY PAID' END END AS "paymentState",
 coalesce(p.kind,CASE WHEN d.state='ISSUED' THEN CASE WHEN d.paid=d.total THEN 'PAID' WHEN d.due<${today} THEN 'OVERDUE' WHEN d.paid>0 THEN 'PARTIALLY PAID' ELSE 'ISSUED' END
 WHEN d.kind='ESTIMATE' AND d.state IN ('DRAFT','PENDING','APPROVED','SENT') AND d.due<${today} THEN 'EXPIRED' ELSE d.state END) AS status,
 coalesce(p.day,d.issued,to_char(d.created AT TIME ZONE 'America/New_York','YYYY-MM-DD')) AS day,
 coalesce(p.amount,d.total) AS amount,CASE WHEN p.id IS NOT NULL THEN d.total-p."totalPaid" WHEN d.state='ISSUED' THEN d.total-d.paid END AS balance,coalesce(p.at,d.created) AS ts,
 d.due,d.issued,d.paid,CASE WHEN p.id IS NOT NULL THEN coalesce(p."actorName" || ' · ' || initcap(p."actorRole"),'Author not recorded') END AS actor,original.number AS receipt,
 d.number AS parent,p.reference AS ref
 FROM "FinanceDoc" d
 LEFT JOIN "PaymentEntry" p ON ${payments} AND p."docId"=d.id
 LEFT JOIN "PaymentEntry" original ON original.id=p.original AND original."docId"=d.id
 WHERE d.kind=${tab === "Estimates" ? "ESTIMATE" : "INVOICE"} AND (NOT ${payments} OR p.id IS NOT NULL)
 AND (${owner} OR NOT d."ownerOnly") AND (NOT ${tab === "Receipts"} OR p.kind='PAYMENT')
 AND (${method}='' OR p.method=${method} OR (NOT ${payments} AND EXISTS(SELECT FROM "PaymentEntry" m WHERE m."docId"=d.id AND m.method=${method})))
 AND (NOT ${books} OR d.kind='INVOICE' OR d.state IN ('ACCEPTED','CONVERTED'))
 AND (NOT ${tab === "Receivables"} OR (d.state='ISSUED' AND d.paid<d.total))
 AND (${property}::uuid IS NULL OR d."propertyId"=${property}::uuid)
 AND (${job}::uuid IS NULL OR d."jobId"=${job}::uuid) AND (${customer}::uuid IS NULL OR d."customerId"=${customer}::uuid))
 SELECT id,number,name,job,status,day,amount,balance,address,method,"paymentState",parent,due,issued,paid,actor,receipt FROM records WHERE day BETWEEN ${start} AND ${end} AND (${filter}='' OR status=${filter} OR "paymentState"=${filter})
 AND amount BETWEEN ${min} AND ${max}
 AND strpos(lower(concat_ws(' ',number,parent,ref,name,job,address)),lower(${q}::text))>0
 ORDER BY CASE WHEN ${sort}='Amount' THEN amount END DESC,CASE WHEN ${sort}='Oldest' THEN ts END ASC,ts DESC,number LIMIT 11 OFFSET ${(Number(page) - 1) * 10}`;
  const context =
    job && !books
      ? await tx.job.findUnique({
          where: { id: job },
          select: {
            stage: true,
            provisional: true,
            property: {
              select: {
                archivedAt: true,
                customer: { select: { archivedAt: true } },
              },
            },
            finance: {
              where: {
                ...(owner ? {} : { ownerOnly: false }),
                OR: [{ kind: "INVOICE" }, { state: "ACCEPTED" }],
              },
              select: { id: true, kind: true, state: true },
              orderBy: { created: "desc" },
            },
          },
        })
      : null;
  return {
    jobAction: context
      ? {
          estimate:
            !context.provisional &&
            context.stage !== "CANCELLED" &&
            !context.property.archivedAt &&
            !context.property.customer.archivedAt &&
            !context.finance.length,
          accepted: context.finance.find((f) => f.state === "ACCEPTED")?.id,
          invoice: owner
            ? (
                context.finance.find(
                  (f) => f.kind === "INVOICE" && f.state !== "VOID",
                ) ?? context.finance.find((f) => f.kind === "INVOICE")
              )?.id
            : undefined,
        }
      : undefined,
    rows: rows.slice(0, 10),
    more: rows.length > 10,
    metrics,
    today,
    ...breakdown,
  };
}
