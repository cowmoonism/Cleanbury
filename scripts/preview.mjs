import { createHash } from "node:crypto";
import {
  lstatSync,
  readFileSync,
  writeFileSync,
  mkdirSync,
  readdirSync,
  existsSync,
} from "node:fs";
import assert from "node:assert/strict";

const { files } = JSON.parse(
  readFileSync("docs/foundation-baseline.json", "utf8"),
);
const names = Object.keys(files);
assert.equal(names.length, 36);
assert.equal(names.filter((n) => /^[a-z0-9-]+\.html$/.test(n)).length, 30);
assert.ok(
  files["index.html"] && files["assets/styles.css"] && files["assets/main.js"],
);
const root = "dist";
const paths = () =>
  readdirSync(root, { recursive: true })
    .map((n) => String(n).replaceAll("\\", "/"))
    .sort();
for (const dir of [root, root + "/assets"]) {
  if (!existsSync(dir)) mkdirSync(dir);
  assert.ok(lstatSync(dir).isDirectory());
}
for (const n of paths())
  assert.ok(
    n === "assets" || (names.includes(n) && lstatSync(root + "/" + n).isFile()),
    "Unexpected preview entry",
  );
for (const name of names) {
  assert.ok(lstatSync(name).isFile());
  const raw = readFileSync(name);
  assert.equal(
    createHash("sha256").update(raw).digest("hex"),
    files[name],
    name,
  );
  if (/^assets\/cleanbury(?:-(?:48|180|512)\.png|\.webp)$/.test(name)) {
    writeFileSync(root + "/" + name, raw);
    continue;
  }
  assert.ok(
    /^[a-z0-9-]+\.html$/.test(name) ||
      ["assets/main.js", "assets/styles.css"].includes(name),
  );
  let content = raw.toString("utf8");
  if (name.endsWith(".html")) {
    content = content
      .replace(
        "</head>",
        '<meta name="robots" content="noindex,nofollow,noarchive"><meta name="referrer" content="no-referrer"></head>',
      )
      .replace(
        "<body>",
        '<body><aside class="preview-note">Client preview · Sample requests only</aside>',
      )
      .replace(
        /<form ([^>]*id="quoteform"[^>]*)>/,
        '<p class="preview-warning">Demo only. Do not enter real personal information. Nothing is sent or saved.</p><form $1 method="dialog" autocomplete="off">',
      )
      .replaceAll(
        /autocomplete="(name|tel|email|postal-code)"/g,
        'autocomplete="off"',
      )
      .replaceAll(
        /href="(?:mailto|tel):[^"]+"/g,
        'href="#quote" data-preview-contact=""',
      );
    assert.ok(
      content.includes("preview-note") &&
        content.includes("preview-warning") &&
        content.includes('method="dialog"') &&
        content.includes("noindex"),
    );
    assert.ok(
      !/(?:src|href|action)="(?:https?:|\/\/|mailto:|tel:)|<iframe|<base |sourceMappingURL/i.test(
        content,
      ),
    );
  }
  if (name.endsWith(".css"))
    content +=
      "\n.preview-note{background:#104c3b;color:#fff;font:600 13px/1.5 system-ui;text-align:center;padding:7px 12px}.preview-warning{background:#faf1d5;color:#45370f;padding:12px;border-radius:8px;font-weight:600}";
  if (name.endsWith(".js"))
    content +=
      '\ndocument.querySelectorAll("[data-preview-contact]").forEach(a=>a.addEventListener("click",e=>{e.preventDefault();document.querySelector(".quote").click()}));dialog.addEventListener("close",()=>{form.reset();status.textContent=""});';
  assert.ok(
    !/sourceMappingURL|localStorage|sessionStorage|sendBeacon|XMLHttpRequest|\bfetch\(/i.test(
      content,
    ),
  );
  writeFileSync(root + "/" + name, content);
}
assert.deepEqual(paths(), [...names, "assets"].sort());
console.log("PASS 30 verified public pages and six assets");
