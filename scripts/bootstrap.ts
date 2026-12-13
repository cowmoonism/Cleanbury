import { bootstrap } from "../src/server/staff/invitations.ts";
import { staff } from "../src/server/staff/runtime.ts";
try {
  const { db } = staff();
  try {
    await bootstrap(process.env.OWNER_TEST_MAILBOX ?? "");
    console.log("Owner invitation delivered to the local test mailbox");
  } finally {
    await db.$disconnect();
  }
} catch {
  console.error("Owner bootstrap denied or unavailable");
  process.exitCode = 1;
}
