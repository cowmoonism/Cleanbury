# Internal application contracts

The Next.js public process only exposes GET /api/health for liveness. No CRM,
authentication, database health or lead submission route is mounted. The estimate
form is an unsent preview. [Service code](../src/server/lead.ts) is internal.

acceptLead(db, input, context) requires a first name for follow-up, either email
or a US phone for contact and one active requestedCode for routing. An address,
surname, date, paired local minute window, comments and the five UTM fields are
optional. Reject unrecognized keys, overlong values, invalid dates and unauthorized
status, assignment, price or owner fields. Do not bind request bodies directly to
Prisma. The trusted caller supplies source, a UUIDv4 request key and optional
versioned consent evidence. A future HTTP adapter must construct that context,
enforce request limits, origin policy, consent and abuse controls and map failures
to safe HTTP responses. It must never accept demo/test provenance from the browser.

One READ COMMITTED transaction obtains a transaction-scoped key lock, checks for a
prior normalized SHA-256 digest and otherwise writes Lead, OutboxEvent and AuditEvent.
The digest covers the fixed-field normalized request and trusted context including
the key. Reuse the same consent timestamp for a retry. Concurrent duplicates wait
and see the committed receipt. A unique key protects against alternate writers.
An identical retry returns the original reference, a changed body returns conflict.
No contact-based deduplication. Keep the key for the lead lifetime pending retention review.
A database timeout can leave an ambiguous result. Retry with the same key.

Results carry a fresh correlation UUID and one status. Only accepted includes a
reference, after commit. Invalid and conflict indicate bad input or changed reuse.
Unavailable suppresses SQL and infrastructure errors. Do not log raw errors. No
customer, event or session row is returned. Internal database readiness uses a
narrow query and a boolean. It has no public transport.
The future worker workflow and independent delivery states are in
[Telegram integration](TELEGRAM_INTEGRATION.md).
