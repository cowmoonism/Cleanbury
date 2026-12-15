import type { NextApiRequest, NextApiResponse } from "next";
import { readFile } from "node:fs/promises";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import pg from "pg";
import { databaseUrl } from "../../../../prisma/settings.ts";
import manifest from "../../../../docs/foundation-baseline.json";
import { Website, activePage } from "../../../cms/public.tsx";
import { keys, type Site } from "../../../cms/model.ts";

let pool: pg.Pool | undefined;
export default async function page(req: NextApiRequest, res: NextApiResponse) {
  res.setHeader("Cache-Control", "private, no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  const file = req.query.file;
  if (
    (req.method !== "GET" && req.method !== "HEAD") ||
    typeof file !== "string" ||
    !(
      (/^[a-z0-9-]+$/.test(file) &&
        Object.hasOwn(manifest.files, file + ".html")) ||
      file === "sitemap"
    )
  )
    return res.status(404).end();
  const preview = Object.hasOwn(req.query, "preview");
  try {
    const { APP_ENV, AUTH_BASE_URL: origin } = process.env;
    if (!APP_ENV && !origin && !preview && file !== "sitemap") {
      res.setHeader("Content-Type", "text/html; charset=utf-8");
      return res.send(await readFile(file + ".html"));
    }
    res.setHeader("X-Robots-Tag", "noindex, nofollow");
    res.setHeader("Referrer-Policy", "no-referrer");
    res.setHeader(
      "Content-Security-Policy",
      "default-src 'self'; style-src 'self' 'unsafe-inline'; object-src 'none'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'",
    );
    if (
      !origin ||
      !/^http:\/\/127\.0\.0\.1:\d{4,5}$/.test(origin) ||
      !["development", "test"].includes(APP_ENV || "")
    )
      throw Error();
    let site: Site;
    if (preview) {
      if (req.headers.host !== new URL(origin).host || file === "sitemap")
        return res.status(403).end();
      const response = await fetch(origin + "/api/cms", {
        method: "POST",
        headers: {
          origin,
          cookie: req.headers.cookie || "",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          action: "preview",
          item: req.query.preview,
          version: Number(req.query.version),
          base: Number(req.query.base),
        }),
        cache: "no-store",
        redirect: "error",
      });
      if (!response.ok)
        return res
          .status(response.status)
          .send("Preview unavailable. Check your access or refresh the draft.");
      site = (await response.json()).content;
    } else {
      pool ??= new pg.Pool({
        connectionString: databaseUrl(process.env),
        max: 4,
        connectionTimeoutMillis: 2500,
        statement_timeout: 3000,
      });
      site = (
        await pool.query('SELECT content FROM "PublishedSite" WHERE id=1')
      ).rows[0].content;
    }
    if (file === "sitemap") {
      res.setHeader("Content-Type", "application/xml");
      return res.send(
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
          keys(site, "SEO")
            .filter(
              (k) => site[k].indexing === "yes" && activePage(site, k.slice(4)),
            )
            .map(
              (k) =>
                "<url><loc>" + origin + "/" + k.slice(4) + ".html</loc></url>",
            )
            .join("") +
          "</urlset>",
      );
    }
    if (!preview && !activePage(site, file)) return res.status(404).end();
    const layout = JSON.parse(
      await readFile("generated/site/" + file + ".json", "utf8"),
    );
    const html = renderToStaticMarkup(
      createElement(Website, { layout, site, slug: file, origin, preview }),
    );
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    return res.send("<!DOCTYPE html>" + html);
  } catch {
    return res
      .status(503)
      .send("Website temporarily unavailable. Please try again later.");
  }
}
