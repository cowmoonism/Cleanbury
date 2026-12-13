# Website delivery in v0.8

## Current behavior

The Owner selected MOCK. No provider call or credential is needed. Only website
lead.created v1 events with a matching destination and acceptance operation are eligible.
Manual CRM creation, historical internal fixtures and the public preview cannot trigger
a send. The worker runs separately from the web process. See [demo](CRM_DEMO.md).

A claim locks one eligible row with SKIP LOCKED, increments the counter, records a
DeliveryAttempt and commits a 45-second lease with random proof. Network work follows
outside the transaction. Finish validates the active token, updates the attempt and
event together and stores a provider message ID only on confirmed success. A missing
acknowledgement or expired lease may mean the message arrived. There is no guarantee
of exactly-once delivery. Staff must reconcile ambiguous outcomes in Notifications.

| Outcome | Action |
|---|---|
| Positive sendMessage receipt | DELIVERED |
| Explicit rejection, e.g. HTTP 400, 401 or 403 | FAILED. Check destination and permissions |
| Explicit server failure or connection establishment failure | RETRY_DUE within budget |
| HTTP 429 | Respect retry_after (fallback 60 s), share destination pause across worker instances |
| Deadline, 408, malformed success, connection loss or lease expiry | Hold for review as ambiguous, no blind retry |

Each cycle permits five claims. Delay uses the larger of provider guidance and
5 seconds doubled by lifetime attempt number, capped at 3600 seconds plus 0-4 seconds
of jitter. Provider delays above 86400 seconds or exhausted attempts require operator
review. The shared pause can outlast an individual retry. A manual retry starts a new
cycle and preserves attempt numbers. [Recovery steps](RUNBOOK.md).

The [Bot API](https://core.telegram.org/bots/api#sendmessage) adapter uses HTTPS POST,
no redirects, an eight-second timeout, plain text, protected content and disabled link
previews. Only a reference, constrained service label and Website source accompany
the CRM button. No customer text, name, contacts, address, campaign or price. The
link uses a validated UUID and the configured loopback origin. Authentication, MFA
and CRM authorization remain mandatory. Provider acceptance of a loopback link is
unverified. A phone cannot use it to reach this computer.

## Future private smoke test only after separate approval

1. Create a dedicated bot via [BotFather](https://core.telegram.org/bots/features#botfather)
   using /newbot and a private synthetic test channel. Grant the minimum posting right.
   Confirm the negative channel ID via a trusted private Bot API client using a new
   channel_post update. Do not put token URLs in a browser or command history.
2. Restrict .local/telegram.env to the local operator. Store TELEGRAM_BOT_TOKEN and
   TELEGRAM_LEADS_CHAT_ID there. Never commit, print, share or prefix these with NEXT_PUBLIC.
   Token-bearing URL paths must be excluded from proxy and tracing logs.
3. Stop the demo, confirm no old TEST backlog, then only with approval run
   `node scripts/demo.mjs start --telegram-test`. Submit one synthetic request.
   Run `node scripts/demo.mjs worker --telegram-test --once` in another terminal.
   The worker reads the secrets. The web process only sets the destination marker.
4. Check the channel, receipt, CRM permissions and [rate feedback](https://core.telegram.org/bots/api#responseparameters).
   Stop on any uncertainty. Return to default MOCK commands. Revoke the test token after
   testing. Never redirect queued MOCK messages or expose a tunnel to resolve link issues.

The following historical proposals are superseded by the implementation above.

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
