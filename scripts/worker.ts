import pg from "pg";
import { setTimeout as delay } from "node:timers/promises";
import { databaseUrl } from "../prisma/settings.ts";
import { processOne, telegram, mock } from "../src/server/delivery.ts";

async function main() {
  const live = process.env.TELEGRAM_NOTIFICATIONS_ENABLED === "true";
  if (
    !["test", "development"].includes(process.env.APP_ENV ?? "") ||
    process.env.INTAKE_DESTINATION !== (live ? "TEST" : "MOCK")
  )
    throw Error();
  const send = live
    ? telegram(process.env)
    : mock(process.env.MOCK_RESULT ?? "success");
  const db = new pg.Pool({
    connectionString: databaseUrl(process.env, "cb_worker"),
    max: 1,
    connectionTimeoutMillis: 3000,
    statement_timeout: 5000,
  });
  db.on("error", () => console.error('{"event":"delivery.connection_error"}'));
  let stop = false,
    beat = 0;
  for (const sig of ["SIGINT", "SIGTERM"])
    process.once(sig, () => {
      stop = true;
    });
  try {
    do {
      try {
        const busy = await processOne(db, live ? "TEST" : "MOCK", send);
        if (Date.now() - beat > 30000) {
          console.info(
            JSON.stringify({
              event: "delivery.ready",
              mode: live ? "TEST" : "MOCK",
              at: new Date(),
            }),
          );
          beat = Date.now();
        }
        if (process.argv.includes("--once")) break;
        await delay(busy ? 1100 : 2000);
      } catch {
        console.error('{"event":"delivery.unavailable"}');
        if (process.argv.includes("--once")) throw Error();
        await delay(5000);
      }
    } while (!stop);
  } finally {
    await db.end();
  }
}
main().catch(() => {
  console.error('{"event":"delivery.stopped"}');
  process.exitCode = 1;
});
