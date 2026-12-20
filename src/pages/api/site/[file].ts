import {
  preference,
  origin as analyticsOrigin,
} from "../../../analytics/preferences.ts";
import { website } from "../../../cms/site-renderer.ts";
import { eligible, extraRoutes, pathFor } from "../../../cms/website-head.ts";
import { PrivacyText } from "../../../cms/privacy.tsx";
import { TermsText } from "../../../cms/terms.tsx";
import type { NextApiRequest, NextApiResponse } from "next";
import { readFile } from "node:fs/promises";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import pg from "pg";
import { appOrigins, launch, local } from "../../../server/launch.ts";
import { databaseUrl } from "../../../../prisma/settings.ts";
import manifest from "../../../../docs/foundation-baseline.json";
import { Website, activePage } from "../../../cms/public.tsx";
import { keys, type Site } from "../../../cms/model.ts";

let pool: pg.Pool | undefined;
let publishedVersion: number | undefined;
export default async function page(req: NextApiRequest, res: NextApiResponse) {
  res.setHeader("Cache-Control", "private, no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  const v2 = process.env.WEBSITE_V2 === "enabled";
  const file = req.query.file;
  if (
    (req.method !== "GET" && req.method !== "HEAD") ||
    typeof file !== "string" ||
    !(
      (/^[a-z0-9-]+$/.test(file) &&
        Object.hasOwn(manifest.files, file + ".html")) ||
      (v2 && extraRoutes.includes(file)) ||
      file === "sitemap"
    )
  )
    return res.status(404).end();
  const preview = Object.hasOwn(req.query, "preview");
  try {
    const { APP_ENV, AUTH_BASE_URL } = process.env;
    res.setHeader("X-Robots-Tag", "noindex, nofollow");
    if (
      !v2 &&
      !APP_ENV &&
      !process.env.RENDER &&
      !AUTH_BASE_URL &&
      !process.env.WEBSITE_BASE_URL &&
      !process.env.CRM_BASE_URL &&
      !preview &&
      file !== "sitemap"
    ) {
      res.setHeader("Content-Type", "text/html; charset=utf-8");
      return res.send(await readFile(file + ".html"));
    }
    res.setHeader("Referrer-Policy", "no-referrer");
    res.setHeader(
      "Content-Security-Policy",
      "default-src 'self'; style-src 'self' 'unsafe-inline'; object-src 'none'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'",
    );
    const online = !local(process.env);
    const index = online && launch(process.env).index;
    if (online && preview) return res.status(404).end();
    const { website: origin, crm } = appOrigins(process.env);
    if (req.headers.host !== new URL(origin).host) return res.status(403).end();
    let site: Site;
    if (preview) {
      if (file === "sitemap") return res.status(403).end();
      const response = await fetch(crm + "/api/cms", {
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
      if (!pool) {
        pool = new pg.Pool({
          connectionString: databaseUrl(process.env),
          max: online ? 2 : 4,
          connectionTimeoutMillis: 2500,
          statement_timeout: 3000,
        });
        pool.on("error", () =>
          console.error('{"event":"site.connection_error"}'),
        );
      }
      const current = (
        await pool.query(
          'SELECT version, content FROM "PublishedSite" WHERE id=1',
        )
      ).rows[0];
      site = current.content;
      if (
        online &&
        Number.isSafeInteger(current.version) &&
        publishedVersion !== current.version
      ) {
        publishedVersion = current.version;
        console.info(
          JSON.stringify({ event: "site.version", version: publishedVersion }),
        );
      }
    }
    if (online && !v2) {
      site["Services/sanitize"].active = "no";
      for (const fields of Object.values(site))
        for (const k of Object.keys(fields))
          fields[k] = fields[k].replaceAll(
            "Air Duct Sanitizing and Chimney Camera Inspection",
            "Chimney Camera Inspection",
          );
      site["Services/deodorize"]["Conditions and exclusions 2"] =
        "page explains why antimicrobial treatment is currently unavailable.";
      site["SEO/air-duct-sanitizing"].title =
        "Service availability | Cleanbury";
      site["SEO/air-duct-sanitizing"].description =
        "Antimicrobial treatment is not currently available.";
      site["SEO/air-duct-sanitizing"].indexing = "no";
      site["SEO/index"].canonical = "/";
    }
    if (
      index &&
      (file === "sitemap" ||
        (v2 ? eligible(site, file) : site["SEO/" + file]?.indexing === "yes"))
    )
      res.removeHeader("X-Robots-Tag");
    if (file === "sitemap") {
      res.setHeader("Content-Type", "application/xml");
      return res.send(
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
          (v2 ? [...keys(site, "SEO"), "SEO/before-after"] : keys(site, "SEO"))
            .filter(
              (k) =>
                (v2
                  ? eligible(site, k.slice(4))
                  : site[k].indexing === "yes") && activePage(site, k.slice(4)),
            )
            .map(
              (k) =>
                "<url><loc>" +
                origin +
                (v2
                  ? pathFor(k.slice(4))
                  : online && k === "SEO/index"
                    ? "/"
                    : "/" + k.slice(4) + ".html") +
                "</loc></url>",
            )
            .join("") +
          "</urlset>",
      );
    }
    if (
      !preview &&
      !((online || v2) && file === "air-duct-sanitizing") &&
      !activePage(site, file)
    )
      return res.status(404).end();
    if (v2) {
      const policy =
        file === "privacy"
          ? PrivacyText
          : file === "terms"
            ? TermsText
            : undefined;
      const html = website({
        site,
        slug: file,
        index,
        online,
        preview,
        analytics:
          index &&
          online &&
          !preview &&
          origin === analyticsOrigin &&
          process.env.MARKETING_ANALYTICS === "enabled"
            ? { saved: req.cookies[preference] }
            : undefined,
        legal: policy ? renderToStaticMarkup(createElement(policy)) : undefined,
      });
      res.setHeader("Content-Type", "text/html; charset=utf-8");
      return res.send(html);
    }
    const layout = JSON.parse(
      await readFile("generated/site/" + file + ".json", "utf8"),
    );
    const html = renderToStaticMarkup(
      createElement(Website, {
        layout,
        site,
        slug: file,
        origin,
        preview,
        online,
        index,
      }),
    );
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    return res.send("<!DOCTYPE html>" + html);
  } catch {
    return res
      .status(503)
      .send("Website temporarily unavailable. Please try again later.");
  }
}
