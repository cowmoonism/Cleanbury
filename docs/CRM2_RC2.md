# CRM 2.0 · Release Candidate 2

Historical local acceptance. See the [later production readiness decision](CRM2_READINESS.md) for updated controls, live inventory and remaining blockers.

December 17, 2026 · Draft PR #29 · Integration branch only

**GO for isolated Owner evaluation. NO GO for hosted activation.** This decision concerns the new desk. The existing public intake remains a separate service contract. There is no release tag, hosted flag change, migration, merge or deployment in this evaluation. No tariff, catalog, public copy, warranty or customer contact changes.

## Evidence and scope

- [All 88 cases](CRM2_TRACE.md#rc2-results) compare like-for-like assertions. RC1 had 64 PASS, 14 PARTIAL, 9 SIMULATED and 1 BLOCKED. RC2 has 71 PASS, 5 PARTIAL, 11 SIMULATED and 1 BLOCKED. Seven prior partials now pass their defined scope. Two moved to controlled historical dates. These counts are overlapping assertions.
- [Mobile comparison](CRM2_MOBILE.md), [outbox and one-attempt approval procedure](CRM2_REMINDERS.md), [timed migration, rollback and reactivation](CRM2_REHEARSAL.md). The workstation acceptance package holds the Russian report, screenshots, comparison charts, aggregated measurements and final CI references. Raw logs, credentials, demo sessions and database images are excluded.
- Code baseline `79528a9`. Test runtime is Next production output with test configuration. Every user, lead, appointment, event, report and money example is synthetic. Both workflow triggers on `32e88ef` passed 31 steps per run. Use the checks on the actual current head for final evidence. The timed migration drill covers `32e88ef`. Later UI chunk splitting and scheduling feedback changes leave migrations, grants and pricing unchanged.
- Read-only provider observations showed Web at `28c7b89` and Worker at `3f06e89` with one enabled 0.5 CPU / 512 MB instance each. The delivery implementation, Worker entry point and migration paths did not differ between those two commits. The local rollback drill uses the Web baseline for both processes. PostgreSQL 17 reported available at 0.1 CPU / 256 MB with 5 GB, no HA. The approved baseline remains $21.50/month. No bill or overage forecast is inferred from the plan.
- Public health and privacy returned HTTP 200. The local health and backup tasks reported exit 0. Five encrypted artifacts were observed. The 10:21 UTC artifact matched its recorded SHA-256. There was no decryption, hosted query, private record inspection, access change or production notification. An integrity check alone cannot prove restorability.

## Scope, approval and history

Requested scope stays on the original lead. Quoted scope and preliminary cents live on the job. A verified Owner may replace an unstarted eligible quote with zero or one future visit, with reason, customer approval, fresh pricing and current object versions. The transaction cancels the old reservation and job, creates a linked successor and preserves the former snapshots. A stale or conflicting request rolls back. The old inquiry cannot start an unrelated second chain while a replacement is open. Visit instructions are cleared on material site changes. Reconfirm before travel.

After work begins, use a separate proposal with positive cents. Consent, refusal and withdrawal have distinct histories. Confirming performance references an active visit and revision. The submitted report, accepted work and financial state are independent. A pre-approval correction records a reason and history, preserves the prior checklist version and requires another submission. Manager self-review remains denied. The assigned Owner reviews their own submission explicitly through the visit. Completion is a separate audited action. Historical work stays intact. Record new work in a separate order after completion. Never revise an approved financial document through booking.

## Independent review

| Role | Finding and action | Recheck |
|---|---|---|
| Backend | Callback lease races, restart and shared destination pause. Hold the local simulation lock through completion and enforce the pause when finishing. | Real PostgreSQL, MOCK transport, competing clients and fresh processes. |
| PostgreSQL | Broad writes and invalid legacy proposal state. Reduce insert columns and validate decisions, amounts and actors. | Drill with bad data, ledger, grants and 47 foreign keys. Direct SQL coverage is incomplete. The application role still relies on trusted server transitions. |
| Application security | Stale site instructions, authorization evidence, replacement collisions, changing checklist and odor confirmation. | Static second review cleared the three late P2 findings. Restricted, guest and technician denials and correction history exercised. No external audit. |
| Mobile UX | Contact outcome, stale warnings, target sizes, active work priority and confusing closeout. | Matched browser measurements and 143 layout cases. The original target-size failure was fixed. |
| QA | Lost connection during conversion looked like a permission failure. | HTTP 503 on two controlled disconnects, unchanged digests, successful retry and HTTP 403 on denied writes. |
| Independent Owner | Own report offered unusable manager actions. Active work was hidden after travel. | Two local journeys using only the interface. Second journey returned a report with a reason, edited it, approved it and closed the order separately. Both revisions survived. No financial entries. |

The last walk found a stale working-hours message. Slot conflicts now carry a dedicated discriminator. The booking test rejects 07:45, checks unchanged database counts and verifies that changing time clears the warning. A connection failure still advises reconciliation. A paused unsaved report requires a discard decision. Saving a draft across tab loss remains outside this scope.

## Residual review of the 24 earlier exceptions

| Case | Cause and business exposure | RC2 action, evidence and remaining gate |
|---|---|---|
| Business 03 | Phone-only website persistence had been inferred from manual entry, risking missing contact. | Verified phone-only POST and replay after rollback. Closed. |
| Business 07 | Immediate re-entry missed a delayed return and potential split identity. | One-month seeded history, same identity and unit. B, elapsed time simulated. |
| Business 15 | Multiple job lines did not prove separate duct and dryer quote conversion. | Verified $279 to $319 replacement with two lines and unchanged prior order. Closed. |
| Business 27 | A second slot alone could mask a blocked second report. | Two report approvals on the same order and a cancelled slot. Closed. |
| Business 32 | No elapsed year or automatic maintenance. | Year-old fixture reused, dated callbacks tested. B for manual use, C for recurring automation. |
| Business 34 | A rejected request did not establish crash safety. | Actual interrupted database operation and replay in isolation. Closed locally. |
| M | Multiple live crews could conflict. | Competing bookings and unique active crew guards tested. B for a single Owner, A before team expansion. |
| O | Emulation cannot predict keyboard and device lifecycle. | Eight widths and two independent agent workdays. B with known fallback, C for real device trials. |
| CRM-05 | Uncontrolled scope changes could rewrite historical rates. | Linked pre-work replacement, audited extras, new orders for later work. Closed in eligible scope. |
| CRM-07 | Duplicate confirmations and fragmented history. | Separate visit and job histories with predecessor links, replay and cancellation. Closed for operational history. |
| CRM-08 | Additional revenue could be mistaken for collected money. | Evidence and performed work tested. B for preliminary totals, D for ledger reconciliation. |
| CRM-11 | Geographic proxy gaps could lose legitimate leads. | Manual verification and proof invalidation. B for manual resolution, C for full postal validation. |
| CRM-12 | Long phone conversations and interrupted entry. | Booking, focus, changed input, network and navigation checks. B until native hardware review. |
| CRM-13 | An unattended screen could show outdated work. | Local clock, rollover simulation, aging warning and server rejection. Closed for these assertions. Refresh to see edits from other sessions. |
| Business 11, 12 | No inbound phone or SMS transport. An entered note is evidence of staff entry only. | Both simulated, B for manually logged contacts. C before automating inbound communication. |
| Business 29, 30, 31 | False settlement, reversal or refund could harm customers. | Three separate synthetic ledger checks. D, no commercial effect. |
| Operator 25 | Synthetic restricted scope cannot attest hosted permissions. | Verified local denials. A, read-only production role and ledger attestation remains necessary. |
| B | Network, concurrency and stale events risk a missed callback. | MOCK suite and new processes. A before live callback delivery. |
| N | Midnight could hide unfinished work. | Shifted fixture, resumed and approved. B, a real overnight field shift remains unobserved. |
| CRM-10 | No external payment verification. | Synthetic reversals only. D. |
| CRM-09 | Credit authorization and accounting policy absent. | Remains BLOCKED, D. No credit, tax, charge or actual invoice activation. |

## Postal coverage

Recomputed the exclusive state sets using the [Census 2020 national county relationship file](https://www2.census.gov/geo/docs/maps-data/data/rel2020/zcta520/tab20_zcta520_county20_natl.txt) and the two leading digits of each nonempty county GEOID. Source SHA-256 `3ed41278d637dc249e0323306f68be8a6c234e3090f4de88ef328dee71aeaaaf`. All 288 CT, 539 MA and 80 RI single-state ZCTAs matched the internal list. The federal government geographic data are used as factual reference under [17 USC 105](https://www.copyright.gov/title17/92chap1.html#105). No proprietary postal address file or geocoder was added. [Census methodology](https://www.census.gov/programs-surveys/geography/guidance/geo-areas/zctas.html) explains the coverage limits.

A city alias does not determine eligibility. The fixtures cover Glastonbury, Agawam, Providence, Storrs variants, Unit 3, Apt 3, leading zeros, ZIP+4, incomplete locations, a known mismatch, 02861 on the MA/RI boundary, 06390 in NY and 05501 requiring review. A missing area inside the supported ranges triggers manual review. A mismatch requires correction before dispatch. An inquiry can still be retained without a complete street. Ask the customer to verify the physical location. Postal deliverability and every possible alias remain NOT VERIFIED. There is no travel fee.

## Resource investigation

The prior 486.14 MiB observation was Windows Web RSS under a different test. The new measurement is a local Linux container running production output with APP_ENV=test and synthetic data. Public website rendering uses its standalone route and static markup. It reads a generated layout and avoids a process-wide customer cache. Authenticated CRM replies remain private and no-store. No timer refreshes authentication in the background. Search uses a 220 ms delay, stale results are ignored, and timers and focus listeners are cleaned up. Dashboard and route queries select different data. My Day avoids queue work. The unscheduled projection selects at most one completed visit per job. Open queue size can still grow unbounded.

The first split moved PDF, finance and field processing behind server-side authorization. The CommonJS cache during local tests fell from 499 to 482 entries. This does not measure all bundled modules. The later browser split moved both Finance and Ledger dynamic imports across a client boundary. The administrative page chunk changed from 152,139 to 134,025 bytes on local webpack builds. Chromium observed one public script at 18,125 decoded bytes, six on Dashboard and My Day at 607,423 bytes each, and seven on Finance at 625,650 bytes. The financial component chunk was absent on the first three routes. The staff bundle is still substantial.

Reproduce only in a disposable Linux network namespace with a loopback-only PostgreSQL 17 server on port 55432, the isolated `cleanbury_domain_test` fixture, verified synthetic Owner with a linked work profile and two MFA sessions. Preserve database ownership by the migration role on restore. A separate setup attempt with the wrong database owner failed login and was excluded. The application role never owns the database. Limit Web to 0.50 CPU and 512 MiB without swap, PostgreSQL to 0.10 CPU and 256 MiB. Use the local configuration, CRM_V2 and OWNER_OPERATOR, MOCK and separate roles. Do not use hosted secrets or customer data.

Preload [telemetry](../scripts/rc2-memory.cjs) only for the test Web process on loopback port 17848. The [driver](../scripts/rc2-load.mjs) runs with dependencies in /app, a profile label then seconds as arguments. Its standard input is an in-memory synthetic login fixture supplied by the private harness. It signs in twice, mixes server-rendered pages with API calls, inserts leads, checks exactly one matching website outbox event and uses fixture-only dates to verify booking replay, work, report, approval and close without finance. It does not run a live Worker. Snapshots include GC, RSS, heap and external memory. ArrayBuffers contribute to external memory. Sampled cgroup usage and process RSS are different measures. Connection maxima are sampled across application roles. The configured limits are three for auth and two per other Prisma pool, with a 30-second idle timeout. The 224 MiB old-space limit is experimental and does not constrain total RSS.

Short Linux probes on pre-commit snapshots with the same request pattern showed RC1 peak sampled RSS 297.73 MiB and RC2 warm 293.16 MiB. Heap maxima were 129.71 and 107.93 MiB. Maximum overview payload changed from 190,656 to 170,388 bytes. Traffic p95 was 241 and 415 ms respectively. A warmer process did not make every metric faster. The long-run image predates final error routing, mobile revisions, own-report amendments, search and client splitting. The workstation report distinguishes the matched short runs and the hour trial. Do not attribute differences between different builds or hosts solely to an old-space cap.

## Production prerequisites

| Gate | Current evidence | Required exit and owner |
|---|---|---|
| A1 Approval and scope | Draft, hosted desk denied by design | Owner separately authorizes a reviewed release, single account scope, exceptions, downtime and rollback. Confirm required checks and resolved threads on the exact commit. |
| A2 Production inventory | Service metadata only | Operations verifies current SHAs, installed checksums, database ownership, roles, grants, key custody, backups and aggregate integrity without exposing record contents. Stop on drift. |
| A3 Least privilege | Development grants support tests. Restricted scope denies operations | Engineering delivers and reviews a hosted Owner projection in a separate change. Test positive actions and denials for all flags and legacy routes. Keep finance, private uploads, staff expansion and CMS writes gated. No generic development grants on a running service. |
| A4 Recovery | Synthetic PostgreSQL restore and rollback passed | Confirm a fresh independent recoverable backup and protected application keys, an acceptable outage window, write freeze and compatible fallback. Rehearse mixed versions or prevent overlap. |
| A5 Scheduling and notifications | MOCK only, existing website path separate | Owner accepts dispatch rules, checklist exceptions and retention. Approve and verify a scoped callback transport or explicitly approve a manual-only scope with those consumers disabled. Check website delivery separately. |
| A6 Capacity | Constrained local samples and workstation alerts | Verify final artifact resource margins, response times, database CPU, working alert routes and recovery before authorizing expansion. A local result cannot prove hosted reliability. |
| A7 Cutover validation | Local browser, permissions, intake and replay | Separately authorized release window and synthetic smoke plan with matching record and receipt counts. Any real notification needs prior permission. No booking exposure before sign-off. |

### Operating sequence for a future authorized change

1. Keep the current website serving during preparation. Freeze staff writes and drain affected consumers in a coordinated window. Confirm the planned intake continuity or approved interruption. If continuity cannot be established, do not start. Preserve pending events and accepted receipts. Do not run development seed or reimport business data.
2. Perform the aggregate preflight and ordered migrations from the [rehearsal](CRM2_REHEARSAL.md). Validate each checksum, owners, constraints, snapshots and role tests. Refuse collisions and unknown legacy records. Deploy the reviewed compatible artifact with features closed. Exercise negative checks before any approved Owner exposure.
3. Check HTTPS, public pages, API health, intake, replay, outbox and callback behavior. Keep website and callback transport independent. Verify reauthentication, site changes, booking, report correction and close. Complete authorized smoke checks and reconcile the operation before any repeat.
4. On an authorization anomaly, unexplained data mismatch, lost intake, OOM or unsupported queue state, halt new CRM writes. Drain both versions and follow the rehearsed application rollback and restricted grants. Turning a flag off alone is insufficient. Retain the upgraded database and arrivals. Reconcile active visits, pending callbacks and unknown delivery attempts. Never overwrite newer writes with an old dump.

### Monitoring and retained risk

Proposed operating thresholds are review triggers. They do not change Render settings. At cutover and 5, 15, 30 and 60 minutes, then at 4 and 24 hours, verify health, error rates, Web memory, restarts, database CPU, connections, outbox age, Worker heartbeat and accepted-lead consistency. Review daily for seven days. PostgreSQL CPU must be normalized to the allocated 0.10 core. Investigate sustained 70% of quota for five minutes, repeated statement or pool timeouts, Web above 380 MiB for five minutes, p95 above one second for five minutes, no heartbeat for two expected intervals or an eligible event older than five minutes. At repeated 5xx, OOM, sustained 450 MiB, missing or duplicated records or unexpected permissions, page the Owner and execute the rollback decision. Verify backup age daily against 24 hours and rehearse restoration regularly. An offline workstation can miss both alerts and recovery objectives. No automatic plan increase.

| Class | Outstanding risks, impact and next verification |
|---|---|
| A · blocks expansion | Gates above, including TD-016/019 and 023/031. Hosted grants, private transport and total recovery cannot be inferred from CI. TD-007 stays blocked for restricted treatment. TD-027/030 stay blocked for live media. |
| B · single Owner | Manual ZIP and travel checks, stale cross-session reads, legacy dialog differences, no persisted paused draft, historical failed callback counters and manual reconciliation. Review current task status before acting. TD-010/033/036/037 need off-PC and total-loss practice. TD-017/032 require retention review. TD-020/021/022 require queue and capacity monitoring. |
| C · improve separately | TD-002/003/009/011/014/025/026/028/039, catalog parity, rights, rendering, CMS release and copy controls stay under existing review. TD-005/038 native accessibility, TD-008 cross-module coverage, TD-012 dependency retest and TD-018 paging, cross-user contention and versioning need targeted checks. Include queue pagination, automatic alert recovery and a longer stability trend before scaling. |
| D · finance | TD-034/035, customer credit, tax, balances, live settlement, invoicing, numbering, refunds, corrections and scale require separate accounting, legal and access decisions. Keep all external financial effects disabled. |

The [full debt register](TECH_DEBT.md) retains prior risks, owners and verification requirements. Hosted ledger state, real device behavior, hosted callback routing, long-term heap stability, full postal coverage, system failover, production data integrity and new live delivery remain **NOT VERIFIED**.
