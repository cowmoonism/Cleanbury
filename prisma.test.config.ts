import { defineConfig, env } from "prisma/config";
const url = new URL(env("DATABASE_URL"));
if (
  !["localhost", "127.0.0.1"].includes(url.hostname) ||
  url.pathname !== "/cleanbury_test" ||
  url.search ||
  url.hash ||
  !["postgres:", "postgresql:"].includes(url.protocol)
) {
  throw new Error(
    "Infrastructure probe requires the isolated loopback cleanbury_test database",
  );
}
export default defineConfig({
  schema: "experiments/database/schema.prisma",
  migrations: { path: "experiments/database/migrations" },
  datasource: { url: url.href },
});
