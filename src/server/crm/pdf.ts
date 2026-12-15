import "server-only";
import { readFile } from "node:fs/promises";
import { chromium } from "@playwright/test";
import { usd, type DocumentView } from "../../crm/finance.ts";
import { local } from "../../crm/time.ts";

const esc = (v: string) =>
  v
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
let busy = false;
export async function pdf(d: DocumentView, payment?: string) {
  if (busy) throw Error();
  busy = true;
  try {
    const logo = (await readFile("assets/cleanbury.webp")).toString("base64");
    const s = d.snapshot,
      r = d.payments.find((p) => p.id === payment);
    const number = r?.number ?? d.number;
    const estimate = d.kind === "ESTIMATE";
    const title = r ? "Payment receipt" : estimate ? "Estimate" : "Invoice";
    const rows = s.lines
      .map(
        (l) =>
          `<tr><td><strong>${esc(l.name)}</strong><div>${esc(l.description)}</div></td><td>${l.qty}</td><td>${usd(l.unit)}</td><td>${usd(l.amount)}</td></tr>`,
      )
      .join("");
    const pair = (a: string, b: string) =>
      `<div class="pair"><span>${a}</span><b>${b}</b></div>`;
    const html = `<!doctype html><html lang="en"><meta charset="utf-8"><title>${title} · ${number}</title>
 <style>@page{size:Letter}*{box-sizing:border-box}body{font:10pt/1.45 Arial,sans-serif;color:#223b34;margin:0;overflow-wrap:anywhere}header,section,.pair{display:flex;justify-content:space-between;gap:18px}header{align-items:center;border-bottom:3px solid #86c653;padding-bottom:16px}img{width:160px;display:block;margin-bottom:9px}h1{font-size:25pt;line-height:1;margin:0 0 8px;color:#004929;letter-spacing:-1px}h2,small{display:block;font-size:8pt;text-transform:uppercase;letter-spacing:1px;color:#27634c;margin:0 0 5px}section{margin:20px 0}section>div{width:50%}aside{text-align:right}address{font:9pt/1.45 Arial}table{border-collapse:collapse;width:100%;table-layout:fixed;text-align:right}th,td{padding:10px;vertical-align:top;border-bottom:1px solid #dce7de}th{background:#004929;color:white}td:first-child,th:first-child{text-align:left;width:52%}td:nth-child(2),th:nth-child(2){width:9%}tr,article,section,header{break-inside:avoid}td div,.copy{white-space:pre-line;font-size:9pt;color:#425c54}.pair{padding:4px 10px}.pair:last-child{background:#e2f4e9;color:#004929;font-size:12pt;padding:10px}article{margin:16px 0 22px auto;width:48%}h2{break-after:avoid;margin-top:12px}footer{border-top:1px solid #bfd4c6;margin-top:20px;padding-top:10px;color:#456658;font-size:8pt}</style>
 <header><div><img alt="Cleanbury" src="data:image/webp;base64,${logo}"><b>Cleanbury Professional Cleaning Services</b><address>2389 Main St, Suite 100, Glastonbury, CT 06033<br>860-854-3909 · CleanburyCleaning@gmail.com<br>cleanburycleaning.com</address></div>
 <aside><small>Sample · Internal use only</small><h1>${title}</h1><b>${number}</b><br>${r ? "Invoice " + d.number + "<br>Paid on " + r.day : (d.issued ? "Issued " + d.issued : "Created " + local(new Date(d.created)).slice(0, 10)) + "<br>" + (estimate ? "Valid through " : "Due ") + d.due + "<br>" + d.status + " · v" + d.version}</aside></header>
 <section><div><small>Bill to</small><b>${esc(s.name)}</b><br>${esc(s.billing)}<br>${esc(s.contact)}</div><div><small>Service location · ${esc(s.job)}</small>${esc(s.address)}<br>${d.source ? "Source " + d.source.number : ""}</div></section>
 ${r ? `<section><div><small>Payment method</small>${esc(r.method)} · ${esc(r.reference)}</div><div><small>Amount received</small><b>${usd(r.amount)} USD</b></div></section>` : ""}
 <table><thead><tr><th>Service</th><th>Qty</th><th>Unit</th><th>Amount</th></tr></thead><tbody>${rows}</tbody></table>
 <article>${pair("Subtotal", usd(s.subtotal))}${pair("Discount", "−" + usd(s.discount))}${pair("Fees", usd(s.fees))}${pair(s.bps === null ? "Tax · policy pending" : "Tax · test only", usd(s.tax))}${pair("Total USD", usd(s.total))}${estimate ? "" : pair("Net payments", usd(d.paid)) + pair("Current balance", usd(d.state === "VOID" ? 0 : d.total - d.paid))}</article>
 ${s.feeNote ? "<h2>Additional fees</h2>" + esc(s.feeNote) : ""}<h2>${estimate ? "Service" : "Payment"} terms</h2><div class="copy">${esc(s.terms)}</div>
 ${s.notes ? '<h2>Notes</h2><div class="copy">' + esc(s.notes) + "</div>" : ""}
 ${
   r
     ? d.payments
         .filter((a) => a.original === r.id)
         .map(
           (a) =>
             "<p>" + a.kind + " · " + a.day + " · " + usd(a.amount) + "</p>",
         )
         .join("")
     : ""
 }
 </html>`;
    const browser = await chromium.launch({ timeout: 12000 });
    try {
      const page = await browser.newPage({
        javaScriptEnabled: false,
        offline: true,
      });
      await page.route("**/*", (route) => route.abort());
      await page.setContent(html, { timeout: 8000 });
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
      return new Response(new Uint8Array(bytes), {
        headers: {
          "Content-Type": "application/pdf",
          "Cache-Control": "private, no-store",
          "Content-Disposition": "inline; filename=" + number + ".pdf",
          "X-Content-Type-Options": "nosniff",
          "Cross-Origin-Resource-Policy": "same-origin",
        },
      });
    } finally {
      await browser.close();
    }
  } finally {
    busy = false;
  }
}
