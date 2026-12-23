# Changelog

## [2.2.1] - Release candidate

- [Complete Job](docs/DIRECT_COMPLETION.md) lets the assigned Owner approve their own report without recording travel, arrival or start. Preserve unknown times and require an explanation for conflicting dates.
- Record customer decisions on added services, review unfinished work before closing and keep jobs open for return visits. Find older visits from the mobile field board.
- Apply migration 29 before Web activation. Keep the Operations profile, existing customer prices and financial restrictions.

### Earlier production update after 2.2.0

[Owner authentication](docs/AUTHENTICATION.md#two-owner-operations-candidate) supports two equal Owners, foreground session handling and authenticator replacement with session revocation.

## [2.2.0] - 2026-12-21

**CRM Operations · single Owner release scope**

- Customer profiles now show a unified timeline, internal notes, reminders and the address of the next appointment across properties.
- Direct Calendar booking and Book Again use current availability, scope, pricing and explicit confirmation. Lead conversion preserves promised follow-ups.
- Keep the booking confirmation clear of the mobile navigation after a rejected submission, including repeated attempts.
- Validate server-linked record identifiers separately from user prose. A numeric UUID segment can no longer block recording approved work as performed.
- The Owner-Operator can review additional work, record partial decisions and actual service dates, submit a report and approve completed work. Scheduling checks reject stale decisions.
- Separate operational permissions, a read-only recovery profile and on-demand document loading keep billing outside the hosted workflow.
- Commercial Finance, payment processing, invoices, receipts, financial email and external follow-up automation remain disabled. See [release gates](docs/OPERATIONS_RELEASE_RECORD.md) for deployment status.

### Candidate history · RC3

- Keep promised callbacks on conversion, link reminders and preserve staff attribution.
- Resolve the visit site, require current scheduling context and clarify field actions and partial approvals.
- Separate [Operations](docs/OPERATIONS_RC3.md) from synthetic billing. Reconcile refund history, work dates, billing stamps and PDF feedback.

### Candidate history · RC2

- Reprice repeat bookings, simplify customer actions and retain active visit context.
- Separate operations and finance rehearsals. Improve checkout, sample numbering, receipt balances and isolated PDF generation. Record mock delivery retries.

### Candidate history · local candidate

- Separate customer availability, service state and balances. Connect scoped notes to customer history, retain revisions and suppress stale site instructions.
- Add direct calendar booking, availability suggestions, explicit owner exceptions and searchable existing jobs.
- Extend local estimates, approved job billing, standalone sales, catalog revisions, receipts and private PDFs. Preserve the restricted hosted profile. See [acceptance](docs/FINANCE_TESTING.md).

## [2.1.0] - 2026-12-18

**Website 2.0 and Owner commercial workflow**

- Integrate the approved [Website 2.0](docs/WEBSITE2_RC.md) behind the Web-only switch, including legacy fragments, mobile estimate recovery, published CMS content and attributed inquiries.
- Support all 23 available service choices and [Owner-approved changes](docs/CRM_COMMERCIAL.md) with individual estimates, materials, optional eligible bundles and preserved approval history. Keep Sanitizing unavailable and financial delivery disabled.
- Migrations 20 and 21 add attribution, commercial history and missing quote-only revisions. Preserve the existing prices and delivery worker. Roll back presentation separately from order processing.

## [2.0.0] - 2026-12-17

**CRM 2.0 limited Owner deployment**

See [production evidence](docs/CRM2_LIVE.md). Six migrations extend the hosted schema to 19. The existing Owner can manage contacts, internal follow-ups, availability, provisional scope and work review. Preserve independent website intake and Telegram notifications. No live finance, additional users, automatic reminders or commercial site changes.

## [1.0.0] - 2026-12-17

First stable scope for the public website, estimate requests, Owner CRM and internal Telegram delivery.

- Retain the service, ZIP and request identity after uncertain submissions. Show a late confirmation when reopening and recover from configuration failures on demand.
- Add transport failure and delayed property tests. Record isolated staff journey timings.
- Preserve the existing hosted schema, pricing and credentials. No database migration. Follow docs/RELEASE_READINESS.md for Web rollout and rollback.
- Keep field execution, hosted editing, live uploads, finance, automated customer messaging and restricted treatments disabled.

### Statewide website update · 2026-12-16

Added statewide coverage, an offline ZIP check, opt-in SMS links, a shorter estimate, a reviewed project gallery and local CMS controls. Updated service copy and search metadata. No schema change. See [coverage, SEO and rollback](docs/STATEWIDE.md).


### Changes since the internal release

- Fix estimate control sizing, keyboard viewport behavior and focus restoration. Preserve the service choice from detail pages.
- Replace the legacy footer in the published projection, distinguish restricted treatment from available alternatives and restore bundle links. Add scoped business and service metadata and style the existing policy documents without editing their terms.

- Bound hosted form, sign-in and CRM request bursts before database work. Preserve durable limits, consent, session checks and audit of admitted requests.

- Restrict supervised request tests on both origins to synthetic submissions with a private proof while public intake remains closed.

- Add a time-limited private Render procedure for the existing one-time Owner invitation. Keep intake closed through hosted verification.

- Isolate the first managed database installation inside Render using a temporary worker and SCRAM role verifiers.

- Add explicit host, privacy, Owner and feature gates, live intake, delivery isolation and independent health probes.
- Verify the initial closed Render deployment and an isolated encrypted database restore.
- Preserve catalog and CMS history while withholding the unsupported duct sanitization offer during commercial verification.

## [0.12.0] - 2026-12-14

Internal release for synthetic finance and private media verification.

- Add job-based estimates, internal review, recorded consent, change orders and historical USD pricing.
- Link invoice drafts, controlled corrections, receipts, payment adjustments and aged balances.
- Add scoped Finance screens, on-demand private PDF generation and inactive outbox events.
- Scan media before processing, storage and delivery. Decode in a separate restricted process.
- Remain synthetic and local. Tax policy, financial permissions and production safeguards await review.

## [0.11.0] - 2026-12-14

Internal Technician Portal release. Checklist content remains provisional pending owner review.

- Add an assignment-scoped mobile dashboard, Eastern calendar, call and navigation actions.
- Journal arrival, start, pause, resume, submission, review and completion on existing visits.
- Pin checklist versions, report history, photos and recommendations without price changes.
- Require manager review for completion and record dormant job envelopes in the outbox.
- Keep development synthetic, real customer uploads blocked and website delivery on MOCK.

## [0.10.0] - 2026-12-14

Internal Website CMS release with scoped Telegram verification and domain preparation.

- Verify a private destination with the official Telegram API and an encrypted local profile.
- Restrict real delivery to a fresh synthetic transaction. Retain MOCK for intake and CI.
- Validate site and CRM origins, emit escaped WebPage metadata and keep demos noindex.
- Document GoDaddy records and a conditional hosting cutover without changing DNS.
- Import the approved website once, preserve 30 URLs and render published revisions with React.
- Add Owner editing, authenticated preview, review, publication, item restoration and audit.
- Separate private and published WebP data, CMS grants and operational pricing transactions.
- Keep price publication tests isolated. Leave Render and production unchanged.

## [0.9.0] - 2026-12-13

Internal scheduling and dispatch release. Local synthetic data and MOCK only.

- Commit a planner-scoped booking receipt with each new visit and replay the same result across retries and restarts.

- Add effective hours, exceptions, technician profiles and optional links to verified staff.
- Schedule multiple visits per job, crew assignments, travel buffers, rescheduling and independent completion.
- Add a dispatch calendar, open work, dashboard indicators and restricted mobile schedule.
- Verify version conflicts, access, UTC conversion and recovery with synthetic data.
- Keep the Render preview isolated and Telegram in MOCK mode.

## [0.8.0] - 2026-12-13

Internal development release. Telegram MOCK verified. Actual Telegram delivery NOT VERIFIED. Production readiness BLOCKED.

- Apply the approved green brand across public and staff screens in PR #9. Publish a separate static-only demo through PR #10.
- Accept synthetic inquiries locally with versioned consent, abuse limits, conflict detection and a committed receipt. Retain all inquiry options without inventing prices.
- Add a separate SQL-restricted worker, delivery history, destination cooldown, heartbeat and Owner recovery. Verify Telegram with simulated responses only.
- Split the 30-page accessibility sweep into timed groups to preserve full WebKit coverage.

## [0.7.0] - 2026-12-13

Released the reviewed PR #8 tree at a81f908. The private package version remains 0.7.0-dev.0 in that tag.

- Add a private dashboard, lead assignment and conversion, contact review, property details, operational jobs and a read-only service catalog.
- Add a dedicated database role, immutable job price snapshots, transactional activity and separate notes.
- Add a loopback demo, synthetic import, authorization probes and browser workflows. Use the supplied Cleanbury logo in staff navigation.
- Leave the public site, preview, lead intake and notifications unchanged.

## [0.6.0] - 2026-12-12

### Staff foundation

- Require a new mailbox challenge and fresh MFA after an Owner resets a factor.
- Integrate restricted Prisma-backed Better Auth, invitation-only accounts and session-specific MFA.
- Add an isolated staff UI, six role scopes, session and access management, synthetic recovery and security history.
- Exercise real Next requests, PostgreSQL authorization, key overlap and browser MFA in CI. No production access.

### Approved client content

- Clarify post-cleaning treatment, deodorizing, inspection limits, customer care and existing discount eligibility.
- Add annual maintenance planning and referral information. Preserve prices and warranty terms.
- Document all 30 pages, label evidence, commercial restrictions and future CRM tasks. No operational messaging.

## [0.5.0] - 2026-12-12

- Add versioned PostgreSQL migrations, offer and price history, customer properties and independent lead lifecycle.
- Add restricted Prisma server access, validated intake with atomic outbox and acceptance audit, and a development-only catalog initializer.
- Exercise migration checksums, privileges, rollback, concurrent replay, DST, encrypted dump/restore and restored queries in the required job.
- Preserve the website preview and isolated authentication gates. No public intake, delivery worker, staff routes or deployment.

## [0.4.0] - 2026-12-12

- Serve the existing site through Next.js and verify HTTP parity in CI.
- Add isolated development/CI PostgreSQL setup, Prisma validation and a staged implementation plan.
- Enable main protection with zero independent approvals and both Dependabot features.
- Fix four page-level headings, name estimate dialogs and add keyboard focus/skip navigation controls.
- Add Playwright Chromium/Firefox/WebKit/mobile and axe checks, reviewed Windows visual baselines, format/lint gates.
- Add isolated PostgreSQL migration/rollback and Better Auth security experiments.
- Bind staff MFA to verified sessions and reject TOTP reuse across concurrent challenges in the experiment.
- Record authentication alternatives, environment boundaries and remaining release gates.

## [0.3.0] - 2026-12-11

- Added persistent engineering rules, business/requirements documentation and a factual static-site audit.
- Proposed a TypeScript modular monolith, relational domain, RBAC, reliable Telegram outbox,
  security controls, infrastructure budget and staged migration; no platform rewrite implemented.
- Added dependency-free local integrity/secret-signature checks and SHA-pinned GitHub Actions CI.
- Recorded launch blockers, technical debt, verification limits and actionable roadmap.
- Preserved all original website bytes; no changes to customer pricing, legal copy or design.
- Published the audit branch and PR #1 with passing GitHub CI; settings changes await
  explicit owner confirmation after automatic approval review rejected the write.

## [0.2.0] - 2026-12-11

- Preserved the supplied static prototype: 30 HTML pages, shared CSS/JavaScript and README.txt.
- Added Git ignore/attribute rules and annotated baseline tag; this records preservation date,
  not the unknown original development date. Forms remain browser-only previews.

## Owner commercial workflow · unreleased

Support the remaining 12 inquiry codes, individual labor and parts, explicit customer decisions and versioned in-visit changes without modifying the published catalog.
