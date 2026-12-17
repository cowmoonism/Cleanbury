# Scheduling and Dispatch

## Candidate changes

See [solo execution and visit matrix](OWNER_OPERATOR_WORKFLOW.md). A calendar slot is provisional. A verified address is required for confirmation and travel. Changes to time, crew or destination require a fresh appointment confirmation. Field submission, approval, job closure and settlement are independent.

Internal v0.9 development on v0.8.0. Use only synthetic records on loopback.
See [ADR-0005](ADR/0005-dispatch.md), [local steps](CRM_DEMO.md) and [recovery](RUNBOOK.md).

## Model

```mermaid
erDiagram
  Customer ||--o{ Property : owns
  Property ||--o{ Job : locates
  Lead o|--o| Job : originates
  Job ||--|{ JobLine : describes
  Job ||--o{ Visit : requires
  Visit ||--o{ Assignment : retains
  Technician ||--o{ Assignment : receives
  Technician ||--o{ Shift : follows
  User o|--o| Technician : authenticates
  Activity ||--o| RecordNote : records
```

Activity uses an application-checked target UUID. Visit events target the job,
with visit ID in the note. Profile and hours events target the technician.
Status, time, buffers, crew changes, reasons and correlation belong to the same
transaction. Audit, staff failure records and historical assignments are retained.
The server records actual arrival and completion instants independently of planned
times. No payment, invoice, customer, job or lead is deleted by cancelling a visit.

## Operational rules

1. Create a job from a qualified and converted lead with an authorized customer,
   property and priced service, or use an existing open job. Inquiries and customer
   preferences never book time. Opening the job lets a job reader schedule additional
   visits. Dispatchers have a limited work projection without unrestricted job access.
2. Select a date, time, estimated minutes and zero to twelve eligible technicians per visit.
   Duration is manually configured on each visit. All sample values are synthetic.
   There is no approved default by package, property size, complexity or team size.
3. SCHEDULED is a proposed slot. It reserves capacity for selected crew even before
   confirmation. A blank crew leaves the visit unassigned. One job cannot hold two
   overlapping active slots. Assignment rows are inserted on selection and timestamped
   as released on removal. The active pair is unique. The last crew is preserved on
   terminal visits, which no longer consume capacity.
4. Change crew or reschedule before travel. Confirm with a reason. A time or duration
   change, or removing everyone, returns the visit to SCHEDULED. Keep the original
   job and previous times in history. New eligibility is checked on every move.
5. Resolve a conflict by reviewing the named time, buffers, crew and availability.
   Refresh after a concurrent edit. Never re-submit a stale version or assume that a
   timed-out response failed. Retry the same form before closing it.

## Booking receipts

Each new form keeps one random UUID through all submissions. A new form creates
a new operation. After a reload, consult the schedule before booking again.
The server scopes the UUID to the authenticated planner and the book operation.
Inside the existing transaction lock, after live authorization, compare a SHA-256
digest over the job, normalized Eastern slot, buffers, notes, instructions and
sorted crew. An identical retry returns the original visit ID even after a move.
A changed request conflicts. No extra notes or customer details enter receipts.
An insert failure rolls back the assignments, visit and events. Keep receipts
for the visit lifetime without automatic expiry pending B-07. Never reuse keys.
Other operations still use version checks.

## Visit transitions

| From | Allowed next stages |
|---|---|
| SCHEDULED | CONFIRMED with crew, CANCELLED |
| CONFIRMED | EN_ROUTE, ARRIVED, NO_SHOW, CANCELLED |
| EN_ROUTE | ARRIVED, NO_SHOW, CANCELLED |
| ARRIVED | IN_PROGRESS, NO_SHOW, CANCELLED |
| IN_PROGRESS | PAUSED or SUBMITTED via field report |
| PAUSED | IN_PROGRESS |
| SUBMITTED | COMPLETED by approval or IN_PROGRESS after changes/rejection |
| COMPLETED, NO_SHOW, CANCELLED | Terminal |

Cancellation and no-show require a reason and record actor and instant. No fee is
inferred. An open visit prevents closing the job. Completing a visit leaves the
job open for staff review. Review disabled accounts and reassign before travel.
Only [portal review](TECHNICIAN_PORTAL.md) can complete an active visit.

## Availability, travel and time

The general Monday-Saturday 09:00-18:00 company hours are informational. Without
an applicable shift a technician is off duty. Weekly rules use weekday and effective
date. The latest applicable WEEKLY or OFF wins. EXTRA replaces that day's working
interval. BLOCK always subtracts an unavailable period, including a break or a whole
day. No personal or medical reason is needed. Retire rules instead of deleting rows.
Edits that invalidate existing open visits roll back and show affected references.
Move or release affected assignments first. One positive shift per day, with multiple
non-overlapping blocks, is supported. Enter consecutive unavailable days separately.

Use Eastern local dates for recurring rules and preferences. Store visit instants as
timestamptz. Each boundary must round-trip uniquely in America/New_York. The calendar
advances civil dates, with Monday as week start. Devices show Eastern times. The
server rejects a gap, a repeated time, cross-midnight buffers or a clock change in a
visit. The supported date input years are 1900 through 2199.

Reserve [start minus preparation, end plus travel) for each technician. Manual
buffers are 0-240 minutes each. Exactly adjacent buffered windows are valid.
Review moves between cities and visits without intervening buffers. Warnings use
the current selection only and cannot infer route feasibility. Filter region by
property state. Technician coverage preferences are informational. Glastonbury CT
(75 mi), Springfield MA, Providence RI and Boston MA (50 mi each) are reference
points only. No external mapping request or automatic geographic exclusion occurs.

## Permissions and concurrency

| Role | Calendar | Change visits | Change availability | Manage profiles | Link login |
|---|---|---|---|---|---|
| Owner, Administrator | Operations | Yes | Yes | Yes | Yes |
| Manager | Operations | Yes | Yes | Yes | No |
| Dispatcher | Operations | Yes | Yes | No | No |
| Technician | Own active assignments | Field steps only | No | No | No |
| Accountant, anonymous | Denied | No | No | No | No |

Field steps are EN_ROUTE, ARRIVED, IN_PROGRESS and PAUSED on valid edges. The
field projection omits unrelated people, internal notes, prices, other crew,
diagnostics and customer record identifiers. Revocation and reassignment are checked
again on each request. A previously rendered page is not remotely erased.

Each mutation validates a flat allowlist and uses the existing transaction-scoped
advisory lock. The server checks current staff role, MFA session and object scope.
Visit and profile version predicates prevent lost edits. Shift edits increment the
profile version. Check conflicts against live visits, then persist changes and history
together. The unique current assignment, weekly and override indexes, FKs and range
checks complement the application lock. There is no override. cb_crm can insert,
read and change selected operational fields only. No delete grant or new schema
rights. Only the privileged migration identity can manage the schema.

## Verified evidence

On 2026-12-13 local PostgreSQL integration tests passed for five competing pairs
of requests, each with one committed change and one rejected conflict. Two technicians
were assigned to one visit, removed, and the visit was cancelled without deleting
the job. Field access to a reassigned visit was denied. The Windows calendar and
Tokyo mobile browser tests passed. See [evidence and timings](TESTING.md). The
isolated demo was upgraded with verified row preservation. No live staff rollout.

## Review scope

Day lanes show workload including buffers. Week, month and upcoming views drill
down to a day. Filters cover technician, stage, service and state. The monthly view
shows two cards per day before drill-down. Reads cap at 500 visits with a warning.
Backlog pages hold 20 jobs. The history panel shows recent operations, capped at
100 events. Review [testing](TESTING.md) and [remaining debt](TECH_DEBT.md).

Future appointment events must use a separate subject and approved destination,
version and operation key (for example appointment.rescheduled v1 plus visit
and correlation). Persist in the same transaction only when a consumer is approved.
No scheduling event enters the website lead worker. Telegram stays MOCK only.
