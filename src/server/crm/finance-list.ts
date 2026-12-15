import type { Tx } from "../staff/runtime.ts";
import type { Data } from "../../crm/shared.ts";
import type { Row } from "../../crm/finance.ts";
import { check, fields, id } from "./mutations.ts";
import { day } from "./money.ts";
export async function list(tx: Tx, role: string, b: Data, today: string) {
  fields(b, "tab q filter page sort from to customer job");
  const { tab = "Estimates", q = "", filter = "", sort = "Latest" } = b,
    page = b.page || "1";
  check(
    ["Estimates", "Invoices", "Payments", "Receivables"].includes(tab) &&
      /^[1-9]\d{0,4}$/.test(page) &&
      q.length < 100,
  );
  const manager = role === "MANAGER",
    books = role === "ACCOUNTANT";
  if (manager && tab !== "Estimates") throw Error();
  const job = b.job ? id(b.job) : null,
    customer = b.customer ? id(b.customer) : null;
  const start = b.from ? day(b.from) : "0001-01-01",
    end = b.to ? day(b.to) : "9999-12-31";
  check(end >= start);
  let metrics: Record<string, string> = {};
  if (!manager) {
    await tx.$queryRaw`SELECT public.observe_overdue()`;
    [metrics] = await tx.$queryRaw<Record<string, string>[]>`
 WITH docs AS (SELECT d.* FROM "FinanceDoc" d JOIN "Job" j ON j.id=d."jobId" WHERE d.kind='INVOICE'
 AND (${job}::uuid IS NULL OR j.id=${job}::uuid) AND (${customer}::uuid IS NULL OR j."customerId"=${customer}::uuid)),
 invoices AS (SELECT * FROM docs WHERE state='ISSUED' AND issued BETWEEN ${start} AND ${end}),
 ledger AS (SELECT p.* FROM "PaymentEntry" p JOIN docs ON docs.id=p."docId" WHERE day BETWEEN ${start} AND ${end})
 SELECT coalesce(sum(total),0)::text AS "Invoiced",coalesce(round(avg(total)),0)::text AS "Average invoice",
 coalesce(sum(total-paid),0)::text AS "Outstanding",coalesce(sum(total-paid) FILTER(WHERE due<${today}),0)::text AS "Overdue",
 (SELECT coalesce(sum(amount),0)::text FROM ledger WHERE kind='PAYMENT') AS "Received",
 (SELECT coalesce(sum(amount),0)::text FROM ledger WHERE kind='REFUND') AS "Refunds",
 (SELECT coalesce(sum(amount),0)::text FROM ledger WHERE kind='REVERSAL') AS "Reversals" FROM invoices`;
  }
  const payments = tab === "Payments";
  const rows = await tx.$queryRaw<Row[]>`
 WITH records AS (SELECT d.id,coalesce(p.number,d.number) AS number,d.snapshot->>'name' AS name,j.reference AS job,
 coalesce(p.kind,CASE WHEN d.state='ISSUED' THEN CASE WHEN d.paid=d.total THEN 'PAID' WHEN d.due<${today} THEN 'OVERDUE' WHEN d.paid>0 THEN 'PARTIALLY PAID' ELSE 'ISSUED' END
 WHEN d.kind='ESTIMATE' AND d.state IN ('DRAFT','PENDING','APPROVED','SENT') AND d.due<${today} THEN 'EXPIRED' ELSE d.state END) AS status,
 coalesce(p.day,d.issued,to_char(d.created AT TIME ZONE 'America/New_York','YYYY-MM-DD')) AS day,
 coalesce(p.amount,d.total) AS amount,CASE WHEN d.state='ISSUED' AND p.id IS NULL THEN d.total-d.paid END AS balance,coalesce(p.at,d.created) AS ts,
 d.number AS parent,p.reference AS ref
 FROM "FinanceDoc" d JOIN "Job" j ON j.id=d."jobId"
 LEFT JOIN "PaymentEntry" p ON ${payments} AND p."docId"=d.id
 WHERE d.kind=${tab === "Estimates" ? "ESTIMATE" : "INVOICE"} AND (NOT ${payments} OR p.id IS NOT NULL)
 AND (NOT ${books} OR d.kind='INVOICE' OR d.state IN ('ACCEPTED','CONVERTED'))
 AND (NOT ${tab === "Receivables"} OR (d.state='ISSUED' AND d.paid<d.total))
 AND (${job}::uuid IS NULL OR j.id=${job}::uuid) AND (${customer}::uuid IS NULL OR j."customerId"=${customer}::uuid))
 SELECT id,number,name,job,status,day,amount,balance FROM records WHERE day BETWEEN ${start} AND ${end} AND (${filter}='' OR status=${filter})
 AND strpos(lower(concat_ws(' ',number,parent,ref,name,job)),lower(${q}::text))>0
 ORDER BY CASE WHEN ${sort}='Amount' THEN amount END DESC,CASE WHEN ${sort}='Oldest' THEN ts END ASC,ts DESC,number LIMIT 11 OFFSET ${(Number(page) - 1) * 10}`;
  return { rows: rows.slice(0, 10), more: rows.length > 10, metrics, today };
}
