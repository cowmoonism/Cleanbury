# Internal application contracts

## POST /api/crm, area dispatch

Same JSON, origin, MFA, size and no-store protections as other CRM actions.
Use string values only. Do not pass actor, role, prices or a separate property ID.

| Action | Accepted fields |
|---|---|
| read | day (YYYY-MM-DD), mode (day, week, month, upcoming), optional visit id. Planners also have tech, region, status, service, page and focus (job ID) |
| profile | name, active (yes/no), skills, regions, notes, userId and, on edit, id and version |
| hours | technician id and version, day, kind (WEEKLY, OFF, EXTRA, BLOCK), weekday (Sunday 0), start, end. For retirement send remove (rule ID) instead of the rule |
| book | requestKey (UUID retained through retries), jobId, day, time (HH:mm ET), duration in minutes, before and after buffers, team (comma-separated IDs or blank), instructions and internal notes |
| move | visit id, version, reason and the same visit fields as book except jobId and requestKey |
| transition | visit id, version, status, reason when cancelling or recording a no-show |

Success returns a scoped calendar or the affected id. 400 indicates invalid values
or transition, 403 denied or missing object, 409 schedule conflict or stale version,
503 unavailable denial audit. Reload before resolving a conflict. A date range starts
on its first local midnight and excludes the following boundary. Upcoming spans 30
civil days. [Lifecycle and scope](SCHEDULING_DISPATCH.md).

## Website adapter in v0.8

GET /api/leads returns {services: [{code, name}]} for active services or an empty list
when disabled. POST is anonymous, loopback-only, no query string or staff authority.
Require configured Host, exact Origin, same-origin Fetch Metadata when supplied,
Content-Type application/json and Idempotency-Key (lowercase UUIDv4). The UTF-8
stream is capped at 16 KiB. Responses are no-store. Disabled POST returns 404.

Send a flat object with firstName (80), phone (US, 32 input) or email (254),
requestedCode (active, 64), page (manifest HTML filename), company (empty honeypot)
and consent (true). Optional lastName (80), street (160), unit (50), city (80),
state (US abbreviation), zip (ZIP or ZIP+4), property (500), comments (2000),
utmSource, utmCampaign, utmMedium, utmTerm, utmContent (100 each). Use preferredDate
(YYYY-MM-DD, today or later in America/New_York) with optional integer minute pair
0 <= preferredStart < preferredEnd <= 1440. Unknown keys, prices, roles and status fail.

200 returns only {reference} after commit. Reuse the same key with unchanged normalized
fields after a lost response. A changed payload needs a new key. No cross-key contact
deduplication. 400 invalid request, 403 origin policy, 409 conflicting reuse, 413 size,
415 media type, 429 throttle (Retry-After 60), 503 unavailable. Never infer delivery
from acceptance. See [security](SECURITY.md) for limits.

For POST /api/crm use area notifications, action read with optional q (reference),
page, filter or id. Filters include WAITING, ATTENTION, PENDING, LEASED, RETRY_DUE,
DELIVERED, FAILED and AMBIGUOUS. Owner retry uses action retry, event id and expected
attempt number as a string. Stale or unauthorized writes cannot reset a live lease.

## CRM Core development API

POST /api/crm requires the configured Origin, application/json, no search string, a verified
staff session and a flat object of strings up to 16 KiB. Send area and action. Read accepts
id for detail, q/filter/page for lists or options=yes for authorized picker values. Search
stays out of URLs. A successful write returns the relevant record id. Responses are private
and uncached. GET returns 404. Invalid fields or transitions return 400. Inaccessible,
conflicting or unavailable records share a generic 403. Audit unavailability returns 503.
Refresh after uncertain outcomes. Never blindly repeat a write.

| Area | Allowed actions subject to role |
|---|---|
| dashboard, catalog | read |
| leads | read, create with requestKey, assign, status, note, convert, createJob |
| customers | read, create, edit, archive, note |
| properties | read, create, edit, note |
| jobs | read, create, status, note |

Identifiers for actor, role, audit outcome, timestamps and amounts are server controlled.
The schema for each write is allowlisted in src/server/crm/mutations.ts. A duplicate
manual request key fails without a second lead. The public intake contract remains separate.

## Other endpoints

GET /api/health provides liveness. No public customer lookup or lead read endpoint is mounted.
The estimate form is an unsent preview. The development-only staff facade
accepts POST /api/staff/{action}, exact configured Origin and application/json,
no query string, at most 4096 bytes and only the fields defined in
src/server/staff/handler.ts. No direct /api/auth provider endpoint is mounted.

| Actions | Boundary |
|---|---|
| login, recover, reset, accept | Synthetic credentials, recovery proof or invitation. No signup, redirect or self-selected role |
| enroll, totp, backup, logout | Password session for enrollment, MFA proof for grant, logout also cancels pending challenges |
| password, revoke, revoke-all | Verified own session. Current password except for individual own-session revocation |
| invite, cancel, role, activate, deactivate, reset-factor | Verified session, password, live role and target checks per [RBAC](RBAC.md) |

Expect 200 for success, generic 403 on denial, 429 on limit and 503 when
unavailable. Recovery gives a generic reply for an eligible or unknown address.
Only enrollment returns factor material. Treat it as secret. No-store responses.

## Internal intake

 [Service code](../src/server/lead.ts) is internal.

acceptLead(db, input, context) requires a first name for follow-up, either email
or a US phone for contact and one active requestedCode for routing. An address,
surname, date, paired local minute window, comments and the five UTM fields are
optional. Reject unrecognized keys, overlong values, invalid dates and unauthorized
status, assignment, price or owner fields. Do not bind request bodies directly to
Prisma. The trusted caller supplies source, a UUIDv4 request key and optional
versioned consent evidence. The website adapter must construct that context,
enforce request limits, origin policy, consent and abuse controls and map failures
to safe HTTP responses. It must never accept demo/test provenance from the browser.

One READ COMMITTED transaction obtains a transaction-scoped key lock, checks for a
prior normalized SHA-256 digest and otherwise writes Lead, OutboxEvent and AuditEvent.
The digest covers the fixed-field normalized request and trusted context including
the key. The website digest excludes server consent time so retries preserve the original evidence. Concurrent duplicates wait
and see the committed receipt. A unique key protects against alternate writers.
An identical retry returns the original reference, a changed body returns conflict.
No contact-based deduplication. Keep the key for the lead lifetime pending retention review.
A database timeout can leave an ambiguous result. Retry with the same key.

Results carry a fresh correlation UUID and one status. Only accepted includes a
reference, after commit. Invalid and conflict indicate bad input or changed reuse.
Unavailable suppresses SQL and infrastructure errors. Do not log raw errors. No
customer, event or session row is returned. Internal database readiness uses a
narrow query and a boolean. It has no public transport.
The worker workflow and independent delivery states are in
[Telegram integration](TELEGRAM_INTEGRATION.md).

## Website operations

POST /api/cms uses a live Owner cookie, exact loopback host and origin, no-store and
JSON up to 65536 bytes. Read returns content, base, current revisions and media
metadata. History accepts an optional item and offset in version. A mutation
supplies action, item, version and base. Save requires fields and summary.
Submit, approve, reject and publish append states. Confirmation matches content,
price, promotion or settings. Restore takes a published source UUID from the
same item. Preview requires the current pending version. A stale request returns
409. Invalid input returns 400, access denial 403 and oversized bodies 413.

POST /api/cms?upload=1 accepts raw image bytes with encoded X-Filename, X-Alt,
X-Caption and X-Category. The rights action requires rights confirmation.
Archive refuses referenced assets. GET /api/cms?image=UUID is private.
GET /api/images/UUID reads published WebP only. GET /sitemap.xml uses current
eligible canonical paths. Configured pages return 503 on failed snapshot reads.
