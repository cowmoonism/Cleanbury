# Telegram delivery and synthetic verification

## Current behavior

Website traffic and CI stay on MOCK. A separate opt-in probe uses the same queue. Only website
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
previews. The TEST template contains a clear synthetic label, Lead reference,
allowlisted service, fixed city/state, Website source, America/New_York timestamp,
status and a loopback CRM button with an opaque UUID. Never include a phone, email,
street address, name, notes, photos, prices, credentials or authentication bypass.
The button works only on the demo computer. Staff login, MFA, role and object
authorization still apply. No tunnel or public redirect. Paid broadcast is disabled.

## Windows operator procedure

Use a dedicated bot, a private chat and synthetic data. Obtain explicit permission
for the selected destination. Use a trusted local Windows account with no HTTP
tracing or terminal recording. Stop other pollers for this test bot only. Leave
existing webhooks and unrelated bots untouched.

1. Start the upgraded local CRM per [demo](CRM_DEMO.md). Keep the normal worker
   on MOCK. The retired --telegram-test option is rejected. No plaintext env file.
2. For a private group, add the bot as a regular member, keep privacy enabled and
   allow normal text messages. Run `powershell.exe -NoProfile -STA -File scripts/telegram.ps1 -Action SetupGroup`.
   In the form supply the bot username, copy the generated command and send it
   directly as a new message in the selected group. Paste the BotFather token
   only into the masked field. Save and clear sensitive clipboard history.
   For a private channel use -Action Setup, grant Post Messages only, publish the
   unique line and enter the token only at the masked prompt. Do not link discussions.
3. The ignored .local profile uses Windows DPAPI CurrentUser for the marker and
   token. This does not protect against malware running as that account.
   -Action SelfTest checks the password field and encryption with dummy data.
   -Action CopyCommand restores only the group command to the clipboard on request.
4. Run `powershell.exe -NoProfile -File scripts/telegram.ps1 -Action Check`.
   Validate getMe, getWebhookInfo, one destination from getUpdates, getChat and
   getChatMember. Only the official [Bot API](https://core.telegram.org/bots/api)
   is used. The addressed command supports [group privacy](https://core.telegram.org/bots/faq).
   No update acknowledgement, polling offsets or webhook changes. Only the first
   100 pending updates are inspected. If missing, check bot identity, membership,
   command, other pollers and update filters. Stop on ambiguity.
5. With specific approval for one synthetic message, run the same script with
   -Action SendTest once. It repeats verification, creates an exclusive local
   operation guard, accepts one synthetic Lead and OutboxEvent atomically with
   cb_runtime, then runs processOne with cb_worker and a fresh request UUID.
   Only the matching synthetic TEST row under 15 minutes old qualifies.
   A provider pause over 120 seconds stops this interactive run for review.
   Never clear the guard or requeue after a timeout to obtain a green result.
6. Confirm a positive receipt for the expected chat and a committed DELIVERED
   attempt, then check the private chat. Provider acceptance does not imply a
   human read the message. If interrupted, reconcile the operation, provider and
   attempt history manually. No automatic restart of a real probe. Keep MOCK.
   Rotate or revoke credentials via BotFather when retiring a dedicated bot.

The wrapper supplies TELEGRAM_BOT_TOKEN and CLEANBURY_TEST_MARKER only to the
local test process with APP_ENV=development, INTAKE_DESTINATION=TEST and
TELEGRAM_NOTIFICATIONS_ENABLED=true. TELEGRAM_LEADS_CHAT_ID is derived in memory.
Never log provider URLs, updates, raw exceptions, payloads or tokens. Keep secrets
out of NEXT_PUBLIC_ variables, Git, diagnostics and CI artifacts. Production still
requires a separately approved destination, HTTPS CRM, supervised worker, queue
alerts, redaction review and incident recovery drills. See TD-020.
