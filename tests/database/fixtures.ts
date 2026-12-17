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
  // This fixture runs against the first migration before later columns exist.
  const customer = await owner.$transaction(async (tx) => {
    const person = await tx.customer.create({
      data: { firstName: "DEMO", email: "demo@example.invalid" },
      select: { id: true },
    });
    const properties = await tx.$queryRaw<
      { id: string }[]
    >`INSERT INTO "Property" ("customerId",street,city,state,zip,"updatedAt")
   SELECT ${person.id}::uuid,n||' Demo Lane','Sample','CT','06033',now() FROM generate_series(1,2) n RETURNING id`;
    return { ...person, properties };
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
