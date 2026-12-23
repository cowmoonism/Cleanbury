import "server-only";
import { readFile } from "node:fs/promises";
import { chromium } from "@playwright/test";
import { pdfFilename, type DocumentView } from "../../crm/finance.ts";
import { documentTemplate } from "./pdf-template.ts";

let busy = false;
let engine: Awaited<ReturnType<typeof chromium.launch>> | undefined;
let idle: NodeJS.Timeout | undefined;
let brand: string | undefined;
export async function pdf(
  d: DocumentView,
  payment?: string,
  preparationMs = 0,
) {
  if (busy)
    return Response.json(
      { error: "Another document is printing. Retry in a moment." },
      {
        status: 429,
        headers: { "Retry-After": "3", "Cache-Control": "private, no-store" },
      },
    );
  busy = true;
  clearTimeout(idle);
  const start = Date.now();
  try {
    const logo = (brand ??= (await readFile("assets/cleanbury.webp")).toString(
      "base64",
    ));
    const logoMs = Date.now() - start;
    const { html, number } = documentTemplate(d, logo, payment);
    const ready = Date.now();
    const cold = !engine?.isConnected();
    if (!engine?.isConnected())
      engine = await chromium.launch({ timeout: 18000 });
    const launched = Date.now();
    const context = await engine.newContext({
      javaScriptEnabled: false,
      offline: true,
    });
    try {
      const page = await context.newPage();
      await page.route("**/*", (route) => route.abort());
      await page.setContent(html, { timeout: 8000 });
      await page.evaluate(async () => {
        await document.fonts.ready;
        await Promise.all(Array.from(document.images, (img) => img.decode()));
      });
      const loaded = Date.now();
      const bytes = await page.pdf({
        format: "Letter",
        margin: {
          top: "0.52in",
          bottom: "0.7in",
          left: "0.57in",
          right: "0.57in",
        },
        printBackground: true,
        displayHeaderFooter: true,
        headerTemplate: "<span></span>",
        footerTemplate: `<div style="width:100%;text-align:center;font:9px Arial;color:#305849">Synthetic only · No payment requested or processed · Tax policy pending<br>CLEANBURY &nbsp; / &nbsp; ${number} &nbsp; · &nbsp; SAMPLE &nbsp; · &nbsp; <span class="pageNumber"></span> / <span class="totalPages"></span></div>`,
      });
      if (process.env.APP_ENV === "test" && process.env.RC2_METRICS === "yes") {
        const end = Date.now();
        console.info(
          "rc2-render",
          JSON.stringify({
            start,
            end,
            cold,
            preparationMs,
            logoMs,
            templateMs: ready - start,
            engineMs: launched - ready,
            contentMs: loaded - launched,
            printMs: end - loaded,
          }),
        );
      }
      return new Response(new Uint8Array(bytes), {
        headers: {
          "Content-Type": "application/pdf",
          "Cache-Control": "private, no-store",
          "Content-Disposition": "inline; filename=" + pdfFilename(number),
          "X-Content-Type-Options": "nosniff",
          "Cross-Origin-Resource-Policy": "same-origin",
        },
      });
    } finally {
      await context.close().catch(async () => {
        await engine?.close().catch(() => {});
        engine = undefined;
      });
    }
  } catch {
    return Response.json(
      { error: "PDF generation failed." },
      { status: 500, headers: { "Cache-Control": "private, no-store" } },
    );
  } finally {
    idle = setTimeout(() => {
      const expired = engine;
      engine = undefined;
      void expired?.close().catch(() => {});
    }, 120000);
    idle.unref();
    busy = false;
  }
}
