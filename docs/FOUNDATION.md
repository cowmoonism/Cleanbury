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
when the first domain repository is implemented. All resolved packages in the
reviewed lockfile had integrity metadata and npm registry URLs. The
[direct dependency record](dependency-review.json) captures versions, licenses
and engine constraints. The [database review](DATABASE_FOUNDATION.md) separates
CI evidence from future deployment permissions and restore work.

## Better Auth evaluation

Better Auth 1.7.30 is evaluated in an isolated PostgreSQL experiment. Its native
session/MFA features do not replace Cleanbury invitation provisioning and server
role/object policies. No organization plugin is justified or enabled. Review
[ADR-0002](ADR/0002-authentication-evaluation.md) and the actual security gate results
before selecting authentication. Final production selection belongs to the owner.

## Environments

Develop with Node 24, npm ci and npm run dev. For a build run npm run build, npm run typecheck and npm run test:site. The Next server serves the generated public directory. Keep raw source HTML and assets at the root during the migration. Use a fresh checkout/build directory per release.

Development uses a separate local PostgreSQL database. Set DATABASE_URL in the process environment before npm run db:validate. For local database startup set POSTGRES_PASSWORD locally and run docker compose up -d db. The local loopback port is 55432 and the database/user are cleanbury_dev. CI uses its own temporary PostgreSQL service.

Staging and production each require their own database, service identity, secret store, backup policy and isolated runtime. Inject DATABASE_URL from the corresponding environment, never copy production data into staging, and use only synthetic data in tests. Both built environments use NODE_ENV=production. No hosted resources are provisioned at this stage. The health endpoint reports process liveness only.

## Completion review (2026-12-12)

The compatibility layer is deliberately temporary. The source HTML still owns the
public page content, and Next serves its allowlisted copies. React is not yet used
to render those pages. This is an incremental migration boundary, not the final
website architecture. The liveness route does not assert database readiness.

Four missing h1 headings and dialog accessible names are fixed. Shared behavior
now cycles modal keyboard focus, restores the trigger, supports menu Escape and
provides skip navigation and a textarea focus indicator. Prices and policy copy
are unchanged. The immutable v0.2 manifest remains untouched; intentional current
source hashes are recorded in foundation-baseline.json. Browser screenshot baselines
cover homepage, duct cleaning and the $279 bundle at desktop/mobile sizes.

The required static-integrity CI job now contains formatting, JS lint, strict TS,
build, HTTP parity/private-path denial, actual browser/axe checks, advisory and
tracked-file secret-signature checks, PostgreSQL/Prisma migration/rollback and auth
security acceptance. Windows screenshot comparisons are local; Linux CI executes
functional/axe tests in all four browser configurations. See TESTING.md for actual
results and limits, and ADR/0002-authentication-evaluation.md for the auth decision.

### Remaining page migration acceptance

1. Extract Header, Footer, EstimateDialog and navigation into typed React components.
   Preserve URLs, all approved text and class tokens; retain preview wording.
2. Move the homepage and one service route first. Compare screenshot and interaction
   suites with the current reviewed baseline; verify keyboard and semantic headings.
3. Move the service family and content pages, then remove each migrated file from
   prepare-site's explicit allowlist. No duplicate route owners or catch-all file serving.
4. Remove the legacy global script only when no remaining page needs it; migrate
   tests from byte parity to content/interaction contracts for each converted route.
5. Retire source checksums only for migrated files with equivalent route and content
   tests. Keep price centralization separate from changing price policy. Future accepted
   financial lines use historical snapshots, not live catalog recalculation.

Rollback before data launch is the previous immutable build/commit. No destructive
DB rollback is authorized. Staging and production remain unprovisioned; separately
approve hosting budget, role grants, recovery policy and production deployment.
