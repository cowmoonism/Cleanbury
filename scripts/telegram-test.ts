import { randomUUID } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { setTimeout as delay } from "node:timers/promises";
import pg from "pg";
import { databaseUrl } from "../prisma/settings.ts";
import { connect } from "../src/server/database.ts";
import { acceptLead } from "../src/server/lead.ts";
import { processOne, telegram } from "../src/server/delivery.ts";
import { demoOrigin } from "../src/server/origins.ts";
import { verifyChannel, ChannelError } from "../src/server/telegram-channel.ts";

async function main() {
  const action = process.argv[2];
  if (
    !["Check", "SendTest"].includes(action) ||
    process.env.CI ||
    process.env.GITHUB_ACTIONS ||
    process.env.NODE_DEBUG
  )
    throw Error();
  const chat = await verifyChannel(process.env);
  console.log(
    "PASS verified bot identity, matching private destination and posting rights",
  );
  if (action === "Check") return;
  const send = telegram({
    ...process.env,
    TELEGRAM_LEADS_CHAT_ID: chat,
    CRM_BASE_URL: demoOrigin,
    AUTH_BASE_URL: demoOrigin,
    WEBSITE_BASE_URL: demoOrigin,
  });
  const { WORKER_DATABASE_URL, DATABASE_URL } = JSON.parse(
    readFileSync(".local/delivery-dev.json", "utf8"),
  );
  const app = connect({ APP_ENV: "development", DATABASE_URL });
  const db = new pg.Pool({
    connectionString: databaseUrl(
      { APP_ENV: "development", WORKER_DATABASE_URL },
      "cb_worker",
    ),
    max: 1,
    connectionTimeoutMillis: 3000,
    statement_timeout: 5000,
  });
  db.on("error", () => console.error("Worker connection unavailable"));
  try {
    const key = randomUUID();
    // A second invocation must never create another operation, even after a lost acknowledgement.
    writeFileSync(".local/telegram-test.operation", key, {
      mode: 0o600,
      flag: "wx",
    });
    const accepted = await acceptLead(
      app,
      {
        firstName: "Synthetic",
        email: "telegram-test@example.invalid",
        city: "Glastonbury",
        state: "CT",
        requestedCode: "duct",
      },
      {
        requestKey: key,
        source: "website",
        consent: { version: "synthetic-test-v1", at: new Date() },
        web: { page: "telegram-test.html", destination: "TEST" },
      },
    );
    if (accepted.status !== "accepted") throw Error();
    for (let n = 0; n < 5; n++) {
      const outcome: { state?: string; seconds?: number; receipt?: string } =
        {};
      const claimed = await processOne(
        db,
        "TEST",
        async (job) => {
          if (
            job.ref !== accepted.reference ||
            job.city !== "Glastonbury" ||
            job.region !== "CT" ||
            job.service !== "Air Duct Cleaning" ||
            job.status !== "NEW"
          )
            return { code: "DENIED" };
          return send(job);
        },
        key,
        (state, result, seconds) =>
          Object.assign(outcome, { state, seconds, receipt: result.receipt }),
      );
      if (!claimed)
        throw new ChannelError(
          "No eligible operation. Inspect cooldown and lease before retrying.",
        );
      if (outcome.state === "DELIVERED" && outcome.receipt) {
        console.log(
          "PASS Telegram accepted one synthetic notification. Message ID " +
            outcome.receipt +
            " · " +
            accepted.reference,
        );
        return;
      }
      if (
        outcome.state !== "RETRY_DUE" ||
        !outcome.seconds ||
        outcome.seconds > 120
      )
        throw new ChannelError(
          "Delivery stopped. Check the recorded attempt before any new operation.",
        );
      await delay(outcome.seconds * 1000 + 250);
    }
    throw Error();
  } finally {
    await Promise.all([app.$disconnect(), db.end()]);
  }
}
main().catch((e) => {
  console.error(
    e instanceof ChannelError
      ? e.message
      : "Test stopped. Inspect profile, local database and operation guard.",
  );
  process.exitCode = 1;
});
