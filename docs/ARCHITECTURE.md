# Cleanbury Platform architecture proposal

## Scheduling service in v0.9

The existing authenticated CRM transport revalidates sessions under the shared
transaction lock before delegating to board.ts or schedule.ts. The field projection
is server-selected. See [ADR-0005](ADR/0005-dispatch.md) for the clock, concurrency
and calendar decisions. No additional service, provider, role login or broker.

## v0.8 local extension to CRM Core

The public form calls a same-origin Next.js adapter. The domain transaction commits
before the browser sees a reference. A second Node process from this repository polls
PostgreSQL independently of HTTP requests. No broker or inline network send is required.
Delivery status is read through the existing CRM service. The static Render build has
none of these routes. See [ADR-0004](ADR/0004-website-delivery.md) and [runbook](RUNBOOK.md).
Earlier milestones below describe the architecture at their release dates.

## CRM Core development boundary

The staff shell under /admin/crm renders authorized navigation. The same Next.js process
serves a private [CRM contract](API.md) and delegates reads and changes to src/server/crm.
The React client receives projections only. The staff service resolves identity using cb_auth.
A separate cb_crm pool checks session assurance and current permission again under the
same transaction lock used for staff changes. A successful mutation commits business state,
notes if present and correlated activity together. Denials use the separate staff audit log.
The lock also serializes unrelated operators. Measure contention before enabling live traffic.
No additional service, frontend dependency, notification destination or public form was added.

## v0.6 staff boundary

Next server-rendered staff pages and a narrow action route call the staff service.
The service owns authorization, role transitions, MFA assurance and audit. Better
Auth owns password verification, sessions and factors via the PostgreSQL Prisma
adapter. Email uses a delivery interface with a local-only implementation.
The separate cb_auth pool isolates identity rows from lead intake grants.
One process still shares a trust boundary. No separate identity host is required.
See [operations](AUTHENTICATION.md) and [active permissions](RBAC.md).

## v0.5 modular monolith

The public compatibility boundary is unchanged. src/server contains the database
lifecycle, catalog query and internal intake operation described in
[ADR-0003](ADR/0003-database-foundation.md). PostgreSQL is the sole commit
boundary. See the [implemented ER diagram](DATABASE.md) for the nine tables.
The wider schema and endpoints below are roadmap proposals. No parallel identity,
worker, separate API host, customer portal or public database endpoint has been added.

## Historical foundation review — 2026-12-12

The implemented runtime is Next.js with strict TypeScript, an explicit public-file
allowlist and a process-only liveness route. No CRM/auth/worker is exposed. Module
boundaries remain appropriate for identity, CRM, scheduling, technician, billing,
expenses, CMS/catalog, files and audit; no extra services beyond a future worker
are required now. Foundation tests use node:test; Vitest/Tailwind in the historical
proposal below are not installed requirements. No empty module directories were added.

The legacy HTML is a temporary route owner. FOUNDATION.md contains the staged React
migration and rollback acceptance. Prisma uses a dedicated test configuration and
minimal probe; no business schema was implicitly approved. Auth ADR-0002 distinguishes
native primitives from custom policy and does not approve production authentication.


Foundation direction approved. Follow FOUNDATION.md for implementation scope and verification.

## Historical v0.3 planning record


Status: **PROPOSED - owner approval required before migration**. Reviewed 2026-12-11.
This document describes future work. No framework/API/database has been installed in
the application. See ADR-0001 for the approval gate and BUSINESS.md for unresolved policy.

## Recommendation and trade-offs

Use a modular TypeScript monolith: one Next.js application serves the public website,
authenticated staff CRM and technician routes, with REST route adapters calling
server-only domain/application modules. A second process from the same repository and
domain code runs the database outbox worker. PostgreSQL is the single transactional
source of truth. No separate CRM SPA, NestJS service, Redis, message broker or microservices
are justified for three initial technicians. Split deployment boundaries only after
measured load, team ownership or integration requirements justify the cost.

This minimizes deployments and duplicated contracts, but demands strict module import
rules and explicit server authorization even when a UI or route is hidden. A separate
NestJS API is an alternative if multiple external clients need independent API releases;
it adds infrastructure, session/CORS integration and operational work now. Retaining
static HTML plus a small lead API is cheaper for a lead-only product, but does not meet
the approved long-term CRM/CMS scope. Either alternative remains possible before approval.

## Stack and verification

| Component | Candidate | Rationale / caveat |
|---|---|---|
| Runtime | Node.js 24 LTS, patched release; local 24.19.0 | Common supported range across candidates; recheck advisories at lock time |
| Language | TypeScript strict, stable compatible version | Explicit domain contracts; prove compiler/toolchain compatibility in 0.4 |
| Web/CRM | Next.js 16, React 19, React DOM same version | SSR/static public pages, shared accessible staff UI; server-only services |
| UI | Tailwind CSS 4 plus small accessible primitives | Preserve original tokens and visual hierarchy; test rather than assume accessibility |
| Persistence | PostgreSQL 17, Prisma 7.10.1 CLI/client matched | Maintained DB with transactions; conservative stable ORM, reviewed SQL for constraints/locking |
| Authentication | Better Auth 1.7.30 candidate | Sessions and MFA support; invite/role escalation rules remain application responsibilities |
| Validation/API | Runtime schema validation, explicit REST/OpenAPI contracts | Validate at server boundary; no automatic exposure of ORM models |
| Worker | PostgreSQL outbox with leases and bounded retries | Reliable local atomicity without another queue service |
| Uploads | Private S3-compatible storage | Quarantine, scan, signed read/write, entity authorization |
| Testing | Vitest + real PostgreSQL integration tests + Playwright | Risk-based domain/transaction/auth/browser coverage |
| Operations | Docker images, reverse proxy TLS, structured logs, OTel-compatible instrumentation | Separate environments, health/readiness, outbox and backup alerts |

Official docs/npm metadata were checked on the review date. Next 16.5.1 supports React
19; Better Auth 1.7.30 declares Next 16 and Prisma/client 7 compatibility. Node 24 fits
the published engine ranges. The Prisma CLI `latest` tag unexpectedly resolves to
8.0.0-rc.43 while @prisma/client latest is 7.10.1: **do not install unqualified latest**.
Use an explicitly matched stable 7.10.1 pair, revalidated during the foundation spike.
The current Prisma database docs default to v8; use versioned v7 documentation for this choice.

Candidate licenses from npm metadata: Next/React/Tailwind/Better Auth/Vitest MIT;
TypeScript/Prisma/Playwright Apache-2.0; PostgreSQL has its own permissive license.
These do not verify every transitive dependency or optional paid provider. Exact patches,
lockfile, license/SBOM and security advisory scan are foundation acceptance criteria.
Compatibility stated here is metadata-level only: installation/build/integration tests
are NOT VERIFIED until architecture approval. No candidate is asserted vulnerability-free.

Sources: [Next requirements](https://nextjs.org/docs/app/getting-started/installation),
[Node release support](https://nodejs.org/en/about/previous-releases),
[Prisma v7 requirements](https://www.prisma.io/docs/orm/v7/reference/system-requirements),
[PostgreSQL support](https://www.postgresql.org/support/versioning/),
[Better Auth](https://better-auth.com/docs/introduction),
[npm package metadata](https://registry.npmjs.org/better-auth/latest).

## Boundaries and future layout

```text
src/app/                 public, /admin, /technician and /api route adapters
src/modules/             identity, crm, catalog, scheduling, billing, expenses,
                         content, notifications, reporting, files, audit
src/shared/              small validated primitives, money/time, server config
src/ui/                  presentational accessible components and brand tokens
src/worker/              process entry, shutdown, leases, handlers
prisma/                  reviewed schema and migration SQL
tests/                   integration, authorization, E2E fixtures
infrastructure/          containers and environment-specific deployment definitions
```

Create these only when implemented. Modules expose application operations; routes do
not call other modules' tables directly. Keep Prisma, secrets and auth checks out of
browser imports. Audit writes and outbox creation occur in the calling transaction.
Use a service principal with narrowly scoped database rights for workers and migrations.

```mermaid
flowchart LR
  C[Customer browser] --> W[Public Next routes]
  S[Staff / technician browser] --> A[Authenticated routes]
  W --> D[Validated domain operations]
  A --> G[Session + permission + object checks]
  G --> D
  D --> P[(PostgreSQL)]
  D --> F[Private object storage]
  P --> O[Outbox worker: same codebase]
  O --> T[Telegram Bot API]
```

## Domain and relational model

```mermaid
erDiagram
  User ||--o{ UserRole : holds
  Role ||--o{ UserRole : grants
  Role ||--o{ RolePermission : maps
  Permission ||--o{ RolePermission : defines
  Customer ||--o{ Property : owns
  Lead }o--o| Customer : converts_to
  Lead }o--o| Property : concerns
  Lead ||--o{ Estimate : requests
  Estimate ||--|{ EstimateItem : snapshots
  Estimate ||--o{ Job : authorizes
  Customer ||--o{ Job : requests
  Property ||--o{ Job : hosts
  Job ||--|{ JobItem : snapshots
  Job ||--o{ Appointment : schedules
  Job ||--o{ JobAssignment : assigns
  User ||--o{ JobAssignment : performs
  Job ||--o{ Invoice : bills
  Invoice ||--|{ InvoiceItem : snapshots
  Invoice ||--o{ PaymentAllocation : receives
  Payment ||--o{ PaymentAllocation : allocates
  Payment ||--o{ Refund : reverses
  Service ||--o{ ServicePrice : versions
  Package ||--o{ PackageItem : contains
  Service ||--o{ PackageItem : participates
  User ||--o{ Expense : submits
  Expense ||--o{ Attachment : proves
  CMSPage ||--o{ ContentRevision : versions
  OutboxEvent ||--o{ DeliveryAttempt : attempts
```

Leads need not already have a customer/property. Define FK/uniqueness/check constraints,
public opaque IDs separate from human-readable numbers, indexed pagination and UTC
timestamptz. Store consent/version/source/UTM and submission idempotency separately
from identity matching. Monetary values use minor-unit integers or exact decimals with
currency; rounding policy requires owner approval. Financial lines snapshot accepted
descriptions, quantities, taxes/discounts, unit amounts and customer approval. Never
recompute issued documents from current catalog values. Transactions enforce state
transitions, job assignment and financial invariants; use optimistic versions and
PostgreSQL locking/exclusion constraints for scheduling conflicts as appropriate.
Audit logs record actor/action/entity/time with redacted metadata and protected retention.

## Authentication, API and data flows

Invite-only staff membership, no public admin registration. Evaluate Better Auth sessions,
MFA enrollment/recovery and deactivation in a dedicated spike; require step-up for
privileged grants/exports. Owner bootstrap uses a one-time operational process, no
permanent default account/password. Database-backed revocable sessions, HttpOnly Secure
SameSite cookies, CSRF/origin verification and explicit server-side object permissions.
See CRM_SPECIFICATION.md for proposed grants. Managed OIDC is an alternative with less
authentication operation but recurring vendor cost; select only with owner approval.

REST examples: POST /api/v1/leads (public, narrow request/response schema, idempotency),
GET /api/v1/admin/leads (authorized, paginated), POST /api/v1/jobs/{id}/transitions
(authorized action, expected version). Never expose ORM rows directly. Return generic
errors and trace IDs; OpenAPI contains public/private security requirements and no secrets.
Every server action shares the same authorization/application layer as REST.

Lead acceptance: bounded body -> schema validation -> spam/rate checks -> transaction
(idempotency reservation, lead, outbox) -> commit -> success with opaque reference and
appointment-request wording. Replayed matching requests return the original result;
same key/different payload returns a conflict. No transaction success means no acceptance
message. Worker delivery is independent; details in TELEGRAM_INTEGRATION.md.

Uploads: issue short-lived scoped upload only after role/entity checks; enforce content
length/type, random keys, quarantine, content sniffing, scanning and image re-encoding.
Finalize only clean objects; never serve active documents inline from the app origin.
Authorize each download before short-lived signed URLs, remove EXIF/location data by
default and record retention/deletion decisions. No public CRM media bucket/cache.

## Migration, operations and costs

1. Preserve baseline and get architecture approval. Confirm free-estimate scope and legal content.
2. Build a foundation branch; introduce lockfile/strict TS/config, CI, reusable layout,
   tokens and runtime config validation. Move page-by-page, retaining URL mappings.
3. Compare screenshots at 320/390/768/1280, keyboard and semantic structure. Preserve
   service text/prices; add explicit redirects only for an approved final URL scheme.
4. Add migrations and invitation/RBAC, then CRM domain. Connect public leads only after
   persistence/outbox/anti-abuse/error tests pass in staging. Keep staging non-indexable
   and access controlled. Never publish fake acceptance or leave a half-connected form.
5. Add scheduling, CMS/pricing, technician and billing slices in roadmap order.
6. Promote immutable tested images through staging to production with owner approval,
   reviewed forward migrations, backups and rollback/restore rehearsal. Expand/contract
   migrations avoid requiring destructive rollback of stored customer data.

Current CI is static only (read-only token, SHA-pinned official actions, no deployment).
Foundation adds lockfile installation, format/lint/type/build, unit/integration/E2E,
dependency/advisory/secret scanning and SBOM; container/migration scanning follows their
introduction. PRs receive no deployment credentials. Protected main requires CI and review.

Planning budget, USD/month, low initial volume; estimates are not quotes or authorizations:

| Item | Lean self-managed | Managed-database alternative |
|---|---|---|
| Production compute, initially 2 vCPU / 4 GiB | $24-48 | $24-48 |
| Database | Co-located initially, adds single-host recovery risk | Allow $20-60 |
| Separate staging compute/data | $12-24 | $12-40 |
| Private object storage/backups | Allow $10-25 | Allow $10-25 |
| Email invitations/monitoring | Allow $0-25 | Allow $0-25 |
| Total planning allowance | $46-122 | $66-198 |

The $24 2-vCPU/4-GiB and $48 4-vCPU/8-GiB anchors are listed on
[DigitalOcean's pricing page](https://www.digitalocean.com/pricing/droplets), checked
2026-12-11. Other rows are engineering allowances requiring actual provider selection,
retention/storage/egress quantities and quotes. Excludes tax, domain, labor, paid auth,
SMS and payment fees. No purchases or deployments authorized by this proposal.
Prefer managed DB if budget allows; single-host PostgreSQL needs off-host encrypted
backups and WAL strategy. Propose RPO <=1 hour/RTO <=4 hours for owner discussion only;
do not promise these until restore/load drills prove them. Backups, retention, alerts,
rotations and failure runbooks are launch requirements. Measure CPU/memory/DB/outbox
age/error rate before capacity changes. The worker requires an always-on runtime;
request-only serverless deployment needs a separate approved worker arrangement.

## Approval requested

Approve the single Next.js TypeScript modular monolith, PostgreSQL/Prisma 7 stable pair,
Better Auth evaluation, private S3 storage and database outbox direction. Confirm operating
budget separately before provisioning. Resolve role policy and brief publication items
before dependent features. Approval does not imply a production launch or paid services.

## Website CMS boundary

[ADR 0006](ADR/0006-website.md) defines a server-rendered public projection,
a private Owner editor and a shared transaction boundary with catalog changes.
The build imports fixed templates. Only the isolated static mode serves raw HTML.
The standalone Render preview has no runtime dependency on any CMS component.
