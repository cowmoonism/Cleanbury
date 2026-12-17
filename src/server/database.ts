import "server-only";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../../generated/prisma/client.ts";

import { databaseUrl, type Settings } from "../../prisma/settings.ts";

export function connect(
  env: Settings,
  user?: "cb_runtime" | "cb_migrate" | "cb_auth" | "cb_crm" | "cb_cms",
) {
  const adapter = new PrismaPg({
    connectionString: databaseUrl(env, user),
    max:
      env.APP_ENV === "production" ||
      (env.APP_ENV === "test" && env.CRM_V2 === "enabled")
        ? user === "cb_auth"
          ? 3
          : 2
        : 5,
    connectionTimeoutMillis: 3000,
    idleTimeoutMillis: 30000,
    statement_timeout: 5000,
  });
  return new PrismaClient({
    adapter,
    errorFormat: "minimal",
    log: [],
    transactionOptions: { maxWait: 3000, timeout: 7000 },
  });
}
export type Database = ReturnType<typeof connect>;
const shared = globalThis as typeof globalThis & { cleanburyDb?: Database };
export function database() {
  return (shared.cleanburyDb ??= connect(process.env));
}
export async function shutdown() {
  const db = shared.cleanburyDb;
  delete shared.cleanburyDb;
  await db?.$disconnect();
}
export async function ready(db: Database) {
  try {
    await db.service.findFirst({ select: { code: true } });
    return true;
  } catch {
    return false;
  }
}
