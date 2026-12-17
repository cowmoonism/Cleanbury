# Security requirements and verification plan

## v1.0.1 scope

The live area allowlist, MFA, session recheck, origin validation and transaction lock remain authoritative. OWNER_OPERATOR defaults off. When explicitly enabled, only the assigned Owner may submit and explicitly approve the same current solo report. CRM has SELECT on field definitions. Hosted photo, template mutation and finance rights remain revoked. TEST_OWNER_SCOPE=yes only narrows the test CRM and page surface. It cannot enable a production session or override deployment gates. Working contact details, reports and closed locations are sensitive CRM data subject to the same access, export and retention controls as the originals. No raw form fields in operational logs.

## Hosted exception

Apply [the restricted production allowlist](ADR/0007-limited-launch.md) before interpreting earlier local-only notes. Compare the server checks and negative suites against [OWASP ASVS 5.0](https://owasp.org/www-project-application-security-verification-standard/). Internal review only. Keep the CLI override while Prisma config pins an affected version per [the upstream advisory](https://github.com/advisories/GHSA-7589-6fvf-x4pw). Re-evaluate on upgrade with a clean strict install, audit, migration, recovery and build tests.

### Statewide website update · 2026-12-16

Only reviewed static WebP derivatives enter public assets. Pair IDs and service scope are fixed. Keep the live CMS role disabled, the existing quarantine boundaries intact and originals outside the repository. ZIP hints never authorize requests. Proof renewal obtains a new timed challenge before retry with the same idempotency key. Never log customer fields or proofs. See [coverage, SEO and rollback](STATEWIDE.md).


For the limited hosted exception see [ADR 0007](ADR/0007-limited-launch.md)
and the [launch audit](PRODUCTION_LAUNCH.md). Legacy local-only constraints still
apply outside this candidate. No live customer data or tokens in rehearsal or CI.

## Technician Portal

Use [OWASP ASVS 5](https://owasp.org/www-project-application-security-verification-standard/)
and the [file upload guidance](https://cheatsheetseries.owasp.org/cheatsheets/File_Upload_Cheat_Sheet.html)
as design references. No ASVS certification is claimed. Recheck session, MFA, role,
active profile and current assignment under the shared lock. Reauthorize after
image conversion. Audit board, detail, template and image reads with opaque IDs.
Reject forged fields, asset IDs, foreign visits, stale versions and unapproved status
changes. Store only private WebP. No credentials or customer information in URLs
apart from the user-confirmed external navigation action. Never submit real photos.

The reserved field-demo mailbox pattern expires at the staff session gate after
72 hours. Local DPAPI access to the password and one-use recovery codes is for the
synthetic Windows walkthrough only. Never carry this setup into staging or production.
Retire the demo account after review. See [limits](TECH_DEBT.md) and [workflow](TECHNICIAN_PORTAL.md).

## Telegram and web origins

Keep the [Windows test profile](TELEGRAM_INTEGRATION.md) and operation guard outside
Git. Never put bot tokens in command arguments, shell history, application URLs,
screenshots, tracing or CI. Telegram itself requires a token-bearing HTTPS path.
Block redirects and sanitize errors before logging. Rotate any exposed token using
BotFather and investigate access. DPAPI does not isolate processes under one account.
Verify the bot identity and private destination before sending. Require group privacy
and regular membership or channel posting rights only. Membership changes and human
screenshots remain risks. Review recipients independently before production use.

The [origin contract](CUSTOM_DOMAIN.md) keeps CRM cookies host-only, retains exact
origin and host checks, and leaves production and staging runtime access disabled.
No DNS change grants application access. Verify TLS and edge header handling before
any future cutover. Keep the demo isolated and noindex.

## Scheduling security

The CRM role uses selected scheduling grants. Revalidate current staff, check the
technician assignment in the query and never rely on a hidden control. Review
profile linking carefully because it grants access to active assigned properties.
Do not put door codes, medical details or financial information in notes or reasons.
Address, contact and instructions remain operational data. No map or messaging export.
Do not share screenshots or local invitation files. Production B-06/B-07 remain open.

## Local website and worker controls

Default closed. APP_ENV development or test, a loopback AUTH_BASE_URL, private
INTAKE_KEY and matching destination are required. Test suites use MOCK only. A
service request never uses session privileges. Reject foreign origins and unexpected
fields. PostgreSQL limits accepted traffic into validation to 180/minute globally
and 8/minute per HMAC of normalized phone or lowercased email. Expired buckets are
cleaned on use. No forwarded client address is trusted. These controls cannot stop
distributed abuse or exhaustion of the shared limit. Require a reviewed edge policy,
load tests and retention rules before public use.

cb_runtime can hit the limiter and insert website evidence, without worker privileges.
cb_crm can read selected event fields, attempts, health and retries and invoke the
conditional retry routine. It cannot select lease tokens. cb_worker has only schema
usage and claim/finish execution for this workflow. Definer routines use a fixed
search path and qualified names. Keep cb_migrate, cb_backup and cb_auth separate.
Do not capture bot request URLs, raw provider errors, submission bodies or DB secrets.
A leaked worker credential requires revocation and reconciliation of pending sends.

## CRM controls in development

Use [role and relationship checks](RBAC.md) on each request. Staff access stays on loopback.
Keep CRM_DATABASE_URL private and separate from identity, intake and migration settings.
Restrict .local to the local operator, including mail, operating keys and screenshots.
Never collect passwords, tokens, addresses, messages or customer names in the event log.
Notes and access instructions contain sensitive data. Never store access codes or credentials.
Activity is append-only for application users. Database administrators remain trusted.
Approve retention, lawful redaction and deletion, backup expiry, staff access review and
tamper-evident external storage before use with real people. No legal interval is assumed.

## Database security in v0.5

Runtime receives only cb_runtime and no backup, admin or migration configuration.
Never put database URLs in public variables, client imports, traces, incident
reports or build output. Use parameters for dynamic SQL and explicit field
selection. Test fixtures use fixed schema names in a disposable service.
Use allowlisted fields and server context to prevent mass assignment. Restrict
logs to operation, correlation UUID and bounded result codes. Never emit request
bodies, contact values, digests, SQL values, tokens or driver errors. Database
constraint errors can include failing rows. Use terse errors, suppress statement
and bind logging, isolate operator logs and test redaction before any real data.
The business test DB disables normal failing-statement logs and error detail.

Lead audit records commit atomically with intake. Runtime cannot update/delete
them. A privileged database owner can modify them. Tamper resistance, operator
attribution, alerting, access review and protected retention still need design.
Separate credentials and backup encryption keys. Verify grants on restore.
See [roles](DATABASE_FOUNDATION.md) and [recovery](DISASTER_RECOVERY.md).

## Current review — 2026-12-12

The staff facade and admin routes are present in Next. Access is restricted to
loopback test/development configuration. The separate Render demo serves neither.
See [staff operations](AUTHENTICATION.md). The native provider and experiments
stay inaccessible over HTTP. Keep the synthetic mailbox private.
Staff cookies use HttpOnly, SameSite=Lax and Secure on HTTPS. Loopback HTTP tests
cannot prove deployed TLS behavior. Enforce exact Origin, JSON and bounded bodies.
Shared sixty-second database limits allow 240 total validated requests, six
logins and three recoveries per address and twenty per other action bucket.
Anonymous MFA traffic can contend for a shared bucket. Production needs trusted
edge throttling and abuse review. CSP permits inline Next scripts pending nonces.

Main protection, administrator enforcement and both Dependabot settings were read
back. CI has a read-only token, SHA-pinned official actions, no deployment credentials,
no pull_request_target execution and no privileged production environment. CI's
loopback trust database is disposable and must never become production configuration.
The local scanner is signature-based and does not prove absence of every secret.

Auth release acceptance remains fail-closed. Review ADR-0002 and TESTING.md before
changing or enabling staff routes. Do not reduce replay, session revocation or object-ownership
requirements to make a candidate pass. Production policy needs independently reviewed
recovery, proxy trust, audit retention and immediate deactivation semantics.


## Historical v0.3 assessment and continuing controls

Status: initial source audit and future control plan, 2026-12-11. No claim of compliance,
production readiness, penetration testing or full ASVS coverage is made. Current static
form sends no data. See AUDIT.md for actual observations and THREAT_MODEL.md for threats.

## Current controls and gaps

Original files scanned for selected secret patterns; none found. Existing script echoes
form values with textContent. Repository ignore rules now exclude secrets, local tools
and private brief inputs; CI scans tracked text and local link integrity with read-only
permissions. GitHub's native secret scanning/push protection were observed enabled.
No deployed server/headers, dependency security posture or runtime auth was tested.
The local signature scanner misses unknown/encoded secrets and is not a complete DLP tool.

## Required platform controls

| Area | Control | Required evidence / milestone |
|---|---|---|
| Identity/session | Invite-only maintained auth, privileged MFA, step-up, revocation, secure cookies, recovery | Session/recovery/deactivation and brute-force tests, 0.6 |
| Authorization | Deny by default; role/action/object/field policy on every API/server action/upload | Negative role/object matrix and mass-assignment tests, 0.6 onward |
| Input/data | Bounded schemas, parameterized queries, output encoding, strict DTOs, generic errors | Injection/XSS/oversized-input regressions, 0.5 onward |
| Browser boundary | CSRF/origin validation, exact CORS allowlist, TLS, CSP, frame restrictions, no-store staff responses | Header/session/cross-origin staging checks, 0.4-0.8 |
| Abuse | Server/distributed rate limits, spam controls, bounded body/query pagination, timeouts | Concurrency/abuse tests and resource measurements, 0.8 |
| SSRF/redirects | No arbitrary server fetches; allowlisted integration hosts and CRM URL; safe redirects | Host/redirect/IP edge-case tests, integration milestones |
| Uploads | Object authorization, random paths, quarantine, content sniffing, size limits, malware scan, signed access | Cross-user/type/path/size and revoked access tests, 0.11 |
| Financial integrity | Versioned approvals and historical snapshots, decimal/minor units, idempotent provider events | Rounding/concurrency/replay tests, 0.12 |
| Scheduling integrity | Transactional holds/conflict constraints, explicit timezone and DST | Concurrent reservation and DST gap/fold tests, 0.9 |
| Privacy | Minimal collection/Telegram payloads, retention/deletion rules, no production data in dev | Redaction/retention/export tests, before real lead collection |
| CMS | Typed safe content, no executable HTML/JS, publish grants and revision audit | Stored XSS/publish/rollback tests, 0.10 |
| Supply chain | Lockfiles, SHA-pinned actions, advisory/license/SBOM review, least privilege, secret scanning | CI evidence and reviewed updates, 0.4 onward |
| Operations | Encrypted separate backups, restore drills, secret rotation, protected audit logs, monitoring | Measured restore/incident exercise, before 1.0 |

Adopt the applicable Level 2 requirements of [OWASP ASVS](https://asvs.owasp.org/),
review current [OWASP API guidance](https://owasp.org/www-project-api-security/) and
[NIST SSDF](https://csrc.nist.gov/projects/ssdf) during foundation threat review. Create
control-to-test mappings incrementally; a checklist is not evidence of implementation.

## Deployment and incident rules

Staging/production have separate databases, buckets, secrets and bot destinations.
Never enable HSTS broadly until approved domains/subdomains all support HTTPS. Develop
CSP against actual inline-style requirements; do not disable controls to make tests pass.
No private CRM caching by public service workers or indexing/analytics. robots.txt is
not access control. No production deployment, paid service or real-channel test without approval.

Log trace/event IDs and safe error classifications, not names/contact data/comments,
session secrets, DB credentials or bot URLs. Restrict audit access and prevent ordinary
staff from editing event history. Decide retention with the owner before collecting data.

Suspected incident: restrict affected credentials/service through an approved operational
process, preserve safe evidence, notify the owner, rotate exposed secrets securely, assess
data impact and restore from tested backups if needed. Exact notification/retention/legal
obligations require qualified review; no policy is invented here. Security reports should
use the owner's existing private communication channel; never publish exploit data or secrets.

## Marketing media and website publishing

Use Owner MFA for every operation. See [CMS controls](WEBSITE_CMS.md).
Sharp 0.35.6 was already in the Next.js lockfile and is now pinned directly.
The npm registry identifies Apache-2.0 and Node >=20.9.0. Runtime uses Node 24.
Reviewed [project releases](https://github.com/lovell/sharp/releases),
[security advisories](https://github.com/lovell/sharp/security/advisories)
and [decoder limits](https://sharp.pixelplumbing.com/api-constructor/).
npm audit reported zero findings locally. Keep the Prisma Effect override.
Native decoder risks and content scanning remain under TD-027.

## Private media and Windows demo recovery

Only synthetic media is permitted. Start an isolated local scanner before the demo.
The official [ClamAV image](https://docs.clamav.net/manual/Installing/Docker.html)
is a separate GPLv2 service. Review [support](https://docs.clamav.net/faq/faq-eol.html)
and [memory guidance](https://docs.clamav.net/appendix/Appendix-A-Requirements.html)
before updates. The candidate used ClamAV 1.4.7 on Docker Desktop with Node 24.19.
Observed idle memory was about 1.04 GiB on one host. This is not a peak or capacity
estimate. CI and local resource limits are 3.5 GiB and two CPUs.

```text
docker run --detach --name cleanbury-scan --memory 3584m --cpus 2 --publish 127.0.0.1:13310:3310 clamav/clamav@sha256:e52e6f2993b54546561fc1f574e5ceba98c05f1b09fc74471f54297cabb3f89b
```

Use docker start cleanbury-scan for an existing container. Allow time for startup.
Loopback only. Do not expose unauthenticated clamd or attach untrusted containers.
The INSTREAM client requires a clean verdict and signatures no older than seven
days. Refresh definitions through FreshClam. Review the digest regularly. The
offline local trial used bundled signatures with the updater disabled. Replace
that instance with an updating one before expiry. Never suppress a failed scan.

After stopping writers, use `node scripts/demo-backup.mjs` on Windows with the
existing validated demo container. It creates a custom-format dump in memory,
uses a new AES-256-GCM key and IV, seals the key with current-user DPAPI and writes
an exclusive .backup and .dpapi pair under ignored .local. Record the numeric
archive timestamp locally. It decrypts and restores to a fresh restricted database,
compares data row hashes outside the migration ledger and disables connections.
To rehearse an earlier restore run `node scripts/demo-backup.mjs restore TIMESTAMP`
under that same profile. This authenticates the backup and creates another isolated
copy. It does not compare against a potentially newer source. Preserve previous
archives. Review disk usage, legacy raw key files and retention with the owner.
No deletion, remote escrow, failover or independent recovery is automated.

Finance uses a verified session, transaction-time authorization and explicit
confirmation with rate-limited password verification for critical commands.
Credentials are removed before request hashing or audit. Keep test evidence private.
See [financial operating limits](FINANCIAL_MODULE.md).
