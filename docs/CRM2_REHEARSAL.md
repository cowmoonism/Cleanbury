# CRM 2.0 migration and application rollback

The [limited Owner run](CRM2_READINESS.md) supersedes the earlier local reactivation step. Rebuild only the restricted profile in a single transaction. Both callback events must remain pending after the Worker pass.

## Scope

The drill uses a disposable PostgreSQL 17.12 server, synthetic records, loopback HTTP, two prebuilt Next.js applications and one-shot MOCK Workers. The baseline is `28c7b89decefe8f93556e641a2e124a5b2738e62` (v1.0.0, 13 migrations). It represents the last reviewed compatible schema. The committed candidate is `32e88ef4bf4a56a990847f0a84cfaf534af1141d`. The running hosted revision, data, infrastructure and backup service were outside this drill. No production connection, real messages, charges or customer documents are required.

The candidate adds six migrations. The first four implement the owner workflow, operations, work resolution and withdrawal. The last two, `20261218050000_delivery_pause` and `20261218060000_addition_checks`, correct destination pause handling and validate addition history. The migration ledger must end at 19 completed entries matching the filenames and SHA-256 checksums, with no unfinished entries. A second deploy must leave the same ledger.

## Observed local run · December 17, 2026

The first two observations used working snapshots over `79528a9`, before and after correcting the response to a database interruption. The third used the committed runner and fresh Git archives of the baseline and `32e88ef`. All 21 changed application and Prisma files in the candidate archive matched the Git objects for that commit. Subsequent workspace changes were excluded. Next.js reported multiple lockfiles in the nested build directories. The runner verified byte-identical lockfiles before both builds, which passed with Node 24.19.0, Next.js 16.5.1 and Prisma 7.10.1.

Timings exclude checkout, build and image retrieval. Other local activity was uncontrolled. These observations cannot isolate the effect of any individual change or predict hosted recovery times.

| Checkpoint | Before fix, s | After fix, s | Committed `32e88ef`, s | Clock starts |
|---|---:|---:|---:|---|
| In-memory dump, isolated restore, digest and foreign-key verification | 0.804 | 0.837 | 0.749 | Before dump |
| Six migrations, ledger validation and permission refresh | 4.350 | 3.632 | 3.208 | Before deployment to the test database |
| Old Web health response | 1.286 | 1.831 | 1.688 | Before candidate stop |
| Website and authenticated reads, including new jobs and leads, verified against the snapshot | 5.283 | 10.168 | 5.334 | Before candidate stop |
| Rejected writes, receipt replay and a newly accepted website inquiry visible in CRM | 5.497 | 10.478 | 5.545 | Before candidate stop |
| Three pending website deliveries completed by the older MOCK Worker | 6.107 | 11.520 | 6.338 | Before candidate stop |

The last four timings are cumulative. They include grant changes and local process starts. A separate fresh MFA login waited for the next TOTP step after these timings. There was no database restore on the rollback path.

**Committed run passed.** Both reproduction commands exited successfully. The schema advanced from 13 to 19 migrations and the verified foreign-key count increased from 39 to 47. Both intentional connection interruptions returned HTTP 503. Unauthorized edits still returned HTTP 403. Replaying the interrupted operations produced no duplicate jobs or leads. The old application read the new records, the Owner completed a fresh MFA login and the re-enabled candidate processed the current due callback once in MOCK.

## Reproduction

From a clean, reviewed candidate checkout with the baseline commit available, install the locked dependencies. Use Node 24, Git, tar, a local default Docker context and the pinned PostgreSQL image already cached locally. Run these from the repository root.

```sh
node scripts/rc2-rehearsal.mjs build
node scripts/rc2-rehearsal.mjs
```

The [runner](../scripts/rc2-rehearsal.mjs) archives the baseline and HEAD separately under the ignored `.local/rc2-migration` directory. It skips uncommitted changes. Both copies use the same lockfile and locally installed dependencies. Only the copies change the development database port allowance to 55678. Prisma clients, site projections and Web builds stay in those copies. The local Web port is 17878. The runner generates isolated authentication keys, creates separate database roles and keeps the archive in memory. PostgreSQL uses temporary storage and stops on exit. Local builds and synthetic test mail may remain in that ignored directory. Keep it out of release artifacts.

## What the checks establish

1. The baseline accepts a synthetic website inquiry, processes its MOCK delivery and enrolls an invited Owner with TOTP. Existing fixtures include customers, properties, jobs, scheduled, active and completed visits, an assignment, an internal submitted estimate, two finance events, a published CMS projection, 110 site revisions, 25 service records and 12 prices. Generic local grants are required to prepare these synthetic fixtures.
2. Before upgrading, the runner dumps the baseline and restores into a second database. It compares counts and SHA-256 digests of sorted row images for every public application table and checks the 39 foreign keys for validation and missing parents. On the restored copy it deliberately tests an active visit with no crew, two active reservations for one technician and a zero-cent legacy proposal. The relevant migrations must reject those conditions. The conflicting proposal must remain intact.
3. On the primary synthetic database, deploy applies all six migrations and refreshes the grants. Legacy column digests must match before any application resumes. The test checks 47 foreign keys, the active crew reservation, initial unconfirmed sites and the completed job and visit addresses. A backfilled closed address is the best available legacy value. It cannot establish historical confirmation.
4. The pre-CRM 2.0 application and Worker use the upgraded database with restricted launch grants. The test reads the homepage, service selector, admin, lead, customer, property, job, catalog and notification endpoints. It accepts another website submission and processes it. Development grants are restored only in the isolated database for the new desk. Hosted grants intentionally prevent this mode.
5. With CRM 2.0 active, two new website submissions arrive. One receives a logged call and callback. The second has a phone and no email. SQL verifies normalization and leading zeros. The test advances the callback into the past, retaining its superseded operation. It takes a new snapshot, excluding session, throttle, security log, Worker heartbeat and intake rate counters that change on access.
6. Application rollback stops the candidate, retains the database and starts the older build with read-only CRM grants. Reloading the new records and attempting a prohibited site edit must leave all compared digests unchanged. An identical phone-only retry returns the original lead. A fresh submission succeeds. The legacy Worker must leave both callback envelopes untouched while delivering the outstanding website events. A new Owner login with a fresh TOTP succeeds.
7. Returning to the isolated candidate restores the contact history and estimate view. Only the current due callback is eligible for MOCK delivery. The drill also disconnects the dedicated intake role and blocks reconnection temporarily. The public route must return 503 without a saved lead. Retrying twice with the original key after recovery must return one persisted lead with an audit entry, website submission and outbox event.

## Return and interruption checks

The upgraded database contained ten prior leads, five customers and five properties. Two converted inquiries used the legacy internal test format with synthetic dates one and twelve calendar months earlier. Their envelopes had no website submission and stayed outside website delivery. For each, a new manual inquiry, confirmed conversation, search by email, deliberate selection of the existing site including Unit 3, reconfirmation and separate booking reused the original customer and property. A second identical request returned the same job ID. Both new jobs remained readable after rollback. The dates are simulated. No annual automation or recurring appointment is implied.

One booking was deliberately interrupted after conversion while the CRM database connection waited to insert its job line. Only that blocked backend in this disposable server was terminated. Counts and digests for Lead, LeadWork, Activity, Customer, Property, Job, JobLine and CrmIntent were identical after rollback. Retrying with the same key and version completed the booking. The first confirmed interruption exposed an incorrect HTTP 403 for an infrastructure failure. An isolated Prisma reproduction identified the underlying PostgreSQL shutdown code `57P01` inside a `P2039` adapter error. The final run verified HTTP 503 with a safe retry message. Prohibited edits during fallback still returned 403. A prior attempt that missed the blocked transaction was excluded from these timings. The runner now asserts an actual waiting insert lock and successful backend termination.

## Recovery boundary

Use this sequence only as input to a separately approved release plan. Before changing versions, verify the actual release SHA, migration ledger, approved privileges, restorable encrypted backup, key custody, outstanding leases, callbacks and active visits. Resolve crew and addition history conflicts through audited business review. Keep writes stopped on an unexpected migration, lock failure, incomplete ledger or privilege mismatch.

1. Drain Web and Worker. Preserve the upgraded schema, configuration, keys, outbox, finance history and all arrivals. Disable `CRM_V2` and `OWNER_OPERATOR` on both processes. A flag alone leaves old write paths available.
2. In the drill the migration owner applies the **candidate** access, staff, CRM, notification, CMS and launch SQL files in that order, then [rollback-access.sql](../prisma/rollback-access.sql) last, while application processes are stopped. The rollback script rejects residual CRM write or function privileges and Worker callback access. Do not run old grant files, reopen generic development privileges to running services or revert the schema. Keep the CMS role disabled for hosted use.
3. Start the reviewed compatible Web and Worker builds. Check readiness, public inquiry acceptance, receipt replay, restricted Owner reads, MFA, event age, failure states and heartbeat using approved methods. Any real probe or notification needs separate authorization. Suspend CRM writes for the entire fallback. The old interface cannot reconcile v2 additions or callbacks. Review overdue work and ambiguous delivery attempts privately before resuming.
4. Restore write access only after a reviewed forward fix and fresh permission checks. A database restore is a separate incident procedure on a fresh target. Reconcile every newer write before any cutover. Never overwrite the active database with the pre-upgrade snapshot.

The drill uses local development settings and simulated delivery. Hosted timing, rolling mixed-version writes, large-table locking, independent off-site recovery, point-in-time recovery, live Telegram delivery, real payments and the identity-provider recovery process remain **NOT VERIFIED**. Local success does not authorize a deployment.
