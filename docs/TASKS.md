# Actionable tasks

## Operations 2.2.1 candidate

Verify both stale and current partial close forms. Exercise parts outstanding with a contradictory required checklist answer and a subsequent return. Validate visible explanations at submission and pending approval. Preserve old records.

Review [direct completion](DIRECT_COMPLETION.md), restricted migration 29, prior-day jobs, assignment and checklist gates. Rehearse the rollback before any separate release decision. Review the [RC2 handoff](project/AGENT_HANDOFF.md), real-device reach, technician escalation and conflicting historical reports.

## Equal Owner candidate

Verify both sign-ins and active editing against the restricted grants. Before
activation obtain the second identity privately and explicit release authorization.
Confirm independent recovery and rollback with the original account.
Validate physical phone scanning after deployment approval. The existing
Owner can complete this step before a second invitation is issued.

## Operations release

Reconcile the 21-migration baseline with the actual ledger, prove recovery and review scoped privileges before merging. Verify a single delivery and the one-hour window before tagging. Follow [the operating procedure](CRM_OPERATIONS_V220.md).

## RC3 handoff

Reconcile active reminders and site links on a protected restore. Verify the [profile and rollback sequence](OPERATIONS_RC3.md) with the actual restricted grants before an approved rollout. Recheck device usability and measure first document latency separately from sustained traffic.

## RC2 acceptance

Rehearse both profiles and archived document continuity per [the runbook](OPERATIONS_RC2.md). Keep hosted migration, issuance and delivery blocked.

## Operations v2.2

Run the [owner walkthrough](OWNER_OPERATIONS.md) on a narrow phone with a first-time operator and verify booking recovery, partial payment and re-opening a saved draft. Collect B-04 and B-06 decisions per [release boundaries](FINANCE_DEPLOYMENT.md). Keep marketing analytics in its own review.

## Website 2.0 candidate

Resolve TD-043 before claiming all public inquiries can be booked under their original codes. Keep the current inquiry-only model pending approval.

Follow the [verification and rollback sequence](WEBSITE2_RC.md). Operations must compare the authorized publication, rehearse the narrow grants against the current ledger and retain the active CRM start command. No preview sync or live tests in this phase.

## CRM 2.0 operations

Operations owns the [hosted change record](CRM2_LIVE.md). Recheck health and queue age at four and 24 hours, then review daily for seven days. Confirm the next independent export includes the 19-entry ledger. Keep reminder delivery off. Reconcile the actual start command before any Blueprint sync and confirm revocation of the temporary deployment credential. Do not replay the release inquiry.

The public launch has moved into [stabilization](RELEASE_READINESS.md). Keep individual device, recovery, finance and capacity gates in [the debt register](TECH_DEBT.md). Historical launch tasks below are not authorization to change production.

### Statewide website update · 2026-12-16

Release the reviewed web projection only. Verify 30 pages plus legal routes, HTTPS, asset hashes, intake configuration, worker, backup health and protected CI. Capture owner evidence locally without customer or admin data. See [coverage, SEO and rollback](STATEWIDE.md).


Current priority (2026-12-16). PRs 17 through 20 merged. Both hosted private request tests, migration, domain cutover and MFA passed. Keep intake off. Verify the early limits and resolve remaining TD-001, TD-033, TD-036 and TD-037 items
and review applicable earlier P1s before traffic. See [deployment sequence](PRODUCTION_LAUNCH.md)
and [treatment register](TREATMENT_REVIEW.md). Do not connect the domain to preview.

Content merged in PR #5. PR #6 shipped as v0.6.0. PR #8 shipped as v0.7.0. PR #9 and PR #11 merged. Internal v0.8.0 released with MOCK delivery. PR #12 released as v0.9.0 at 1495070. Owner accepted Website CMS and the single Telegram probe for internal v0.10.0.

| Work | Acceptance | State |
|---|---|---|
| M-02 R-10/11 | Verify local publication, media rights, restore and price isolation | Owner review on the v0.10 branch. See WEBSITE_CMS.md |
| M-03 R-03/19 | Replace remaining layout inputs, verify export and private route exclusion | Before another Render change under TD-028 |
| S-01 R-09 | Day, week and month, hours, crew changes, stale edits, buffers, DST, field scope and cancellation tested | Local acceptance pending. See SCHEDULING_DISPATCH.md |
| S-02 R-09 | Benchmark peak workloads and verify lock wait and long histories. Retry receipt tests added | Before live dispatch under TD-022 |
| C-01 R-08 | Verify concurrent conversion, job snapshots, scoped dashboard, history and cross-customer constraints | Implemented in development. Owner workflow review pending |
| L-01 R-04 | Before enabling intake, test consent, idempotent website acceptance, validation, throttling, abuse and browser feedback | Passed locally. Live launch blocked by TD-001 |
| N-01 R-05 | Test isolated worker, attempt history, privacy, leases, bounded retries and dead letters against a fake destination | Verified with MOCK. One isolated group receipt verified separately |
| W-02 R-21 | Review all 30 pages, prices, label boundaries and disclaimers. Verify approved preview separately | CONTENT_COVERAGE.md. B-11 open |
| C-02 R-22 | Link recurring customer history to authorized properties. Record opt-in and withdrawal. Deduplicate and suppress cancelled reminders in synthetic tests | Backlog, B-07/12 |
| C-03 R-22 | Record consented referral attribution, prevent duplicate credit, restrict access and audit offers. No automated payout or discount without approved rules | Backlog, B-12 |
| D-01 R-08/11/18 | Real empty and populated migration, FK, positive USD cents, ownership and restore drill | CI evidence in TESTING.md |
| D-02 R-04/05 | Same-key concurrency, changed-body conflict, three rollback cases and independent failure | Verified on isolated DB and local HTTP adapter |
| D-03 R-17/18 | Denied DDL, direct PII, role escalation and state injection. Restored runtime queries succeed | Verified on disposable PostgreSQL |
| I-01 R-07 | Prisma-backed application sessions and deny-by-default role/object tests | Application CI passed. B-06, recovery policy and independent security review remain |
| O-01 R-18 | Protected off-host copies and timed point-in-time recovery | Pending B-10 and provisioning |
| F-03 R-02/03 | Migrate page families with unchanged public behavior | Server rendering implemented. Layout extraction remains under TD-003 |

## Historical v0.3 planning record



Snapshot: 2026-12-11. Each task is complete only with evidence and the applicable
milestone checks. Architecture migration is blocked until A-01 approval.

| ID | Task and acceptance criteria | Requirement | Status / dependency |
|---|---|---|---|
| G-01 | Preserve 33 original files; digest equality; baseline commit/tag visible remotely | R-01 | Done: 3c4711c / v0.2.0 |
| G-02 | Add static checks; run locally and in GitHub; protect main requiring successful check/review, verify settings | R-17 | CI passed; settings update blocked by automatic approval review, concrete proposal awaits owner confirmation |
| G-03 | Publish audit/docs on development branch and PR; remote SHA equals local; report actual CI | R-01/17 | Done at 7019d54, PR #1; final evidence follow-up verified in milestone report |
| B-01 | Review both brief pages against site; record price/policy conflicts and pending publication confirmations | R-03/11 | Done; no material price/policy conflict found |
| A-01 | Owner reviews ARCHITECTURE.md/ADR-0001 and records explicit approval or revisions | R-07/18 | Waiting for owner; gates 0.4 |
| F-01 | After approval, pin stable Next/React/TS/Prisma/auth versions; install lockfile, license/advisory review and clean build on Node 24 | R-17 | Pending A-01; reject observed Prisma RC latest |
| F-02 | Prove PostgreSQL migrations, auth adapter invite/MFA/revocation and worker process in disposable local environment | R-05/07/18 | Pending F-01; document actual compatibility |
| F-03 | Migrate shared layout and typed service data while preserving approved prices/design; compare screenshots and route mapping | R-02/03/11 | Pending A-01; TD-002/003/009 |
| F-04 | Fix four h1 gaps, name dialog, skip link and textarea focus; keyboard/zoom/contrast/touch audit | R-02/20 | Pending A-01; TD-004/005 |
| D-01 | Design reviewed FK/unique/check/index constraints and money/time model; execute migration and rollback/restore rehearsal | R-08/11/18 | 0.5, B-10 recovery policy |
| I-01 | Approve role matrix; reject anonymous, deactivated, wrong-role and wrong-object access in API/server actions/files | R-07/16 | 0.6, B-06 |
| C-01 | Implement CRM lead/customer/property/job CRUD/state history with pagination and duplicate review | R-08 | 0.7, I-01 |
| L-01 | Validate intake with limits; commit lead+outbox/idempotency atomically; accepted response only after commit | R-04/05 | 0.8, C-01; failure/replay/concurrency tests |
| N-01 | Implement lease/token outbox worker, safe templates, retry-after/backoff and authorized history/requeue | R-06 | 0.8, L-01; mocked failure/race tests |
| WEB-DNS | Verify full zone, provider targets, mail dependencies, TLS, redirects and rollback before any approved change | TD-029 | Prepared, no DNS changes |
| N-02 | One approved synthetic group delivery verified. Keep production alerts blocked on TD-020 | R-06 | 0.8, B-08; no production-channel tests |
| S-01 | Implement atomic schedule holds/conflict controls and explicit DST gap/fold handling | R-09 | 0.9, B-03 and duration/availability rules |
| M-01 | Typed CMS draft/publish/revisions and catalog; issued line totals unchanged after catalog edit | R-10/11 | 0.10, publication and historical snapshot tests |
| T-01 | Technician sees assigned jobs only. Scope, private format limits, reassignment and revocation tested | R-12/16 | Local synthetic PASS. Production malware gate open TD-030 |
| T-02 | Accept checklists, review workflow and mobile experience. Confirm field contact and retention policy | R-12/16 | Portal accepted for internal release. Checklist content remains provisional. See TECHNICIAN_PORTAL.md |
| P-01 | Confirm taxes/numbering/payments/refunds; implement approved estimate/invoice versions and exact-money calculations | R-13 | 0.12, B-04 |
| E-01 | Confirm compensation/reimbursement; implement separate expense approval and no-self-approval tests | R-14 | 0.13, B-05 |
| R-01 | Approve real-record metric definitions and safe source/UTM collection; no PII to advertising tools | R-15/19 | 0.14, privacy decisions |
| W-01 | Confirm free-estimate scope, final domain, verified reviews/photos/credentials/EnviroCON label and legal text | R-03/19 | B-01/07/09; required before publication |
| O-01 | Implement staging/prod isolation, monitored backups and timed restore; verify redaction and incident/rollback runbooks | R-18 | Before any real lead launch and again 0.16; B-10 |
| Q-01 | Complete applicable ASVS mapping, security/authorization/E2E/accessibility suite and measured web performance | R-17/20 | 0.16; failures remain visible |
| X-01 | Owner approves production launch only after tested gates, data recovery and unresolved-risk decisions | R-18 | 1.0; separate from architecture approval |

Business decisions awaiting the owner are detailed in BUSINESS.md. Do not request approval
for ordinary reversible documentation or engineering choices within the authorized scope.

## v0.12 acceptance

Local synthetic checks cover reviewed estimates, job-linked changes, immutable
invoices, partial and full payment, adjustments, scoped histories, summaries and
private PDFs. See [tests](TESTING.md) and [operating guide](FINANCIAL_MODULE.md).
The Owner approved the internal milestone. B-04, B-06, TD-027,
TD-030 and TD-033 to TD-035 block live use. Keep dispatch templates provisional.

## Owner commercial workflow · unreleased

Verify 23 original-code bookings, Owner change decisions and combined V1/V2 rollback before requesting publication.
