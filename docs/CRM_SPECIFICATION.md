# CRM and technician portal specification (proposed)

## v0.5 persistence boundary

[Customers, properties and leads](DATABASE.md) are persisted only by synthetic
fixtures and internal intake. CRM staff cannot log in yet. Conversion in the
fixture proves ownership keys, not authorization. v0.7 needs authorized transition
services, duplicate review, notes, assignment, immutable job lines and an audit
trail. Customer, staff and technician identities are distinct. The grants below
remain proposals pending B-06.

Status: future requirements, not implemented. Role policy needs owner approval B-06.
Use the same React UI primitives and validated server application operations as the
public app, with private routes and server-side deny-by-default authorization.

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
