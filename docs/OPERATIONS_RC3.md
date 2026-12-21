# CRM Operations 2.2 RC3

Local release candidate only. No deployment, public pricing change, live message or payment. The application version remains the last shipped version. Review the full candidate SHA and CI before requesting a separate Operations decision.

## Server contract

| Profile | Required conditions | Authority |
| --- | --- | --- |
| Existing restricted desk | Existing launch allowlist, no expanded selector | Existing limited Owner routes |
| Operations | CRM_RELEASE_PROFILE=operations, CRM_V2=enabled, OWNER_OPERATOR=enabled, OWNER_DESK_SCOPE=manual, existing staff gates | Operational routes only. Existing hosted authentication stays Owner-only. |
| Recovery | Same prerequisites with CRM_RELEASE_PROFILE=recovery | Selected operational reads only. Apply recovery grants as well. |
| Finance test | APP_ENV=test, CRM_RELEASE_PROFILE=finance-test, unrestricted synthetic staff, isolated test grants | Role-scoped samples and MOCK only |
| Other explicit combinations | Missing or unknown profile prerequisites | Fail closed for writes. A finance-test selector cannot enable hosted billing. |

The hosted rehearsal uses APP_ENV=test and TEST_OWNER_SCOPE=yes. Never take test flags, test accounts, provider configuration or synthetic data into a live environment. Finance is separately denied at routing, request and privilege boundaries. Check the exact SQL grants, including column grants. The shared notes table requires application scope checks. Keep field images, CMS mutations, external reminders and business email outside this decision.

## Upgrade and reversal

1. Check the ledger and active grant state against a clean restore. Stop CRM edits. Preserve intake and the current worker. Record row counts, versions, scheduled jobs, pending deliveries, document high-water marks, the running SHA and the previous profile. Obtain and restore a fresh independent backup before any authorized change.
2. Use an isolated migration principal. Apply only pending migrations through 28. Only in an offline rehearsal with no serving roles, test the launch-compatible grants after generic schema, staff, CRM, notification, CMS and website attribution grants. Apply launch-access, owner-compat-access, owner-desk-access, hosted-operations-access and operations-access in order. The last file asserts finance isolation. Never replay the generic grants against serving roles. For a future authorized change review a restricted-only privilege delta against the actual starting grants, apply it atomically and verify effective privileges before resuming. If that cannot be guaranteed, stop the cutover. Keep migration privileges away from persistent runtime roles.
3. Compare existing rows and documents. Inspect missing address links, legacy author identity and cancelled promises with an operator. Never recreate old reminders, backdate identity or infer customer consent. Verify a retained callback, chosen property, new job, digest, current quote, approval and history. Verify negative checks for other roles, finance, delivery and private images.
4. On any conflict, unexpected change, widened access, failed intake or loss of history, freeze writes. Apply recovery-access and switch to recovery on the compatible build. Preserve the upgraded schema and new arrivals. Reconcile retry keys, pending work, note revisions, callbacks and business counts before re-enabling writes. Use a reviewed restricted-only delta to restore the intended privileges. Do not point an old writer at new reminder semantics or restore over later submissions. A database replacement requires separate approval and isolated replay.

## Operational rules

Conversion explicitly reviews active reminders and keeps uncompleted promises linked. Scope is checked for customer, site, job, visit and note. A reminder revision records the actor, assignment and due time. An appointment derives its location from its own job. First and additional scheduling against an existing expanded-desk job require the current job and visit digest. Creation inside one locked booking transaction has no previous lookup.

The technician cannot confirm a visit or approve their own report. The assigned Owner can review and explicitly self-approve through the existing Owner route. Track actual work dates separately from submission and approval. Repeat booking rechecks today's catalog and eligibility. Copies never reuse approval, payments or the previous price as authority.

## Deferred Finance 2.3

Keep finance off. Issue and payment require current records, review and version checks. Refunds and reversals have different effects. Historical receipts show the original transaction alongside current adjustments. The document library may preload on authorized finance review. The browser starts on demand, uses an offline context per render and shuts down after idle. A second request can receive 429. Test-only delivery is a simulation. Reconcile ambiguous outcomes against the ledger before another operation.

Commercial release requires approved company, tax, warranty, delivery, numbering and correction policies, physical device and print review, separate deployment and recovery testing and an explicit go decision. Never interpret an unconfigured tax rate as a commercial zero rate.
