# Reliable Telegram lead notifications (design, not implemented)

## CRM handoff for v0.8

Manual leads write Activity only. No CRM action enqueues public intake notifications.
For the next migration keep the original acceptance event and audit constraints intact.
Add an operation identifier per business action, backfill legacy acceptance keys and
deduplicate by event type, operation and destination. Reuse that key for every retry.
Allow repeat events of the same type for distinct actions on one lead. Require the
specific acceptance event in the deferred check before widening the allowed types.

Store each delivery attempt separately with event ID, attempt number, destination alias,
lease identity, timestamps, sanitized result, provider message reference if known and
next retry. Enforce uniqueness for event, destination and attempt. Use a bounded backoff,
expired-lease recovery, terminal failure review and an audited retry operation. Test a
crash after sending and before acknowledgement. External delivery may be duplicated.
Only send an opaque reference and authenticated CRM link. Keep preview and real sends off.

## v0.5 persisted event boundary

The internal transaction now commits Lead + OutboxEvent + AuditEvent before a
receipt. OutboxEvent v1 stores type lead.created, version 1 and leadId as the
entire business payload. Unique (leadId,type) is the creation key. Version is a
decoder contract. Expand the check and deploy compatible consumers before adding a
version. Unknown versions must stop for authorized review.

PENDING and RETRY_DUE use availableAt. LEASED requires a token and expiry.
DELIVERED and FAILED require completedAt. Retry and failure codes use a bounded
allowlist. Claims, attempt records, network delivery and private-channel permissions
remain v0.8. Record each attempt and delivery acknowledgement separately from
acceptance. CRM remains authoritative. Never put a bot secret, raw error, request
body or customer address into an event. Use the minimal authenticated link design
below. Real credentials and external messages remain disabled.

## Historical v0.4 review and future worker contract

## Foundation compatibility review — 2026-12-12

The Next modular monolith plus PostgreSQL remains compatible with Website -> Secure
API -> one transaction containing CRM Lead + Outbox -> independent Notification Worker
-> private Telegram channel. No request handler will depend on a successful Telegram
call. The same repository can run a bounded worker without a new framework or broker.
The migration probe is infrastructure evidence only; lead/outbox atomicity, leases,
retries and delivery auditing are not implemented or tested yet. Authentication must
pass its own gates before a CRM link can expose lead details. No bot was contacted.


Mandatory production requirement R-05/R-06; initial event is `lead.created` only.
Future event handlers may cover assignments, scheduling, completion/payments/warranty
and reports without changing the outbox contract. No bot/channel was modified or messaged.

## Acceptance and delivery

1. Public endpoint limits body size, validates a strict schema, applies server-side spam
   and rate controls and normalizes only the fields necessary for lead handling.
2. In a PostgreSQL transaction reserve a unique idempotency key/payload digest, create
   Lead and OutboxEvent with unique event key and record the acceptance response.
3. Commit before returning success. If Telegram is down, acceptance still succeeds.
   Validation/DB failure must not return accepted. Concurrent duplicate submissions
   use database uniqueness; identical contact details alone do not prove duplication.
4. Worker claims due events in a short transaction with `FOR UPDATE SKIP LOCKED`, a lease
   expiry and claim token. Network I/O runs outside the transaction. A heartbeat or timeout
   policy prevents long requests extending beyond the lease without detection.
5. A unique `(event_id, channel, destination)` delivery record guards local duplicates.
   Attempt metadata is recorded separately; event payloads reference the lead and a
   safe template version, not a redundant full customer-data copy.
6. POST a server-side `sendMessage` request to the official Telegram Bot API over TLS.
   Store safe response metadata/message ID and mark delivered only after success.
7. Retry transient network/5xx/429 failures with bounded exponential backoff and jitter;
   honor Telegram `retry_after` as a lower bound. Permanent chat/config/authorization
   failures move to failed and alert authorized staff. Requeue only with audited permission.
8. Expired leases can be reclaimed; all state updates compare the claim token so a late
   worker cannot overwrite a newer claim. Poller and startup recovery process due events.

Proposed initial retry budget: 8 attempts, 5s base, 15min cap with jitter; configurable
and tested in 0.8 rather than treated as an approved service guarantee. A timeout after
Telegram accepted a message is ambiguous: retry may produce a duplicate. Keep the event
reference in the notification and describe delivery as at-least-once attempts, not
exactly once. Show ambiguous outcomes to administrators. A successful DB record alone
is not proof Telegram accepted delivery if the request outcome is unknown.

## Message and privacy

Default fields: human-readable lead reference, customer first name/last initial if
approved, service, confirmed catalog starting price (not an accepted estimate), city/state,
preferred date if supplied, source and NEW status. No phone/email/street address/private
comments by default. Use plain text or escaped HTML; never concatenate raw input into
markup or callback data. Message size is bounded and user strings are truncated safely.

The Open Lead in CRM button uses an allowlisted HTTPS CRM_BASE_URL and an opaque lead ID.
It grants no access: opening it requires a valid session plus role/object authorization.
Never append tokens, email or customer details to the URL or create a public lead link.

## Secure setup and testing

Required server-only configuration: TELEGRAM_BOT_TOKEN, TELEGRAM_LEADS_CHAT_ID,
TELEGRAM_NOTIFICATIONS_ENABLED (default false) and CRM_BASE_URL. No NEXT_PUBLIC_ secret
variables, browser bundles, screenshots or log URLs containing the bot token. Redact
Telegram request URLs at HTTP-client, proxy, tracing and exception boundaries because
the API embeds the token in its URL path. Real values stay in the deployment secret store.

After owner approval, the owner creates/configures a dedicated bot through official
BotFather, supplies configuration securely, and invites it to a private test group/channel
with only the permission needed to post. Verify destination access with mock/test data.
Use a separate production destination; no production test messages without explicit approval.
Do not alter existing production bots, channels, Sheets or reporting integrations.

Use a mocked API in unit/integration CI: success, 429/retry_after, 5xx, timeout after
acceptance, invalid token/chat, malformed/oversized content, worker death, lease expiry,
two workers racing, idempotent acceptance, outbox rollback and DB unavailability.
Critical assertion: a persisted lead remains visible when every delivery fails. A dedicated
test destination is used only after approval; never put real customer records in tests.

Admin screen shows event/status, attempt count, next retry, safe error code and timestamps.
Manual retry needs a specific permission, validates destination/config and logs actor/reason.
Alert on oldest due-event age, retry backlog and permanent failures. Troubleshooting:
check enabled flag and destination membership/permission, then safe HTTP status/retry-after,
then worker health/leases/DB backlog; rotate leaked tokens through secure owner procedures.

Reference: [Telegram Bot API](https://core.telegram.org/bots/api), particularly sendMessage,
InlineKeyboardMarkup and ResponseParameters. Provider behavior must be verified during implementation.
