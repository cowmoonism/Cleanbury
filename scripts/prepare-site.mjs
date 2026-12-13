import { copyFile, lstat, mkdir, readFile, readdir } from "node:fs/promises";

// public is generated only from the reviewed public pages and their assets.
const manifest = JSON.parse(
  await readFile("docs/foundation-baseline.json", "utf8"),
);
const names = Object.keys(manifest.files).filter(
  (name) =>
    /^[a-z0-9-]+\.html$/.test(name) ||
    [
      "assets/styles.css",
      "assets/main.js",
      "assets/cleanbury.webp",
      "assets/cleanbury-48.png",
      "assets/cleanbury-180.png",
      "assets/cleanbury-512.png",
    ].includes(name),
);
const allowed = new Set([...names, "assets"]);
await mkdir("public/assets", { recursive: true });
// Reject stale output and local files instead of exposing them through Next.
for (const dir of ["", "assets/"]) {
  if (!(await lstat("public/" + dir.replace(/\/$/, ""))).isDirectory()) {
    throw new Error("Expected a regular public directory");
  }
  for (const entry of await readdir("public/" + dir, { withFileTypes: true })) {
    if (!allowed.has(dir + entry.name) || entry.isSymbolicLink()) {
      throw new Error("Unexpected generated public entry: " + dir + entry.name);
    }
  }
}
for (const name of names) {
  await copyFile(name, "public/" + name);
}
