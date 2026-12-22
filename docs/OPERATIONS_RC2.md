# Operations RC2 · local only

No deployment authority. Keep the public website, attribution, restricted Owner, CMS, Worker and production database unchanged. Never copy demonstration data or test settings into hosted services.

## Local verification

Use the repository's isolated staff harness and disposable PostgreSQL 17. The local test allowlist additionally accepts loopback port 15433 to avoid colliding with RC1. Apply migrations through 26 as cb_migrate. Rehearse a backup and restoration before considering any cutover. Compare existing public document identifiers, customer relationships, balances, immutable events and approved work. Compare counts and actual snapshots. Never renumber old documents.

Apply access, staff-access, crm-access, notification-access, cms-access and website-attribution-access in that order. The CRM script clears earlier table grants. Reapply the following scripts every time, including after a mode change. Run operations-access last for operations alone. It denies finance, item revisions, ledger and sample numbering. Run grant assertions with the application role before admitting requests. Do not give migration privileges to application services.

- Operations uses CRM_V2 enabled and an absent CRM_RELEASE_PROFILE. Rehearse customer, site instructions, day view and booking. Verify no financial controls, navigation, balances or financial notes. Confirm direct finance and item requests fail.
- Only isolated tests use CRM_RELEASE_PROFILE set to finance-test with the full test grant sequence. A production or restricted profile always denies this feature. Verify approved job issuance, split receipts, correction links, item versions and journal access. The private item catalog remains coupled to commercial checking.
- Disable finance first at the server boundary. Drain pending operations and then narrow grants. Keep all data, role history, versions and number reservations. To resume a rehearsal, verify reconciliation before restoring the full local test grant sequence and restarting the test server.
- Hosted Release A still needs a reviewed extension to the restricted allowlist and grant projection, MFA, evidence of a current restore, signed scope and a separate deployment decision. Never toggle off the hosted boundary to simulate a release. Release B depends on an approved finance policy and separate delivery review.

## Integrity

The sample yearly sequence is divided by series and Eastern year. Reserve within the write transaction under a database lock. Only committed numbers survive. A void never releases a number. A restore to an earlier point requires external reconciliation of issued series and a high-water mark before any future issuance. This rehearsal has no live issuer. Owner settings show review information only. Missing tax rules do not constitute a zero rate.

Customer files use a fresh offline browser context per authorized request. The browser may stay warm for two minutes. No PDF bytes are shared across requests. Concurrent generation returns 429 with Retry-After. Downloaded copies leave CRM control. Print and native share do not prove delivery. The local email queue records immutable attempts. The authenticated owner can run or resume a bounded simulation. No network transport or automatic resend is enabled.

Rollback uses compatible code and scoped grants, with writes paused until reconciliation. Do not undo migration 26 or restore over newer customer activity. Never replay payment, invitation, website or delivery side effects automatically. Recheck Website → durable intake → MOCK worker and approved catalog projection after a profile change.
