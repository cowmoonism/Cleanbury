import { quotedServices } from "../src/server/catalog.ts";
import { readFileSync } from "node:fs";
import type { Database } from "../src/server/database.ts";
import type { Site } from "../src/cms/model.ts";
export async function initializeWebsite(db: Database) {
  const content: Site = JSON.parse(
    readFileSync("generated/site/initial.json", "utf8"),
  );
  return db.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(16324057)`;
    const existing = await tx.publishedSite.findUnique({ where: { id: 1 } });
    if (existing) {
      if (!["development", "test"].includes(process.env.APP_ENV ?? ""))
        return false;
      const current = existing.content as Site;
      const additions = Object.entries(content).filter(
        ([key]) => key.startsWith("Projects/") && !current[key],
      );
      if (!additions.length) return false;
      const base = existing.version + 1;
      await tx.siteRevision.createMany({
        data: additions.map(([item, fields]) => ({
          item,
          fields,
          version: 1,
          base,
          actor: "migration",
          state: "Published",
          summary: "Reviewed static gallery",
        })),
      });
      await tx.publishedSite.update({
        where: { id: 1, version: existing.version },
        data: {
          version: base,
          content: { ...current, ...Object.fromEntries(additions) },
        },
      });
      return true;
    }
    const services = await tx.service.findMany({
      include: { prices: { orderBy: { effectiveFrom: "desc" }, take: 1 } },
    });
    for (const service of services) {
      const {
        code,
        name,
        categoryCode,
        prices: [p],
      } = service;
      if (code === "other") continue;
      const row = content["Services/" + code];
      if (!row) continue;
      if (
        !service.active ||
        !(
          row.name === name ||
          (code === "sanitize" && name === row.name + " with EnviroCON")
        )
      )
        throw Error("Review catalog mapping");
      row.category = categoryCode;
      if (p && !quotedServices.has(code)) {
        if (p.effectiveFrom > new Date())
          throw Error("Review scheduled prices");
        content["Pricing/" + code] = {
          kind: p.kind,
          currency: p.currency,
          cents: p.cents === null ? "" : String(p.cents),
          effectiveFrom: p.effectiveFrom.toISOString(),
        };
      }
    }
    if (
      Object.keys(content).filter((k) => k.startsWith("Pricing/")).length !==
        12 ||
      Object.keys(content).some(
        (k) => k.startsWith("Services/") && !content[k].category,
      )
    )
      throw Error("Incomplete catalog");
    await tx.publishedSite.create({ data: { id: 1, version: 1, content } });
    await tx.siteRevision.createMany({
      data: Object.entries(content).map(([item, fields]) => ({
        item,
        fields,
        version: 1,
        base: 1,
        actor: "migration",
        state: "Published",
        summary: "Approved website import",
      })),
    });
    return true;
  });
}
