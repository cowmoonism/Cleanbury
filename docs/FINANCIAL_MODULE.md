# Internal financial documents · v0.12 candidate

Scope is synthetic development and test only. No money moves. No customer delivery,
tax determination, payroll, accounting or financial Telegram handler exists. Keep the
public preview separate. The website and pricing policy remain unchanged.

## Boundaries

Next.js uses the existing authenticated CRM POST route, Better Auth session and MFA,
origin and host checks, the staff transaction lock and a live session/role read.
Only the CRM database role writes this module. The application validates the request
shape for each action. It derives the job, property, customer, catalog revision, actor,
date, amounts and current status. Customer details in a document are historical
snapshots, never another editable customer directory. The permission boundary is
one internal company. See [RBAC](RBAC.md) for exclusions.

```mermaid
erDiagram
 Customer ||--o{ Property : owns
 Property ||--o{ Job : serves
 Job ||--|{ JobLine : contains
 ServicePrice ||--o{ JobLine : pins
 Job ||--o{ Visit : schedules
 Visit ||--o{ FieldEntry : journals
 FieldEntry ||..o{ ServiceReservation : recommendation
 JobLine ||--o| ServiceReservation : reserves
 Job ||--o{ FinanceDoc : scopes
 FinanceDoc ||--o{ ServiceReservation : accepts
 FinanceDoc |o--o| FinanceDoc : converts_or_corrects
 FinanceTax |o..o{ FinanceDoc : snapshots
 FinanceDoc ||--|{ FinanceEvent : versions
 FinanceDoc ||--o{ PaymentEntry : records
 PaymentEntry |o--o{ PaymentEntry : adjusts
 FinanceEvent ||..o{ OutboxEvent : projects
```

Dotted links are logical references. A recommendation key names the approved visit,
submission version and index. The manager maps it to a priced service or a catalog
quote. An inquiry without a price revision cannot be billed. Acceptance appends a
job line with its verified catalog revision. The agreed price stays in the accepted
document. Existing job lines and field submissions remain intact. A unique job and
service reservation, unique recommendation, component check and source link prevent
reuse. This deliberately excludes repeat billing of one service code on one job.

## Operator walkthrough

1. Open /admin/crm/jobs as Owner or Manager. Choose a synthetic job, then New estimate.
   Add lines from the job or an approved recommendation. Verify scope, quantities,
   individual quote, customer, terms and expiry. Enter an internal reason for every write.
2. Submit the draft. Owner must approve discounts, custom prices or fees. Reviewers
   can return it to draft. Changes create a new immutable version. Delivery is manual
   evidence only. Record acceptance or refusal with the evidence reference. Never
   supply live customer data. No approval sends a document.
3. Complete the existing technician workflow and separate manager review where
   applicable. An Owner or Accountant converts a customer-accepted estimate once.
   Field completion is not a universal billing rule. Verify billing address, payment
   terms and due date before issue. A draft may be amended without repricing.
4. Use Finance at /admin/finance for search by name, job, reference or document,
   status, Eastern dates, sort and ten-row pages. Follow the job and customer links
   when permitted. Open a document for history, view or download. The payment tab
   links to the parent invoice and its receipts.
5. Record an actual **synthetic** observation using Cash, Check, Credit Card, Debit
   Card, ACH, Zelle or Other. Supply a short unique internal reference starting with
   a letter. Never enter bank identifiers, card data or credentials. Confirm the
   action with the current staff password. This is manual record keeping only.
6. Owner can refund part or reverse the remaining original payment, then re-enter
   the correction under a new reference. A zero-net issued invoice can be voided.
   Create a linked replacement from that void for billing, terms or date corrections.
   There is no destructive edit or automatic release of accepted service reservations.
   Changed financial scope needs an additional approved estimate and a distinct service.
7. Verify sample PDFs in an authenticated session. Documents render on demand with
   the pinned development Playwright Chromium, embedded local logo, escaped text,
   scripts disabled and network requests blocked. Install Chromium with
   `npx --no-install playwright install chromium`. Downloads leave the protected
   application. Delete test copies after review according to local policy.

## Lifecycle and calculations

- Estimate follows Draft → Pending → Approved → optional Sent → Accepted → Converted.
  Approved or Sent may also lead to Declined. Prior to acceptance an active proposal
  may be cancelled. Expired is computed after the inclusive validity day. Reopen or
  revise a stale unaccepted proposal before submitting it again.
- Invoice follows Draft → Issued → Void at zero net. Paid, Partially paid and Overdue
  come from the net ledger and inclusive due day. Paid takes precedence over overdue.
  Overdue takes precedence over partial. Refunds and reversals may reopen a balance.
- USD only. Parse decimal strings to bigint cents. Positive whole quantities up to
  999, at most 12 lines, subtotal and final total bounded at 999,999,999 cents.
  Server recomputes quantity × unit and the subtotal. Unit quotes cannot undercut
  published minima. Fresh Home Bundle is one package at $279, never combined with
  duct or dryer service on the same reservation scope.
- One eligible 10% policy per estimate. Eligibility is recorded by staff and requires
  Owner approval. Limit to unmodified starting-price services. No stacking, packages,
  parts, materials or discretionary rates. Discount rounds half up once. Add fees
  separately with a description.
- No tax rates ship for CT, MA or RI. Blank means unconfigured and appears as pending
  on samples. Owner may append a synthetic rule for a state in Tax settings. Explicit
  selection pins the latest matching revision. Sample formula only, half up to cents
  on discounted subtotal plus fees times basis points divided by 10,000. B-04 requires
  Owner and accountant review of jurisdiction, taxable basis, exemptions and rounding.
- Summary uses issue dates for live issued totals, their current balances, overdue
  balances and average invoice rounded to the nearest cent. Gross receipts, refunds
  and reversals use transaction dates independently, including later voids. The range
  is inclusive. These are operational figures, never profit, booked revenue or an
  as-of accounting statement. Search and status affect rows only.
- Original amounts survive CMS revisions. Invoice and receipt PDFs show the current
  balance and subsequent adjustments when regenerated. They are not signed archives.

## Integrity, outbox and recovery

Actor-scoped UUIDs and canonical request digests prevent duplicate application on
retry. Refresh creates a new request scope. Document versions and unique source and
reference constraints arbitrate competing operations. SQL enforces line arithmetic,
totals, transition guards, adjustment bounds, deferred ledger equality and matching
audit snapshots. The restricted role cannot delete documents or rewrite entries.
FinanceEvent and FinanceTax retain attributed history. Sensitive reads and denied
access use SecurityEvent. The trusted server owns approval and catalog policy.

A trigger writes estimate.created, estimate.accepted, invoice.issued, payment.recorded
and invoice.paid with only a document UUID and version. Authorized finance listing
observes overdue invoices and inserts invoice.overdue once per invoice on demand.
No scheduler or recipient is enabled. Lead delivery remains scoped to lead events.
PaymentProvider is an interface without credentials, SDKs or a success stub.

Stop writers and use the [recovery procedure](SECURITY.md) first. Apply
20261215020000_finance and refresh role grants through `node scripts/demo.mjs upgrade`
only against the isolated demo. Rebuild the client and application. Compare all old
records, identity factors and catalog history. For rollback stop writes, preserve
new history and revert the application to the previous tag with the additive schema
retained. Reapply only compatible grants. Never overwrite the source database.
Use separate restored databases for investigation and reconcile any new entries
before an approved cutover. Do not deploy to production.
