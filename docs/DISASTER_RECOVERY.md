# Recovery plan and acceptance drill

## Website 2.0 and commercial orders, v2.1.0

Use [the live release record](WEBSITE2_LIVE.md) as the starting point. Disable automatic deployment and Blueprint sync throughout. A website-only regression calls for removing only `WEBSITE_V2=enabled` from **Web Start Command** and deploying the same verified revision. Keep the delivery service untouched.

```sh
env OWNER_OPERATOR=enabled OWNER_DESK_SCOPE=manual CRM_V2=enabled node --max-old-space-size=300 node_modules/next/dist/bin/next start -H 0.0.0.0 -p $PORT
```

Confirm the legacy layout on the 32 prior pages, form availability, public and delivery health, sign-in enforcement, current agreed totals and the pending queue. Preserve all new inquiries, attribution, agreements, receipts and published revisions. Do not resubmit the test.

For incorrect quote, visit or commercial data, pause operational edits. Restrict writes using the approved private emergency procedure and verify denials. Keep durable intake and delivery independent where safe. Reconcile approved and declined changes against bookings and completed work. A previous binary may read only the original JobLine and therefore cannot safely resume writes for changed jobs. Prefer a reviewed forward fix. No automatic CRM downgrade or reverse DDL.

For loss of data, preserve current writes and exports. Restore the latest verified independent archive into a separate, isolated PostgreSQL 17 instance, without network or delivery. Verify decryption, checksums, ledger and grants appropriate to that archive. Reapply only missing reviewed migrations and grants. Reconcile all newer inquiries, deliveries, agreements, MFA and audit history before a separately approved cutover. Never overwrite the live database or replay sent messages. The temporary migration worker has been removed and its authorization is spent.

The CRM 2.0 rollback section below is a historical procedure for the earlier schema. It must not be applied to commercial orders.

## CRM 2.0 application rollback

See the [hosted record](CRM2_LIVE.md) for the two approved application stages. To disable the new desk, pause Owner editing and remove the three nonsecret flags from **Web Start Command**. Restore the exact command below and deploy the same application merge. Do not edit credentials or disable intake. Changing only the Environment tab cannot override the explicit command prefix.

```sh
node --max-old-space-size=300 node_modules/next/dist/bin/next start -H 0.0.0.0 -p $PORT
```

Confirm that day and booking return 404, Dashboard requires MFA, health is 200 and delivery health is 204. Preserve every new submission, outbox lease and receipt. Do not resubmit the release inquiry. Keep the previous Web revision `28c7b89decefe8f93556e641a2e124a5b2738e62` and delivery revision `3f06e89ab6285ed18f2c8c0c8928517d29615d69` for an application regression. Switching the UI does not revoke database writes. If state is uncertain, stop operational writes, apply the [restricted emergency procedure](CRM2_READINESS.md#emergency-rollback-and-recovery) inside an approved private administrative process and verify denials before resuming any use. The temporary worker authorization is spent. Do not recreate it without approval. Do not roll back the ledger, load a snapshot over live data, run the installer or replay deliveries.

## Hosted exception and continuity plan · December 2026

For loss of the provider the accepted objectives are **24 hours RPO** and **4 hours RTO from detection**. Earlier targets below were proposals. They are not guarantees. A powered-off workstation can violate both. Monitor actual verified archive age separately from recovery time. The database drill excludes service reconstruction, credentials, DNS and validation.

The scheduled backup checks every 15 minutes for a daily export after local 02:00. An encrypted file uses AES-256-GCM with RSA-OAEP wrapping. Verify the SHA-256 sidecar then authenticate on decryption. Review retention at day 29, keep independent exports up to 30 days. This is a manual review, not automatic erasure. Protect the current private recovery file offline apart from the phrase. Keep old keys for their matching archives. Keep the sealed application recovery bundle separately. Never place secrets or export links in tickets.

For an approved drill use the latest authenticated archive, bounded safe extraction, an ephemeral read-only PostgreSQL 17 container with tmpfs and no network, no application, jobs, SMS, mail or worker. Restore with constraints. Check completed migrations, tables, owners with MFA, counts, publication, revisions, relationships and queue outcomes. Record elapsed time and aggregate discrepancies only. Discard the container. Test grants separately because portable restore omits ownership and privileges. Never load a live backup into development.

For an incident preserve writes and establish a cutoff. Confirm the restore decision with the owner. Obtain authorization before paid recovery resources or cutover. Recreate separate protected roles and credentials inside the provider. Validate restored content, access and reconciliation of post-cutoff leads before enabling writes. Reconcile uncertain deliveries individually before starting a worker. Preserve the old database and backups.

| Option | Monthly increment (USD, before usage and taxes) | Security, reliability and recovery work |
|---|---|---|
| Existing PC | 0 in new hosting | Encrypted off-provider export. Manual key custody and rotation. Requires PC, power, network and scheduling. Medium recovery effort. |
| [Render PITR](https://render.com/docs/postgresql-backups) | Included on paid DB. Separate recovered instance can cost extra | Hobby three-day window. Managed and quick to initiate but same account failure domain. Test access and grants before cutover. |
| [R2 Standard](https://developers.cloudflare.com/r2/pricing/) with existing uploader | 0 within 10 GB-month and operation allowances | Independent encrypted objects with write-only scoped credentials, retention locks and separate read access. PC still schedules. Low volume today, check rate and operation allowances before enrollment. |
| [Render scheduled job](https://render.com/docs/cronjobs) plus independent storage | Minimum 1 per month plus usage and storage | Daily encrypted export without the PC. Provider outage can still prevent new copies. Use a scoped export key, public encryption key only, restricted object writes and an external age alarm. Medium setup. |

Recommended staged change after approval: independent bucket and restricted writer, parallel daily copies, compare checksums and restore one object with offline custody. Add a scheduled runner, missed-run alert outside Render, then observe during a PC outage before retiring any local schedule. Review storage growth, access logs and costs monthly. No option provisioned by this plan.

Only isolated synthetic databases are authorized here. Production recovery objectives
are proposals for the owner (B-10). Aim for at most one hour of lost writes (RPO)
and four hours to restore service (RTO). Propose daily encrypted off-host base
backups plus continuous WAL archiving with an alert well before an hour of lag.
Review cost, immutable storage, key custody and retention with the owner before
provisioning. A daily logical export alone cannot achieve that RPO. No legal
retention period or production service level has been adopted.

## Rehearsal

Run the Foundation workflow on a development branch. Its database step invokes
`npm run test:database` against its own new, pinned PostgreSQL service. The drill
rejects execution outside Actions or without the service container ID. No personal
data, file upload, external bucket, persisted key or hosted instance is involved.

1. Bootstrap restricted roles and two separate databases. Migrate the empty source,
   seed the catalog, create demo profiles and leads, exercise rollback and races,
   then migrate a populated source and verify redeployment and checksums.
2. Use the container's matching pg_dump with cb_backup, custom format, no ACL.
   Encrypt in memory using AES-256-GCM and a fresh random key and nonce. Verify
   modified ciphertext fails authentication before decrypting the original.
3. Pipe verified plaintext directly to pg_restore as cb_migrate on the empty target.
   Use a single transaction, exit on error, no inherited owner or grants. Reapply
   reviewed access.sql. No destructive clean/reset is used. Migration history
   and data travel together. External login identities are provisioned separately.
4. Require the original migration hashes, operational indexes, check/FK denials,
   PII/DDL denials, counts, customer ownership, distinct pending/failed event
   states, accepted audit, lead status and the USD 27900 Prisma query. See
   [evidence](TESTING.md). A failed assertion blocks the required CI job.

## Operational runbook before live use

The owner designates a recovery operator and independent verifier. Only a restricted
backup job may read all tables. Separate backup storage and key administrators.
Encrypt transport, objects and metadata. Store key versions separately, exercise
rotation and revoked-key recovery, monitor age, failed jobs and checksums, and
periodically restore into network-isolated infrastructure. The test cipher proves
a local round trip only. Its in-memory key disappears with the process. A
production restore must use independently recoverable keys and a protected
manifest. Never log dumps, raw URLs, SQL values or keys.

On incident, quarantine writers and notification workers, record the last good
instant and preserve evidence. Validate source trust and archive integrity before
running SQL. Restore a supported base image and replay WAL to a safe target, or
restore a compatible logical archive into a fresh database as rehearsed. Reconcile
role grants, migrations, document totals, row relationships, consent/erasure logs,
revoked sessions and notification receipts. Keep external delivery off until
ambiguous attempts have been reviewed. Validate read paths as runtime, measure
data loss and elapsed time, obtain cutover approval, switch traffic, monitor and
retain the former environment under restricted access. If checks fail, isolate the
candidate and restore an earlier verified point. Do not overwrite the only copy.

References: [pg_dump](https://www.postgresql.org/docs/17/app-pgdump.html),
[pg_restore](https://www.postgresql.org/docs/17/app-pgrestore.html).
