import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { setTimeout as delay } from "node:timers/promises";

test(
  "built server serves the original pages, assets and preview script",
  { timeout: 60000 },
  async () => {
    const port = 17841;
    const url = "http://127.0.0.1:" + port;
    const server = spawn(
      process.execPath,
      [
        "node_modules/next/dist/bin/next",
        "start",
        "--hostname",
        "127.0.0.1",
        "--port",
        String(port),
      ],
      { stdio: "inherit" },
    );
    const closed = once(server, "close");
    try {
      let ready = false;
      for (let i = 0; i < 100 && server.exitCode === null; i++) {
        try {
          const response = await fetch(url + "/api/health");
          ready = response.ok && (await response.json()).status === "ok";
        } catch {
          /* Server is still starting. */
        }
        if (ready) break;
        await delay(100);
      }
      assert.ok(ready && server.exitCode === null, "test server started");
      const pages = (await readdir(".")).filter((name) =>
        name.endsWith(".html"),
      );
      for (const name of [
        "",
        ...pages,
        "assets/main.js",
        "assets/styles.css",
      ]) {
        const response = await fetch(url + "/" + name, { redirect: "manual" });
        assert.equal(response.status, 200, name);
        assert.deepEqual(
          Buffer.from(await response.arrayBuffer()),
          await readFile(name || "index.html"),
          name,
        );
      }
      for (const name of [
        "README.md",
        ".env",
        "docs/BUSINESS.md",
        "experiments/auth/fixture.mjs",
        "api/auth/sign-in/email",
        "api/v1/leads",
        "api/crm",
        "prisma/schema.prisma",
        "src/server/database.ts",
        "missing.html",
      ]) {
        assert.equal((await fetch(url + "/" + name)).status, 404, name);
      }
    } finally {
      server.kill();
      await closed;
    }
  },
);
