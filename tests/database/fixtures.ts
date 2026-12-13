import { randomUUID } from "node:crypto";
import type { Database } from "../../src/server/database.ts";
import { acceptLead } from "../../src/server/lead.ts";

export const sample = {
  firstName: "Synthetic",
  lastName: "Fixture",
  email: "Test@EXAMPLE.invalid",
  requestedCode: "fresh-home",
  comments: "PRIVATE_FIXTURE",
  preferredDate: "2027-03-14",
  preferredStart: 60,
  preferredEnd: 180,
};

export async function demonstration(owner: Database, app: Database) {
  const customer = await owner.customer.create({
    data: {
      firstName: "DEMO",
      email: "demo@example.invalid",
      properties: {
        create: [
          { street: "1 Demo Lane", city: "Sample", state: "CT", zip: "06033" },
          { street: "2 Demo Lane", city: "Sample", state: "CT", zip: "06033" },
        ],
      },
    },
    select: { id: true, properties: { select: { id: true } } },
  });
  const key = randomUUID();
  const result = await acceptLead(
    app,
    { firstName: "DEMO", email: "demo@example.invalid", requestedCode: "duct" },
    { requestKey: key, source: "demo" },
  );
  if (result.status !== "accepted") throw Error("Synthetic acceptance failed");
  await owner.lead.update({
    where: { requestKey: key },
    data: {
      customerId: customer.id,
      propertyId: customer.properties[0].id,
      status: "CONVERTED",
    },
    select: { id: true },
  });
  return customer;
}
