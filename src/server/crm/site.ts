import { v2 } from "./operator.ts";
import { postal } from "../../crm/operations.ts";
import type { Tx } from "../staff/runtime.ts";
import { record } from "./field-log.ts";
import { check, Conflict } from "./mutations.ts";
import { openStages } from "../../crm/time.ts";

type Site = {
  street: string;
  unit: string | null;
  city: string;
  state: string;
  zip: string;
};
export const siteFields = {
  id: true,
  street: true,
  unit: true,
  city: true,
  state: true,
  zip: true,
  version: true,
  addressVersion: true,
  confirmedVersion: true,
  confirmedAt: true,
  confirmedBy: true,
} as const;
export function complete(p: Site) {
  return !!(
    (!v2() || !postal(p.zip, p.state).startsWith("Check")) &&
    p.street.trim() &&
    p.city.trim() &&
    ["CT", "MA", "RI"].includes(p.state) &&
    /^\d{5}(-\d{4})?$/.test(p.zip)
  );
}
export function verified(
  p: Site & {
    addressVersion: number;
    confirmedVersion: number | null;
    confirmedAt: Date | null;
    confirmedBy: string | null;
  },
) {
  return (
    complete(p) &&
    !!p.confirmedAt &&
    !!p.confirmedBy &&
    p.addressVersion === p.confirmedVersion
  );
}
export function proof(actor: string, version: number) {
  return {
    confirmedBy: actor,
    confirmedVersion: version,
    confirmedAt: new Date(),
  };
}
export async function changeSite(
  tx: Tx,
  actor: string,
  key: string,
  customerId: string,
  version: string,
  next?: Site,
) {
  const old = await tx.property.findFirstOrThrow({
    where: { id: key, customerId, archivedAt: null },
    select: siteFields,
  });
  if (String(old.version) !== version)
    throw new Conflict(
      "This property has changed. Review the latest address before saving.",
    );
  const where = { id: key, version: old.version };
  const bump = { version: { increment: 1 } };
  if (!next) {
    check(
      complete(old),
      "Please enter the complete service address before confirming this appointment.",
    );
    await tx.property.update({
      where,
      data: { ...bump, ...proof(actor, old.addressVersion) },
      select: { id: true },
    });
    return;
  }
  const normal = (s: string | null) =>
    (s || "").trim().replace(/\s+/g, " ").toUpperCase();
  const changed = (["street", "unit", "city", "state", "zip"] as const).some(
    (k) => normal(old[k]) !== normal(next[k]),
  );
  if (changed) {
    const visits = await tx.visit.findMany({
      where: { job: { propertyId: key }, stage: { in: openStages } },
      select: { id: true, version: true, stage: true },
    });
    check(
      visits.every((v) => ["SCHEDULED", "CONFIRMED"].includes(v.stage)),
      "Work or travel has started. Resolve the active visit before changing this site.",
    );
    for (const v of visits) {
      const saved = await tx.visit.update({
        where: { id: v.id, version: v.version },
        data: {
          stage: "SCHEDULED",
          instructions: "",
          version: { increment: 1 },
        },
      });
      await record(tx, saved, actor, "transition", {
        from: v.stage,
        reason: "Service address changed. Reconfirm before travel.",
        addressVersion: old.addressVersion + 1,
      });
    }
  }
  await tx.property.update({
    where,
    data: {
      ...next,
      ...bump,
      ...(changed
        ? {
            access: null,
            addressVersion: { increment: 1 },
            confirmedVersion: null,
            confirmedBy: null,
            confirmedAt: null,
          }
        : {}),
    },
    select: { id: true },
  });
  return changed;
}
