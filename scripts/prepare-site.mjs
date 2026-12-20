import {
  copyFile,
  writeFile,
  lstat,
  mkdir,
  readFile,
  readdir,
  unlink,
} from "node:fs/promises";

import { execFileSync } from "node:child_process";
execFileSync(
  process.platform === "win32" ? "python" : "python3",
  ["scripts/compile_site.py"],
  { stdio: "inherit" },
);
// public is generated only from the reviewed public pages and their assets.
const manifest = JSON.parse(
  await readFile("docs/foundation-baseline.json", "utf8"),
);
const names = Object.keys(manifest.files).filter(
  (name) =>
    /^[a-z0-9-]+\.html$/.test(name) ||
    /^assets\/project-(return-[123]|main-[12]|dryer-[12])-(before|after)-(360|720|960)\.webp$/.test(
      name,
    ) ||
    [
      "assets/coverage.svg",
      "assets/styles.css",
      "assets/main.js",
      "assets/cleanbury.webp",
      "assets/cleanbury-48.png",
      "assets/cleanbury-180.png",
      "assets/cleanbury-512.png",
    ].includes(name),
);
names.push(
  "assets/measurement.html",
  "assets/website.js",
  "assets/website-attribution.js",
  "assets/website.css",
  "assets/house.svg",
  ...["before", "after"].flatMap((side) =>
    [400, 720, 960].map((width) => `assets/hero-${side}-${width}.webp`),
  ),
);
import ts from "typescript";
const modules = ["preferences", "contract", "marketing"];
const allowed = new Set([
  ...names,
  ...modules.map((name) => "assets/" + name + ".js"),
  "assets",
  "assets/zips.json",
  "assets/choice.css",
]);
await mkdir("public/assets", { recursive: true });
// Reject stale output and local files instead of exposing them through Next.
for (const dir of ["", "assets/"]) {
  if (!(await lstat("public/" + dir.replace(/\/$/, ""))).isDirectory()) {
    throw new Error("Expected a regular public directory");
  }
  for (const entry of await readdir("public/" + dir, { withFileTypes: true })) {
    // Retire only byte-identical artifacts from the previous build process.
    if (
      !dir &&
      entry.isFile() &&
      allowed.has(entry.name) &&
      entry.name.endsWith(".html")
    ) {
      const generated = "public/" + entry.name;
      if (!(await readFile(generated)).equals(await readFile(entry.name)))
        throw Error("Review divergent generated page before rebuilding.");
      await unlink(generated);
      continue;
    }
    if (!allowed.has(dir + entry.name) || entry.isSymbolicLink()) {
      throw new Error("Unexpected generated public entry: " + dir + entry.name);
    }
  }
}
for (const name of names) {
  if (name.startsWith("assets/")) await copyFile(name, "public/" + name);
}
await copyFile("src/cms/zips.json", "public/assets/zips.json");
// Keep one render-blocking stylesheet and preserve the flag-off asset exactly.
await writeFile(
  "public/assets/choice.css",
  (await readFile("assets/website.css", "utf8")) +
    "\n" +
    (await readFile("assets/choice.css", "utf8")),
);

for (const name of modules) {
  const source = await readFile("src/analytics/" + name + ".ts", "utf8");
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: {
      target: ts.ScriptTarget.ES2022,
      module: ts.ModuleKind.ESNext,
      rewriteRelativeImportExtensions: true,
    },
  });
  await writeFile("public/assets/" + name + ".js", outputText);
}
