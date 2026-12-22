import "server-only";
import { randomUUID } from "node:crypto";
import type { Tx } from "../staff/runtime.ts";
import type { Data } from "../../crm/shared.ts";
import {
  approvalMethods,
  details,
  postal,
  preliminary,
  quoteFields,
  selectData,
  specs,
  type Offer,
} from "../../crm/operations.ts";
import { check, Conflict, fields, id, mutate } from "./mutations.ts";
import { verified } from "./site.ts";

// Called only by authenticated Owner operations, under the CRM transaction lock and intent.
export async function direct(tx: Tx, actor: string, b: Data, offers: Offer[]) {
  fields(
    b,
    details +
      " " +
      quoteFields +
      " requestKey codes day time duration before after team outside outsideReason confirmed reviewed customerId propertyId customerVersion siteVersion policy explanation custom total odor checked review quote notes preference",
  );
  check(
    !b.propertyId || b.customerId,
    "Choose the customer who owns this property.",
  );
  check(
    b.review === "yes" &&
      approvalMethods.includes(b.approvalMethod) &&
      b.confirmed === "yes",
    "Confirm the service address, agreed price and customer approval.",
  );
  check(
    ["Residential", "Commercial", "Other"].includes(b.kind),
    "Select a property type.",
  );
  check(
    (!b.sizeSqFt || /^[1-9]\d{0,7}$/.test(b.sizeSqFt)) &&
      (!b.hvac ||
        /^[1-9]\d?$/.test(b.hvac) ||
        (b.propertyId && b.hvac.length <= 300)),
    "Check the square footage and HVAC count.",
  );
  check(
    [b.dryer, b.chimney].every(
      (x) => !x || x.length <= (b.propertyId ? 300 : 100),
    ) &&
      (!b.access || b.access.length <= 500),
  );
  check(
    (!b.day && !b.time && !b.outside && !b.team) || (b.day && b.time && b.team),
    "Set a date, time and technician or save without scheduling.",
  );
  const warning = postal(b.zip, b.state);
  check(
    !warning || (warning.startsWith("Verify") && b.checked === "yes"),
    warning,
  );
  const price = preliminary(offers, b);
  check(!price.error, price.error);
  check(
    String(price.total) === b.total &&
      JSON.stringify(price.lines.map((l) => l.revision)) === b.quote,
    "Prices changed. Choose Refresh prices, review the updated total and confirm with the customer again.",
  );
  const correlation = randomUUID();
  const customerId = b.customerId
    ? id(b.customerId)
    : await mutate(
        tx,
        actor,
        "OWNER",
        "customers",
        "create",
        selectData(b, "firstName lastName phone email reviewed"),
        correlation,
      );
  if (b.customerId) {
    const person = await tx.customer.findFirstOrThrow({
      where: { id: customerId, archivedAt: null },
      select: { updatedAt: true, phone: true, email: true },
    });
    if (person.updatedAt.toISOString() !== b.customerVersion)
      throw new Conflict("Customer changed. Select the customer again.");
    check(
      person.phone || person.email,
      "Update this customer's phone or email before booking.",
    );
  }
  const address = "street unit city state zip";
  const propertyId = b.propertyId
    ? id(b.propertyId)
    : await mutate(
        tx,
        actor,
        "OWNER",
        "properties",
        "create",
        { ...selectData(b, address + " " + specs), customerId },
        correlation,
      );
  const site = await tx.property.findFirstOrThrow({
    where: { id: propertyId, customerId, archivedAt: null },
  });
  const version = String(site.version);
  if (
    b.propertyId &&
    (version !== b.siteVersion ||
      [...address.split(" "), "sizeSqFt", "hvac", "dryer", "chimney"].some(
        (k) => String(site[k as keyof typeof site] || "") !== (b[k] || ""),
      ))
  ) {
    throw new Conflict(
      "Property changed. Select it again and review the address and services.",
    );
  }
  if (!verified(site))
    await mutate(
      tx,
      actor,
      "OWNER",
      "properties",
      "confirmSite",
      { id: propertyId, customerId, version },
      correlation,
    );
  return { customerId, propertyId, price };
}
