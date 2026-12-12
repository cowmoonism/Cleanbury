# ADR-0001: Modular TypeScript platform with PostgreSQL outbox

Approved for Next.js/TypeScript/PostgreSQL/Prisma foundation. Better Auth remains under evaluation.

## Historical v0.3 planning record


Date: 2026-12-11. Status: **Proposed, not approved or implemented**.

## Context

The baseline is 30 static pages. Three technicians initially need shared customer/job
records, reliable website leads, private staff access and later billing/CMS/dispatch.
Multiple independent services would add deployment and authorization complexity before
there is evidence they are necessary. The approved visual direction must survive migration.

## Proposed decision

One Next.js/React TypeScript application with server-only domain modules, a PostgreSQL
database and same-codebase outbox worker process. Private S3-compatible uploads and
invite-only maintained authentication (Better Auth candidate) with backend RBAC.
Use Node 24 LTS and a matched stable Prisma 7.10.1 CLI/client; reject npm's observed
Prisma 8 RC latest tag. Exact patches and security/license review happen before installation.

## Alternatives and consequences

- Static site plus lead API: lowest early cost, but duplicates later CRM/CMS integration work.
- Separate NestJS API and React CRM: useful for independently released clients/teams;
  higher deployment/session/contracts cost at this scale.
- Managed identity/DB/queue: less operations, but recurring cost/vendor dependency requires approval.
- Redis/BullMQ or microservices: defer until throughput/operability requirements justify them.

The monolith enables atomic lead/outbox writes and shared contracts; import rules,
server-only boundaries, complete authorization and a worker lease model are mandatory.
Database remains a shared failure domain; tested backups, migrations and observability
are required. Outbox provides at-least-once attempts with possible duplicate Telegram
messages after ambiguous outcomes, not exactly-once external delivery.

## Validation and approval

Owner must explicitly approve architecture before 0.4 migration. Foundation spike must
install exact stable dependencies, build on Node 24, migrate a test database, verify auth
adapter/MFA/session flows and assess transitive licenses/advisories. If assumptions fail,
record a superseding ADR rather than silently replacing the stack. Hosting/production,
business policy and billing decisions need their own approvals.
