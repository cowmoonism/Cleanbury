# Staff access runbook

## First sign-in

On a private device, sign in and confirm the password under Set up authenticator.
Scan the QR code with an authenticator app or expand Enter the setup key manually
and use a time-based entry. Save the one-time recovery codes separately, then
enter the current six-digit app code. Never share or screenshot this page.

The browser renders the SVG from the authenticated, non-cacheable enrollment
response. No external QR service, new permission or migration is involved.
If an unverified setup is exposed, cancel and sign out, then start setup again
to replace both the key and the recovery codes. For an already verified account
use Change authenticator below. Rolling back the Web release restores manual-only
initial setup without changing any registered factors.

## Replace the signed-in Owner's authenticator

This candidate works with one Owner. No second invitation, migration process,
email service or new grant is needed. Release through the protected workflow.

1. Confirm identity and account in person. Use the recipient's trusted private
   browser on the production domain. Stop recording, remote access and screen
   sharing. Never send passwords, QR images or recovery codes.
2. In Settings → Change authenticator enter the current password and a fresh
   unused code. Wait for a new code after signing in. A backup code will not work here.
3. Hand control to the account owner before Show new setup. They scan the QR
   code or enter the setup key, store ten recovery codes privately and set a
   unique password. Finish within five minutes using the new phone's code.
   Canceling before confirmation keeps the current sign-in. Starting again
   invalidates the previous setup.
4. Confirm and sign out ends all sessions for this account. Check sign-in with
   the new password and the next unused code before deleting the old entry.
   If confirmation is interrupted, check access in a separate private window
   before retrying. Keep both sets until the outcome is known. Use the approved
   recovery procedure if neither works.

Verification stores a temporary encrypted setup bound to the user, session and
current factor. The password, factor, recovery codes, revocation and audit commit
together under the staff lock. The self-targeted reset-factor, password and
revoke-all events share a correlation ID. The factor remains enabled throughout.
Expired setups cannot be redeemed. Code rollback preserves changed credentials.
Never restore old factors from a database snapshot to reverse a change.

Use [Better Auth utils](https://github.com/better-auth/utils) 0.5.2 (MIT) and
local SVG from [qrcode.react](https://github.com/zpao/qrcode.react) 4.2.0 (ISC).
No remote QR endpoint or secret in an HTTP URL.

## Two-Owner Operations candidate

This change is gated separately from Operations 2.2.0. Keep the current Web
configuration until approval, a verified restore, green protected CI and an
identity/access review. No migration, staff grant or new subscription is needed.
The baseline is still one Owner. The second address must be distinct, approved
and entered privately. Keep both addresses out of source, screenshots and logs.

1. Verify both people and the new mailbox independently. Confirm the existing
   Owner can sign in with MFA and has usable offline recovery. Check for one
   enabled, verified Owner, no pending invitation and no existing target account.
2. Deploy reviewed Web with the existing OWNER_EMAIL unchanged. Set CO_OWNER_EMAIL
   on Web only to the confirmed lowercase address. Verify the original login.
   The optional setting alone cannot register a new account.
3. Use the existing private owner-link procedure with the verified HTTPS origin.
   With separate cost approval, use the isolated migration process as in
   PRODUCTION_LAUNCH.md. Include the same CO_OWNER_EMAIL as a private, unsynced
   input in the temporary process before it starts. Supply the digest only.
   The operator runs scripts/owner-invite.ts, keeps the existing OWNER_EMAIL
   as sponsor, checks the invite audit event and removes the process promptly.
   Never give migration credentials or invitation insert rights to Web.
   No automatic email is sent. A single-use link is valid for 30 minutes.
4. Hand the private fragment link directly to the verified recipient. They set
   their own password, enroll their authenticator, store their recovery codes
   separately and verify sign-in. Do not share devices, factors or links in support chats.
5. Both users check Settings, each other's Owner status, Dashboard and their own
   session lists. Verify that signing out one account leaves the other active.
   Check denied staff, Finance and CMS routes. Deal with technician assignment
   separately. No profile, shift or visit is copied during onboarding.

For rollback remove CO_OWNER_EMAIL on Web and restart all instances. Revoke
the affected account's sessions and outstanding invitation in the approved
isolated process before re-enabling it. Retain both records and all audit history.
If setup is interrupted after acceptance, do not repeat bootstrap. Follow the
identity-verified recovery process. No one can reset a peer's factor from Web.

### Session troubleshooting

The five-minute challenge ends at MFA. The verified session has a 30-minute
idle limit and an eight-hour absolute limit. A visible focused Operations page
can acknowledge trusted typing, pointer or wheel input at most once every two
minutes. No time-based poll, input payload, background extension or write replay.
An existing login returns to the account page. A failed session lookup asks
the user to retry without exposing data. If the issue repeats, collect UTC
time, affected route category, browser and the corresponding security event
type only. Never request cookies, one-time codes or customer screenshots.

Development candidate only. Review [permissions](RBAC.md), [security gates](ADR/0002-authentication-evaluation.md)
and [tests](TESTING.md). No provider sends messages outside the local test machine.
No staff service runs on Render.

## Initialize an isolated development environment

1. Follow [database setup](DATABASE_FOUNDATION.md). Add cb_auth with the same
   restricted LOGIN attributes as cb_runtime, a distinct random password and
   CONNECT to cleanbury_dev. As cb_migrate run the complete versioned migrations,
   then prisma/access.sql and prisma/staff-access.sql with ON_ERROR_STOP, including
   after restore. Keep backup and migration credentials outside the app.
2. Inject APP_ENV=development and AUTH_BASE_URL=http://127.0.0.1:3000.
   AUTH_DATABASE_URL must use cb_auth at 127.0.0.1 port 55432 in cleanbury_dev
   with a password and no query. The standalone test harness permits only isolated
   test databases. Use a protected process environment outside Git, never NEXT_PUBLIC.
   Keep loopback binding. Staff setup rejects staging and production.
3. Supply AUTH_KEYRING as a JSON array of objects with distinct positive integer
   version and secret string value, newest first. Inject an independent
   AUTH_REPLAY_KEY. Generate each value from at least 32 random bytes using a
   cryptographic generator and base64url encoding (43 or more characters).
   Keep the same keys across bootstrap, app starts and restarts. Never print them.
4. With a new synthetic address at example.invalid in OWNER_TEST_MAILBOX, run
   `npm run staff:bootstrap` once. Remove that variable and run `npm run dev`.
   The serialized transaction checks there are no users or live invitations.
   No default password. An expired bootstrap can be reissued on an empty system.
5. Open the newest matching test delivery in the ignored .local/mail directory
   on the trusted workstation. File names hash the normalized recipient, a pipe
   and purpose (invite or reset-password). Limit file access, exclude from backups
   and remove expired test messages. Never attach these links to issues.
   Accept with the intended address, name and a unique 15–128 character password.
   Use /admin/login, set up TOTP, store the recovery codes privately and verify a
   code before entering /admin. Keep a second authorized Owner for recovery drills.

## Staff lifecycle

Team access requires a verified session. Re-enter the current password for
invitations, cancellation, activation, deactivation, role changes and factor resets.
The server binds each 256-bit random invitation to the normalized mailbox and role,
stores a SHA-256 digest, and checks issuer authority again during atomic acceptance.
Possession of a one-hour link demonstrates access to the test mailbox only.
Revoke and reissue after a delivery failure. No public sign-up or raw provider HTTP route.

Security lists own sessions and recent event history. Revoke an individual device
by its own session record ID. Sign out everywhere requires the current password.
Idle limit 30 minutes, absolute lifetime 8 hours, challenge 5 minutes. The database
is consulted on protected requests. Revocation applies on the next request.
No cache or sliding lifetime. A new session after MFA must receive its own proof.
Enrollment removes other sessions. Reuse of the same user/code fingerprint within
120 seconds is denied, including across requests. An accidental repeat may require
waiting for the next code. Do not record setup screens or recovery values.

Use /admin/forgot-password for a generic response. The local provider delivers a
ten-minute single-use link to /admin/reset-password. Links carry a fragment which
the client removes from history. No caller-selected redirect. A reset leaves MFA
enabled and invalidates sessions. A password change also signs the user out.
Use a recovery code once at the MFA challenge if the authenticator is unavailable.
For a lost factor and codes, require independent identity verification by an
authorized Owner. Record the decision outside the test mailbox. Reset locks the
target, replaces the old credential with an unretained random hash and removes
the factor and sessions. Verify identity before activation. The user must then
request a fresh password reset link and enroll a new factor. Never bypass the last Owner guard.
If the only Owner loses all factors, suspend access and escalate for an approved
recovery plan. Bootstrap cannot override existing accounts.

## Operations

SecurityEvent records action, outcome, UTC timestamp, correlation UUID and available
actor and target identifiers. Anonymous failures may lack identities. The Owner sees
the latest 30 events. Investigate failed logins, role changes, resets and spikes
without copying request bodies. The app can insert and read events but cannot
update or delete them. Database operators remain trusted. Provider actions and
their outer audit records are not universally atomic. Keep external monitoring,
retention approval and failure drills as production gates.

Use [Better Auth versioned secrets](https://better-auth.com/docs/reference/options).
Back up the old keyring securely, stage a new first version with the old key
retained, restart all instances together and test fresh sign-in plus recovery
against a previously enrolled factor. Expect reauthentication. If rollback is
needed, retain both keys for data already written and validate recovery before
restoring traffic. Do not retire keys until encrypted factors and recovery data
have been migrated or re-enrolled and a restore succeeds. The CI restart tests
overlap, not retirement. Keep AUTH_REPLAY_KEY stable during this procedure. To
replace it, stop authentication across instances, invalidate challenges and
sessions, wait beyond the replay and throttle windows, then restart consistently.
Never accept overlapping traffic with divergent replay keys.

Unresolved before live access include an approved provider and mailbox verification,
identity proofing, key custody and retirement, distributed and timing tests,
cleanup of expired state, nonce-based CSP, trusted TLS ingress and independent review.
For rollback disable staff access, deploy the prior compatible build and retain
the additive tables. Use a reviewed forward fix. Never drop records as rollback.
