# CRM 2.0 Revision 2 · acceptance findings

Baseline 75ef6a5. Replay means compare.cjs or the paired.cjs acceptance package capture on the prior build. Inspection means the baseline handler or projection establishes the defect without a second black-box replay. The regression column names checks in revision.cjs unless another file is shown. Only synthetic browser data is in scope.

| ID | Baseline evidence and cause | Correction and result to verify | Regression and boundary |
| --- | --- | --- | --- |
| CRM-01 | Replay. Per-day search allowed two simultaneous visits on distinct days. | One start guard across four surfaces checks all dates, worker, state, Eastern day, address and collision. Open the active job or reschedule. | Start on Home, My Day, Calendar and Job, future with or without an active job, completed/cancelled and overlap. Server lock still needed. |
| CRM-02 | Replay. Customer match reset site to blank CT. | Link identity independently, keep Boston details or explicitly replace, invalidate confirmation and validate property association. | 42 Other Way, unit, MA ZIP, footage, HVAC, notes and scope after reload. Physical verification is manual. |
| CRM-03 | Replay. Declined was an ordinary successful contact with one reminder left. | Require reason and final versus partial refusal. Final loss cancels pending callbacks with history. Partial refusal keeps lead open. | Both branches, reopen, quote decline. No automated outreach. |
| CRM-04 | Inspection. Day and hours alone allowed a free 9 AM at 5 PM. | Use one Eastern instant guard for availability, alternatives, create and reschedule. | Fixed 5 PM, empty date, past time, DST Sundays. checks.cjs covers missing and repeated hours. No backdating. |
| CRM-05 | Inspection. Lead showed original codes after job edits. | Separate request, current scope and approved result. Project current job on linked views. Keep previous estimate. | Dryer to chimney, amount and linked views, unchanged original and prior estimate. Price edits need future policy. |
| CRM-06 | Replay. Booking always set Booked even with no visit. | Awaiting scheduling until first confirmed visit. Home lists open work. | Verify no visit then schedule and reload. No notifications. |
| CRM-07 | Replay and inspection. Cancel changed job alone. Reports used job pointer for conversion. | Preserve cancellations, rebook, detach for qualification or lose. Separate cohort and activity counts. | Cancel and reschedule visits and jobs, history, dashboard and conversion counters in checks.cjs. No point-in-time ledger. |
| CRM-08 | Inspection. $304 total was correct but extra lines were missing. | Snapshot quantity, rate, approved additions, subtotal, discount, total, net cash and balance. | test.cjs flows A/F/G checks $279 + $25 and frozen lines. No configured tax. |
| CRM-09 | Inspection. Issued is valid after payment. Missing independent status and unconditional refund debt were defects. | Draft, Issued and Voided separate from settlement. A credit reduces obligation, a reversal reopens debt. | Draft to void, partial/full credit, flows G partial/full receipts and reversal. Demo policy only. |
| CRM-10 | Inspection. New entries renumbered earlier receipt positions. | Persist identifiers on events. Refund points to original positive payment and is capped by its remaining value. | Compare IDs after inserts, credits, reload and reversal. Server idempotency required. |
| CRM-11 | Inspection. Syntax alone admitted CT 90210. Unknown type could receive residential rates. | Warn and require manual review then confirmation. Unknown requires individual quote. | Mismatch, unknown and retained lead. Prefix sample cannot verify deliverability. |
| CRM-12 | Replay. Long always-expanded form reached 4095 px. | Six sections with summaries, explicit expansion on errors and reachable submit. | compare.cjs and reduced viewport with focus. Native keyboard unverified. |
| CRM-13 | Inspection. Generated trips mismatched live time. Reload shifted all dates. | Explicit clock, fixed saved dates, fixture markers, current/next/late and unscheduled work. | 4 AM ET browser instant, 5 PM overdue, midnight persisted visits and events. Clock is shared on save. |

## Secondary findings

A deferred document opener raced storage completion. Open the document only on successful write. Delayed page focus could interrupt WebKit entry. Focus now follows route rendering. Moving the action on input blur could consume a tap. Use viewport geometry instead. Zero reductions no longer show a negative sign. Paired captures revealed ambiguous Confirmed and Pending approval labels after cancellation. Address status is now explicit. Only submitted work awaits review. Unconfirmed visits do not count as active confirmed bookings.

Changing an address keeps the previous property and requires appointment reconfirmation. Proposed extras block closure. A return visit keeps the original completed stop. Duplicate submits, stale tabs and quota failures have explicit regression coverage. A failed write pauses editing and requires reload. Unsaved values are not recovered.

Review cues include a small ZIP sample, with [USPS archived routing data](https://pe.usps.com/archive/pdf/dmmarchive20100104/L002.pdf) as historical reference only. Out-of-sample addresses go to review. Never infer a verified property or tax jurisdiction from this sample.
