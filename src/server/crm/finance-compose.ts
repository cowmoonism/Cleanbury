import "server-only";
import { randomUUID } from "node:crypto";
import type { FinanceDoc } from "../../../generated/prisma/client.ts";
import { digest, type Tx } from "../staff/runtime.ts";
import type { Data } from "../../crm/shared.ts";
import type { Line, Snapshot } from "../../crm/finance.ts";
import type { Quote } from "../../crm/operations.ts";
import { today, local } from "../../crm/time.ts";
import {
  lineAmount,
  totalLines,
  types,
  type Options,
} from "../../crm/finance-lines.ts";
import { company, type InvoiceItem } from "../../crm/items.ts";
import { checkItemText, invoiceItems, saveInvoiceItem } from "./items.ts";
import { check, fields, id, Invalid, mutate, Conflict } from "./mutations.ts";
import { cents, day, safe, uniqueServices } from "./money.ts";

export const stale =
  "Information has changed since you opened this record. Review the updated information before continuing.";
export function current(ok: unknown): asserts ok {
  if (!ok) throw new Conflict(stale);
}
const fullName = (c: { firstName: string; lastName: string | null }) =>
  [c.firstName, c.lastName].filter(Boolean).join(" ");
const address = (p: {
  street: string;
  unit: string | null;
  city: string;
  state: string;
  zip: string;
}) => [p.street, p.unit, p.city, p.state, p.zip].filter(Boolean).join(", ");
const contact = (c: { phone: string | null; email: string | null }) =>
  [c.phone, c.email].filter(Boolean).join(" · ");
function visible(text: string, max: number) {
  const value = safe(text, max);
  if (value) checkItemText(value);
  return value;
}

async function rules(tx: Tx) {
  const rules = await tx.financeTax.findMany({
    orderBy: [{ at: "desc" }, { id: "desc" }],
    select: { id: true, region: true, bps: true },
    distinct: ["region"],
  });
  return rules;
}

async function completedJob(tx: Tx, key: string, items: InvoiceItem[]) {
  const j = await tx.job.findUniqueOrThrow({
    where: { id: id(key) },
    include: {
      property: { include: { customer: true } },
      items: true,
      visits: {
        where: { stage: "COMPLETED" },
        select: { id: true, version: true, start: true },
        orderBy: [{ start: "asc" }, { id: "asc" }],
      },
      finance: {
        where: { OR: [{ kind: "INVOICE" }, { state: "ACCEPTED" }] },
        select: { number: true },
        take: 1,
      },
    },
  });
  check(
    !j.property.archivedAt && !j.property.customer.archivedAt,
    "This customer or property is archived.",
  );
  check(
    !j.finance.length,
    "A bill or accepted estimate already exists. Open the job’s financial history.",
  );
  check(
    j.stage === "COMPLETED" && j.visits.length,
    "Close the job after reviewing field work before invoicing.",
  );
  const reports = await tx.fieldEntry.findMany({
    where: {
      action: "submit",
      OR: j.visits.map((v) => ({ visitId: v.id, version: v.version - 1 })),
    },
    select: { visitId: true, payload: true, at: true },
    orderBy: { at: "desc" },
  });
  const done = new Set(
    reports.flatMap(
      (e) => (e.payload as { report: { services: string[] } }).report.services,
    ),
  );
  const serviceDays = j.visits.map((v) => {
    const entry = reports.find((r) => r.visitId === v.id);
    check(
      entry,
      "An approved field report is missing. Review the visit before billing.",
    );
    const { report } = entry.payload as {
      report: { serviceDate?: string; services: string[] };
    };
    return {
      visit: v.id,
      scheduled: local(v.start).slice(0, 10),
      reported: report.serviceDate || "",
      services: report.services,
    };
  });
  const q = j.provisional as Quote | null;
  check(
    q && !q.error && (q.approved || q.approval),
    "No approved job price. Create an estimate and record acceptance before converting it to an invoice.",
  );
  const source = q.lines;
  const lines: Line[] = [];
  for (const l of source) {
    check(
      done.has(l.code),
      "The completed reports do not cover the full agreement. Reconcile remaining work before billing.",
    );
    check(
      l.code !== "sanitize" && l.agreed,
      "Use an approved quote for unpriced work. Restricted treatments cannot be billed.",
    );
    const qty = (l as { quantity?: number }).quantity ?? 1,
      unit = l.agreed / qty;
    check(
      Number.isInteger(qty) &&
        Number.isInteger(unit) &&
        lineAmount(String(qty), unit) === l.agreed,
      "Review agreed quantities and prices.",
    );
    check(l.code !== "fresh-home" || (qty === 1 && unit === 27900));
    const item = items.find((x) => x.id === l.code);
    lines.push({
      name: visible(l.name, 160),
      code: l.code,
      item: l.code,
      kind: l.kind,
      cents: l.cents,
      effectiveFrom: l.revision,
      unit,
      qty,
      amount: l.agreed,
      recommendation: "",
      type: "Service",
      description: visible(item?.description ?? "", 1000),
      tax: item?.tax ?? "",
    });
  }
  uniqueServices(lines.map((l) => l.code));
  function extra(
    code: string,
    name: string,
    description: string,
    amount: number,
    type: string,
  ) {
    lines.push({
      name,
      code,
      kind: "QUOTE",
      cents: null,
      unit: amount,
      qty: 1,
      amount,
      description: visible(description, 500),
      type,
      effectiveFrom: "",
      recommendation: "",
    });
  }
  if (q?.materials)
    extra("materials", "Materials", q.materialNote, q.materials, "Material");
  const discount = q?.discount ?? 0,
    policy = q?.policy ?? "";
  check(
    !q || lines.reduce((a, l) => a + l.amount, 0) - discount === q.total,
    "The agreed job amount needs review.",
  );
  const additions = await tx.workAddition.findMany({
    where: {
      jobId: key,
      decision: "Approved",
      withdrawal: null,
      performedAt: { not: null },
      performedVisit: { in: j.visits.map((v) => v.id) },
    },
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
  });
  for (const a of additions)
    extra(
      "addition-" + a.id,
      "Approved additional work",
      a.body,
      a.cents,
      "Other approved charge",
    );
  return {
    customerId: j.customerId,
    propertyId: j.propertyId,
    contact: contact(j.property.customer),
    job: {
      contact: contact(j.property.customer),
      customerStamp: j.property.customer.updatedAt.toISOString(),
      propertyStamp: j.property.updatedAt.toISOString(),
      jobStamp: digest(
        JSON.stringify([
          j.id,
          j.updatedAt,
          j.visits,
          j.closedSite,
          serviceDays,
          lines,
          discount,
          policy,
        ]),
      ),
      serviceDays,
      reference: j.reference,
      revision: j.revision,
      name: fullName(j.property.customer),
      address: j.closedSite || address(j.property),
      region:
        j.closedSite?.match(/, (CT|MA|RI), [0-9-]+$/)?.[1] || j.property.state,
      lines,
      discount,
      policy,
    },
  };
}

// Issue uses a fresh checkpoint tied to the document version. Never reprice
// accepted work or rewrite the service location when the directory changes.
export async function billingReview(tx: Tx, d: FinanceDoc) {
  const s = d.snapshot as unknown as Snapshot;
  const c = await tx.customer.findUniqueOrThrow({
    where: { id: d.customerId },
  });
  const p = d.propertyId
    ? await tx.property.findFirstOrThrow({
        where: { id: d.propertyId, customerId: d.customerId },
      })
    : null;
  const j = d.jobId
    ? await tx.job.findUniqueOrThrow({
        where: { id: d.jobId },
        select: {
          id: true,
          customerId: true,
          propertyId: true,
          revision: true,
          stage: true,
          updatedAt: true,
          provisional: true,
          visits: {
            select: { id: true, version: true },
            orderBy: { id: "asc" },
          },
        },
      })
    : null;
  const active =
    !c.archivedAt &&
    !p?.archivedAt &&
    (!j ||
      (j.stage !== "CANCELLED" &&
        j.customerId === c.id &&
        j.propertyId === p?.id &&
        (!s.revision ||
          (s.revision === j.revision && j.stage === "COMPLETED"))));
  const items = d.ownerOnly && !j && !d.sourceId ? await invoiceItems(tx) : [];
  const affected = items.filter((i) => s.lines.some((l) => l.item === i.id));
  const changedItems =
    !j &&
    !d.sourceId &&
    d.ownerOnly &&
    s.lines.some(
      (l) =>
        l.item &&
        !affected.some(
          (i) =>
            i.id === l.item &&
            i.version === l.version &&
            (!i.priceRevision || l.effectiveFrom === i.priceRevision),
        ),
    );
  const current = [fullName(c), contact(c), p ? address(p) : ""]
    .filter(Boolean)
    .join(" · ");
  const changed =
    s.name !== fullName(c) ||
    s.contact !== contact(c) ||
    !!(p && s.address !== address(p));
  return {
    current,
    changed,
    active,
    changedItems,
    stamp: digest(
      JSON.stringify([
        d.id,
        d.version,
        c.updatedAt,
        p?.updatedAt,
        current,
        j,
        affected.map((i) => [i.id, i.version, i.priceRevision]).sort(),
      ]),
    ),
  };
}

export async function composeOptions(tx: Tx, b: Data): Promise<Options> {
  fields(b, "mode q customer job");
  const items = await invoiceItems(tx),
    taxes = await rules(tx);
  if (b.job)
    return {
      items: [],
      customers: [],
      rules: taxes,
      job: (await completedJob(tx, b.job, items)).job,
      frequent: [],
      recent: [],
    };
  const q = safe(b.q, 90);
  const docs = await tx.financeDoc.findMany({
    where: { kind: "INVOICE", state: "ISSUED" },
    select: { snapshot: true, customerId: true },
    orderBy: [{ created: "desc" }, { id: "desc" }],
    take: 50,
  });
  const ids =
    !q && !b.customer
      ? [...new Set(docs.map((d) => d.customerId))].slice(0, 4)
      : [];
  const projection = {
    id: true,
    updatedAt: true,
    firstName: true,
    lastName: true,
    phone: true,
    email: true,
    properties: {
      where: { archivedAt: null },
      select: {
        id: true,
        updatedAt: true,
        street: true,
        unit: true,
        city: true,
        state: true,
        zip: true,
      },
    },
  } as const;
  const recent = ids.length
    ? await tx.customer.findMany({
        where: { id: { in: ids }, archivedAt: null },
        select: projection,
      })
    : [];
  recent.sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id));
  const matches = await tx.customer.findMany({
    where: {
      archivedAt: null,
      ...(b.customer
        ? { id: id(b.customer) }
        : q
          ? {
              AND: q.split(/\s+/).map((word) => ({
                OR: ["firstName", "lastName", "email", "phone"].map((k) => ({
                  [k]: { contains: word, mode: "insensitive" },
                })),
              })),
            }
          : { id: { notIn: ids } }),
    },
    select: projection,
    orderBy: { updatedAt: "desc" },
    take: 20 - recent.length,
  });
  const customers = [...recent, ...matches].map((c) => ({
    id: c.id,
    name: fullName(c),
    contact: contact(c),
    stamp: c.updatedAt.toISOString(),
    properties: c.properties.map((p) => ({
      id: p.id,
      stamp: p.updatedAt.toISOString(),
      address: address(p),
      region: p.state,
    })),
  }));
  const counts = new Map<string, number>();
  for (const d of docs)
    for (const l of (d.snapshot as unknown as Snapshot).lines) {
      const key = l.item || l.code;
      if (items.some((item) => item.id === key))
        counts.set(key, (counts.get(key) || 0) + 1);
    }
  return {
    items,
    customers,
    recentCustomerIds: recent.map((c) => c.id),
    rules: taxes,
    recent: [...counts.keys()].slice(0, 6),
    frequent: [...counts.keys()]
      .sort((a, b) => counts.get(b)! - counts.get(a)!)
      .slice(0, 6),
  };
}

function validateMath<T>(calculate: () => T) {
  try {
    return calculate();
  } catch (e) {
    throw new Invalid((e as Error).message);
  }
}
function parseLines(raw: string, items: InvoiceItem[], verified: boolean) {
  let input: Data[];
  try {
    input = JSON.parse(raw);
  } catch {
    throw new Invalid("Check item data.");
  }
  check(
    Array.isArray(input) && input.length > 0 && input.length <= 60,
    "Include between 1 and 60 items.",
  );
  const save: Line[] = [];
  const lines = input.map((x, index): Line => {
    check(
      x &&
        Object.getPrototypeOf(x) === Object.prototype &&
        Object.values(x).every((v) => typeof v === "string"),
    );
    fields(
      x,
      "item version priceRevision name type price qty description tax save linePolicy",
    );
    const item = items.find((i) => i.id === x.item);
    check(
      !x.item || (item && String(item.version) === x.version),
      "The item changed or was archived. Refresh and review the price.",
    );
    const service = item?.serviceCode
      ? items.find((i) => i.id === item.serviceCode)
      : undefined;
    check(!item?.serviceCode || service, "Service unavailable.");
    if (service)
      current(x.priceRevision === service.priceRevision && !!x.priceRevision);
    const name = visible(item?.name ?? x.name, 120),
      type = item?.type ?? x.type;
    check(name && types.includes(type), "Name the item and choose its type.");
    const canonical = name
      .normalize("NFKD")
      .replace(/[^a-z0-9]/gi, "")
      .toLowerCase();
    check(
      service ||
        (!/freshhomebundle|^(?:residential)?airductcleaning$|^dryerventcleaning$/.test(
          canonical,
        ) &&
          !items.some(
            (i) =>
              i.id === i.serviceCode &&
              i.name
                .normalize("NFKD")
                .replace(/[^a-z0-9]/gi, "")
                .toLowerCase() === canonical,
          )),
      "Choose the published service from the catalog.",
    );
    check(!item || !x.save, "Edit catalog defaults separately.");
    const unit = Number(cents(x.price)),
      qty = Number(x.qty);
    const code = service?.id || "custom-" + index;
    if (service) {
      check(
        Number.isInteger(qty) && unit >= (service.cents ?? 0),
        "Use whole service quantities and respect the published starting price.",
      );
      check(
        !["fresh-home", "deodorize"].includes(code) || verified,
        "Confirm the special service conditions.",
      );
      if (code === "fresh-home")
        check(
          unit === 27900 && qty === 1,
          "The Fresh Home Bundle is one package at $279.",
        );
    }
    const line: Line = {
      code,
      type,
      name,
      unit,
      qty,
      amount: validateMath(() => lineAmount(x.qty, unit)),
      description: visible(x.description ?? item?.description ?? "", 1000),
      recommendation: "",
      kind: service?.kind ?? item?.kind ?? "QUOTE",
      cents: service?.cents ?? null,
      effectiveFrom: service?.priceRevision || "",
      tax: visible(x.tax ?? item?.tax ?? "", 64),
      linePolicy: x.linePolicy || "",
      item: x.item || "",
      version: item?.version || 0,
    };
    if (x.save === "yes") save.push(line);
    return line;
  });
  uniqueServices(lines.map((l) => l.code));
  const services = lines
    .filter((l) => l.type === "Service")
    .map((l) => l.name.toLowerCase());
  check(
    new Set(services).size === services.length,
    "Use quantity instead of repeating a service.",
  );
  check(
    !lines.some((l) => ["PARTS_LABOR", "PLUS_PARTS"].includes(l.kind)) ||
      lines.some((l) => l.type === "Material"),
    "Add the agreed materials separately.",
  );
  return { lines, save };
}

export function confirmServiceDays(
  source: NonNullable<Options["job"]>["serviceDays"],
  raw: string,
  reason: string,
  now: string,
) {
  let dates: unknown;
  try {
    dates = JSON.parse(raw);
  } catch {
    throw new Invalid("Confirm the actual service date for each visit.");
  }
  check(
    Array.isArray(dates) && dates.length === source.length,
    "Confirm the actual service date for each visit.",
  );
  return source.map((entry, i) => {
    const date = dates[i];
    check(
      typeof date === "string" && day(date) <= now && date >= "1900-01-01",
      "Use the actual service date, no later than today in Eastern time.",
    );
    if (date !== entry.reported)
      check(
        safe(reason, 300),
        "Explain how you verified the actual service date.",
      );
    return { ...entry, date };
  });
}

export const composeFields =
  " kind customer property customerStamp propertyStamp job jobStamp serviceDays dateReason revision address region billing due terms notes lines policy fixed rule verified firstName lastName phone email saleDate separateSale";

export async function saleHistory(tx: Tx, b: Data) {
  fields(b, "customer property");
  const customerId = id(b.customer),
    propertyId = b.property ? id(b.property) : undefined;
  const job = await tx.job.findFirst({
    where: { customerId, propertyId, stage: { not: "CANCELLED" } },
    orderBy: [{ updatedAt: "desc" }, { id: "desc" }],
    select: { id: true, reference: true, updatedAt: true },
  });
  const doc = await tx.financeDoc.findFirst({
    where: {
      customerId,
      ...(propertyId ? { OR: [{ propertyId }, { propertyId: null }] } : {}),
      state: { notIn: ["VOID", "CANCELLED", "DECLINED"] },
    },
    orderBy: [{ created: "desc" }, { id: "desc" }],
    select: { id: true, number: true, version: true },
  });
  return {
    job,
    doc,
    stamp:
      job || doc
        ? digest(JSON.stringify([customerId, propertyId, job, doc]))
        : "",
  };
}
export async function compose(tx: Tx, actor: string, b: Data, d?: FinanceDoc) {
  check(
    (b.kind === "INVOICE" || b.kind === "ESTIMATE") && day(b.due) >= today(),
    "Choose the document and a valid date.",
  );
  const items = await invoiceItems(tx);
  let customerId: string,
    propertyId: string | null,
    region: string,
    name: string,
    phoneEmail: string,
    site: string,
    reference = "",
    serviceDays: Snapshot["serviceDays"],
    revision = 0;
  let lines: Line[],
    policy = "",
    agreedDiscount: number | undefined;
  let save: Line[] = [];
  if (b.job) {
    check(
      b.kind === "INVOICE" && !b.lines && !b.policy && !b.fixed && !d,
      "Job billing uses the approved scope.",
    );
    const source = await completedJob(tx, b.job, items);
    ({ customerId, propertyId, contact: phoneEmail } = source);
    ({
      name,
      region,
      reference,
      address: site,
      revision,
      lines,
      policy,
      discount: agreedDiscount,
    } = source.job);
    current(
      String(revision) === b.revision &&
        b.jobStamp === source.job.jobStamp &&
        b.customerStamp === source.job.customerStamp &&
        b.propertyStamp === source.job.propertyStamp,
    );
    serviceDays = confirmServiceDays(
      source.job.serviceDays,
      b.serviceDays,
      b.dateReason,
      today(),
    );
  } else {
    customerId = b.customer
      ? id(b.customer)
      : await mutate(
          tx,
          actor,
          "OWNER",
          "customers",
          "create",
          {
            firstName: b.firstName,
            lastName: b.lastName || "",
            phone: b.phone || "",
            email: b.email || "",
          },
          randomUUID(),
        );
    propertyId = b.property ? id(b.property) : null;
    check(
      !d ||
        (d.customerId === customerId &&
          d.propertyId === propertyId &&
          d.kind === b.kind),
    );
    const c = await tx.customer.findFirstOrThrow({
      where: { id: customerId, archivedAt: null },
    });
    name = fullName(c);
    phoneEmail = contact(c);
    const p = propertyId
      ? await tx.property.findFirstOrThrow({
          where: { id: propertyId, customerId, archivedAt: null },
        })
      : null;
    current(
      (!b.customer || b.customerStamp === c.updatedAt.toISOString()) &&
        (p ? b.propertyStamp === p.updatedAt.toISOString() : !b.propertyStamp),
    );
    site = p ? address(p) : safe(b.address, 400);
    region = p?.state || b.region;
    check(
      site && ["CT", "MA", "RI"].includes(region),
      "Supply a service address and region.",
    );
    ({ lines, save } = parseLines(b.lines, items, b.verified === "yes"));
    if (p && lines.some((line) => line.code === "fresh-home")) {
      check(
        (!p.sizeSqFt || p.sizeSqFt <= 1000) &&
          (!p.hvac || p.hvac === "1") &&
          (!p.dryer || p.dryer === "Standard"),
        "Saved property details do not match the bundle. Check the address and service conditions.",
      );
    }
    policy = b.policy || "";
  }
  const rate = (await rules(tx)).find(
    (r) => r.region === region && r.id === b.rule,
  );
  check(
    !b.rule || rate,
    "Review the current synthetic tax rule for this region.",
  );
  const result = validateMath(() =>
    totalLines(
      lines,
      policy,
      b.fixed ? Number(cents(b.fixed)) : 0,
      rate?.bps ?? null,
      agreedDiscount,
    ),
  );
  const quickSale =
    !!b.saleDate || !!(d?.snapshot as Snapshot | undefined)?.saleDate;
  if (quickSale)
    check(
      !b.job &&
        b.kind === "INVOICE" &&
        day(b.saleDate) <= today() &&
        b.saleDate >= "1900-01-01",
      "Enter an actual service date no later than today in Eastern time.",
    );
  if (quickSale && b.customer && !d) {
    const history = await saleHistory(tx, {
      customer: b.customer,
      property: b.property,
    });
    current((b.separateSale || "") === history.stamp);
  }
  const snapshot: Snapshot = {
    ...(quickSale ? { saleDate: b.saleDate } : {}),
    ...result,
    company,
    name,
    contact: phoneEmail,
    address: site,
    billing: safe(b.billing, 400) || site,
    region,
    job: reference,
    ...(serviceDays
      ? {
          serviceDate: serviceDays
            .map((d) => d.date)
            .sort()
            .at(-1)!,
          serviceDays,
        }
      : {}),
    revision,
    rule: b.rule || "",
    terms: visible(b.terms, 1800),
    notes: visible(b.notes, 1200),
  };
  check(snapshot.terms, "Enter customer-facing terms.");
  for (const l of save)
    await saveInvoiceItem(tx, actor, {
      name: l.name,
      type: l.type!,
      description: l.description,
      cents: l.unit,
      tax: l.tax || "",
    });
  return {
    jobId: b.job || null,
    customerId,
    propertyId,
    kind: b.kind,
    due: b.due,
    total: snapshot.total,
    snapshot,
  };
}
