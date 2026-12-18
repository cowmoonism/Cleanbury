import { gzipSync } from "node:zlib";
// Loopback only. Only reviewed public files and in-memory pages are reachable.
import { createServer } from "node:http";
import { readFileSync as read } from "node:fs";
import { execFile } from "node:child_process";
import { fileURLToPath } from "node:url";
import { render, routes, compare } from "./site.mjs";
const local = (name) => fileURLToPath(new URL(name, import.meta.url));
const port = 4177;
const host = "127.0.0.1";
const root = host + ":" + port;
const types = {
  webp: "image/webp",
  css: "text/css",
  js: "text/javascript",
  svg: "image/svg+xml",
  json: "application/json",
  png: "image/png",
};
const server = createServer((req, res) => {
  res.setHeader(
    "Content-Security-Policy",
    "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; connect-src 'self'; frame-src 'self'; frame-ancestors 'self'; form-action 'none'; base-uri 'none'; object-src 'none'",
  );
  res.setHeader("X-Robots-Tag", "noindex, nofollow, noarchive");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "no-referrer");
  function stop(code) {
    res.writeHead(code);
    res.end();
  }
  if (req.headers.host !== root) return stop(403);
  if (!["GET", "HEAD"].includes(req.method)) return stop(405);
  try {
    const url = new URL(req.url, "http://" + root),
      p = url.pathname;
    let body,
      type = "text/html";
    if (p === "/compare") body = compare();
    else if (Object.hasOwn(routes, p))
      body = render(p, url.searchParams.get("direction") === "B");
    else {
      let file;
      if (
        /^\/(style\.css|ui\.js|review\.js|house\.svg|hero\/(?:before|after)-(?:400|720|960)\.webp|(?:current|r1)\/[a-z0-9-]+\.webp)$/.test(
          p,
        )
      )
        file = p.slice(1);
      else if (
        /^\/assets\/(cleanbury\.webp|cleanbury-48\.png|coverage\.svg|project-(return-[123]|dryer-[12]|main-[12])-(before|after)-(360|720|960)\.webp)$/.test(
          p,
        )
      )
        file = "../.." + p;
      else if (p === "/zips.json") file = "../../src/cms/zips.json";
      else return stop(404);
      body = read(local(file));
      type = types[file.split(".").pop()];
    }
    if (
      /^(text|application)/.test(type) &&
      /\bgzip\b/.test(req.headers["accept-encoding"] || "")
    ) {
      body = gzipSync(body);
      res.setHeader("Content-Encoding", "gzip");
    }
    res.setHeader("Vary", "Accept-Encoding");
    res.writeHead(200, {
      "Content-Type": type + "; charset=utf-8",
      "Cache-Control": "no-store",
    });
    res.end(body);
  } catch (e) {
    stop(e.code === "ENOENT" ? 404 : 500);
  }
});
server.on("error", () => {
  console.error("Local port 4177 unavailable. Close an earlier session first.");
  process.exitCode = 1;
});
server.listen(port, host, () => {
  const address = "http://" + root + "/";
  console.log(
    "Website 2.0",
    address,
    "\nCompare",
    address + "compare",
    "\nCtrl+C to stop.",
  );
  if (process.platform === "win32" && process.argv.includes("--open"))
    execFile("explorer.exe", [address]);
});
