// Render the same compiled layout with an isolated copy of the approved seed.
import { readFileSync } from "node:fs";
import { registerHooks } from "node:module";
import ts from "typescript";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

const hook = registerHooks({
  load(url, context, next) {
    if (
      !url.endsWith("/src/cms/public.tsx") &&
      !url.endsWith("/src/cms/marketing.tsx")
    )
      return next(url, context);
    return {
      shortCircuit: true,
      format: "module",
      source: ts.transpileModule(readFileSync(new URL(url), "utf8"), {
        compilerOptions: {
          jsx: ts.JsxEmit.ReactJSX,
          target: ts.ScriptTarget.ESNext,
          module: ts.ModuleKind.ESNext,
        },
      }).outputText,
    };
  },
});
const { Website } = await import("../src/cms/public.tsx");
hook.deregister();
const read = (slug) =>
  JSON.parse(readFileSync("generated/site/" + slug + ".json", "utf8"));
export function publicLayout(slug) {
  const site = read("initial");
  for (const [code, cents] of Object.entries({
    duct: 22000,
    dryer: 9900,
    chimney: 11900,
    "fresh-home": 27900,
    deodorize: 9900,
    "bird-guard": 7900,
    camera: 9900,
    cap: 14900,
    sanitize: 11900,
  }))
    site["Pricing/" + code] = { cents: String(cents) };
  site["Services/sanitize"].active = "no";
  site["SEO/air-duct-sanitizing"].indexing = "no";
  site["SEO/index"].canonical = "/";
  return (
    "<!DOCTYPE html>" +
    renderToStaticMarkup(
      createElement(Website, {
        layout: read(slug),
        site,
        slug,
        origin: "https://example.org",
        online: true,
        index: true,
        preview: false,
      }),
    )
  );
}
