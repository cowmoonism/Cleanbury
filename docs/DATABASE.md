# Database model and integrity

## Website 2.0 source attribution

Migration 20261219010000_website_attribution follows the 19-entry CRM 2.0
ledger. It adds two nullable columns to the immutable WebsiteSubmission,
keeps page for the form route and accepts the two extensionless legal routes.
PostgreSQL checks route shape and paired presence. The application checks
the exact [public route and campaign labels](API.md#website-20-estimate-requests).
Old records have null landingPage and ctaPage. No historic data is inferred
or rewritten. The lead, consent, catalog FK, request digest, audit and outbox
remain in the same transaction.

For a separately approved upgrade, first verify the current ledger and a
restorable backup. Apply the migration as the migration owner before deploying
the new Web code, including when planning to keep the old website initially.
The exclusive ALTER uses a five-second lock timeout. Constraint validation
runs after that lock is released. Check both constraints are validated before
continuing. Apply only [the scoped delta](../prisma/website-attribution-access.sql)
to the existing restricted roles. It grants runtime insertion of the two new
columns and CRM read access to the seven existing consent and campaign columns.
Keep the deployed Owner restrictions and worker privileges intact. Full local
development grants are for isolated tests. Verify the actual grants, both
website generations and Owner detail reads on a disposable restore first.

Rollback uses the Website 1.0 Web setting with the same CRM, additive schema
and grants. Keep new rows, delivery attempts, published revisions and staff
rights. Do not replay messages or drop the columns. On a failed migration,
pause the rollout and inspect the ledger, locks and constraint validation
before a forward repair. The [database drill](../tests/database/drill.ts)
checks migration and restored replay. The [staff suite](../tests/staff/suite.mjs)
checks browser intake, role isolation, delivery and Web rollback.

## 20261215010000_field

Apply with the existing migration owner, then reapply scoped grants. No new
database or runtime role. Visit gains PAUSED and SUBMITTED in its check constraint.
FieldEntry, FieldTemplate and FieldPhoto are immutable and writable only via
cb_crm at runtime. Joint visit/version and actor/request keys protect revision
ordering and retries. SecurityEvent records successful scoped reads. Job outbox
envelopes require null leadId, an allowlisted type and a unique visit/version
operation. Lead envelopes still require the foreign key. Claims remain lead-only.
No existing events are backfilled. See [ER diagram](TECHNICIAN_PORTAL.md).

Take a sealed dump before applying, restore separately and compare row digests.
After applying verify old data, credentials, grants, journal, media and assignment
visibility. On failure freeze field and dispatch writes. Preserve evidence and
forward-fix. An older dispatcher cannot safely interpret paused or submitted work.
Never downgrade while field stages exist, drop histories, reset the database or
replay envelopes. A restore onto a fresh target requires owner-approved recovery
and reconciliation of all later writes before any switch.

## Scoped delivery migration

Before 20261214010000_scoped_delivery stop local writers, take an encrypted backup,
restore separately and compare row digests. Apply migrations and notification-access.sql
using the existing demo upgrade. The new worker function requires a fresh UUID for
TEST, checks the synthetic fixture, and projects only delivery fields plus lease proof.
Legacy signatures can claim MOCK only. No existing rows are rewritten by the migration.
Compare the original rows and verify Owner/MFA, worker grants and separate destinations.
For rollback stop the probe, reconcile outstanding attempts, keep the compatible SQL
wrappers and return to the prior MOCK application. Never restore broad TEST claims,
reset data, delete attempts or replay ambiguous sends. Repair via a reviewed forward
migration if necessary.

## Booking receipt migration

Deploy 20261213060000 after dispatch and reapply crm-access.sql.
Only cb_crm receives read and insert on the new table among application roles.
The composite key binds a planner to one operation. Each receipt references
a distinct visit. No existing visit is backfilled. For rollback stop writes and
retain the additive table and grants for replay on upgrade. Restore verified
encrypted backup in isolation if necessary. Reconcile subsequent writes first.

## Scheduling migration

20261213050000_dispatch creates Technician, Shift, Visit and Assignment and widens
the Activity action constraint. See the [diagram and invariants](SCHEDULING_DISPATCH.md).
A nullable unique user link permits planning before enrollment. A visit references
a Job, with customer and property resolved through the composite job reference.
Indexes cover visit start/status, job/status, technician/date and assignment lookups
in both directions. Partial unique indexes cover current assignments, dated overrides
and effective weekday rules. SQL constraints augment the Prisma schema.
Reapply crm-access.sql and notification-access.sql in order after migrating.

## v0.8 extension

20261213010000_notifications backfills operation=accept on original events, replaces
lead/type uniqueness with (leadId,type,operation) and retains the deferred creation
and audit checks. lead.created v1 always uses accept. Future lead.followup identifiers
are reserved, with no enabled producer or consumer. WebsiteSubmission fixes page,
optional property description and MOCK or TEST destination. Only matching website
acceptances can be claimed. DeliveryAttempt is keyed by event and lifetime attempt
number. DeliveryRetry records actor, correlation and prior attempt once per recovery.
The lifetime counter survives manual resets of the five-attempt cycle.
IntakeWindow holds expiring throttle counters. 20261213020000_worker_health adds
WorkerHealth by destination and wraps the claim operation with heartbeat and shared
pause checks. Reapply prisma/notification-access.sql with the schema owner after
migrations. See [runbook](RUNBOOK.md) before any upgrade or recovery.
The earlier foundation diagram below describes the pre-extension model.

## CRM Core schema and migration

```mermaid
erDiagram
  Customer ||--o{ Property : owns
  Customer o|--o{ Lead : identifies
  Property o|--o{ Lead : serves
  Lead ||--o| LeadWork : tracks
  User o|--o{ LeadWork : assigned
  Lead o|--o| Job : originates
  Customer ||--o{ Job : requests
  Property ||--o{ Job : locates
  Job ||--|{ JobLine : includes
  Service ||--o{ ServicePrice : versions
  ServicePrice ||--o{ JobLine : snapshots
  Activity ||--o| RecordNote : accompanies
  Lead ||--o| WebsiteSubmission : attributes
  Lead ||--o{ OutboxEvent : emits
  OutboxEvent ||--o{ DeliveryAttempt : tracks
  OutboxEvent ||--o{ DeliveryRetry : authorizes
  Lead ||--o| AuditEvent : acceptance
```

Migration 20261212040000_crm adds optional property details, assignment and follow-up,
jobs with a unique optional lead origin, frozen service lines and operational history.
Composite references bind job, property, customer and originating lead. A deferred
constraint requires at least one line. The line trigger checks name, currency, pricing
type and nullable cents against the selected revision. The application selects the
current revision at job creation. The database timestamps activity. Its logical target
is the pair of entity and UUID checked by the application, without a polymorphic FK.
Each operation can have multiple correlated events. Actors are staff IDs or the
reserved local fixture actor. Failed requests use SecurityEvent.

Only cb_crm can commit a manual lead with its creation activity. Existing internal
intake retains its mandatory audit and outbox pair. Manual operations generate neither.
The historical diagram below covers non-manual submissions only.

Before migration verify a restorable backup, provision cb_crm with restricted LOGIN
and CONNECT only, then deploy with cb_migrate. Apply access.sql, staff-access.sql and
crm-access.sql from prisma in order, including after restore. Check the grants with
the negative probes in tests/staff/crm.mjs. For rollback stop CRM writes, drain
connections, disable the CRM login and use the prior application with CRM disabled.
Keep additive records. Never roll back by dropping populated tables. Rehearse a
forward fix or restore separately and reconcile new records before any cutover.

## Historical v0.5 intake boundary

Scope for v0.5 covers R-04/05, R-08, R-11, R-17/18. Only server-side services and
isolated tests enter this model. The public site cannot submit data. See
[operations](DATABASE_FOUNDATION.md), [intake](API.md) and [recovery](DISASTER_RECOVERY.md).

```mermaid
erDiagram
  Category ||--o{ Service : groups
  Service ||--o{ ServicePrice : versions
  Service ||--o{ PackageComponent : package
  Service ||--o{ PackageComponent : component
  Service ||--o{ Lead : requested
  Customer ||--o{ Property : owns
  Customer o|--o{ Lead : identified
  Property o|--o{ Lead : concerns
  Lead ||--|| OutboxEvent : creates
  Lead ||--|| AuditEvent : records
```

Cardinality shows the single v1 acceptance event and audit entry. Later actions
need their own identities and retention review before those checks are expanded.

## Customers, properties and requests

Customer UUIDs identify records independently of personal details. A named contact
requires a callback number or email. A property belongs to exactly one customer.
Structured US street, optional unit, city, two-letter state and ZIP/ZIP+4 preserve
leading zeros. Multiple properties and shared household contacts are valid.
Archive profiles using archivedAt. Restrict deletes and key changes on every FK.
Do not infer consent, identity, property ownership or eligibility from contact matches.

A lead may carry fragments of an unconfirmed address without any customer or
property. Its immutable original normalized submission remains separate from mutable
profile details. Keep email local-part case, lowercase the domain, strip punctuation
from North American numbers into +1 format, trim surrounding whitespace and retain
meaningful spelling, unit, comments and campaign fields. No second raw request copy.
A service or package code expresses interest, never a price promise. The random
UUID is internal. The printable CB reference is random and unique, never an access grant.

CRM conversion checks possible contact matches, requires staff confirmation and
links the lead to an active customer and a complete property in one transaction.
A composite FK rejects a property owned by anyone else. A future merge must
lock both records, review conflicting fields and historical references, preserve
lineage, reassign reviewed relationships atomically, archive the duplicate and record
actor, reason and reversal plan. Never bulk-merge on email or phone. No profile write
or transition permission exists for the intake runtime.

See [CRM workflows](CRM_SPECIFICATION.md) for the implemented state machines.
Future dispatch, billing and notification delivery remain independent.

## Catalog and pricing

Category and stable offer codes support a single request FK. A package has its own
price. Composite foreign keys with constant kind checks prevent nested packages,
self-links, service-as-package and duplicate membership. The standard bundle
contains duct and dryer once each. No discount engine is involved.
[Approved source](BUSINESS.md) covers all 12 initial offers. Numeric prices are
integer USD cents. PLUS_PARTS excludes parts. PARTS_LABOR, CONDITION_QUOTE and
QUOTE require null cents. FIXED, STARTING and PLUS_PARTS require positive cents.
Fresh Home Bundle is FIXED 27900 independent of 22000 + 9900. Unknown is never zero.

Price versions are append-only by trigger. Latest effectiveFrom at or before
the requested instant wins. Seed dates mark a reproducible development baseline,
not a claim about historical sales. Disable a service instead of deleting it.
Published financial lines will copy description, quantity, unit cents, currency,
approved extras, tax/discount inputs and consent evidence at acceptance. Catalog
revisions must never recalculate issued totals. No financial snapshots exist yet.

## SQL responsibilities

- PostgreSQL checks enforce amount semantics, US address shape, paired consent and
  time bounds, service kinds, ownership, immutable lead submission and permitted
  event states. Application validation additionally checks state codes, input
  fields, contact syntax and active service. The FK preserves disabled references.
- Uniqueness on requestKey serializes duplicates together with an advisory lock.
  A deferred constraint trigger requires both acceptance records at commit.
  Distinct (leadId,type) and (leadId,action) keys prevent duplicate creation.
  PostgreSQL checks and triggers are reviewed in SQL in addition to Prisma.
- The inbox index starts with status, then timestamp and UUID for stable pages.
  Customer/property and offer indexes support owner lookup and FK checks.
  The property composite key covers customer lookup. Package membership has a
  reverse index. Price history and the other FKs use leading unique key columns.
  Partial indexes cover due and expired leases without scanning delivered history.
  No speculative free-text or personal-data indexes.
- UTC instants use timestamptz(3). Preferred dates are DATE values. The Prisma
  UTC-midnight representation is a calendar carrier only. Start and end are local
  minutes in [0,1440] with an exclusive end. An optional date alone is valid.
  Preferences remain unconfirmed in America/New_York. Before confirming a time,
  reject a DST gap, ask for the intended occurrence in a fold, then store the
  resolved instant and zone. Compute day boundaries separately. Tests cover 23/25h.

Retention periods and erasure exceptions require owner/legal review. Archive, minimize,
authorize and audit access. A future approved erasure process must address immutable
submissions and restored backups without silently deleting financial evidence.

## v0.6 identity boundary and event review

20261212030000_staff adds User, Account, Session, Verification, TwoFactor,
StaffInvite, SecurityEvent, Throttle and SpentCode. User owns credential accounts,
sessions and at most one factor. Invitation email and digest bind onboarding.
Session.verifiedAt and seenAt are separate from account-wide factor state.
Apply prisma/staff-access.sql after prisma/access.sql on upgrade and restore.
cb_auth can select, insert and update users, accounts and invites. Session,
verification, factor and transient state also allow deletion. SecurityEvent
permits reads and limited inserts only. No business data access. cb_runtime has
no staff grant. cb_backup is privileged for reads and must stay offline.
CRM uses cb_crm. Provision a separate worker identity before delivery.
Rollback disables staff access and preserves these additive tables.

The diagram describes exactly one v1 acceptance pair. Lead collections already
use foreign keys plus distinct type/action constraints. For repeated transitions
first add a nullable operation identifier to both event tables, backfill a stable
acceptance identity per lead and verify counts. Add unique keys on lead, type
or action, and operation identifier. Keep acceptance-specific uniqueness and
narrow the deferred completeness check to the original pair. Deploy compatible
readers, expand allowed event kinds and require operation identifiers before
retiring old unique keys. Reuse the same operation on retry. Test duplicate,
concurrent and independent actions together with rollback before enabling writers.

Correct profiles separately from the historical submission. Under B-07 design
a restricted, authorized erasure process covering source and derived fields,
logs, queued payloads, exports and backups. Record minimal non-identifying proof,
respect holds and replay erasures after restore before access. Review the
immutability trigger and pseudonymous digests in a versioned migration. No
retention period or blanket deletion privilege is implied.

## Website data and migration

See the [ER model and update protocol](WEBSITE_CMS.md). Apply 20261213070000_website
as cb_migrate after booking receipts. Provision cb_cms without role membership,
schema creation, bypass or administration. Reapply access, staff, CRM and notification
grants, then cms-access.sql. The last script grants cb_runtime read access to
PublishedSite and PublishedImage only among CMS tables. cb_cms has limited session
and role reads, insert-only history writes, published image replacement, private
media status changes, limited Service updates and append-only price changes.
cb_backup can read the full database. Protect dumps as private material.
The reviewed local upgrade preserves the existing identity and operational tables.
Follow RUNBOOK.md for restore and forward recovery.
