import { seed } from "./dispatch-fixtures.ts";
import { connect } from "../src/server/database.ts";
import { lock } from "../src/server/staff/runtime.ts";
if (process.env.APP_ENV !== "development") throw Error("Development only");
const db = connect(process.env, "cb_crm");
try {
  const created = await db.$transaction(
    async (tx) => {
      await lock(tx);
      return seed(tx);
    },
    { timeout: 30000 },
  );
  console.log(
    created
      ? "Created three demo profiles and seven example visits."
      : "Demo already present.",
  );
} finally {
  await db.$disconnect();
}
