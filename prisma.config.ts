import { defineConfig } from "prisma/config";
import { databaseUrl } from "./prisma/settings.ts";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { path: "prisma/migrations" },
  datasource: {
    url: process.env.MIGRATION_DATABASE_URL
      ? databaseUrl(process.env, "cb_migrate")
      : undefined,
  },
});
