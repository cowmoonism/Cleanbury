# CRM Core

## v0.9 review

[Dispatch Center](SCHEDULING_DISPATCH.md) adds technician management, booking from
job detail or the unscheduled queue, calendar filters and a separate field schedule.
Dashboard scheduling counts cover today, unassigned work, jobs without active visits,
inactive crew, work in progress and completion. Dispatchers have limited job context
and no general jobs route. Job history includes visit changes and assignment operations.

## Website operations in v0.8

Authorized staff can follow website inquiries through the existing lead lifecycle.
An inquiry-only service requires an approved priced selection for job lines.
New website leads, pending deliveries and records requiring attention use database
counts for permitted roles. Open Notifications, search by CB reference and select
a status. Pages contain ten records. Detail displays up to 100 recent attempts and
100 manual retries with UTC times, outcome, reason and next eligibility. Ambiguous
outcomes are distinguished from definite failures. Check for a prior message before
Owner recovery. A retry never creates a lead or changes the business status.

## Implemented in the v0.7 development branch

Use the [local demo](CRM_DEMO.md) and [operational permissions](RBAC.md).
The shared staff shell offers keyboard-accessible links, native dialogs, explicit
confirmation, search, filters, ten-row pages, status feedback and mobile navigation.
The owner-supplied PNG is imported from branding/cleanbury.png for staff navigation.

- Dashboard counts all customers including archives, NEW leads and CONTACTED or
  QUALIFIED leads awaiting follow-up regardless of date. Only job readers see open
  (OPEN or IN_PROGRESS) and COMPLETED counts. It shows six recent leads and seven
  permitted activity events without note bodies. No financial projections.
- Leads preserve the submitted contact, source, service, address, preferences and
  message. Store a follow-up calendar date and optional active operational assignee
  separately. A requested Eastern time window never holds a slot.
- NEW may become CONTACTED, then QUALIFIED. Any of these three may be LOST.
  Only the dedicated conversion can move QUALIFIED to CONVERTED. Both end states
  are final. Keep corrections in operational records and notes.
- Conversion requires confirmation. Search the active customer picker by contact,
  then choose an owned property or create one. A new customer requires a new property.
  A matching normalized phone or case-insensitive email needs explicit review for a
  distinct profile. No automated identity decision or destructive merge occurs.
  One transaction saves associations, activity and optionally a job. The qualified
  predicate, lock and unique origin protect concurrent calls. Jobs can also be
  created independently or once later for a converted lead.
- Each customer can own multiple properties. Structured address is required for
  property creation. Unit, square footage, equipment descriptions and access notes
  are optional. Reparenting is unavailable. Archive retains history and prevents
  new work on the profile. Resolve open jobs first.
- OPEN jobs can enter IN_PROGRESS and then COMPLETED. Either active state may
  become CANCELLED. A job has one to twelve distinct service or package lines.
  Read-only catalog and job details distinguish fixed, starting, parts and quote
  pricing. Fresh Home Bundle is $279. USD cents can be null for an unknown charge.
  A revision snapshot is a catalog reference only. Estimates, accepted charges,
  invoicing and payments remain separate future decisions.
- Record history displays the last 100 events. Notes live outside audit metadata.
  No bulk action, export, CMS, dispatch scheduling or delivery worker is active.

## Future scope and role proposals

The sections below describe expansion beyond the implemented permissions. B-06
must be reviewed before rollout. Track annual maintenance reminders, returning offers,
loyalty, referral rewards, recurring service history and follow-up automation under
B-07 and B-12. Require consent and approved terms before automating any benefit.

## Modules and initial screens

Dashboard shows new leads, scheduled/active/completed jobs, conversion, outstanding
invoices and operational delivery failures. Revenue/expenses/performance panels appear
only when verified persisted data and role permissions exist; empty is not fabricated zero.

Lead inbox supports source/status/assignee filters, paginated search, notes, reminders,
activity history and possible duplicate review. Conversion creates/associates a customer
and property transactionally without erasing the original submission/source. Contacts
can have multiple properties, authorized photos, equipment/access notes and service history.
Use minimal customer data in list views and no unrestricted exports.

Jobs link customer/property, approved services/prices, assignments, appointment and
status events. Only authorized technicians can see assigned-job details, contact clients,
open navigation, record arrival/completion, add notes/photos, recommend additional work
and submit receipts/expenses. Recommendations are not authorization to charge or perform work.
No unrestricted offline PII cache; any future offline mode needs a separate threat review.

Calendar supports daily/weekly/monthly views, work durations, availability/conflicts,
assignment, cancel/reschedule and workload. Store instants in UTC; interpret business
times in America/New_York. Explicitly reject nonexistent DST times and ask users to
disambiguate repeated local times. Availability and concurrent reservation must be atomic.

Estimates/invoices contain versioned approval, service/parts/discount/tax line snapshots,
document numbers/PDFs, balances, payment allocations/refunds and audit history. Financial
and compensation rules remain B-04/B-05 decisions. Expenses distinguish company spend
and employee out-of-pocket reimbursement, with receipts, approval and immutable history.
CMS uses typed fields, revisions, draft/published states and controlled rollback.
Reporting uses real records with timezone-correct intervals and explicit metric definitions.

## Proposed permission matrix

Y = permitted within role policy; Assigned = assigned objects only; Own = own submission;
R = read only; Grant = explicit named permission, otherwise denied. All other actions denied.

| Action | Owner | Administrator | Manager | Dispatcher | Technician | Accountant |
|---|---|---|---|---|---|---|
| Lead/customer/property operational records | Y | Y | Y | Y | Assigned job minimum | Financial minimum |
| Job lifecycle and notes | Y | Y | Y | Dispatch actions | Assigned transitions | R billing view |
| Schedule/assign/reschedule | Y | Y | Y | Y | R assigned | Denied |
| Approve additional work/price overrides | Y | Grant | Grant | Denied | Recommend only | Denied |
| Issue estimates/invoices | Y | Grant | Grant | Denied | R approved assigned scope | Y |
| Record/reconcile payments/refunds | Y | Grant | Denied | Denied | Grant, assigned payments only | Y |
| Submit expenses | Y | Own | Own | Own | Own | Own |
| Approve expenses/reimbursements | Y | Grant | Grant | Denied | Denied | Grant, never own |
| Company finance and payroll | Y | Grant | Grant limited reports | Denied | Own approved summary | Y |
| Publish CMS/catalog changes | Y | Grant | Grant | Denied | Denied | Denied |
| Staff invitations/deactivation | Y | Grant | Denied | Denied | Denied | Denied |
| Grant privileged roles | Y, step-up | Denied | Denied | Denied | Denied | Denied |
| View/retry notification failures | Y | Grant | Grant | Grant | Denied | Denied |
| Sensitive export/system settings | Y, step-up | Grant | Denied | Denied | Denied | Grant finance only |

Even Owner does not bypass customer approval or audit rules. Staff cannot self-grant,
approve their own expenses, read unrelated technician/customer objects or change issued
financial history. Permission decisions include object association and field visibility,
not just role names. Never trust user-supplied owner/assignee/tenant IDs from request bodies.

## Separate lifecycle proposals

| Entity | Proposed states | Key invariant |
|---|---|---|
| Lead | new, contacted, qualified, converted, lost | Conversion preserves original lead |
| Estimate | draft, sent, accepted, declined, expired, superseded | Acceptance binds immutable version |
| Job | draft, ready, on_way, in_progress, completed, cancelled | Approved scope and assignment before work |
| Appointment | requested, held, confirmed, rescheduled, cancelled | Request is not confirmation; holds expire |
| Invoice | draft, issued, partially_paid, paid, void | Issued lines immutable; corrections audited |
| Payment | pending, settled, failed, partially_refunded, refunded | Provider events idempotent; no raw cards |
| Expense | draft, submitted, approved, rejected, reimbursed | No self-approval; retain evidence |
| Notification | pending, leased, retry_due, delivered, failed | Lease/retry independent of lead acceptance |

These are starting proposals; approve exact transitions during each domain milestone.
Every transition validates permission, expected version, prerequisites and actor/time
in one transaction. Job schedule/assignment are related records, not one giant status enum.

## Required negative and concurrency tests

Anonymous CRM/API denied; deactivated sessions revoked; privileged roles require MFA;
Technician A cannot access B's job, photo, receipt or customer through any endpoint;
Dispatcher cannot change price/payroll; Accountant cannot grant permissions; mass-assigned
role/status ignored/rejected; revoked file access denied; concurrent schedule/acceptance
and payment callbacks cannot double-book, duplicate charges or mutate accepted prices.

## Website desk

Owner sees Website CMS in CRM navigation. The editor uses server-confirmed states
and keeps a separate change summary. The publishing queue lists pending work.
Publication changes catalog availability for new intake and leaves historical
job lines intact. See [acceptance instructions](WEBSITE_CMS.md).

## Owner commercial workflow · unreleased

The Owner can record quoted lines and customer-approved scope changes from My Day. See [commercial changes](CRM_COMMERCIAL.md) for decision history and release controls.
