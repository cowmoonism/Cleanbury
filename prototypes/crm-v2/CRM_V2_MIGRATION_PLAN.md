# Staged adoption proposal

No deployment, migration, new environment or infrastructure is part of this prototype. Keep PR #27 independent. Decide whether to adopt its reviewed behavior before implementing new commands.

| Phase | Work and decision | Acceptance gate | Rollback |
| --- | --- | --- | --- |
| 0 · Owner review | Try A–H without coaching and record confusion. Confirm terminology, quote authority, calendar defaults, self-review and reminder policy. | Owner accepts or annotates each task including phone tests. | Keep current CRM. Reset local data. |
| 1 · Read-only pilot | After approval, create an internal, default-off flag, preserve /admin/crm paths and staff deep links, adapt shell, Home and lists. | Compare counts and links with old UI. Test MFA expiry, access denial, object scope, keyboard and mobile. | Disable flag, retain old URLs and screens. |
| 2 · Intake and callbacks | Add audited contact outcomes and versioned tasks only after schema review. Maintain original intake. Keep all delivery simulated. | Repeated calls, opt-out, DST, concurrent edits, ownership and intake/outbox regression pass. | Disable writes, retain new events for reconciliation. |
| 3 · Booking and dispatch | Reconcile candidate commands. Require explicit linking, verification and immutable approved prices. Validate assignments and travel under the existing lock. | Retry submits create one receipt and visit. Race two schedulers. Verify unknown addresses, mixed scopes, days off and reduced permissions. | Switch routing to legacy flows. Preserve job and assignment history. |
| 4 · Field | Add My Day on top of existing authorized projections and report decisions. | Owner self-approval, separate staff review, revocation after reassignment, return visit, offline interruption and private file controls pass. | Disable new field entry points. Resume existing portal with original reports. |
| 5 · Finance and analytics | Read-only documents first. Permit commands only under separate policy gates. Reconcile invoice totals, payments and refunds before adding reports. | Exact cents, immutable lines, no unauthorized export, duplicate and refund guards. Explain every total against an independent fixture. | Disable surfaces independently. Never delete payment entries. |
| 6 · Limited rollout | Only with fresh authorization and reviewed PRs. Rehearse restore, migration, rollback, monitoring and route compatibility. | Security, accessibility, backup, CI and owner acceptance all pass. Confirm current cost and no new services. | Revert flags and compatible code. Preserve all accepted writes. |

## Data safety

Prefer additive nullable columns and new append-only events. Test against synthetic fixtures, then rehearse with an authorized isolated recovery process. Keep previous readers compatible during transition. Version writes, reconcile counts and sums, backfill in bounded transactions and audit every correction. Leave uncertain values unknown. Never load a browser fixture into a business database. Require separate approval for destructive operations. A restore is a last-resort incident procedure after reconciling writes.

## Debt by priority

- P0 before integration. Replace client-trusted transitions with authenticated transactional commands, optimistic versions, idempotency and assignment checks. Distinguish service eligibility from a salesperson's provisional amount.
- P1 before pilot. Split the combined TSX compilation unit into typed view models and commands. Add strict type checks, field-level errors, interrupted-form recovery, concurrency handling, safe timezone conversion, complete empty/loading/error behavior and accessibility tests on physical devices.
- P1 before reports. Resolve job versus visit attribution, discounts on mixed estimates, time and expense approvals, refund semantics and task retention. Validate performance under the existing service limits.
- P2 after measured demand. Consider saved searches, pagination, multi-stop optimization or larger team tools. No new vendor or charge is assumed.
