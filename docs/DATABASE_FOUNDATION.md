# Database foundation review

## v0.5 runbook

See [domain](DATABASE.md), [ADR](ADR/0003-database-foundation.md) and
[restore](DISASTER_RECOVERY.md). The historical v0.4 probe below still runs
separately. It must never be applied to the business schema.

### Development

1. Use Node 24 from .nvmrc, npm ci --strict-peer-deps, npm run db:generate and
   npm run db:validate. The generated client stays out of Git and the public tree.
   Local Docker availability is independent of generation and validation.
2. Run docker compose up -d db with an externally supplied POSTGRES_PASSWORD.
   On a new cleanbury_dev database, use the bootstrap administrator only to create
   cb_migrate, cb_runtime and cb_backup as LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE
   NOINHERIT NOBYPASSRLS, assign distinct random passwords through a protected
   console and make cb_migrate the database owner. Revoke ALL on the database from
   PUBLIC, grant CONNECT to cb_runtime and cb_backup. Confirm that public schema
   ownership is pg_database_owner or cb_migrate. Never reuse the Compose superuser
   for the app. Use separate clusters and identities per environment.
3. Set APP_ENV=development. In the migration process alone inject
   MIGRATION_DATABASE_URL for cb_migrate on 127.0.0.1:55432/cleanbury_dev.
   Run npm run db:deploy, then apply prisma/access.sql using psql as cb_migrate
   with ON_ERROR_STOP enabled and the same database selected. Reapply the grant
   script after each upgrade. Review column grants when adding fields.
   Use npm run db:seed only for this local database. The seed creates missing
   approved offers and initial prices atomically, skips existing offers entirely,
   never repairs or overwrites an edited offer and never creates users.
   Catalog changes need explicit reviewed revisions. Separate synthetic DEMO
   profiles and test submissions live under tests/database only. They are loaded
   into fresh CI databases by the drill, never by the catalog command.
4. The app uses only DATABASE_URL with cb_runtime. The server validates APP_ENV,
   role, host, database, protocol and options, then creates a lazy shared client.
   Staging and production use distinct cleanbury_staging and cleanbury_production
   databases, private network policies and sslmode=verify-full. Secrets stay in
   their respective environments. The site currently does not initialize a DB.
   No real Telegram or identity configuration is needed.
5. The pool caps each process at five connections with a three-second acquisition
   budget, 30-second idle expiry, five-second statement timeout and seven-second
   interactive transaction timeout. Keep replica, worker, backup, migration and
   operator totals below server capacity, with headroom. Measure before pooling
   externally. Reuse across Next reloads and call shutdown after draining workers.
   Test and seed clients disconnect in finally blocks.

### Roles and migrations

cb_migrate owns database objects and has no cluster administration rights.
cb_runtime reads the catalog and a small acceptance projection. It inserts selected
lead, outbox and audit columns only. Defaults under database control prevent
overriding lifecycle state. No customer reads, schema ownership, DDL, UPDATE, DELETE,
temporary table creation or elevation. cb_backup reads all tables, including
personal data, and requires separate custody. Only a designated restore operator
uses migration privileges on a fresh isolated target. No worker role until v0.8.
Run reviewed grants in a dedicated database without inherited group privileges.

CI uses a disposable pinned PostgreSQL service. The initial infrastructure probe
and auth database are separate from cleanbury_domain_test and cleanbury_restore_test.
The cluster administrator bootstraps CI roles and databases. Prisma deploys as
cb_migrate. The first actual migration is applied to an empty schema. The next adds
partial indexes over populated data. Deploy again, compare committed LF-normalized
SQL SHA-256 values with finished migration records and verify restored constraints.
CI loopback trust is isolated runner configuration, never an authentication model
for persistent or shared hosts.

For development edits, use prisma migrate diff --from-empty --to-schema
prisma/schema.prisma --script only for the initial draft. For later revisions diff
the prior migrated development DB and proposed schema. Review SQL checks, triggers,
locks and cross-version reads explicitly. Never rewrite deployed migrations or run
db push/reset against shared state. Promotion to staging and eventually authorized
production uses the same reviewed lockfile and npm run db:deploy with a direct,
target-verified migration connection. Check migration status, grants, catalog,
health and application queries. No automatic development seed runs during promotion.

Prefer expand, backfill, switch readers, then contract in a later release. On
failure stop rollout, inspect migration status and lock contention, preserve writes,
roll back compatible app code or forward-fix with reviewed SQL. Reconcile failed
migration records only after proving the actual schema state. Recover into a
separate target for unsafe changes. Never drop live business tables to undo a release.

## Historical v0.4 infrastructure review

The public site does not connect to PostgreSQL. `/api/health` is process liveness,
not database readiness. The isolated CI service has a PostgreSQL health check and
the Prisma SELECT 1 connection probe. Local Docker Engine was unavailable; local
database initialization/migration/health is **NOT VERIFIED**.

CI uses fresh PostgreSQL 17 service storage, applies the committed
`experiments/database/migrations/20261212000000_probe/migration.sql` through Prisma
7.10.1, checks migration completion, inserts a synthetic row inside a transaction,
rolls back and verifies its absence. It then creates a separate empty auth test DB.
This proves migration application and transaction rollback, not backup restoration,
business-schema correctness or a destructive migration downgrade.

Reproduction against a newly provisioned disposable local instance:

```text
npm run db:validate
npx --no-install prisma migrate deploy --config prisma.test.config.ts
node experiments/database/verify.mjs
npm run test:auth
```

Set DATABASE_URL to loopback `cleanbury_test` and AUTH_TEST_DATABASE_URL to loopback
`cleanbury_auth_test` through the process environment. Keep credentials outside Git.
The migration configuration and auth fixture reject other database names/hosts;
the auth fixture also rejects a nonempty schema. No drop/reset command is included.
Development Compose instead uses `cleanbury_dev`, a separate volume, an externally
provided password and 127.0.0.1:55432. Never point tests at that persistent volume.

## Production design boundaries awaiting implementation

Development, staging and production require distinct databases, identities, secret
stores and network access policies. A separate migration owner may apply reviewed
DDL; the app role gets only required DML, and the worker gets limited outbox/domain
permissions. Neither app nor worker may create roles/databases or own all tables.
The disposable CI superuser/trust setting is not an acceptable runtime configuration.
Test least-privilege denial before introducing real data.

Use one bounded pool per process, reuse it during Next development reloads and close
it on worker shutdown. Set connection/query/transaction timeouts and budget total
connections across web replicas, workers, migrations and administration. Do not hold
transactions while calling Telegram or email. Add PgBouncer only when connection
pressure or hosting constraints justify it; use direct connections for migrations
and verify prepared-statement/transaction behavior before changing pooling modes.

Review SQL constraints and locks even when generated by Prisma. The current probe
has no Prisma Client and does not validate the Better Auth Prisma adapter. Add a
version-matched client/adapter only in the reviewed repository integration slice.
Pin deployment container digests and patch versions after compatibility checks;
the CI major image tag currently resolves to PostgreSQL 17.12.

Backups require owner-approved RPO/RTO, encrypted off-host copies, access-controlled
keys, retention, monitoring and a timed restore into a separate environment. Prefer
expand/contract migrations and retain backward-compatible app rollback. No backup,
production database or paid infrastructure has been provisioned by this milestone.
