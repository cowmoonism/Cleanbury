import "server-only";
import {
  contactLabel,
  usd,
  receiptState,
  serviceLabel,
  lineDates,
  type DocumentView,
} from "../../crm/finance.ts";
import { company } from "../../crm/items.ts";
import { local } from "../../crm/time.ts";

const esc = (value: string) =>
  value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const easternDay = (at: string) => local(new Date(at)).slice(0, 10);
const pair = (label: string, value: string) =>
  `<div class="pair"><span>${esc(label)}</span><b>${esc(value)}</b></div>`;

const styles = `
@page {size:Letter}
* {box-sizing:border-box}
body {font:10pt/1.4 Arial,sans-serif;color:#19392e;margin:0;overflow-wrap:anywhere;font-variant-numeric:tabular-nums}
header,section,.pair {display:flex;justify-content:space-between;gap:18px}
header {align-items:center;border-bottom:3px solid #86c653;padding-bottom:12px}
img {width:152px;display:block;margin-bottom:8px}
h1 {font-size:23pt;line-height:1;margin:0 0 7px;color:#004929;letter-spacing:-.6px}
h2,small {display:block;font-size:8.5pt;text-transform:uppercase;letter-spacing:.8px;color:#27634c;margin:0 0 4px}
h2 {break-after:avoid;margin-top:10px}
section {margin:12px 0}
section>div {flex:1;min-width:0}
aside {text-align:right;min-width:40%}
aside>b {display:block;font-size:13pt;letter-spacing:.4px}
address {font:9pt/1.4 Arial,sans-serif}
.status {display:inline-block;border:1px solid #226145;padding:4px 9px;border-radius:6px;margin:6px 0;font-weight:700;text-transform:uppercase}
.status.emphasis {border-color:#9b440f;background:#fff4e5;color:#69310d}
.status.void {border:3px double #463443;background:#f6f0f4;color:#463443}
.summary {background:#e5f5eb;border-radius:8px;padding:11px 14px;font-size:12pt;align-items:baseline}
.summary>div:last-child {text-align:right;flex:1.5}
.summary strong {font-size:20pt;line-height:1.1;color:#004929;white-space:nowrap}
table {border-collapse:collapse;width:100%;table-layout:fixed;text-align:right}
th,td {padding:8px;vertical-align:top;border-bottom:1px solid #dce7de}
th {background:#004929;color:white;border-bottom:2px solid #263f37}
td:first-child,th:first-child {text-align:left;width:48%}
td:nth-child(2),th:nth-child(2) {width:12%}
td:not(:first-child),.pair b {white-space:nowrap}
thead {display:table-header-group}
tr,article,section,header,.current,.change {break-inside:avoid}
td div,.copy {white-space:pre-line;font-size:9.5pt;color:#425c54}
.pair {padding:3px 8px;gap:8px}
.pair:last-child {background:#e5f5eb;color:#004929;font-size:11pt;padding:6px 8px;font-weight:700}
article {margin:10px 0 10px auto;width:52%}
.current {border-left:4px solid #226145;padding:8px 12px;background:#f2f7f4}
.current strong {color:#004929;font-size:13pt}
p,.copy {orphans:3;widows:3}
p {margin:7px 0}
`;

// Only public line details, business terms and document numbers belong here.
// The receipt date comes from the original payment row, never from a reprint.
export function documentTemplate(
  d: DocumentView,
  logo: string,
  payment?: string,
) {
  const s = d.snapshot,
    r = d.payments.find((p) => p.id === payment);
  if (payment && !r) throw Error("Missing payment");
  const number = r?.number ?? d.number;
  if (!/^[a-z0-9-]+$/i.test(number)) throw Error();
  const business = s.company ?? company;
  const receipt = r && receiptState(d, r);
  const paid = receipt?.paid ?? d.paid;
  const outstanding = !r && d.state === "VOID" ? 0 : d.total - paid;
  const estimate = d.kind === "ESTIMATE";
  const title = r ? "Payment receipt" : estimate ? "Estimate" : "Invoice";
  const partial = !!receipt && outstanding > 0;
  const adjusted = !!receipt && receipt.net !== r?.amount;
  const status = receipt
    ? adjusted
      ? receipt.status
      : partial
        ? "Partial payment"
        : "Payment received"
    : d.state === "ISSUED"
      ? (d.status === "OVERDUE" ? "Overdue · " : "") +
        (d.paid === d.total ? "Paid" : d.paid ? "Partially paid" : "Unpaid")
      : d.status;
  const dates = r
    ? "Receipt date " + easternDay(r.at) + "<br>Invoice " + esc(d.number)
    : (d.issued
        ? "Invoice date " + esc(d.issued)
        : "Created " + easternDay(d.created)) +
      "<br>" +
      (estimate ? "Valid through " : "Due ") +
      esc(d.due);
  const heading = r
    ? `<section class="summary">
  <div><small>Payment date</small><b>${esc(r.day)}</b></div>
  <div><small>Payment method</small><b>${esc(r.method)}</b></div>
  <div><small>Amount paid (USD)</small><strong>${usd(r.amount)}</strong></div>
  </section>`
    : "";
  const rows = s.lines
    .map(
      (l) => `<tr><td>
    <strong>${esc(l.name)}</strong>
    <div>${esc([l.type && l.type !== "Service" ? l.type : "", lineDates(s, l.code)].filter(Boolean).join(" · "))}</div>
    <div>${esc(l.description)}</div>
    </td><td>${esc(String(l.qty))}</td><td>${usd(l.unit)}</td><td>${usd(l.amount)}</td></tr>`,
    )
    .join("");
  const cost =
    pair("Subtotal", usd(s.subtotal)) +
    (s.discount ? pair("Discount", "−" + usd(s.discount)) : "") +
    (s.fees ? pair("Fees", usd(s.fees)) : "") +
    pair("Tax", s.bps === null ? "Not configured" : usd(s.tax) + " (test)") +
    pair(
      estimate ? "Estimate total (USD)" : "Invoice total (USD)",
      usd(s.total),
    );
  const totals = r
    ? `<section>
    <div><small>Invoice breakdown</small>${cost}</div>
    <div><small>At the time of this payment</small>
    ${pair("Previously paid", usd(paid - r.amount))}
    ${pair("Original payment", usd(r.amount))}
    ${pair("Total paid", usd(paid))}
    ${pair("Balance remaining", usd(outstanding))}
    </div></section>`
    : `<article>${cost}${estimate ? "" : pair("Net payments", usd(paid)) + pair("Amount due (USD)", usd(outstanding))}</article>`;
  const current = receipt
    ? `<div class="current">
    <strong>Current invoice balance ${usd(receipt.balance)} USD</strong> · ${esc(d.status)}
    ${adjusted ? `<br>${esc(receipt.status)} · Refunded ${usd(receipt.refunded)} · Reversed ${usd(receipt.reversed)} · Net payment ${usd(receipt.net)}` : ""}
    </div>${receipt.changes.length ? "<h2>Later payments and adjustments</h2>" + receipt.changes.map((c) => '<div class="change">' + esc(c) + "</div>").join("") : ""}`
    : "";
  const html = `<!doctype html><html lang="en"><meta charset="utf-8"><title>${title} · ${number}</title>
  <style>${styles}</style>
  <header><div><img alt="Cleanbury" src="data:image/webp;base64,${logo}"><b>${esc(business.name)}</b>
    <address>${esc(business.address)}<br>${esc(business.phone)} · ${esc(business.email)}<br>${esc(business.website)}</address></div>
    <aside><small>SAMPLE · No payment requested</small><h1>${title}</h1><b>${number}</b>${dates}<br>
    <span class="status ${d.state === "VOID" ? "void" : partial || adjusted ? "emphasis" : ""}">${esc(status)}${receipt && d.state === "VOID" ? " · Invoice void" : ""}</span></aside></header>
  ${heading}
  <section><div><small>Billing address</small><b>${esc(s.name)}</b><br>${esc(s.billing)}<br>${esc(contactLabel(s.contact))}</div>
    <div><small>Service address</small>${esc(s.address)}<br>
    <b>${esc(serviceLabel(s) || (estimate ? "" : "Service date unavailable"))}</b>
    ${d.source ? "<br>Source " + esc(d.source.number) : ""}</div></section>
  <table><thead><tr><th>Services and items</th><th>Qty</th><th>Unit</th><th>Amount</th></tr></thead><tbody>${rows}</tbody></table>
  ${totals}${current}
  <p>${esc(r ? business.thanks : business.instructions)}</p>
  ${s.feeNote ? "<h2>Additional fees</h2>" + esc(s.feeNote) : ""}<h2>${estimate ? "Service" : "Payment"} terms</h2><div class="copy">${esc(s.terms)}</div>
  ${s.notes ? '<h2>Notes</h2><div class="copy">' + esc(s.notes) + "</div>" : ""}
  </html>`;
  return { html, number };
}
