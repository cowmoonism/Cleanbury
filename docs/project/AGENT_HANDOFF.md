# Cleanbury engineering handoff · Workflow and Receipt RC2

Snapshot dated 2026-12-23 UTC. Recheck GitHub and service deployment metadata at the start of each release review. A tag, a merged PR and a running deployment answer different questions.

## Current state

| State | Scope and evidence |
| --- | --- |
| RELEASED | Website 2.0 and Operations 2.2.0, PRs 39 and 40, tag v2.2.0 at efdb9ca. Owner authentication and active-session update #41 reached main and Web at b853c1b. Read-only service inventory on December 23 at 09:13 UTC showed Worker 4695aba and automatic deployment off for both. No claim about which people have signed in. |
| IMPLEMENTED | Draft [#44](https://github.com/cowmoonism/Cleanbury/pull/44), feature/operations-v221, targets 2.2.1. Direct completion and audited exceptions on migration 29. Can ship independently after release review. |
| TEST ONLY | Draft [#45](https://github.com/cowmoonism/Cleanbury/pull/45), feature/quick-receipt-v230, targets 2.3.0. Quick Receipt and Quick Sale use synthetic records, SAMPLE PDFs and existing 28 migrations in isolation. Rehearse the combination with 29 separately. |
| PLANNED | Separate Operations production review, protected restore and device acceptance. Record fresh PR commits, CI results and deployment evidence before changing this table. |
| BLOCKED | Commercial Finance, customer delivery and historical collection posting. Neither candidate authorizes deployment. |
| DEFERRED | Analytics #38, invitation infrastructure #42 and initial authenticator QR #43 are separate drafts. No dependency on their approval. |
| SUPERSEDED | README.txt describes the v0.2.0 static archive. CRM2_RC2, OPERATIONS_RC2 and OPERATIONS_RC3 describe earlier milestones. Earlier 21-migration instructions and references to a single Owner are historical. Preserve their evidence. |

The Operations release candidate now carries version 2.2.1. Its version does not attest to deployment. After RC2, validation rejects invisible correction reasons and inconsistent completion of required work. A stale partial-close form must reload and obtain explicit confirmation. Recheck staff, device, recovery and full Operations load evidence on the revised tree. Reconcile new main commits instead of resetting a candidate. Private workstation records are under .local/workflow-receipt-rc2 and .local/v221-production-release, outside Git.

## Architecture and rules

- [Data model and database identities](../DATABASE.md), [API](../API.md), [authentication](../AUTHENTICATION.md) and [role matrix](../RBAC.md) describe the Next.js application, Prisma, PostgreSQL and the separately deployed Worker. Validate origin, MFA, live session, role, assignment and version on the server. Keep change events and writes in one transaction. Preserve idempotency on replay.
- [Business facts](../BUSINESS.md) and [treatment review](../TREATMENT_REVIEW.md) govern pricing and restrictions. Keep all 23 eligible positions, including the eligible $279 Fresh Home Bundle with $40 savings. No restricted treatments through custom items. A website request is an inquiry. Commit the lead with its outbox event.
- [Scheduling](../SCHEDULING_DISPATCH.md) governs Eastern calendar dates, UTC instants, crew history and dispatch conflicts. A completed visit can leave work outstanding. A technician submits for review. The assigned Owner may approve their own eligible work explicitly. Unknown service times remain unknown.
- [Financial records](../FINANCIAL_MODULE.md), [permissions](../FINANCE_PERMISSIONS.md) and [open decisions](../FINANCE_DEPLOYMENT.md) govern integer cents, immutable documents and corrections. Never infer tax or replace a missing payment date with the recording date. See [debt register](../TECH_DEBT.md), [tasks](../TASKS.md) and [roadmap](../ROADMAP.md).

## Profiles and local verification

Use Node 24, Python 3.11 or newer and disposable PostgreSQL 17. Follow the revision's .github/workflows checks. Use a clean independent worktree. Keep all live settings, private mail, exports and profiles outside the checkout. Stop any operation whose destination cannot be verified.

1. Run `npm ci --strict-peer-deps`, `npm run db:validate`, `npm run build`, `npm run typecheck`, `npm run lint`, `npm run format:check`, `npm run test:domain` and `npm run test:site`. The JavaScript ESLint rules do not cover TS or TSX. Install the three pinned Playwright browser engines and run `npm run test:browser`.
2. For local exploration use [the synthetic demo](../CRM_DEMO.md). For the complete exercise follow [testing](../TESTING.md) and the CI workflow in a fresh cluster with separate fixture credentials. Run the database drill before the staff suite. Keep authentication experiments on their own database. Use a working scanner for private media. No external messages.
3. Use CRM_V2 enabled, authorized Owner-Operator, manual Owner desk, CRM_RELEASE_PROFILE operations, restricted grants applied last, MOCK intake and Telegram disabled. Require denial of finance and item writes, PDF access and financial reads. For Finance use a separate test cluster with the finance-test profile under APP_ENV test. Never reuse its grants on hosted services.
4. Verify the two PR heads independently. Create a disposable integration worktree from #44 and merge the exact #45 commit locally. Review shared route, job and customer actions, My Day, receipts and API types. Test completion, remaining work, duplicate retries, split tenders and reprints. Snapshot the Git trees, migration hashes, lockfile and Docker IDs before load. Repeat the affected soak after a runtime change.

## Release controls

PR, successful CI and resolved discussions are mandatory. Approval of a development task grants no authority to deploy. Use [release evidence requirements](../OPERATIONS_RELEASE_RECORD.md) and [recovery procedure](../DISASTER_RECOVERY.md). Preserve the current Worker, website intake and 7D review. A new production window needs explicit approval, a fresh encrypted backup verified outside development, checksums for 28 prior migrations, runtime grants, a quiet editing interval and a reviewed fallback. Apply 29 through the migration role only. Reconcile before reopening edits. No automatic restore over new writes. Monitor for one hour and review again at 4 hours, 24 hours and 7 days. No scheduled jobs or paid resources are part of RC2.
