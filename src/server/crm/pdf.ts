import "server-only";
import { readFile } from "node:fs/promises";
import { chromium } from "@playwright/test";
import {
  pdfFilename,
  usd,
  receiptState,
  serviceLabel,
  lineDates,
  type DocumentView,
} from "../../crm/finance.ts";
import { company } from "../../crm/items.ts";
import { local } from "../../crm/time.ts";

const esc = (v: string) =>
  v
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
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
    const s = d.snapshot,
      r = d.payments.find((p) => p.id === payment);
    const number = r?.number ?? d.number;
    const business = s.company ?? company;
    const receipt = r && receiptState(d, r);
    const paid = receipt?.paid ?? d.paid;
    const outstanding = !r && d.state === "VOID" ? 0 : d.total - paid;
    const label = receipt
      ? receipt.status
      : d.state === "DRAFT"
        ? "DRAFT"
        : d.state === "ISSUED"
          ? [
              d.status === "OVERDUE" ? "Overdue" : "Issued",
              d.paid === d.total
                ? "Paid"
                : d.paid
                  ? "Partially paid"
                  : "Unpaid",
            ].join(" · ")
          : d.status;
    if (!/^[a-z0-9-]+$/i.test(number)) throw Error();
    const estimate = d.kind === "ESTIMATE";
    const title = r ? "Payment receipt" : estimate ? "Estimate" : "Invoice";
    const rows = s.lines
      .map(
        (l) =>
          `<tr><td><strong>${esc(l.name)}</strong><div>${esc(lineDates(s, l.code))}</div><div>${esc(l.description)}</div></td><td>${esc(String(l.qty))}</td><td>${usd(l.unit)}</td><td>${usd(l.amount)}</td></tr>`,
      )
      .join("");
    const pair = (a: string, b: string) =>
      `<div class="pair"><span>${a}</span><b>${b}</b></div>`;
    const html = `<!doctype html><html lang="en"><meta charset="utf-8"><title>${title} · ${number}</title>
 <style>@page{size:Letter}*{box-sizing:border-box}body{font:10pt/1.45 Arial,sans-serif;color:#223b34;margin:0;overflow-wrap:anywhere}header,section,.pair{display:flex;justify-content:space-between;gap:18px}header{align-items:center;border-bottom:3px solid #86c653;padding-bottom:16px}img{width:160px;display:block;margin-bottom:9px}h1{font-size:25pt;line-height:1;margin:0 0 8px;color:#004929;letter-spacing:-1px}h2,small{display:block;font-size:8pt;text-transform:uppercase;letter-spacing:1px;color:#27634c;margin:0 0 5px}section{margin:12px 0}section>div{width:50%}aside{text-align:right}address{font:9pt/1.45 Arial}table{border-collapse:collapse;width:100%;table-layout:fixed;text-align:right}th,td{padding:8px;vertical-align:top;border-bottom:1px solid #dce7de}th{background:#004929;color:white}td:first-child,th:first-child{text-align:left;width:48%}td:nth-child(2),th:nth-child(2){width:9%}tr,article,section,header{break-inside:avoid}td div,.copy{white-space:pre-line;font-size:9pt;color:#425c54}.pair{padding:4px 10px}.pair:last-child{background:#e2f4e9;color:#004929;font-size:12pt;padding:10px}article{margin:12px 0 15px auto;width:51%}.current{break-inside:avoid;border-left:3px solid #226145;padding:4px 10px;background:#f2f7f4}tr:last-child{break-after:avoid}p,.copy{orphans:3;widows:3}th{border-bottom:2px solid #263f37}td:not(:first-child),.pair b{white-space:nowrap;font-variant-numeric:tabular-nums}h2{break-after:avoid;margin-top:12px}thead{display:table-header-group}.status[data-adjusted="true"]{border:2px solid #9b440f;background:#fff4e5;color:#69310d}.status[data-void="true"]{border:3px double #463443;background:#f6f0f4;color:#463443}.status{display:inline-block;border:1px solid #226145;padding:4px 9px;border-radius:6px;margin:6px 0;font-weight:700;text-transform:uppercase}aside{min-width:32%}td:not(:first-child){font-variant-numeric:tabular-nums}footer{border-top:1px solid #bfd4c6;margin-top:20px;padding-top:10px;color:#456658;font-size:8pt}article{margin:8px 0}.pair{padding-block:2px}.receipt .pair:last-child{background:#f2f4f3;font-size:10pt;padding:4px 10px}.current strong:last-child{color:#004929;font-size:12pt}.current{margin-top:6px}p{margin:7px 0}</style>
 <header><div><img alt="Cleanbury" src="data:image/webp;base64,${logo}"><b>${esc(business.name)}</b><address>${esc(business.address)}<br>${esc(business.phone)} · ${esc(business.email)}<br>${esc(business.website)}</address></div>
 <aside><small>SAMPLE · No payment requested</small><h1>${title}</h1><b>${number}</b><br>${r ? "Invoice " + d.number + "<br>Paid on " + r.day : (d.issued ? "Issued " + d.issued : "Created " + local(new Date(d.created)).slice(0, 10)) + "<br>" + (estimate ? "Valid through " : "Due ") + d.due}<br><span class="status" data-adjusted="${!!receipt && receipt.net !== r?.amount}" data-void="${d.state === "VOID"}">${esc(label)}${receipt && d.state === "VOID" ? " · Invoice VOID" : ""}</span></aside></header>
 <section><div><small>Billing address</small><b>${esc(s.name)}</b><br>${esc(s.billing)}<br>${esc(s.contact)}</div><div><small>Service address${s.job ? " · " + esc(s.job) : ""}</small>${esc(s.address)}<br>${serviceLabel(s) ? esc(serviceLabel(s)) + "<br>" : ""}${d.source ? "Source " + d.source.number : ""}</div></section>
 ${r ? `<section><div><small>Payment method</small>${esc(r.method)}</div><div><small>Payment at time of receipt</small><b>${usd(r.amount)} USD</b></div></section>` : ""}
 <table><thead><tr><th>Service</th><th>Qty</th><th>Unit</th><th>Amount</th></tr></thead><tbody>${rows}</tbody></table>
 <article class="${receipt ? "receipt" : "totals"}">${pair("Subtotal", usd(s.subtotal))}${pair("Discount", (s.discount ? "−" : "") + usd(s.discount))}${pair("Fees", usd(s.fees))}${pair("Tax", s.bps === null ? "Not configured" : usd(s.tax) + " (test)")}${pair(r ? "Invoice total (USD)" : "Total USD", usd(s.total))}${estimate ? "" : r ? pair("Previously paid", usd(paid - r.amount)) + pair("Original payment", usd(r.amount)) + pair("Paid at receipt", usd(paid)) + pair("Balance at receipt", usd(outstanding)) : pair("Net payments", usd(paid)) + pair("Balance due", usd(outstanding))}</article>
 ${receipt ? `<div class="current"><strong>Current payment status · ${receipt.status}</strong><br>Refunded ${usd(receipt.refunded)} · Reversed ${usd(receipt.reversed)} · Net payment ${usd(receipt.net)}<br>Current invoice · ${esc(d.status)} · Outstanding balance <strong>${usd(receipt.balance)} USD</strong></div>${receipt.changes.length ? "<h2>Subsequent adjustments and payments on this invoice</h2>" + receipt.changes.map((c) => "<div>" + esc(c) + "</div>").join("") : ""}` : ""}
 ${r ? "<p>" + esc(business.thanks) + "</p>" : "<p>" + esc(business.instructions) + "</p>"}
 ${s.feeNote ? "<h2>Additional fees</h2>" + esc(s.feeNote) : ""}<h2>${estimate ? "Service" : "Payment"} terms</h2><div class="copy">${esc(s.terms)}</div>
 ${s.notes ? '<h2>Notes</h2><div class="copy">' + esc(s.notes) + "</div>" : ""}
 </html>`;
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
