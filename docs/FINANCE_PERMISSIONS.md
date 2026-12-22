# Finance access for local acceptance

The new owner workflows are available only with an active verified Owner session in isolated development or test. The hosted Owner routes and database launch grants exclude finance. This document describes the application boundary for synthetic records. It grants no production authority.

## Effective rights

| Verified role | New owner-only documents | Existing job-estimate workflow | Legacy invoices and receipts |
|---|---|---|---|
| Owner | Compose, edit drafts, approve, issue, record payments, view history, export samples and simulate delivery | Full workflow and special pricing approval | Full workflow including refunds, reversals, void and linked correction |
| Manager | Denied | Create, revise, submit, approve standard pricing, record decisions and read estimate PDFs | Denied |
| Accountant | Denied | Read accepted and converted estimates and convert once | Read, amend billing drafts, issue and record payments, read PDFs |
| Administrator, Dispatcher, Technician | Denied | Denied | Denied |
| Disabled, expired, unauthenticated or unverified | Denied | Denied | Denied |

The manager and accountant grants preserve the existing internal v0.12 role matrix. They do not authorize the new composer, catalog, owner reports, combined issue and payment, standalone documents, duplicate drafts, mock delivery or tax settings. The new documents carry the owner-only flag through conversion and correction. The server filters rows and totals and checks document access again on detail, mutation, replay and PDF requests. An independent review of all legacy delegations is required under B-06 before any hosted expansion.

## Request and transaction controls

- Use the existing same-origin CRM POST endpoint, Better Auth session, MFA and staff lock. The transaction rereads the active user, verified session, expiry and role. It derives the actor from the live session. A UI link or supplied role cannot grant access.
- Critical actions require an explicit confirmation and the current password. These include approval, external delivery evidence, acceptance, refusal, conversion, issue, combined issue and payment, payment recording, adjustments, void, correction, tax configuration and cancellation. Rate limits also apply. This is a second check by the same operator. It does not establish independent approval or a customer signature.
- Draft saves validate input fields and recompute totals on the server. Documents link directly to the customer, optionally to a property owned by that customer and optionally to a job in that same scope. Completed job billing reads server-side agreement, field reports and addition records. A unique index permits only one direct invoice origin for a given job. Legacy estimate reservations and source uniqueness continue to apply. Separate standalone documents cannot be matched to work reliably from free text.
- Actor-scoped request keys and request digests make retries of the same financial operation idempotent. Reusing a key for changed data fails. Version checks guard stale writes. Payment references are unique. Trigger checks, deferred net ledger validation and immutable event snapshots protect state changes. An explicit correction retains its source.
- The payment itself is the receipt record. A successful payment insert gets one unique receipt number and the database records net paid-to-date. PDF requests require that the receipt belongs to the selected document and represents a positive payment. Refunds and reversals have separate adjustment numbers.
- Sensitive reads and denied requests use the staff security journal. The financial journal stores attributed snapshots and reasons. Mock email attempts use an append-only versioned delivery journal. The existing outbox carries only selected opaque document/version events. Financial events have no external consumer.

## Data handling

Historical copies include company information, customer identity and addresses, terms, item descriptions, amounts, discounts and the chosen test tax revision. The application retains entered payment method, amount, transaction date, safe reference, actor and internal note separately. Customer view and PDF rendering use a limited set of display fields. Internal notes, staff identities, catalog cost and privileged controls are excluded. The customer view is a presentation mode on an authenticated device. Keep control of the device because closing the dialog returns to the staff session.

The editor uses memory and server-side drafts. It does not persist document content to browser storage. Responses use private, no-store caching. PDF generation runs with browser scripts and network access disabled and limits parallel rendering in each process. Never add financial pages or payloads to analytics, public caches, error traces or external notifications. Input checks reject common sensitive patterns, but cannot reliably classify every possible secret. Enter only synthetic non-sensitive values.

The migration adds direct document scope, a receipt balance and a restricted MOCK journal. Existing data is backfilled from the linked job without rewriting historical JSON. Apply only in isolation with reviewed CRM grants. Keep [RBAC](RBAC.md), [the B-series decision register](BUSINESS.md) and [financial deployment](FINANCE_DEPLOYMENT.md) together for release review.
