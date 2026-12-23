// Offline editorial scan. Do not classify a matching price as duplicated prose.
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { list } from "./site.mjs";
const baseline = JSON.parse(
  readFileSync(
    new URL("./WEBSITE_COMMERCIAL_BASELINE.json", import.meta.url),
    "utf8",
  ),
).services;
function fragments(row) {
  return [
    "summary",
    "description",
    "included",
    "excluded",
    "conditions",
    "compare",
    "next",
  ]
    .map((k) => [k, row[k]])
    .concat(
      row.faq.flatMap(([q, a], i) => [
        ["Q" + i, q],
        ["A" + i, a],
      ]),
    );
}
const words = (s) => s.toLowerCase().match(/[a-z0-9’]+/g) || [];
const counts = (arr) =>
  arr.reduce((map, k) => map.set(k, 1 + (map.get(k) || 0)), new Map());
function analyze(rows) {
  const pieces = rows.flatMap((row) =>
    fragments(row)
      .filter(([, s]) => s)
      .map(([k, s]) => [row.id + "." + k, s]),
  );
  const content = pieces.map(([, s]) => s);
  const sentences = content.flatMap((s) => s.split(/(?<=[.?])\s+(?=[A-Z])/));
  const starts = counts(sentences.map((s) => words(s).slice(0, 3).join(" ")));
  const phrases = [
    "ask",
    "confirm",
    "discuss",
    "explore",
    "address",
    "plan",
    "focus on",
    "depending on",
    "may require",
    "tell us",
  ];
  const tokens = pieces.map(([k, s]) => [k, new Set(words(s))]);
  const overlaps = [];
  for (const [i, [left, a]] of tokens.entries()) {
    if (a.size < 7) continue;
    for (const [right, b] of tokens.slice(i + 1)) {
      if (b.size < 7) continue;
      const score =
        [...a].filter((w) => b.has(w)).length / new Set([...a, ...b]).size;
      if (score >= 0.5) overlaps.push([left, right, score.toFixed(2)]);
    }
  }
  const repeated = (m) =>
    [...m].filter(([, n]) => n > 1).sort((a, b) => b[1] - a[1]);
  return {
    fragments: pieces.length,
    exact: repeated(counts(content)),
    faqDuplicates: repeated(
      counts(rows.flatMap((s) => s.faq.map(([q]) => q.toLowerCase()))),
    ),
    near: overlaps,
    openings: repeated(starts),
    imperatives: rows.filter((s) => /^(Ask|Confirm)\b/.test(s.included)).length,
    phrases: Object.fromEntries(
      phrases.map((q) => [
        q,
        (content.join("\n").match(new RegExp("\\b" + q + "\\b", "gi")) || [])
          .length,
      ]),
    ),
  };
}
const after = analyze(list);
console.log(JSON.stringify({ before: analyze(baseline), after }, null, 2));
assert.equal(after.exact.length, 0);
assert.equal(after.faqDuplicates.length, 0);
assert.equal(after.imperatives, 0);
