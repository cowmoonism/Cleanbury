# ADR-0005. Transactional dispatch and field access

Accepted for v0.9 development. A job can outlive a visit. Keep visits, immutable
assignment identities and effective hours relational. Derive customer, property
and services through the job and its existing price snapshots. A technician can
be planned before login. Only an existing enabled, MFA-enrolled Technician identity
can be linked by an Owner or Administrator.

Use the CRM transaction and its existing PostgreSQL advisory lock for staff access,
availability and visit writes. Check versions inside the lock before mutating.
A per-technician exclusion range could enforce overlaps without serializing
unrelated work, but would duplicate visit windows, buffers and cancellation
state across several assignments and need coordination with shift changes.
The present guarantee depends on every application writer using the same lock.
For production benchmark contention, consider sorted per-resource locks plus a
database reservation constraint and retain session revalidation. Never authorize
ad hoc direct writers. The CRM role already serves the trusted operational API.
A new shared login would not establish individual employee identity.

Use Intl with America/New_York for Eastern dates and UTC instants for execution.
Reject ambiguous, nonexistent and clock-crossing intervals. This version restricts
each visit including buffers to one local day. Manual durations and buffers avoid
unapproved pricing, routing or service-time assumptions.

Use native buttons, date and time inputs and modal dialogs. This adds no calendar
package, commercial license, client runtime dependency or third-party data flow.
Drag gestures require equivalent keyboard controls and rollback for stale, invalid
and multi-person drops. Defer gestures until the forms are accepted and measured.
Review maintenance, license, advisories, bundle cost and assistive technology
support before selecting any library. No maps, tracking or external dispatch channel.
