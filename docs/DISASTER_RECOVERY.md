# Recovery plan and acceptance drill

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
