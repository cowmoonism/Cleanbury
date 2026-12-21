import "server-only";
import { financeEnabled } from "../release.ts";
import { randomUUID } from "node:crypto";
import { type Tx } from "../staff/runtime.ts";
import type { Data } from "../../crm/shared.ts";
import {
  descriptions,
  itemTypes,
  itemKinds,
  type InvoiceItem,
} from "../../crm/items.ts";
import { check, id, fields, Conflict } from "./mutations.ts";
import { safe, cents } from "./money.ts";

export function checkItemText(text: string) {
  const value = safe(text, 4000);
  check(
    !/saniti[sz]|envirocon|disinfect|antimicrobial|biocid|pesticid|sterili[sz]/i.test(
      value.normalize("NFKD").replace(/[^a-z]/gi, ""),
    ),
    "Restricted treatments cannot be invoiced.",
  );
  return value;
}
async function published(tx: Tx): Promise<InvoiceItem[]> {
  const services = await tx.service.findMany({
    where: { active: true, code: { in: Object.keys(descriptions) } },
    include: {
      category: true,
      prices: {
        where: { effectiveFrom: { lte: new Date() } },
        orderBy: { effectiveFrom: "desc" },
        take: 1,
      },
    },
    orderBy: { name: "asc" },
  });
  return services.flatMap((s) => {
    const price =
      s.code === "residential-duct"
        ? services.find((other) => other.code === "duct")?.prices[0]
        : s.prices[0];
    return price
      ? [
          {
            id: s.code,
            serviceCode: s.code,
            category: s.category.name,
            name: s.name,
            description: descriptions[s.code],
            type: "Service",
            kind: price.kind,
            cents: price.cents,
            tax: "",
            version: 1,
            priceRevision: price.effectiveFrom.toISOString(),
            unit: "service",
            cost: null,
            sku: "",
            archived: false,
          },
        ]
      : [];
  });
}
type Revision = {
  id: string;
  version: number;
  archived: boolean;
  item: unknown;
  serviceCode: string | null;
  actor: string;
  createdAt: Date;
};
function present(row: Revision) {
  return {
    ...(row.item as InvoiceItem),
    id: row.id,
    version: row.version,
    serviceCode: row.serviceCode,
    archived: row.archived,
  };
}
async function all(tx: Tx) {
  const base = await published(tx);
  const rows = await tx.$queryRaw<
    Revision[]
  >`SELECT DISTINCT ON (id) * FROM "InvoiceItemRevision" ORDER BY id,version DESC`;
  return { base, records: rows.map(present) };
}
export async function invoiceItems(tx: Tx): Promise<InvoiceItem[]> {
  const { base, records } = await all(tx);
  return [
    ...base,
    ...records.filter(
      (r) =>
        !r.archived &&
        (!r.serviceCode || base.some((s) => s.id === r.serviceCode)),
    ),
  ].map((r) => ({
    ...r,
    cost: null,
    priceRevision:
      base.find((s) => s.id === r.serviceCode)?.priceRevision || "",
  }));
}
export async function saveInvoiceItem(
  tx: Tx,
  actor: string,
  item: {
    name: string;
    description: string;
    cents: number;
    type: string;
    tax: string;
  },
) {
  return items(tx, actor, "save", {
    name: item.name,
    type: item.type,
    description: item.description,
    price: (item.cents / 100).toFixed(2),
    category: "From invoices",
    tax: item.tax,
    unit: "each",
    kind: "FIXED",
    requestKey: randomUUID(),
  });
}
export async function items(tx: Tx, actor: string, action: string, b: Data) {
  if (!financeEnabled()) throw Error();
  if (action === "list") {
    fields(b, "");
    return all(tx);
  }
  if (action === "history") {
    fields(b, "id");
    const rows = await tx.invoiceItemRevision.findMany({
      where: { id: id(b.id) },
      orderBy: { version: "desc" },
    });
    const users = await tx.user.findMany({
      where: { id: { in: rows.map((r) => r.actor) } },
      select: { name: true, id: true },
    });
    return {
      history: rows.map((r) => ({
        ...present(r),
        actor: users.find((u) => u.id === r.actor)?.name ?? "Former staff",
        at: r.createdAt.toISOString(),
      })),
    };
  }
  fields(
    b,
    "id version requestKey name type category description kind price tax unit cost sku serviceCode",
  );
  check(["save", "archive", "restore"].includes(action));
  const operation = id(b.requestKey);
  const prior = await tx.invoiceItemRevision.findUnique({
    where: { operation },
  });
  const key = b.id ? id(b.id) : (prior?.id ?? randomUUID());
  const version = b.id ? Number(b.version) + 1 : 1;
  const { base, records } = await all(tx);
  const old = records.find((r) => r.id === key);
  if (!prior && (old?.version ?? 0) !== version - 1)
    throw new Conflict("This item changed. Reload the catalog before saving.");
  let item: InvoiceItem;
  if (action === "save") {
    check(!old?.archived || !!prior, "Restore this item first.");
    const name = safe(b.name, 120),
      description = safe(b.description, 600),
      category = safe(b.category, 80),
      unit = safe(b.unit, 30);
    checkItemText(name + " " + description + " " + category + " " + unit);
    check(
      name &&
        description &&
        category &&
        unit &&
        itemTypes.includes(b.type) &&
        itemKinds.includes(b.kind),
    );
    const related = b.serviceCode
      ? base.find((s) => s.id === b.serviceCode)
      : null;
    check(
      !b.serviceCode ||
        (related && related.id !== "fresh-home" && b.type === "Service"),
      "Select an available service. Use the original bundle item for packages.",
    );
    const quote = ["QUOTE", "CONDITION_QUOTE", "PARTS_LABOR"].includes(b.kind);
    check(
      quote ? !b.price : !!b.price,
      "Leave quote prices blank. Other items require a positive amount.",
    );
    const sku = safe(b.sku, 48);
    checkItemText(sku + " " + safe(b.tax, 64));
    check(
      !sku ||
        !records.some(
          (r) => r.id !== key && r.sku.toLowerCase() === sku.toLowerCase(),
        ),
      "SKU already in use.",
    );
    item = {
      id: key,
      version,
      name,
      type: b.type,
      category,
      description,
      kind: b.kind,
      cents: quote ? null : Number(cents(b.price)),
      tax: safe(b.tax, 64),
      serviceCode: related?.id ?? null,
      unit,
      sku,
      cost: b.cost ? Number(cents(b.cost)) : null,
      archived: false,
    };
  } else {
    check(old && (prior || old.archived === (action === "restore")));
    item = { ...old, version, archived: action === "archive" };
  }
  if (prior) {
    const previous = present(prior);
    if (
      prior.actor !== actor ||
      Object.entries(item).some(
        ([k, v]) => previous[k as keyof InvoiceItem] !== v,
      )
    )
      throw new Conflict("Request already used. Refresh the item.");
  } else
    await tx.invoiceItemRevision.create({
      data: {
        id: key,
        actor,
        version,
        operation,
        serviceCode: item.serviceCode,
        archived: item.archived,
        item,
      },
    });
  return { id: key, version };
}
