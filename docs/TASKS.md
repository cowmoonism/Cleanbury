# Actionable tasks

G-01 through G-03 and A-01 are complete. Active v0.4 work and acceptance criteria are in FOUNDATION.md.

## Active completion work (2026-12-12)

| Task | Acceptance | Current state |
|---|---|---|
| F-04 accessibility | All pages have one h1, named modal, keyboard cycle/restoration, valid skip target | Implemented; browser/axe gates |
| F-05 browser regression | Primary links/prices/mobile/FAQ/forms/resources and screenshots | Implemented; Windows run 14 pass, 2 platform skips; CI results in TESTING.md |
| F-02 infrastructure | Isolated migration and rollback, no production connection | CI PostgreSQL/Prisma probe passed; local Docker NOT VERIFIED |
| F-06 auth spike | Invitation/MFA/recovery/session/object negative gates and alternatives | All 11 scenario groups passed at bb0a2c1 with Cleanbury session policy. Owner decision and production hardening remain open under TD-016 |
| F-07 owner review | Final ADR, security findings and verified PR CI | No PR #2 merge or v0.4 tag before owner review; production separately authorized |
| F-03 React migration | Shared layout/dialog plus first route family with preserved content and visual comparison | Next foundation slice; no accidental permanent HTML architecture |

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
| N-02 | Owner supplies dedicated test bot/destination securely; verify test-only notification with permission and no production data | R-06 | 0.8, B-08; no production-channel tests |
| S-01 | Implement atomic schedule holds/conflict controls and explicit DST gap/fold handling | R-09 | 0.9, B-03 and duration/availability rules |
| M-01 | Typed CMS draft/publish/revisions and catalog; issued line totals unchanged after catalog edit | R-10/11 | 0.10, publication and historical snapshot tests |
| T-01 | Technician sees assigned jobs only; private uploads pass type/size/quarantine/access/revocation tests | R-12/16 | 0.11, I-01 |
| P-01 | Confirm taxes/numbering/payments/refunds; implement approved estimate/invoice versions and exact-money calculations | R-13 | 0.12, B-04 |
| E-01 | Confirm compensation/reimbursement; implement separate expense approval and no-self-approval tests | R-14 | 0.13, B-05 |
| R-01 | Approve real-record metric definitions and safe source/UTM collection; no PII to advertising tools | R-15/19 | 0.14, privacy decisions |
| W-01 | Confirm free-estimate scope, final domain, verified reviews/photos/credentials/EnviroCON label and legal text | R-03/19 | B-01/07/09; required before publication |
| O-01 | Implement staging/prod isolation, monitored backups and timed restore; verify redaction and incident/rollback runbooks | R-18 | Before any real lead launch and again 0.16; B-10 |
| Q-01 | Complete applicable ASVS mapping, security/authorization/E2E/accessibility suite and measured web performance | R-17/20 | 0.16; failures remain visible |
| X-01 | Owner approves production launch only after tested gates, data recovery and unresolved-risk decisions | R-18 | 1.0; separate from architecture approval |

Business decisions awaiting the owner are detailed in BUSINESS.md. Do not request approval
for ordinary reversible documentation or engineering choices within the authorized scope.
