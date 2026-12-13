# Isolated foundation experiments

These modules are development dependencies and are never imported by `src` or
copied to `public`. They do not mount authentication routes in Next. All identities
use `example.invalid`; passwords, session keys, invitations and MFA material are
generated in memory. Email delivery is an in-memory inbox.

CI initializes PostgreSQL on loopback with an ephemeral test-only trust role,
applies `prisma.test.config.ts`, verifies a transaction rollback, and creates the
empty `cleanbury_auth_test` database. The auth fixture refuses any other host or
database name and refuses a nonempty public schema. Never reuse this configuration
for staging/production. It intentionally has no automatic database reset/drop.

Run `npm run test:auth` with `AUTH_TEST_DATABASE_URL` set to that disposable database.
The suite uses actual Better Auth HTTP handlers, PostgreSQL migrations, password
hashing, cookies, MFA and revocation. Invitation provisioning and role/object checks
are explicit experimental Cleanbury code. Database initialization and bootstrap
functions are test harness capabilities, not application endpoints. The mock peer
header must never be copied to production; real deployments must replace incoming
peer headers at a trusted reverse proxy. No organization/tenant plugin is enabled.

Security assertions are release gates, including rejection of already-used TOTP
codes. A failed assertion is a finding, not permission to weaken the expected
result or approve the candidate. Full results and decisions belong in the auth ADR
and milestone report. See [ADR-0002](../docs/ADR/0002-authentication-evaluation.md)
for the original failing run and subsequent regression evidence. The only
handler returned by the fixture wraps Better Auth with the session policy.
The isolated test generates one replay key for the handlers in that fixture.
Production use needs separately reviewed key storage, recovery and audit controls.
