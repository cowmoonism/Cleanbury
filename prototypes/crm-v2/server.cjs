const fs = require("node:fs"),
  path = require("node:path"),
  http = require("node:http");
process.chdir(__dirname);
function build() {
  if (fs.existsSync("app.js")) return fs.readFileSync("app.js");
  const ts = require("typescript");
  const files = {
    scheduler: "scheduler/cjs/scheduler.production.js",
    react: "react/cjs/react.production.js",
    "react-dom": "react-dom/cjs/react-dom.production.js",
    "react-dom/client": "react-dom/cjs/react-dom-client.production.js",
  };
  const parts = Object.entries(files).map(([k, v]) => {
    const [pkg, ...rest] = v.split("/");
    const root = path.dirname(require.resolve(pkg));
    return (
      JSON.stringify(k) +
      ":function(require,exports){" +
      fs.readFileSync(path.join(root, ...rest), "utf8") +
      "\n}"
    );
  });
  const output = ts.transpileModule(
    [
      "model.tsx",
      "fixtures.tsx",
      "state.tsx",
      "app.tsx",
      "dashboard.tsx",
      "leads.tsx",
      "booking.tsx",
      "calendar.tsx",
      "jobs.tsx",
      "customers.tsx",
      "finance.tsx",
      "reports.tsx",
      "dialogs.tsx",
    ]
      .map((f) => fs.readFileSync(f, "utf8"))
      .join("\n"),
    {
      fileName: "app.tsx",
      reportDiagnostics: true,
      compilerOptions: {
        target: ts.ScriptTarget.ES2021,
        jsx: ts.JsxEmit.React,
        module: ts.ModuleKind.CommonJS,
      },
    },
  );
  if (output.diagnostics.length)
    throw Error(
      output.diagnostics
        .map((d) => d.messageText + " at " + d.start)
        .join("\n"),
    );
  return (
    "(()=>{const mods={" +
    parts.join(",") +
    "},cache={},exports={};function require(k){if(!cache[k])mods[k](require,cache[k]={});return cache[k]}\n" +
    output.outputText +
    "\n})();"
  );
}
const js = build();
if (process.argv[2] === "--export") {
  const to = process.argv[3];
  fs.mkdirSync(to, { recursive: true });
  for (const f of [
    "index.html",
    "app.css",
    "cleanbury.webp",
    "server.cjs",
    "Start-Cleanbury-CRM-Prototype.cmd",
  ])
    fs.copyFileSync(f, path.join(to, f));
  fs.writeFileSync(path.join(to, "app.js"), js);
  fs.writeFileSync(
    path.join(to, "LICENSES.txt"),
    ["react", "react-dom", "scheduler"]
      .map(
        (pkg) =>
          pkg +
          "\n" +
          fs.readFileSync(
            path.join(path.dirname(require.resolve(pkg)), "LICENSE"),
            "utf8",
          ),
      )
      .join("\n"),
  );
} else {
  const port = 17863,
    host = "127.0.0.1:" + port;
  const types = {
    "index.html": "text/html",
    "app.js": "text/javascript",
    "app.css": "text/css",
    "cleanbury.webp": "image/webp",
  };
  http
    .createServer((req, res) => {
      const f = req.url === "/" ? "index.html" : req.url.slice(1);
      if (
        req.headers.host !== host ||
        !Object.hasOwn(types, f) ||
        req.method !== "GET"
      ) {
        res.writeHead(404).end();
        return;
      }
      res.writeHead(200, {
        "Content-Type": types[f],
        "Cache-Control": "no-store",
        "Content-Security-Policy":
          "default-src 'self'; connect-src 'none'; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; form-action 'none'; base-uri 'none'",
      });
      res.end(f === "app.js" ? js : fs.readFileSync(f));
    })
    .listen(port, "127.0.0.1", () => {
      const url = "http://" + host + "/";
      console.log("Cleanbury CRM demo", url);
      if (process.argv.includes("--open"))
        require("node:child_process").spawn("explorer.exe", [url], {
          windowsHide: true,
        });
    });
}
