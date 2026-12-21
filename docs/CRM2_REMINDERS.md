# CRM 2.0 callback and Telegram acceptance

## What runs

An Owner callback is a staff task. The callback and its `lead.followup` outbox event commit together. Snoozing or rescheduling gives the task a new operation UUID and enqueues that revision. Completing or cancelling one task leaves the other tasks intact. Final refusal cancels open and snoozed lead callbacks. With migration 27, conversion preserves open promises. The Operations booking review records Keep, Complete, Cancel or Reschedule for each promise against its current revision. A retained reminder follows the customer and job. Earlier migrations cancelled it on conversion. The separate date-only legacy follow-up field does not create a timed reminder. No customer outreach is enabled.

Only a local Worker on `MOCK` with `CRM_V2=enabled` can process these tasks through the application. `claim_callback()` locks the current due operation and its outbox row with `SKIP LOCKED`. RC2 keeps both locks until the local simulation and its result commit. A concurrent edit that wins first suppresses the old event. If the Worker wins first, the edit takes effect after the simulated delivery. A later edit cannot recall a delivered notification. Superseded operations remain in the audit trail and cannot be claimed. Count actionable reminders by joining the active callback to its current operation, never by counting all pending outbox rows.

The website path commits its lease **before** network I/O. A positive response must include the expected destination and a valid message ID. Invalid receipts, lost acknowledgements, opaque gateway errors, timeouts and expired leases need reconciliation. They do not cause automatic replay. A connection establishment failure or an explicit temporary provider rejection can retry up to five total claims per cycle. This system offers no exactly-once delivery guarantee.

## Verification

Run `npm run test:domain` for the adapter and `npm run test:database` in the disposable CI environment. [The database drill](../tests/database/drill.ts) invokes [the reminder tests](../tests/database/rc2-reminders.ts) only after verifying the original restored data. The tests use synthetic records, a scoped Worker role and an in-memory HTTP substitute. The test changes selected timestamps on this isolated copy to accelerate long waits.

| Scenario | Evidence and boundary |
|---|---|
| Creation, rollback and due time | Event due time equals the persisted UTC instant. A rolled back task leaves no event. A future task is skipped. The database clock passes a one-second deadline and both attempts start at or after it. Disabling the flag prevents processing. |
| Recovery | A temporary failure leaves a durable retry. After advancing the retry time, a fresh Node process finishes the same operation. The CI drill starts `scripts/worker.ts --once` twice. An interrupted local simulation rolls back safely. A separately committed expired lease is marked ambiguous and its old proof is refused. |
| Multiple tasks and downtime | Overdue synthetic tasks drain in due order after an idle period. The calendar fixtures simulate midnight, New Year and summer and winter offsets in America/New_York. Nonexistent and ambiguous civil times are rejected. |
| Stale work | Tests cover a snooze, a cancellation, completion, rescheduling a pending retry, conversion, and final refusal with both pending and future callbacks. Three concurrent claims produce one local result. Row-lock checks exercise both orders of a Worker and an edit. |
| Exhaustion and uncertainty | Five consecutive transient failures stop the event. An explicit HTTP 503 rejection and connection refusal retry. A missing response and an opaque 502 stop for review. A successful fake acknowledgement stores the provider receipt. |
| Rate limits | Both positive JSON retry_after and HTTP Retry-After are considered. Use the longer delay and local backoff. Test a shared pause, a fifth-attempt 429, a distinct TEST-linked callback that pauses only MOCK, and an over-budget delay. |
| Transport boundary | Telegram refuses the internal callback projection before HTTP. Worker direct reads of Callback are denied. The hosted grants revoke the callback claim function. Real callback transport and external receipt remain NOT VERIFIED. |

The local fault reproduction used PostgreSQL 17. A 120-second 429 on claim five previously left 86,360 seconds of shared pause about 40 seconds after the response. The same test after migration observed the expected remaining interval of 110 to 121 seconds. The exhausted event stayed failed. The regular [staff suite](../tests/staff/operations.mjs) separately covers the Owner interface.

## Migration and rollback

Apply [20261218050000_delivery_pause](../prisma/migrations/20261218050000_delivery_pause/migration.sql) after the CRM migrations using the migration role in the approved release sequence. Drain the Worker and confirm the backup and restore rehearsal first. A five-second lock timeout limits waits. Investigate contention before retrying a failed migration. The migration moves rate-limit handling into the lease-checked finish function and retires the obsolete attempt trigger in the same transaction. It preserves the function signature and existing roles. No row is rewritten. Previously scheduled pauses remain in effect. Reapply reviewed grants and check role boundaries, heartbeat and pending age before resuming.

For an application rollback, retain the migrated function, all operations and attempt history. Stop the v2 Worker and disable v2 writes. Keep website delivery on the reviewed compatible Worker. Reconcile pending callbacks manually while the legacy UI is in use. Never clear a pause, replay an uncertain send or delete history as a recovery shortcut.

## Operating limits and release gates

- **Hosted callbacks remain blocked.** The current dispatcher prioritizes website traffic, so continuous website backlog can delay MOCK callbacks. A future hosted design needs an approved private destination, separate scheduling and latency monitoring, a durable send boundary, a final current-operation check and reconciliation for edits racing with a network request. Do not hold the local simulation transaction across a real HTTP call.
- **Owner review remains necessary.** Keep using the CRM as the source of truth. A failed website notification does not undo acceptance. Review the attempt and destination privately before considering an authorized retry. An exhausted event stays failed after a destination resumes. Delays over one day stop the event and need operator review. A completed task and its delivery outcome are independent.
- **Retention remains open.** Superseded events are retained. Review growth, stale alerts and approved retention before hosted rollout. Do not grant general access to Callback or queue history to the Worker.

## One real check after separate written approval

This is an unexecuted procedure. It authorizes no message. The existing [interactive test](../scripts/telegram-test.ts) may retry up to five times and accepts only synthetic website submissions. **Do not run SendTest for a one-attempt probe.** A website probe cannot validate live callback transport.

1. Obtain explicit Owner approval for one new synthetic operation, one send attempt, the private test destination, the recipient and the time window. Confirm the chosen event type. For a callback, first review an isolated TEST-only adapter and database claim restricted to that exact synthetic callback operation. The current internal projection must remain rejected by the website adapter.
2. Prepare and review a separate one-attempt runner. In an isolated test database require an exclusive operation guard, a fresh UUID, a current synthetic fixture, one lease and no background consumer. Test with a fake endpoint that a timeout, 429, 5xx or restart cannot invoke a second send. Leave prior guards intact. Keep ordinary Web and Worker settings unchanged.
3. Verify the dedicated bot, private destination, minimal permissions and no competing poller using the [private channel checks](TELEGRAM_INTEGRATION.md). Use the protected local profile only. Stop on ambiguity or unexpected membership. Never expose a credential, raw response, destination identifier or customer data.
4. Within the approved window, send a single clearly labelled synthetic staff notice with a random reference and no contact details or notes. Disable retries and redirects. Record only the redacted outcome, attempt count and timestamp in the acceptance report.
5. Require a positive receipt for the expected destination, one committed result and the Owner's private confirmation of a single visible message. On uncertainty, preserve the guard, stop and reconcile without sending again. Close the runner, confirm MOCK isolation and retain evidence under the approved policy. A new attempt requires a new decision.
