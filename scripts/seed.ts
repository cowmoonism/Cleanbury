import { initializeWebsite } from "./website.ts";
import { connect } from "../src/server/database.ts";
import { initializeCatalog } from "../src/server/catalog.ts";
if (process.env.APP_ENV !== "development")
  throw Error("Development catalog only");
const db = connect(process.env, "cb_migrate");
try {
  await initializeCatalog(db);
  await initializeWebsite(db);
  console.log("Catalog initialized");
} catch {
  console.error("Catalog initialization failed");
  process.exitCode = 1;
} finally {
  await db.$disconnect();
}
