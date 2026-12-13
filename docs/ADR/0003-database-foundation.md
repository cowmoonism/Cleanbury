# ADR-0003. Relational intake and recovery

Accepted for the v0.5 development milestone. Next.js remains the application host.
Use one server-only Prisma Client and PostgreSQL driver pool per process. Service
interfaces select only needed fields. No extra HTTP service, generic repositories,
second identity directory, broker or external delivery process is justified now.

- A shared Service key with constrained package and member kinds permits one FK on
  Lead. A separate package table would require two optional request relationships.
  The second candidate key on Service enforces membership type without a trigger.
- The form is intentionally disconnected. A narrow insert-only intake identity
  and transaction store a normalized submission, v1 event and audit. Idempotency
  uses a random key and payload digest. Advisory locks avoid aborting the normal
  duplicate path. Hash collisions only serialize unrelated callers. The unique
  constraint remains authoritative. Timeouts fail safely with the same-key retry.
- Relational event columns avoid repeating PII. The v1 aggregate is always a lead.
  A constraint trigger protects acceptance across tables. Consumers and retention
  procedures must evolve before new action types or record erasure. No claim of
  invulnerability to the owner or of exactly-once external effects.
- Versioned SQL adds invariants beyond Prisma. Migrations are immutable once
  shared. Use explicit grants, forward fixes and a separate restore target.
  [Model](../DATABASE.md), [migration runbook](../DATABASE_FOUNDATION.md),
  [recovery](../DISASTER_RECOVERY.md) and [tests](../TESTING.md) record trade-offs.
- Better Auth remains conditional. v0.6 must integrate the existing security policy
  with actual Prisma Client models and Next route handlers, preserving invitation,
  MFA, revocation, object denial and deactivation tests. Auth owns user, account,
  credential, session, verification, MFA, invitation and key lifecycle. Staff
  references a stable user, independent of Customer. No login data in CRM tables.
  Introduce scoped permissions, durable security audit and replica-safe key rotation
  before any staff access. This milestone does not authorize production identity.

Verified pins match Prisma CLI, client and adapter 7.10.1 (Apache-2.0), pg 8.23.1,
Node 24.19.0, TypeScript 5.9.3 and the MIT server-only marker 0.0.1. The v7
generator emits TypeScript with explicit extensions for the Node 24 test runner.
Use [Prisma generators](https://www.prisma.io/docs/orm/v7/prisma-schema/overview/generators),
[PostgreSQL adapter](https://www.prisma.io/docs/orm/overview/databases/postgresql),
[server-only imports](https://nextjs.org/docs/app/getting-started/server-and-client-components)
and [PostgreSQL privileges](https://www.postgresql.org/docs/17/ddl-priv.html)
when reviewing upgrades. Keep the scoped Effect override pending TD-012.
