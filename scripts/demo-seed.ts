import { randomUUID } from "node:crypto";
import { connect } from "../src/server/database.ts";
import { lock } from "../src/server/staff/runtime.ts";
import { mutate } from "../src/server/crm/mutations.ts";
import type { Entity, Data } from "../src/crm/shared.ts";

if (process.env.APP_ENV !== "development") throw Error("Local demo only");
const db = connect(process.env, "cb_crm");
try {
  const created = await db.$transaction(async (tx) => {
    await lock(tx);
    const actor = "demo-seed";
    if (await tx.activity.count({ where: { actor } })) return false;
    if (
      (await tx.customer.count()) ||
      (await tx.lead.count()) ||
      (await tx.job.count())
    )
      throw Error();
    const save = (entity: Entity, action: string, data: Data) =>
      mutate(tx, actor, "MANAGER", entity, action, data, randomUUID());
    for (const [i, firstName] of [
      "Avery",
      "Robin",
      "Morgan",
      "Kai",
      "Blair",
      "Reese",
      "Sam",
    ].entries()) {
      const contact = {
        firstName,
        lastName: "Sample",
        email: firstName.toLowerCase() + "@example.invalid",
      };
      const address = {
        street: 100 + i + " Fictional Lane",
        city: "Example Town",
        state: "CT",
        zip: "06033",
      };
      const id = await save("leads", "create", {
        ...contact,
        ...address,
        requestedCode: ["fresh-home", "duct", "dryer", "chimney"][i % 4],
        requestKey: randomUUID(),
      });
      if (i >= 5) continue;
      await save("leads", "status", { id, status: "CONTACTED" });
      if (i === 4) continue;
      await save("leads", "status", { id, status: "QUALIFIED" });
      if (i === 3) {
        await save("leads", "note", {
          id,
          body: "Demo only. Confirm the requested time window.",
        });
        continue;
      }
      await save("leads", "convert", {
        id,
        ...contact,
        ...address,
        confirmed: "yes",
        version: "0",
        makeJob: "yes",
      });
      if (i === 2) continue;
      const job = await tx.job.findUniqueOrThrow({
        where: { leadId: id },
        select: { id: true },
      });
      await save("jobs", "status", {
        id: job.id,
        from: "OPEN",
        status: "IN_PROGRESS",
      });
      if (i === 0)
        await save("jobs", "status", {
          id: job.id,
          from: "IN_PROGRESS",
          status: "COMPLETED",
        });
    }
    return true;
  });
  console.log(
    created ? "Synthetic CRM records created." : "Demo already initialized.",
  );
} catch {
  console.error("Demo import refused or failed. Use an empty local CRM.");
  process.exitCode = 1;
} finally {
  await db.$disconnect();
}
