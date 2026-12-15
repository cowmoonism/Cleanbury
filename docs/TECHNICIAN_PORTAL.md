# Technician Portal · internal v0.11

## Local walkthrough

Only synthetic data is authorized. Use the loopback demo in [CRM_DEMO](CRM_DEMO.md).
Keep the Owner in a separate browser profile. For the prepared Windows account run
`powershell.exe -NoProfile -STA -File scripts/field-access.ps1` from this checkout.
The viewer reads the local DPAPI profile for this Windows user. Copy the temporary
email and password to http://127.0.0.1:17849/admin/login in an InPrivate window.
Select **Use a recovery code**, pick one unused code in the viewer and paste once.
Each new login consumes another code. Clear clipboard history. Do not share the
viewer or record the login. This synthetic identity loses session access 72 hours
after creation. Deactivate it in Team after review. The profile is machine-local.
Other installations use an Owner invitation, standard MFA and a linked technician.

Open http://127.0.0.1:17849/admin/field after login. A manager uses the same URL.
The server redirects unauthenticated requests to staff login. Loopback URLs on
a phone refer to the phone itself. Use a mobile browser viewport on the demo
computer. No tunnel, public network service, offline mode or geolocation.

1. Check **My work**, **Schedule updates** and **My schedule**. Day, week and
   month are Eastern civil periods. The dashboard shows current work, today's
   visits, the next 30 days and recent completion. Refresh for changes.
   Removed assignments show a timestamp without client details. A dispatcher
   confirms a scheduled slot. A technician can open it from their schedule.
2. Open a confirmed visit. Use **Call customer** only with authorization. Directions
   asks before sharing the address with Google Maps. Never contact a demo number.
   Record travel, arrival and start. Pause and resume as needed.
3. Mark checklist results, explain exceptions and attach required evidence.
   Save a draft before adding photos. Select a category and a synthetic JPEG,
   PNG or WebP. Reopen the visit to refresh expired photo tickets.
4. Under **Report**, select services actually completed. Enter notes, issues and
   reasons for unfinished work. Recommendations require service, issue and comment
   and can reference one photo. They follow the report decision. They have no
   pricing or purchase authority. Save a draft or submit for review.
5. Owner, Administrator or Manager opens **Manager review**, checks history,
   checklist, photos and recommendations, then approves, requests changes or
   rejects. A return or rejection requires a reason. Earlier submissions and
   decisions remain available. Approval completes the visit only. Staff retains
   separate control of the multi-visit Job lifecycle.
6. Owner or Administrator opens **Templates** to publish new task labels and
   required/photo flags. The eight initial templates are examples requiring
   operational owner approval. Chimney Inspection maps to the existing camera
   service. HVAC Cleaning is reserved until an approved service exists. HVAC
   Filter Replacement stays separate. Other services get a generic draft.
   No prices, service terms, professional rules or qualifications are inferred.

## Boundaries and records

One Next.js application, Better Auth staff sessions, existing CRM endpoint and
cb_crm role. The route checks the exact origin and host, bounded body, fresh MFA
and user, then rechecks session and role under the dispatch advisory lock.
Technicians require an active linked profile and unreleased assignment on every
visit and photo operation. Managers share organizational scope. Technicians get
no CRM search, private dispatch notes, catalog prices, CMS or user controls.
The server withholds contact, address, report contents and media from technicians
on terminal visits. Previously downloaded data cannot be remotely erased.
See [RBAC](RBAC.md) and [threat model](THREAT_MODEL.md).

```mermaid
erDiagram
  User ||--o| Technician : links
  Technician ||--o{ Assignment : holds
  Assignment }o--|| Visit : scopes
  Job ||--o{ Visit : schedules
  Job ||--|{ JobLine : snapshots
  JobLine }o..o{ FieldTemplate : serviceCode
  Visit ||--o{ FieldEntry : versions
  Visit ||--o{ FieldPhoto : owns
  FieldEntry }o..o{ FieldPhoto : references
  FieldEntry ||..o{ OutboxEvent : emits
```

Dotted associations use validated snapshots or operation identifiers. Template v1
is code-defined. Append-only overrides have consecutive versions. First saved
report pins all task labels, requirements and service names. Each revision stores
answers, completed codes, observations, recommendations and the current photo
IDs. The decision refers to the submitted version. The immutable journal records
actor, visit version, action, stage and UTC instant. No duplicate Job status.

```text
SCHEDULED → CONFIRMED → EN_ROUTE → ARRIVED → IN_PROGRESS ⇄ PAUSED
                                                ↓ submit
                                             SUBMITTED
                                   approve ↙             ↘ changes / reject
                                      COMPLETED            IN_PROGRESS
```

Existing direct arrival, no-show and cancellation rules remain in
[SCHEDULING_DISPATCH](SCHEDULING_DISPATCH.md). Pause and return events preserve
the original start. Submission time records field handoff. Visit.finished is the
approval instant. Outstanding review blocks job closure and reserves the booked
window. No payroll calculation. The generic transition endpoint cannot complete
or approve work. A failed action rolls back with its journal and envelope.
A stale version conflicts. The same actor/key/content replay returns the original
version after live authorization. For a lost transition response refresh and inspect
history before taking another action. Unsaved work exists in browser memory only.

## Media and notifications

The app preauthorizes a visit, bounds the stream at 6 MiB, verifies filename,
signature, MIME, actual decoder format, single frame, 4096 px and 12 MP. Sharp
rotates and re-encodes to WebP without EXIF. Only sanitized output up to 4 MiB
is stored after a second authorization and version check. Twenty photos per visit.
PrivateStorage uses a dedicated table. No original file, filesystem path, public
URL or CMS media object. Two-minute HMAC tickets require the same live session,
visit and photo on a same-origin POST. A short-lived browser object URL is
revoked on unmount. Future S3 implementations must preserve quarantine, object
scope, expiry, failed-write cleanup and restore tests. Memory quarantine and
format validation are insufficient for production malware scanning. TD-030 blocks it.

The transaction emits job.assigned, job.rescheduled, job.submitted and job.completed
v1 through the existing outbox with opaque visit/version operation keys. There is
no delivery destination or consumer. Website processing still claims only matching
lead.created events. Never enable or backfill field messages without approval.

See [database and rollback](DATABASE.md), [testing](TESTING.md) and
[remaining risks](TECH_DEBT.md). Local acceptance only.
