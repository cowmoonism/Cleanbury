# v2.2 operational baseline

Compared with 11dee19 (v2.1.0). This is a source and migration audit before implementation, not hosted testing. PR #38 was open in draft at 6601cf7 with successful push and pull_request runs. Its code is outside this branch.

| Workflow | Baseline | Evidence and decision |
|---|---|---|
| Customer, lead conversion, linked property | IMPLEMENTED | CRM mutations and relational keys preserve source and working contact. Reuse them. |
| Customer status and restoration | PARTIALLY IMPLEMENTED | Workspace shows record state. Add independent work and ledger signals and explain archive. |
| Cross-record history and note audiences | MISSING | RecordNote, ContactLog, FieldEntry and visit text have distinct lifecycles. Project them together and version new notes. |
| Dispatch against an open job | IMPLEMENTED | Board, schedule and assignment history already protect conflicts. |
| Booking without an open job | MISSING | Dispatch expects an existing job. Compose the commercial transaction from the calendar. |
| Working time default | REQUIRES REFACTORING | The form can start at 08:00 before the selected technician's shift. Suggest from availability, recheck when saving. |
| Individual pricing and change orders | IMPLEMENTED | v2.1 Job revision and work additions. Preserve confirmed scope instead of repricing. |
| Internal item catalog | MISSING | Project existing ServicePrice plus private revisions. Keep a quote unpriced. |
| Estimates and invoice conversion | DISABLED IN PRODUCTION | Local FinanceDoc and FinanceEvent already provide versioned states and unique numbers. Keep legacy history. |
| Standalone sale and direct billing | MISSING | Existing invoice originates in a job estimate. Extend the same ledger and guard repeat billing. |
| Payments, refunds, reversals, receipts | PARTIALLY IMPLEMENTED | Existing PaymentEntry supports adjustments. Distinguish balance at receipt from today's balance. |
| PDF and sharing | PARTIALLY IMPLEMENTED | Protected Chromium renderer exists. Improve draft and payment display, sharing and overload handling. |
| Summary and search | PARTIALLY IMPLEMENTED | Existing finance-list computes local periods and balances. Add customer contexts and filters. |
| Email and marketplace | REQUIRES BUSINESS APPROVAL | No provider, commissions, actual payout or customer contact authorized. |
| Live permissions, taxes and issuance | REQUIRES BUSINESS APPROVAL | B-04, B-06 and TD-034 remain open. Hosted scope explicitly excludes finance. |

## Patterns from official product material

Public guides and illustrated walkthroughs were reviewed without private account access. These are design decisions, not usability measurements.

- [Jobber](https://help.getjobber.com/en/articles/notes-and-attachments/) and [Workiz](https://help.workiz.com/hc/en-us/articles/34274060667537-Managing-client-details-history-and-files) distinguish prominent pinned context from the full client history. Keep job-specific instructions local to the job.
- [Housecall Pro](https://help.housecallpro.com/en/articles/6758788-scheduling-jobs-and-estimates) combines customer details and scheduling. [ServiceTitan](https://help.servicetitan.com/residential-s-r/docs/book-jobs-schedule-appointments) supports both new and known service locations. Offer both choices before committing a calendar slot.
- [Service Fusion](https://www.servicefusion.com/pool-service-software) coordinates dispatch and field notes. [FieldPulse](https://help.fieldpulse.com/getting-started/role/field-technician) exposes an invoice action from a mobile job. Apply that shortcut to the Owner only.
- [Square](https://squareup.com/us/en/the-bottom-line/managing-your-finances/how-to-invoice-for-services-rendered) offers library and inline items. [FreshBooks](https://support.freshbooks.com/hc/en-us/articles/360004173612-What-are-items) separates invoice edits from changes to the reusable item. Make catalog writes explicit.
- [QuickBooks Online](https://quickbooks.intuit.com/learn-support/en-uk/help-article/invoicing/record-invoice-payments-quickbooks-online/L4ZadDW7F_GB_en_GB) associates receipts with outstanding transactions. [Zoho Invoice](https://www.zoho.com/in/invoice/kb/invoices/record-partial-payment.html) allows recording a smaller amount from an invoice and [Wave](https://support.waveapps.com/hc/en-us/articles/4408407688468-Mark-an-invoice-as-paid) supports mobile payment recording. Show each payment separately from the unpaid remainder.
