# Commercial acceptance · v1.0.0

The version covers the public estimate site, transactional website intake, internal Telegram alert and Owner CRM on the approved domain. The authenticated CMS is an isolated editorial workflow with reviewed publication through the code release. The stable interface is the customer journey, not a promise of API compatibility for unreleased modules. Preserve existing role, pricing, consent and publication boundaries. See [scope](ADR/0007-limited-launch.md).

## Evidence and limits

- Protected baseline after PR 25. Confirmed live Web matched main. The older Worker has the same delivery code, polling, DB settings and migration contract. Its imported origins module differs in public page metadata only. Do not rotate the worker solely for a Web fix.
- Baseline HTTP checks covered 30 layouts and both legal routes. Offline replay included 19 sizes in Chromium, WebKit and Firefox, 1,018 links, 127 estimate triggers, zero reported overflow or axe violations and minimum 16px visible controls. Separate device and manual assistive tests remain open. Recheck deployed assets against the manifest.
- A single approved email-only synthetic request received HTTP 200 and a reference. Render logged acceptance then a first-attempt DELIVERED in about 0.61s. See [transaction semantics](DATABASE.md). The Owner CRM card matched the service, leading-zero ZIP, empty street and delivery status. Isolated recovery confirmed consent and one matching event on the baseline. No additional submission is part of rollout. Keep identifiers, private messages and account evidence offline.
- Reproduced service loss after a simulated failure on reopening the form. Preserve the payload and key through a retry, keep a late receipt visible on next open and retry unavailable configuration on demand. Reloading the page discards in-memory state. Never put contact information in browser storage to extend this window.
- No schema, catalog, pricing, legal, role, DNS, billing or durable data changes required. No new code for the queue worker. Worker, private database, independent preview and recovery keys stay in place.
- Local gates plus required GitHub Actions on the exact PR and merged revision are mandatory. Use the Actions links on the commit for final outcomes. This file records a candidate, not proof that a tag, deployment or release succeeded.

## Procedure

1. Confirm the latest encrypted archive and its checksum, review alerts, rollback target, healthy Web and queue status. Do not apply migrations for this version.
2. Check the review diff, no unresolved threads and required checks. Merge the protected PR, wait for main CI. Verify package, lockfile and changelog with `node scripts/release.mjs v1.0.0`.
3. Deploy only the checked main Web SHA. Reconcile live commit and deployment status, apex and www TLS, redirects, package assets, catalog, held service, privacy, login redirect and form opening without submitting. Check both health endpoints, heartbeat and Render events. Observe a full instance turnover window and fresh metrics. Use [operations](RUNBOOK.md).
4. Roll back Web only to the previously verified main revision from PR 25 on a critical regression. Preserve the database, queue and incoming leads. Verify again. Escalate data restoration separately.
5. Publish an annotated tag and GitHub Release only after acceptance. If blocked keep the candidate untagged. Never move a published tag.

## Known limitations

The workstation must be running for external checks and independent exports. A provider receipt is not an exactly-once guarantee. Keep the CRM queue as the work list. Physical devices, actual field performance, separate infrastructure and periodic restoration remain operational work. No live editor, private file intake, technician execution, payment, invoice delivery, tax policy, chemical treatment or expanded staff release. See [debt decisions](TECH_DEBT.md) and [recovery](DISASTER_RECOVERY.md).
