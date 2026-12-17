# Initial threat model

## Solo execution and contact edits

An actor could replay a job, change a destination after booking, reuse an old report, or bypass independent review. Bind requests to actor and normalized scope with a unique intent key. Check LeadWork and property versions under the existing writer lock. Invalidate scheduled confirmations atomically. Verify the site again before travel, execution and solo approval. Bind approval to the sole active assignee, current submitted revision and author. Preserve an append-only field event and a correlated job activity. No image or payment capability is delegated. Residual risk includes dishonest human attestation, work at the wrong site before correction, and independent new requests from separate tabs.

## Receipt ambiguity

A lost browser response can conceal a committed write. Preserve the same serialized body and key in memory across a dialog close. Keep the reference visible if the first response arrives late. Changed input or a new tab is a separate operation. Before retrying outside the same page check CRM. The outbox isolates failed delivery from the lead commit. Treat lost provider responses and expired leases as reconciliation cases. Never infer that a failure means nothing was received.

## Technician Portal

| Threat | Mitigation and evidence | Residual |
| --- | --- | --- |
| Forged visit, stale assignment, copied ticket | Session, role, version, active profile and crew checks. Reassignment and session tests deny access | Already displayed content cannot be withdrawn |
| Concurrent submissions, approval bypass, injected price | Strict report fields, shared lock, keyed retries, single-use versions, journal and decision tests | Reconcile interrupted requests. Manager authority needs periodic review |
| Malicious image, GPS leak or public link | Bounded decoder, no paths, metadata removal, isolated table, same-session expiring tickets | Scanner, quotas, consent and retention block real uploads |
| Compromised workstation or third party | No persistent client cache, explicit external directions confirmation, DPAPI demo only | Secure device policy and separate authentication factors required |
| Unexpected Telegram fan-out | Separate job envelope checks with null lead and no consumer. Existing worker requires a website acceptance | Review destinations before enabling any future consumer |

## Destination and domain boundaries

| Threat | Control | Remaining risk |
| --- | --- | --- |
| Forwarded command, public or linked group, bot with excess rights | Require one private chat, direct random command, API identity, membership and permissions. Refuse active webhooks | A compromised Windows session or Telegram member could disclose the marker. Review membership and rotate credentials |
| Historical or double delivery | Dedicated keys, recent synthetic SQL scope, local exclusive operation file, lease and receipt checks | Local files are not a distributed lock. A lost acknowledgement requires manual reconciliation |
| Customer data or token in messages and traces | Synthetic projection, plain text, constrained fields, official API only, no URL logging | Provider metadata, clipboard history and third-party tracing require operator review |
| Malicious Host, sibling cookie or preview takeover | Fixed origins and CMS paths, host-only sessions, CSRF checks, private draft authorization and no preview DNS | Review edge forwarding, dangling DNS, email dependencies and TLS before launch |

## Scheduling threats and limits

- Schedule and address enumeration, forged technician identities and role escalation
  are restricted by verified sessions and active assignment predicates. A technician
  cannot select another employee or submit arbitrary state, crew or job changes.
- Unauthorized booking, cancellation, reassignment and availability manipulation
  require a permitted role, a valid lifecycle edge and current versions. Replacing
  a linked account with active work is blocked. Review the first link before saving.
- Concurrent edits serialize with staff changes and are revalidated. Version mismatches
  and buffered overlap reject the transaction. Direct database writers could evade
  application checks. Limit privileged credentials and review activity independently.
- Sensitive work instructions may remain on previously viewed screens. Require private
  devices, sign-out and an approved retention policy. Keep scheduling out of website
  outbox destinations. Any future dispatch messaging requires separate permission,
  deduplication, redaction and delivery tests.

## v0.8 residual risks

- A bot can forge Origin outside a browser, fill plausible contacts or exhaust the
  global counter. Apply a trusted edge limit before exposure. Evaluate a challenge
  only if abuse evidence justifies the accessibility and privacy costs.
- Leaked references are identifiers. Every CRM deep link requires staff authentication,
  MFA and object authorization. Keep campaign fields out of logs and provider text.
- A crash between provider acceptance and acknowledgement can duplicate a message.
  Park uncertain results for human review. A stale completion cannot finish a new lease.
- Shared application credentials cannot attest the staff actor independently. Protect
  database access, audit retries and review retention and off-host recovery before launch.
  A worker can affect delivery integrity even without direct access to contacts.

## CRM Core review

| Risk | Current controls | Residual work |
|---|---|---|
| Revoked role, forged fields or cross-record reference | Exact origin, body limit, allowlists, live session recheck, server projections and composite foreign keys | Verify field policy with owner and test at production load |
| Duplicate conversion or stale workflow | Transaction lock, qualified-state update, unique job origin, rollback and parallel tests | Independent field edits still need stale edit detection |
| Snapshots mistaken for bills or silently changed | Server fetches active revision, database checks values and prevents line edits, quote amounts remain unknown | Accepted estimates and invoices need a separate design |
| Sensitive activity or contact exposure | Opaque IDs, correlated events, notes outside event metadata, no CRM export or Telegram | Audit privileged reads, review access and safe retention with owner |
| Excessive lookup traffic or operational contention | Restricted staff endpoint, input caps, paged lists, query timeouts | Rate limits for CRM traffic and narrower locks before rollout |
| Misuse of local bootstrap | Loopback, synthetic mailbox, one-hour invitation, first-account guard and MFA | Secure OS account, production provider and independent recovery review |

## v0.5 persistence threats

| Boundary and threat | Control and evidence | Remaining exposure |
|---|---|---|
| Intake to SQL, injection and mass assignment | Fixed fields, bounded validation, bound advisory-lock parameter, Prisma selections and column grants | No public transport until abuse, consent and origin gates |
| Contact disclosure or unauthorized links | Runtime denied profile reads, owner composite FK, minimal receipt and redacted logs | CRM object authorization, legal retention and privileged DBA controls pending |
| Stolen runtime identity or malicious migration | Role denial tests, no DDL, reviewed transactions, checksums and pinned isolated service | Restrict secret injection, isolated release executor and grant review per environment |
| Lost or duplicated lead and outbox | Deferred completeness check, key digest, unique event, rollback and concurrency tests | External delivery can duplicate after ambiguous timeout. Require worker fencing and audited retry |
| Backup disclosure, corrupt archive or injected restore code | Dedicated reader, authenticated encryption drill, trusted source and fresh target | Production key custody, immutable storage, WAL monitoring and restore operators pending |
| Leaked SQL errors or altered audit trail | Terse test database logs, fixed outcomes and limited insert rights | Monitor exports, restrict privileged changes and reconcile audit history |

## Foundation review — 2026-12-12

T-03 now has real handler/database tests for account creation, invitations, cookie
policy, brute force, MFA, password reset and revocation. Native MFA account flags
must not be treated as proof that every extant session completed MFA; a dedicated
negative gate covers pre-enrollment sessions. Another gate checks cross-challenge
TOTP replay. Both failures were reproduced on 38fc341 and corrected in the
isolated session policy at bb0a2c1. See ADR-0002 for the remaining deployment
risks around key rotation, multiple servers and recovery. A failure blocks selection, even though experiments are unreachable
from the public app. T-02 has synthetic assigned/unassigned job authorization tests;
this does not prove future CRM transports are protected. T-12 adds pinned browser,
format/lint and auth dependencies plus advisory checks. Full coverage remains in
TESTING.md; future worker/uploads/finance threats are still design requirements.


## Historical v0.3 assessment and continuing threats

Status: proposed platform model, 2026-12-11. Current delivered application is static.
Scope includes customer browser, staff/technician sessions, app/API, PostgreSQL, worker,
private object storage, Telegram and CI/deployment. Refresh at each new trust boundary.

Assets: customer identity/contact/address/comments/photos, appointments, approved scope,
financial records, employee expense/compensation data, sessions/MFA, bot/storage/database
secrets, source history, audit evidence and backup integrity. Potential attackers include
anonymous spammers, compromised customers/staff devices, curious employees, malicious
uploads/dependencies and external integration failures; accidental staff action matters too.

Boundaries: untrusted public input -> server validation; cookie session -> server policy;
staff object ID -> object ownership; app -> database transaction; worker -> Telegram;
upload -> quarantine -> clean private store; PR source -> CI -> approved deployment.

| ID | Threat / impact | Mitigation design | Evidence still needed |
|---|---|---|---|
| T-01 | Public spam/DoS consumes DB/worker quota | Limits, anti-spam, bounded requests, dedup keys, backpressure | Rate/concurrency and DB-failure tests |
| T-02 | BOLA/IDOR exposes another technician's customer/photos | Session + action + association checks, scoped queries and fields | Negative object matrix through every transport |
| T-03 | Account takeover/privilege escalation | MFA, invite-only membership, grant restrictions, revocable sessions, step-up | Recovery/role escalation/deactivation tests |
| T-04 | SQLi/XSS/CSRF or unsafe CMS fields | Parameters, strict schemas, encoded rendering, origin checks, safe CMS types/CSP | Stored/reflected payload and cross-origin tests |
| T-05 | Lead lost on Telegram error or partial commit | Atomic lead+outbox; independent worker | Rollback and persistent-notification-failure integration test |
| T-06 | Replayed submissions or worker races duplicate messages | Unique idempotency/event keys, claim tokens/leases, audited ambiguous states | Concurrent workers, lease expiry, timeout after send |
| T-07 | Telegram leaks full PII or bot token | Minimal payload, private destination, authenticated link, URL redaction | Payload/log/tracing scan, wrong-destination test |
| T-08 | Malicious upload/path traversal/public bucket exposes records | Random keys, bounded type/content, quarantine/scan, signed scoped access | Polyglot/oversize/path/cross-user and revocation tests |
| T-09 | Concurrent scheduling or price edits corrupt operations | DB invariants/versions, approval snapshots, timezone-aware operations | Race, price-change and DST tests |
| T-10 | Payment replay/refund misuse or expense self-approval | Signed idempotent events, permission separation, immutable financial history | Provider replay/rounding/self-approval negatives |
| T-11 | SSRF/open redirect via URLs/integration configuration | Fixed upstreams, strict URL/host policy, no arbitrary fetching | Internal IP/redirect and unsafe CRM URL tests |
| T-12 | Dependency/Actions compromise steals deployment secrets | Lockfiles/advisories, SHA pins, read-only PR token, approval-separated deploy | CI permissions review, SBOM and secret scan |
| T-13 | Backups unavailable, ransomware or bad migration loses business | Encrypted off-host backups, least privilege, expand/contract, restore drill | Timed restoration and migration rehearsal |
| T-14 | Staff cache/log/export leaks PII after revocation | no-store private routes, no public worker cache, scoped exports, retention/redaction | Cache/log/export and deactivation checks |

Residual risks: a single host is a failure domain, privileged insider access cannot be
eliminated by RBAC alone, and Telegram does not provide application end-to-end exactly-once
delivery semantics. Mitigate through separate backups, audit/review, minimization and
operator-visible ambiguity. No real customer data or external bot messages are needed
for the initial threat verification suite. Security controls remain unimplemented until
their respective milestones and evidence are recorded.

## Staff integration review

| Threat | Mitigation | Residual work |
|---|---|---|
| Signup, invitation theft, concurrent acceptance | No raw provider, digest, expiry, recipient and issuer checks, transactional claim | Approved delivery channel and mailbox security |
| Stale MFA, code replay, lost factor | Fresh session proof, database uniqueness, recovery code, cancellation and locked reset | Clock skew, multi-host tests and independent recovery proof |
| ID substitution or concurrent demotion | Live actor and target checks, advisory lock, scoped deletes and SQL owner guard | Test future CRM access per object and field |
| CSRF, XSS or token leakage | Exact Origin, POST, fragment handling, no referrers, HttpOnly and restricted logs | Nonces, TLS and proxy testing |
| Audit forgery, key loss or abuse | Restricted grants, correlation IDs, versioned key overlap and shared limits | Trusted DB operators, atomicity gaps, cleanup, independent alerting and key retirement |

## Website publication and marketing assets

| Threat | Boundary and mitigation | Residual risk |
|---|---|---|
| Stored XSS or unsafe navigation | React text output, fixed layout, field validation, constrained social links and canonical paths | Reviewed source templates and imported SVG remain trusted build inputs |
| Stolen draft URL or cache poisoning | MFA and live role check, fixed preview origin, no-store, no form, no public draft selector | Local screenshots and browser history require device controls |
| Unauthorized price, legal or rollback action | Owner-only, explicit confirmation by item class, source item check and immutable application history | A compromised Owner can approve text. No independent review |
| Concurrent publication or stale rollback | Transaction lock, item and site version checks, atomic projection and price insert | Lock contention and manual conflict resolution |
| Polyglot or oversized upload, draft exposure | Bound stream, signature, decoded format, pixel limits, re-encoding, private source and referenced-only publication | Native decoder bugs, missing scanning, operator rights decisions |
| Database outage or stale price | No shared caching or legacy fallback in configured mode, 503 on failure | Availability requires monitored infrastructure |
| Log disclosure | Record actor, action, item, reference, outcome and time separately from content | Privileged database writes could change stored evidence. No tamper-proof claim |

## Financial records and media review

- Forged totals, stale commands and duplicate billing are constrained by allowlists,
  server-side integer pricing, revision checks, transaction locking, unique reservations,
  invoice sources and payment references. Test cross-role access, including PDF and receipt
  ownership. The CRM credential remains a trusted boundary. A database owner can bypass
  application authorization. Separate administration, monitoring and tamper-evident
  external evidence are required before real use.
- Do not collect card data. Text filters catch common patterns only. Exports, raw
  contact snapshots, malicious staff, insider-created accounts and reused references
  require independent controls. The password check adds friction inside an MFA session.
  It is not independent approval. No external customer consent is inferred.
- Raw images never enter durable storage. Validate filenames, MIME, magic bytes, byte
  limits, pixels and frame count. Scan original and normalized output, then rescan bytes
  before serving CMS, published and authorized field images. A failed verdict, timeout,
  stale signature or unavailable scanner denies release. Static packaged assets are
  outside the upload pipeline. Scanner trust, local port impersonation and native codec
  compromise remain risks. A child process with restricted environment, Node permissions,
  concurrency and timeout cannot bound native memory or replace an OS sandbox.
- Finance envelopes have no customer fields or consumer. Lead workers require lead events.
  Observe backlog separately. A timeout after actual delivery remains ambiguous, so
  preserve the existing recovery and retry review. No exactly-once external claim.
