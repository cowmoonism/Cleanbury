# v2.2 verification guide

Run only against disposable, isolated PostgreSQL with the approved development/test gates, synthetic identities, test MFA and a local scanner with current definitions. Never use a production URL or an existing customer database. Test fixtures cannot grant permission for real transactions or external delivery.

## Evidence and repeatable checks

| Area | Entry point | Acceptance condition |
| --- | --- | --- |
| Surface and catalog | [Gap review](V22_GAPS.md), tests/staff/operations.mjs and commercial suite | Preserve available offers, public pricing and restrictions, and support documented individual agreements. |
| Customer and activity | tests/staff/timeline.mjs, crm.mjs | Lead linkage by keys, 108 older comments, editor conflict, archived profile, scoped pins, private office and field visibility. |
| Calendar | tests/staff/direct-booking.mjs, scheduling.mjs, tests/database/schedule.test.ts | New or existing work, per-crew hours and buffers, slot recheck, atomic failure, replay, correct address after rescheduling. |
| Field to ledger | tests/staff/operations.mjs and settlement.mjs | Accepted inquiry, one order, performed addition and agreement, authenticated Owner issue and payment, one receipt, repeated private downloads. |
| Items | tests/staff/settlement.mjs | Restriction, material requirement, history, replay, stale revision, archive, restore, immutable USD snapshot. |
| Money | tests/database/finance.test.ts and tests/staff/finance.mjs | Exact cents, fractional units, approved discount, test tax, draft conversion, collisions, split receipts, adjustment controls, role denials and MOCK journal. |
| Security | tests/staff/suite.mjs, experiments/auth/auth.test.mjs | Disabled accounts, MFA replay, privileged confirmation, revocation, session expiry, cross-role access, no sensitive values in logs. |
| Recovery | tests/database/drill.ts and [rollback](FINANCE_ROLLBACK.md) | Existing and fresh schemas, migration checksums, pg_dump, encrypted recovery, tamper rejection, pg_restore, business checks, fallback grants. |

Follow .github/workflows/static-checks.yml on a fresh CI instance. After npm ci, run audit, format:check, lint, db:validate and build, then typecheck, test:domain, test:database and test:site. Install the three Playwright engines. Wait for an actual scanner response before test:staff. Finish with test:browser and test:auth. Use the exact synthetic service configuration in CI. The additional loopback port 15432 is reserved for developer machines where 55432 is unavailable. Stage intended files before the tracked-file scanner. Review every skip. Windows screenshots cover the applicable visual baselines.

## Local business acceptance

The separate local evidence pack contains the case matrix, measured capacity report, walkthroughs, UX findings, screenshots and sample PDF set. Reproduce timing from Finance with an authenticated synthetic Owner. Search for an existing client, select a service, review totals and save the draft. Confirm an observed test amount with a second password check. Stop at Paid and independently check the receipt. Automation time excludes human judgement. Perform a separate physical phone trial.

Test the resource envelope with an isolated web service and MOCK delivery process at 0.5 core and 512 MiB each, PostgreSQL at 0.1 core and 256 MiB, swap disabled. Use a separate driver for at least one continuous hour. Vary five website routes at two-second intervals. Concurrently read a long customer history and the overview, submit a synthetic inquiry every 73 seconds and schedule a new synthetic customer every 94 seconds. For each booking retry the same intent, create a separate sample invoice, replay a combined issue and payment, inspect the ledger, download two invoice copies and one receipt. Check database sessions and cgroup memory, CPU, event flags, worker deliveries and response distributions with and without concurrent document generation. This measures low-volume coexistence only.

## Scope of acceptance

The local owner manual is [available in English](OWNER_OPERATIONS.md) and [Russian](BUSINESS_ACCEPTANCE_RU.md). External delivery, unattended production billing, live authentication, paid infrastructure, tax interpretation and physical-device acceptance are outside these checks. The release remains blocked under the [deployment plan](FINANCE_DEPLOYMENT.md).
