# Requirements and traceability

CRM Core development review, 2026-12-12. Next serves the legacy public pages; forms remain previews.
The master instructions and reviewed two-page website brief define scope. Business
prices/policies match at the reviewed level; launch confirmations remain in BUSINESS.md.
No CRM/backend requirement is marked implemented by documentation.

| ID | Requirement / acceptance evidence | Target | Current state |
|---|---|---|---|
| R-01 | Original 33 files preserved with byte hashes, Git commit and remote tag | 0.3 | Verified locally and remotely; see REPOSITORY.md |
| R-02 | Responsive premium green/cream public website, usable keyboard forms | 0.4-0.15 | Browser/axe and keyboard regression gates added; complete manual WCAG audit pending |
| R-03 | Public catalog, service/location pages, pricing/offers, FAQ, about, reviews/gallery, contact, privacy/terms/warranty | 0.10-0.15 | Catalog exists; location pages, verified gallery and legal pages missing |
| R-04 | Accepted lead persisted before success, ID, validation, rate limit, deduplication/idempotency | 0.8 | Local website verified. Static preview disabled |
| R-05 | Lead and outbox created in one transaction; Telegram failure cannot lose lead | 0.8 | Website commit and independent simulated failure tested locally |
| R-06 | Telegram retries/backoff/retry-after, minimal personal data, authenticated lead link and delivery administration | 0.8 | MOCK verified. External provider test pending approval |
| R-07 | Invitation-only accounts, privileged MFA, revocation/recovery, deny-by-default RBAC and object tests | 0.6 | Staff integration tested in CI. Production identity operations pending TD-016 |
| R-08 | Leads/customers/multiple properties/jobs with independent states, notes, activity and duplicate detection | 0.7 | Implemented for synthetic staff use. See CRM_SPECIFICATION.md and TESTING.md |
| R-09 | Calendar, assignments, availability, concurrent conflict prevention, reschedule/cancel, DST | 0.9 | Dispatch and race tests passed locally. See SCHEDULING_DISPATCH.md |
| R-10 | CMS typed fields, safe rendering, drafts, publication grants, revision rollback | 0.10 | Local Owner workflow, preview, rollback and integration suite. See WEBSITE_CMS.md |
| R-11 | Central catalog/effective prices and immutable accepted financial snapshots | 0.10, 0.12 | Published projection and JobLine retention tested. Issued financial documents pending |
| R-12 | Mobile technician access limited to assigned jobs; status/photos/notes/receipts | 0.11 | Own visits and field steps implemented in v0.9. Full portal deferred |
| R-13 | Estimates, approvals, invoices/PDFs/payments/refunds with currency-safe calculations | 0.12 | Blocked by B-04; no raw card storage |
| R-14 | Company/out-of-pocket expenses, receipts/reimbursement, approved compensation rules | 0.13 | Blocked by B-05 |
| R-15 | Dashboard and daily/weekly/monthly reports from real records, source/UTM attribution | 0.14 | Not implemented |
| R-16 | Private uploads, signed access, malware/content checks, audit logs and retention | 0.6-0.16 | Not implemented |
| R-17 | Lockfile CI, lint/type/build/unit/integration/E2E/security/migration gates as relevant | 0.3-0.16 | Format/lint/type/build/browser/DB/auth/security acceptance gates; see TESTING.md |
| R-18 | Staging/production separation, secrets, backups/restore drill, rollback and observability | 0.4-0.16 | Isolated runtime grants and synthetic CI restore implemented; hosted staging/production not provisioned |
| R-19 | Canonical metadata, sitemap, redirects, structured data, consent-safe analytics; no private indexing | 0.15 | Local SEO fields and sitemap. Domain and redirect plan pending |
| R-21 | Extended public copy, label-specific claims, maintenance, loyalty, discounts and inspection limits | Client preview | See CONTENT_COVERAGE.md and tests/site.test.mjs. B-11 blocks commercial use |
| R-22 | Recurring customer records, optional maintenance reminders, referral tracking and returning customer offers | CRM backlog | Pending B-12. No outreach or rewards active |
| R-20 | WCAG 2.2 AA; measured LCP <=2.5s, INP <=200ms, CLS <=0.1 | 0.15-0.16 | Targets, NOT VERIFIED |

Every future task must link requirement IDs and evidence. Security, documentation,
accessibility and technical debt apply in every milestone. Demo data must be visibly
identified and isolated from production reports. Accepted requests must never be
described as confirmed appointments until actual availability/reservation is verified.

Production launch requires completed security verification, restore testing and explicit
owner approval. Architecture approval permits development only, not paid services or launch.
