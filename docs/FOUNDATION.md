# v0.4 implementation plan

The owner approved Next.js, TypeScript, PostgreSQL and Prisma on 2026-12-11. Start with the existing website, including its browser-only estimate flow. Each stage has a separate acceptance gate.

| Stage | Work | Acceptance |
|---|---|---|
| 1. Release and branch | Merge the verified audit PR, tag its merge commit, branch from it | Remote main and peeled v0.3.0 match 5f78742. Main requires a PR, current static-integrity check and resolved conversations, including for admins. Required approval count is zero. |
| 2. Runtime and compatibility | Pin Node 24, stable Next/React, strict TypeScript and Prisma CLI. Review licenses, engine and peer ranges, lock transitive versions | Clean npm ci, npm ls, vulnerability audit, schema validation, build and typecheck. Record unresolved advisories. |
| 3. Website entry points | Serve HTML and shared assets from Next with the same URLs. Stage only public assets. Add minimal liveness endpoint | Compare the built HTTP responses for root, every original page, CSS and JS against source bytes. Private files and unknown routes return 404. |
| 4. Environments and CI | Use separate database URLs, isolated CI PostgreSQL and a loopback-only local DB. Keep secrets outside Git | CI validates schema and connects to disposable PostgreSQL. Example configuration documents all three environments. No external customers or bot traffic. |
| 5. Auth evaluation | Evaluate Better Auth adapter, sessions, invitation and MFA mechanisms before selection | Test expired/replayed invitations, blocked public registration, MFA for privileged sessions, recovery and revocation in a disposable database. Record a separate auth decision before staff routes. |
| 6. Incremental page migration | Extract shared layout, forms and typed catalog one route family at a time | Compare each migrated page on desktop/mobile, preserve links, prices and conditions, exercise form/menu/keyboard interactions. Resolve TD-004/005 and replace byte checks with equivalent functional tests as routes migrate. |

## Dependency verification

The initial platform graph pins Next 16.5.1, React and React DOM 19.3.1 (MIT),
TypeScript 5.9.3 and Prisma CLI 7.10.1 (Apache-2.0). Checked npm metadata and
engine requirements against Node 24.19.0 before installation. The registry
marked none of the selected direct versions deprecated. The lockfile pins the
resolved transitive graph. Prisma config pins Effect 3.20.0, affected by
GHSA-7589-6fvf-x4pw. A scoped override selects the patched 3.22.6 release.
Recheck the override when updating Prisma. The foundation uses the CLI for
schema and connection checks. Add the matching client and PostgreSQL adapter
when the first domain repository is implemented.

## Better Auth evaluation

Better Auth 1.7.30 is a candidate. Its declared peer ranges cover Next 16, React 19 and Prisma 7. Its organization invitation and two-factor plugins cover building blocks for staff onboarding. Cleanbury must still enforce single-use invitations, membership and privileged MFA on server operations, including after recovery and deactivation. Organization roles alone do not constrain technician access to individual jobs. Managed OIDC is the fallback if the candidate fails the stage 5 session and recovery checks. Keep the choice open until that spike. [Organization plugin](https://better-auth.com/docs/plugins/organization) and [two-factor plugin](https://better-auth.com/docs/plugins/two-factor).

## Environments

Develop with Node 24, npm ci and npm run dev. For a build run npm run build, npm run typecheck and npm run test:site. The Next server serves the generated public directory. Keep raw source HTML and assets at the root during the migration. Use a fresh checkout/build directory per release.

Development uses a separate local PostgreSQL database. Set DATABASE_URL in the process environment before npm run db:validate. For local database startup set POSTGRES_PASSWORD locally and run docker compose up -d db. The local loopback port is 55432 and the database/user are cleanbury_dev. CI uses its own temporary PostgreSQL service.

Staging and production each require their own database, service identity, secret store, backup policy and isolated runtime. Inject DATABASE_URL from the corresponding environment, never copy production data into staging, and use only synthetic data in tests. Both built environments use NODE_ENV=production. No hosted resources are provisioned at this stage. The health endpoint reports process liveness only.

## Verification and remaining work

Windows, Node 24.19.0. Clean installation passed and npm reported zero known
advisories after the scoped override. npm ls, Prisma schema validation, the
production build, typecheck and the HTTP parity test passed. Development Compose
configuration validated with an ephemeral local password. The Docker engine was
offline locally. The protected CI job exercises the connection against PostgreSQL
17 with SELECT 1. No database migration is needed for this initial slice.

The inherited four missing headings and unnamed dialog remain in the static
pages. Page-component migration, browser interaction regression coverage and the
auth integration spike are pending. Environment-specific hosting, backups and
secret stores require a separate provisioning decision. Review the Effect override
during dependency updates. npm ci on Windows requires Node on the subprocess PATH.
