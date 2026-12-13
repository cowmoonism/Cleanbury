# Database model and integrity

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

Future CRM conversion requires authorized staff review. Look up possible duplicates
by contact and address, display provenance to permitted staff, confirm identity and
choose or create a customer and optionally a complete property in one transaction.
Link the lead and audit the state change. A composite FK plus a null check rejects a
property owned by anyone else. Require a customer for CONVERTED. A future merge must
lock both records, review conflicting fields and historical references, preserve
lineage, reassign reviewed relationships atomically, archive the duplicate and record
actor, reason and reversal plan. Never bulk-merge on email or phone. No profile write
or transition permission exists for the intake runtime.

Lead states are NEW, CONTACTED, QUALIFIED, CONVERTED and LOST. Assignment and
follow-up need staff identity and permission checks first. Jobs and job items wait for
v0.7. Each job will reference a customer and a property of that customer and may
reference the originating lead. Distinct lifecycle, status history, approved extras,
technicians, completion and appointment records belong to jobs. No fabricated job
fixture or parallel identity tables. v0.6 owns staff, roles, invitations, sessions and
MFA. Delivery attempts and destination deduplication belong to v0.8. Scheduling,
promotions, CMS, settings, uploads, estimates, invoices, payments and expenses follow
their roadmap milestones.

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
Provision separate CRM and delivery identities when their operations exist.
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
