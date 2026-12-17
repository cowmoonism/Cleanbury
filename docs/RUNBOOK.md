# Website and worker operations

## Current limited production operations

Use this as the operating and incident runbook. Earlier local procedures still apply to isolated work only. [Release and rollback](RELEASE_READINESS.md) · [Recovery](DISASTER_RECOVERY.md). Baseline hosting is USD 21.50 monthly before tax and metered extras per [Render](https://render.com/pricing). Never change capacity, DNS or credentials as a diagnostic step.

- Each day verify HTTPS, intake availability without submitting, CRM queue, deployment state and latest encrypted backup. Reconcile requests against notifications. Review incomplete inquiries after 90 days and logs after 30 days with the owner. No bulk deletes.
- Each minute the local health job checks the home page, health, delivery and resource metrics. A 204 on delivery means the heartbeat is fresh and no overdue or failed delivery meets the SQL alarm criteria. It does not count every queued request. A single instance turnover near a confirmed deployment may be transient. Check events, both health endpoints and the new metrics window. Verify automatic clearing after the ten-minute lookback. Treat repeat turnover, missing metrics, failures or persistent symptoms as incidents even during rollout.
- Escalate repeated 5xx or 429, failed delivery, missed heartbeat, disk at 70%, sustained CPU or memory above 80%, growing connections, stale backup or a missed monitor run. Begin backup investigation before 24 hours even though the existing stale alarm fires after 26. Check certificate renewal monthly. Review burst CPU and queue age before expanding traffic. Check pool pressure, expensive queries and limits before proposing paid changes.
- For availability regressions record UTC onset, safe status codes and deployed revision. Check Render events and DB availability. Roll back only a confirmed faulty Web change. For Telegram failures use CRM as the source of truth. Check the worker and recipient, then reconcile any prior receipt before manual retry. If a lead seems absent, search privately by reference and time before considering resubmission.
- For suspected exposure contain the affected path, notify the owner privately, preserve redacted audit evidence and assess affected records and legal obligations. Obtain authorization for secret rotation or recovery. Revoke affected sessions when authorized. Reverify MFA, permissions and backups. Document closure and review the timeline. No emergency bypass.
- Move availability and TLS checks to an independent always-on location after approval. Monitor missed signals as well as 5xx and delivery status. Use a separate alert route from the bot and Render. Keep protected metrics and recovery jobs separate from public probes. Validate notification receipt with a synthetic failure before retiring the PC.

## v0.9 local update

Stop this demo's worker and web process. Verify a fresh encrypted backup by restoring
into a separate isolated database and comparing prior records. Keep keys protected
separately. Follow the existing upgrade sequence through 20261213050000_dispatch.
Verify previous Owner, factor and business records before and after the optional
[dispatch fixture import](CRM_DEMO.md). Confirm authenticated schedule access and
anonymous rejection. Report stuck or conflicting work to an authorized planner.
Refresh stale screens and review issued changes before retrying. Never force a
version or clear history. Stop writes and prefer a forward repair on failure.
Preserve all new visits and changed assignments if restoring to a separate target.
Do not drop scheduling tables for rollback.

## Release verification

Set package.json and both root lockfile versions to the same stable version. Make the
first CHANGELOG section the dated release notes. Run `node scripts/release.mjs v0.8.0`
with the proposed tag before merge and on the verified merge checkout. Use the exact
output as the GitHub Release body. Verify the remote tag resolves to that commit,
read back the body and check both main and tag CI. The tag workflow checks its own
ref. Never amend historical tags, including v0.7.0 with its development metadata.

## Scope and startup

Only the isolated local demo and disposable CI databases are supported. Follow
[CRM_DEMO](CRM_DEMO.md) for initial setup and authenticated inspection. The public
[static preview](PREVIEW_DEPLOYMENT.md) must remain independent. Never point a
production credential, domain, channel, mailbox or backup at this environment.

For an upgraded installation with Docker Desktop running, start the web process with
`node scripts/demo.mjs start` and a separate `node scripts/demo.mjs worker success`.
The default is MOCK. Check the local form, submit a synthetic inquiry, match its
reference in CRM, inspect the destination and verify one terminal success. Stop
the worker with Ctrl+C before shutting down the application or database.

## Observe and recover

- GET /api/health is liveness only. Verify database readiness through authenticated
  CRM reads and the correct active catalog. Unavailable intake must never show a receipt.
- A worker checks for work every two seconds when idle, waits 1.1 seconds after
  work and five seconds after database errors. It logs delivery.ready about every
  30 seconds. The database heartbeat refreshes on claims or polls at most every
  15 seconds. Notifications reports stale after 60 seconds. Refresh the screen.
- The dashboard counts waiting events and records needing attention. Notifications
  shows the oldest pending creation time, retry count and a destination pause when
  active. Use the event ID to match sanitized attempt duration in structured logs.
  Compare event creation with completion for end-to-end latency. Check database
  reachability, migration state and grants on delivery.unavailable or connection_error.
  Never print environment files, client payloads, lease tokens or provider URLs.
- If pending work grows, check the intended destination, process heartbeat and cooldown
  before restarting. A paused destination must wait. For repeated refusals stop
  sending and correct configuration or membership. For unknown delivery check the
  channel by reference first. Leave uncertain or already received events on hold.
  Only after confirming absence should an Owner open the failed notification,
  verify attempt count and choose Retry delivery. Refresh after a conflict.
  Never re-enter the lead or update event rows manually. No forced success action.
- If a credential leaks, stop affected processes, revoke and rotate it at the issuer,
  isolate logs, review deliveries and access evidence, and follow [security](SECURITY.md).
  Do not paste secret-bearing errors into an issue.

## Upgrade and rollback

1. Stop writers and worker. Record the running revision, migration state, role names,
   aggregate counts and pending events. Make an encrypted backup, keep keys separate
   and verify restoration in an isolated target per [recovery](DISASTER_RECOVERY.md).
2. Build the reviewed revision. For the established local installation use
   `node scripts/demo.mjs upgrade`. This prepares the isolated worker login and
   runtime configuration, deploys migrations and installs grants. Protect both
   ignored local configuration files. Keep the originals with the recovery set.
3. Confirm migrations through 20261213020000_worker_health, restricted access,
   unchanged prior records and MFA continuity. Start the application first, then
   the MOCK worker and the synthetic smoke test. Never bootstrap another Owner.
4. On failure stop intake and dispatch. Preserve all new records and diagnostics.
   Prefer a forward fix. Revert the application only if its database contract and
   credentials are compatible. Otherwise restore to a separate isolated target,
   reconcile post-snapshot inquiries and delivery outcomes, verify counts, grants
   and authentication, then obtain approval for any destructive cutover. Keep the
   original intact. Never replay external notifications automatically after restore.

## Future Render options, no resources provisioned

Illustrative USD monthly estimates reviewed 2026-12-13 using [Render compute and
storage](https://render.com/pricing) and [workspace rates](https://render.com/changelog/updated-plans-for-render-workspaces).
Prices depend on resource selection and actual usage. Verify the quote before approval.

| Separate environment | Web and worker | Managed PostgreSQL | Workspace | Estimated base |
|---|---|---|---|---|
| Synthetic staging | 512 MB each, $7 + $7 | 256 MB $6 + 1 GB $0.30 | Hobby $0 if eligible | $20.30 |
| Isolated Pro staging | Same | Same | Pro $25 | $45.30 |
| Initial production sizing for load tests | 2 GB $25 + 512 MB $7 | 1 GB $19 + 10 GB $3 | Pro $25 | $79 |

These are single-instance estimates. High availability, extra environments, egress,
build overages, external monitoring, mail, backups, storage and taxes are additional.
[Free services](https://render.com/docs/free) can sleep and the free database expires
after 30 days. Use a continuously running background worker. Paid database [PITR](https://render.com/docs/postgresql-backups)
has a limited window (Hobby three days, Pro seven). Maintain independent encrypted
off-site copies, approve recovery objectives and time a restore.

Before deployment implement distinct non-loopback settings, TLS, private database
connectivity and controlled staff ingress. Restrict staging to authorized testers
with synthetic data and MOCK. Isolate environment keys, token access, worker identities,
migration jobs and rotation procedures. Require authenticated transactional mail with
verified domain and bounce handling, edge controls, monitoring of errors, backlog age,
lease expiry, latency and backup freshness, plus an on-call response plan. Add private
object storage only when uploads are approved, with quarantine, scanning and expiring
access. Benchmark sizing, validate recovery, review role scopes, MFA, service consent,
retention and EnviroCON permissions. Require independent deployment approval.

## Website upgrade and recovery

Quiesce only Cleanbury writers. Verify container identity and record row counts
and confidential row digests. Encrypt a custom-format database dump and verify
decryption and a separate restricted restore. Keep keys outside Git. A same-device
development copy cannot replace off-host recovery. Use [the CMS upgrade sequence](WEBSITE_CMS.md).
Verify existing row digests, Owner credentials and MFA enrollment records before restart.
Check the current public generation, catalog, intake and MOCK status after restart.

For content errors restore a single published item through review. For a failed
migration keep writes disabled and inspect migration state. Retain additive tables.
Do not serve an obsolete static price list after a commercial update. Recover forward
or verify an isolated restore and reconcile later writes before an approved cutover.
No routine procedure drops or resets an existing development database.
