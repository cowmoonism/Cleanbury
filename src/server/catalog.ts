import "server-only";
import type { Database } from "./database.ts";
import type { PriceKind } from "../../generated/prisma/client.ts";

export async function currentPrice(
  db: Database,
  serviceCode: string,
  at: Date,
) {
  try {
    return await db.servicePrice.findFirst({
      where: {
        serviceCode,
        effectiveFrom: { lte: at },
        service: { active: true },
      },
      orderBy: { effectiveFrom: "desc" },
      select: { kind: true, cents: true, currency: true, effectiveFrom: true },
    });
  } catch {
    throw new Error("Catalog unavailable");
  }
}

const offers: [string, string, string, PriceKind, number | null][] = [
  ["duct", "Air Duct Cleaning", "air", "STARTING", 22000],
  ["dryer", "Dryer Vent Cleaning", "dryer", "STARTING", 9900],
  ["chimney", "Chimney Cleaning", "chimney", "STARTING", 11900],
  ["fresh-home", "Fresh Home Bundle", "packages", "FIXED", 27900],
  ["sanitize", "Air Duct Sanitizing with EnviroCON", "air", "STARTING", 11900],
  ["deodorize", "Air Duct Deodorizing", "air", "STARTING", 9900],
  ["deep", "Dryer Vent Deep Cleaning", "dryer", "CONDITION_QUOTE", null],
  [
    "bird-guard",
    "Dryer Vent Bird Guard Installation",
    "dryer",
    "PLUS_PARTS",
    7900,
  ],
  ["camera", "Chimney Camera Inspection", "chimney", "STARTING", 9900],
  ["cap", "Chimney Cap Replacement", "chimney", "PLUS_PARTS", 14900],
  ["filter", "HVAC Filter Replacement", "air", "PARTS_LABOR", null],
  ["waterproof", "Chimney Waterproofing", "chimney", "QUOTE", null],
];

// Operational quote revisions never introduce an amount into the public CMS.
export const quotedServices = new Set([
  "blower",
  "chimney-repair",
  "coil",
  "commercial-duct",
  "dryer-install",
  "dryer-repair",
  "duct-repair",
  "fireplace",
  "hvac",
  "inspection",
  "residential-duct",
  "uv",
]);

// Only add prices and components to offers created by this transaction.
export async function initializeCatalog(db: Database) {
  await db.$transaction(async (tx) => {
    await tx.category.createMany({
      data: [
        { code: "air", name: "Air Duct and HVAC" },
        { code: "dryer", name: "Dryer Vent" },
        { code: "chimney", name: "Chimney" },
        { code: "packages", name: "Packages" },
      ],
      skipDuplicates: true,
    });
    // Other is the sole unpriced inquiry without an operational identity.
    const inquiries = [
      ["hvac", "HVAC Cleaning", "air"],
      ["other", "Other service", "general"],
      ["residential-duct", "Residential Air Duct Cleaning", "air"],
      ["commercial-duct", "Commercial Air Duct Cleaning", "air"],
      ["duct-repair", "Air Duct Repair", "air"],
      ["dryer-repair", "Dryer Vent Repair", "dryer"],
      ["dryer-install", "Dryer Vent Installation", "dryer"],
      ["inspection", "Chimney Inspection", "chimney"],
      ["chimney-repair", "Chimney Repair", "chimney"],
      ["fireplace", "Fireplace Cleaning", "chimney"],
      ["uv", "UV Light Installation", "air"],
      ["blower", "Blower Motor Cleaning", "air"],
      ["coil", "Evaporator Coil Cleaning", "air"],
    ];
    await tx.category.createMany({
      data: [{ code: "general", name: "General inquiries" }],
      skipDuplicates: true,
    });
    for (const [code, name, categoryCode] of inquiries) {
      const { count } = await tx.service.createMany({
        data: [{ code, name, categoryCode }],
        skipDuplicates: true,
      });
      if (count && quotedServices.has(code))
        await tx.servicePrice.create({
          data: {
            serviceCode: code,
            kind: "QUOTE",
            cents: null,
            effectiveFrom: new Date(),
          },
        });
    }
    for (const [code, name, categoryCode, kind, cents] of offers) {
      const bundle = code === "fresh-home";
      const { count } = await tx.service.createMany({
        data: [
          { code, name, categoryCode, kind: bundle ? "PACKAGE" : "SERVICE" },
        ],
        skipDuplicates: true,
      });
      if (!count) continue;
      await tx.servicePrice.create({
        data: {
          serviceCode: code,
          kind,
          cents,
          effectiveFrom: new Date("2026-12-12T00:00:00Z"),
        },
      });
      if (bundle)
        await tx.packageComponent.createMany({
          data: ["duct", "dryer"].map((componentCode) => ({
            packageCode: code,
            componentCode,
          })),
        });
    }
  });
}
