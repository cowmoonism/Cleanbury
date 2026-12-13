import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
const read = (p) => readFileSync(p, "utf8");
const { version } = JSON.parse(read("package.json"));
const lock = JSON.parse(read("package-lock.json"));
assert.equal(lock.version, version);
assert.equal(lock.packages[""].version, version);
const tag =
  process.argv[2] ||
  (process.env.GITHUB_REF_TYPE === "tag"
    ? process.env.GITHUB_REF_NAME
    : undefined);
if (tag || !version.includes("-")) {
  assert.match(version, /^\d+\.\d+\.\d+$/);
  if (tag) assert.equal(tag, "v" + version);
  const section = read("CHANGELOG.md").split(/^## /m)[1];
  assert.ok(
    section.startsWith("[" + version + "] - "),
    "First changelog section must match release",
  );
  assert.ok(section.trim().split("\n").length > 2);
  process.stdout.write(section.trim() + "\n");
}
