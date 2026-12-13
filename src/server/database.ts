import "server-only";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../../generated/prisma/client.ts";

type Settings = Record<string, string | undefined>;
export function databaseUrl(
  env: Settings,
  user: "cb_runtime" | "cb_migrate" = "cb_runtime",
) {
  try {
    const stage = env.APP_ENV;
    const url = new URL(
      (user === "cb_runtime" ? env.DATABASE_URL : env.MIGRATION_DATABASE_URL) ??
        "",
    );
    if (
      !stage ||
      !["test", "development", "staging", "production"].includes(stage) ||
      !["postgresql:", "postgres:"].includes(url.protocol) ||
      url.username !== user ||
      url.hash ||
      Object.keys(env).some(
        (k) =>
          /^NEXT_PUBLIC_.*(DATABASE|PASSWORD|SECRET|TOKEN|PRIVATE_KEY)/i.test(
            k,
          ) && env[k],
      )
    )
      throw Error();
    if (stage === "test" || stage === "development") {
      const allowed =
        stage === "test"
          ? ["/cleanbury_domain_test", "/cleanbury_restore_test"]
          : ["/cleanbury_dev"];
      if (
        url.hostname !== "127.0.0.1" ||
        url.port !== "55432" ||
        url.search ||
        !allowed.includes(url.pathname) ||
        (stage === "development" && !url.password)
      )
        throw Error();
    } else if (
      url.pathname !== "/cleanbury_" + stage ||
      !url.password ||
      !url.hostname ||
      url.search !== "?sslmode=verify-full" ||
      user !== "cb_runtime"
    )
      throw Error();
    return url.href;
  } catch {
    throw new Error("Invalid server database configuration");
  }
}

export function connect(env: Settings, user?: "cb_runtime" | "cb_migrate") {
  const adapter = new PrismaPg({
    connectionString: databaseUrl(env, user),
    max: 5,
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
