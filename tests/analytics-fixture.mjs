// Exercise the real publication and catalog projection without connecting to a DB.
import { initializeCatalog } from "../src/server/catalog.ts";
import { initializeWebsite } from "../scripts/website.ts";
const products = new Map();
const db = {
  $transaction: async (fn) => fn(db),
  $executeRaw: async () => {},
  category: { createMany: async () => {} },
  service: {
    createMany: async ({ data: [row] }) => {
      products.set(row.code, { ...row, active: true, prices: [] });
      return { count: 1 };
    },
    findMany: async () => Array.from(products.values()),
  },
  servicePrice: {
    create: async ({ data }) =>
      products.get(data.serviceCode).prices.push({ currency: "USD", ...data }),
  },
  packageComponent: { createMany: async () => {} },
  publishedSite: {
    findUnique: async () => null,
    create: async ({ data }) =>
      process.stdout.write(JSON.stringify(data.content)),
  },
  siteRevision: { createMany: async () => {} },
};
await initializeCatalog(db);
await initializeWebsite(db);
