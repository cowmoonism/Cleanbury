# Development roadmap

Next candidate · two independent Owner accounts sharing Operations access,
with separate factors, session controls and assignment checks. Expanded
staff management remains a separate decision.

## Operations milestone

Evaluate 2.3 Quick Receipt in synthetic Finance Test separately. Reconcile the Operations candidate and verify disabled access before requesting release.

The Owner authorized the gated Operations rollout. Track its status in [the release record](OPERATIONS_RELEASE_RECORD.md). Keep Finance and marketing analytics separate.

## RC3 release sequence

Evaluate [Operations 2.2](OPERATIONS_RC3.md) for a separate Owner decision. Keep commercial Finance 2.3 isolated until the accounting, delivery, performance and recovery gates are cleared.

## RC2 decision sequence

Review Operations A independently. Keep the internal catalog, payments and documents together for a later Finance B decision. Require a separate provider approval for email.

## Local operations and finance candidate

Validate [v2.2](FINANCE_TESTING.md) with independent owner field trials. Resolve accounting, permission, jurisdiction and device decisions before considering a separate restricted rollout. Hosted finance, sending, vouchers and merchant processing remain deferred.

## Website 2.0

A future decision on inquiry-only booking belongs to the catalog and operations scope. Website hardening preserves these boundaries.

Review the [integrated candidate](WEBSITE2_RC.md) independently of CRM deployment. Reconcile the publication, native devices, recovery and protected change window before a future switch.

## CRM 2.0 integration

The [limited Owner deployment](CRM2_LIVE.md) keeps existing website delivery separate from the manual reminder list. Review the first operating day, seven-day capacity and restore evidence before expanding the scope. Finance and further staff remain separate decisions.

## Commercial scope

Current operations supersede the historical closed-launch entries. Prioritize workstation independence, regular recovery exercises, native devices and measured capacity. Marketing is a separate decision after those checks. Keep payroll, live finance, field media, expanded staffing and unapproved treatments outside this release.

### Statewide website update · 2026-12-16

Public intake is open. Prioritize real-device acceptance and measured service demand. Defer live media infrastructure pending a separate security and budget review. See [coverage, SEO and rollback](STATEWIDE.md).


2026-12-16: The canonical production origin is online with intake closed. Owner MFA and private delivery tests passed. Complete [operational acceptance](PRODUCTION_LAUNCH.md) before opening.

2026-12-15 priority: v0.12.0 shipped internally in PR #16. Pause further business modules.
Complete [limited launch acceptance](PRODUCTION_LAUNCH.md) before enabling real intake.
Keep CMS, field, uploads, finance and staff expansion on separate future reviews.

v0.4.0 was released at 46ef06a. v0.5.0 was released at fff257d.
Database constraints, migration and recovery acceptance are in [testing](TESTING.md).
v0.6.0 shipped at ed817f0. v0.7.0 shipped at a81f908. Production deployment is separate.

## Next milestones

- v0.7 delivered the [local CRM](CRM_DEMO.md) for review. Verify company-wide permissions, manual workflows and catalog snapshots. Production staff access remains blocked on B-06 and TD-016.
- Follow-up CRM work covers recurring customers, maintenance reminder preferences,
  referral management and returning customer offers after B-12 approval.
- v0.8.0 shipped internally at 7f3a5f1. PR #9 integrated branding. PR #11 shipped
  website intake and MOCK delivery. A separately authorized synthetic Telegram group
  test succeeded. Production alerts and hosting remain blocked by TD-020 and TD-029.
  See [domain preparation](CUSTOM_DOMAIN.md). The owner accepted the scoped integration.
- v0.10.0 shipped internally at 57e61b6. It includes a role-gated website editor with revisions, drafts, preview,
  approval, page-level rollback, safe rendering and audit. Preserve URLs and visual
  regression baselines. Keep pricing, warranty terms and legal copy owner-controlled.
- v0.9.0 shipped at 1495070. It includes transactionally persisted booking receipts for safe retries. It implements technician availability and visit assignments in America/New_York.
  Reject nonexistent times, reject ambiguous times and transactionally prevent
  overlapping assignments even under concurrent requests. Audit changes and cancellations.
  Test calendar keyboard access and assigned-job-only technician projections. Keep route
  optimization, customer messaging and payroll out of the first scheduling increment.
- v0.11 adds the [Technician Portal](TECHNICIAN_PORTAL.md) for local acceptance.
  Review the eight draft checklists, manager decisions, multi-visit jobs and crew scope.
  Before field use resolve TD-019, TD-023 and TD-030 to TD-032. Keep offline storage,
  commercial commitments, external notifications and customer photos disabled.
- React layout extraction remains tracked through v0.15. Preserve public routes, approved
  pricing and visual/keyboard checks. No production acceptance until launch gates.

## Historical v0.3 planning record



Current phase: **v0.3.0 repository initialization, audit and architecture planning**.
Original website preserved locally and remotely at v0.2.0. Static source/browser smoke
review and engineering proposal/documents completed; remote CI passed and PR #1 is open.
Settings changes await explicit owner confirmation after automatic approval review blocked
the write; current settings and exact proposal are recorded in REPOSITORY.md. Architecture remains unapproved.
No major framework migration or CRM implementation begins before explicit owner approval.

| Milestone | Deliverable | Dependencies / exit criteria |
|---|---|---|
| 0.2.0 | Existing static website baseline | Completed: original file preservation, verified remote commit/tag |
| 0.3.0 | Git setup, factual audit, proposed architecture/RBAC/domain/outbox/security, docs and static CI | Remote branch/CI verified, owner review package; no migration |
| 0.4.0 | Approved TypeScript/Next foundation, layout/tokens, developer environment, CI | Architecture approval; dependency/auth compatibility spike and stable lockfile; no deployment implied |
| 0.5.0 | PostgreSQL schema/migrations, service boundaries, test data and backup design | Foundation, schema constraints and migration/restore tests |
| 0.6.0 | Invitation auth, MFA, RBAC, secure admin shell, audit | B-06, auth spike, negative action/object tests |
| 0.7.0 | Customer/property/lead/job domain and administrative workflows | Secure shell and independent lifecycle invariants |
| 0.8.0 | Website intake and reliable Telegram notifications | CRM/outbox transaction, spam/idempotency/race/failure tests, dedicated test destination |
| 0.9.0 | Scheduling/dispatch and conflict prevention | Job/technician model, service boundaries, timezone/DST tests |
| 0.10.0 | CMS, revision publishing and centralized effective pricing | Publish grants, historical line snapshots; approved pricing remains unchanged |
| 0.11.0 | Mobile technician job/photo/expense experience | Assigned-object authorization, private uploads and safety checks |
| 0.12.0 | Estimates/invoices/payments/refunds | B-04 approved finance rules and provider; money/idempotency/snapshot tests |
| 0.13.0 | Expenses/reimbursement/compensation | B-05 approved formulas/policy and audit/approval separation |
| 0.14.0 | Operational reporting and integrations | Verified metric definitions and data, safe attribution/privacy |
| 0.15.0 | Public content/UI/accessibility/local SEO/marketing | Brief publication confirmations, domain, verified assets/legal/label evidence |
| 0.16.0 | Security/performance/operations readiness | Authorization regression, restore drill, measured performance, runbooks and owner risk decisions |
| 1.0.0 | Approved production launch | Successful applicable gates and explicit production approval |

Dependency clarification: initial catalog IDs/pricing snapshots needed for 0.7/0.8 may
precede the 0.10 CMS editing interface; do not wait until CMS to enforce historical
pricing. Design expense upload/authorization foundations when photos arrive in 0.11;
payroll calculations remain deferred to approved 0.13 rules. Security/accessibility/
documentation/testing apply continuously rather than only in final milestones.

No calendar delivery dates or paid infrastructure commitments have been approved.
Update milestones when evidence changes; record scope adjustments and unresolved decisions.

## Internal acceptance sequence

v0.11.0 shipped internally at f228332 via PR #15. Checklists remain provisional.
The [v0.12 finance candidate](FINANCIAL_MODULE.md) was approved for internal release as v0.12.0.
Next review the tax and finance permissions with the accountant, test off-host
recovery and isolate media and PDF workloads before hosting. No deployment is scheduled.

## Owner commercial workflow · unreleased

Resolve TD-043 with a dependent Owner quotes candidate. Keep payments and invoice delivery disabled.

Quick Receipt RC2 remains in the isolated Finance Test profile. Historical collection policy and commercial issuance need a separate decision.
