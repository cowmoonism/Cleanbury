# Verification record and strategy

## v1.0.1 candidate

Run the pinned CI stack with disposable PostgreSQL and ClamAV. The database drill upgrades populated fixtures, checks existing properties lack proof and restores encrypted data. Staff tests retain the separate multi-role suite. After key rotation they apply launch grants and restart with TEST_OWNER_SCOPE=yes and OWNER_OPERATOR=enabled. The [operator suite](../tests/staff/operator.mjs) exercises API, mobile editing, checklist, desktop approval, accessibility and closed locations using synthetic records and MOCK. It must run last because grants are narrowed. This does not emulate Render networking or real credentials. See [scenario evidence](CRM_BUSINESS_AUDIT.md).

## Commercial regression

Build before test:site to synchronize the generated asset tree. The browser marketing suite intercepts every request, including simulated configuration failure, 503, 403, corrected ZIP, close during a pending request and late confirmation. The launch suite uses synthetic transports for rejection, overload, outage and uncertain response. The staff suite checks a customer without a property and subsequent address entry. Timings are observations on synthetic data. No production notification is authorized by these commands. Windows Chromium desktop and mobile compare reference pixels. Other platforms still run functional and axe gates.

### Statewide website update · 2026-12-16

Run npm run test:browser after build. The marketing spec intercepts all requests on an isolated test origin and checks territory, phone-only and combined contacts, proof refresh, retries and keyboard gallery controls. Staff tests cover email-only, address persistence, consent, outbox, CMS approval, preview, unpublishing and restoration. Keep live checks read-only. Native SMS routing, keyboard zoom and autofill still need devices. See [coverage, SEO and rollback](STATEWIDE.md).


## Technician Portal · 2026-12-14

The v0.10.0 merge and annotated tag target 57e61b65545cee1d1379e4dc58819c8b2041857b.
Both [main](https://github.com/cowmoonism/Cleanbury/actions/runs/49478068021)
and [tag](https://github.com/cowmoonism/Cleanbury/actions/runs/49478696961) passed.

On Windows, restored a separate encrypted copy, compared 38 preexisting application
tables and applied the field migration without changing existing rows. Verified
new demo invitation, MFA challenge, seven visits and explicit setup logout.
A second isolated restore verified all 41 application tables after provisioning.
The schema and staff tests use disposable PostgreSQL databases.

- Unit tests cover required answers, evidence, omitted work, invalid prices and
  denial of generic completion. Staff tests convert synthetic leads to customers,
  properties and jobs, book visits and link a real MFA test session.
- Exercise foreign IDs, reassignment, stale session, role and mass assignment
  denials, worker and schema grants, bad paths, MIME mismatch, malformed images,
  byte and dimension bounds, EXIF removal, forged/expired/session-bound tickets,
  competing saves, pause/resume, template revisions, return, rejection and approval.
- Chromium at 390 × 844 verifies dashboard, schedule, month, details, checklist,
  private photos, report and manager review with axe and overflow assertions.
  CI archives field-*.png from synthetic fixtures only. Colored panels are synthetic
  image bytes. No actual customer photos or device camera are used.
- The scoped provider test remains MOCK in CI. Existing physical device behavior,
  manual screen-reader testing, malware scanner and production recovery are unverified.
  Use the PR check runs for evidence tied to the final feature SHA.

## Telegram and domain verification on Windows, 2026-12-14

- Restored the encrypted local dump separately. Compared row digests in 38 application
  tables before and after the scoped delivery upgrade. Owner, credential and verified
  MFA records remained intact. Backup keys on the same machine are not offsite recovery.
- Isolated staff suite verified competing claims, exclusion of another TEST request,
  replay prevention, failure handling and all 30 local canonical, OG and JSON-LD URLs.
  Unit cases cover origin mix-ups, script escaping, wrong bot, excess privileges,
  linked chats, competing commands and webhook rejection. CI uses fake transport only.
- With owner approval, the official API accepted one synthetic message in the selected
  private group. The event and sole completed attempt both recorded DELIVERED with
  matching message receipt. The actual CRM path returned 307 to /admin/login without
  exposing the lead anonymously. No read receipt, production HTTPS or production
  notification test. Normal intake remained MOCK. Do not replay this test.
- Compared 36 public preview files byte for byte. No deployment or DNS changes.

## Dispatch verification on Windows, 2026-12-13

Node 24.19.0, PostgreSQL 17 in the isolated demo container and Chromium using an
independent test database. tests/staff/scheduling.mjs exercises invitation-based
staff roles, SQL denials, rollback, two dispatchers, same-slot races, competing
moves, cancellation versus edit, crew versus status and a shift versus booking.
Each competing pair produced one success and one 409. Synthetic field access was
revoked on reassignment. Multi-person assignment and removal, no-show, status
order and arrival/completion evidence passed. Keyboard booking, date and region
filters, modal conflict handling, calendar views, mobile Tokyo timezone and axe
on dispatch and field pages passed. No screen-reader certification is implied.

Three sequential authenticated month API requests on the final local implementation
with 44 profiles and 200 synthetic visits took 43, 44 and 44 ms. This measures a
loopback API sample only. It excludes page rendering, WAN, sustained load and
production capacity. Four local Windows browser checks passed. Two new domain
cases cover weekly rules, breaks, clock gaps, folds and date boundaries.

Before local migration an AES-GCM snapshot was decrypted from disk, restored to
a separate database and compared across 28 existing application tables. Existing
row digests matched after upgrade and after adding fixtures. A live local probe
confirmed one active MFA Owner, three profiles, seven visits, a MOCK heartbeat,
login redirects and HTTP 403 for an anonymous dispatch read. No existing password,
MFA secret or Owner session was used.

## v0.8 evidence, 2026-12-13

At 6823052 the Windows build and isolated PostgreSQL suite exercised browser intake,
CRM visibility, rollback, key races and conflict, request guards, two competing claims,
worker restart, explicit denial, lost acknowledgement, stale lease rejection, shared
429 pause, five attempts and audited Owner recovery. Injected Telegram responses and
network failures only. Regression coverage includes staff MFA, revocation, role changes,
dispatcher scope, recovery and key rotation. See tests/staff/delivery.mjs and the
[PR runs](https://github.com/cowmoonism/Cleanbury/pull/11/checks) for repeatable evidence.

The earlier WebKit run exceeded a single 120 s test budget. In the instrumented
30-page sweep navigation totaled 9.45 s and axe 143.02 s. Six groups retained every
page, rule and the same per-test timeout. Local WebKit completed nine tests, with
one platform-specific visual exclusion. Chromium and mobile on Windows passed all
four visual and narrow-screen checks. This isolates the observed test bottleneck.
It does not establish load capacity or certify WCAG compliance.

The existing local demo used a verified encrypted snapshot before the upgrade.
User, Account, TwoFactor, Lead, Customer, Property and Job digests matched before
and after migration. One new synthetic mobile inquiry on port 17849 produced a receipt,
RETRY_DUE then DELIVERED across separate MOCK worker processes. Anonymous access to
notification history redirected to login. No existing Owner credentials were used.
Live Telegram, real-device assistive technology, paid hosting and production operations
remain unverified. See [preview evidence](PREVIEW_DEPLOYMENT.md) for the static branch.

## CRM Core acceptance

After the populated migration and encrypted restore drill, CI runs tests/staff/suite.mjs
against the built application and isolated PostgreSQL. tests/staff/crm.mjs exercises SQL
grant denials, invalid inputs and origin, direct API and page denials, filtered lists,
empty results, paging, assignment, duplicate review, rollback, concurrent conversion,
confirmed reuse, cross-customer SQL and API failures, history, archival and no change
in outbox count. A disposable price revision proves that existing lines stay unchanged.

Playwright creates a lead, qualifies and converts it without a job, then adds the job.
It checks the dashboard, four lists, four detail pages and catalog with axe and saves
synthetic screenshots under test-results. It also checks mobile overflow and the brand image.
The dispatcher session verifies filtered activity, links, metrics and blocked job access.
These checks do not certify accessibility. Repeat manual keyboard and screen reader checks
and test larger datasets before rollout. [Demo steps](CRM_DEMO.md).

The released v0.6.0 tree passed [main CI](https://github.com/cowmoonism/Cleanbury/actions/runs/49074798641)
and [tag CI](https://github.com/cowmoonism/Cleanbury/actions/runs/49074821034).

### Development verification on Windows

The eaffbda CRM workflow, local PostgreSQL 17, MFA, logo and desktop/mobile screenshots
passed on Windows. The 30-page WebKit accessibility sweep exceeded 120 seconds
locally even with one worker. A diagnostic run of the same test with a 300-second
limit completed in 3.1 minutes. The other 17 applicable browser checks passed with
the default limit, including both Windows visual comparisons. Investigate local
resource contention and split the sweep by page if it persists. Keep CI limits intact.
The [PR run](https://github.com/cowmoonism/Cleanbury/actions/runs/49076801114)
passed all 16 applicable Linux browser tests, the staff and CRM suite, the database
restore drill and all 12 authentication checks. The local launcher subsequently
moved to port 17849 because Docker already served another project on 3000.

## v0.6 staff evidence

[Run 49069093085](https://github.com/cowmoonism/Cleanbury/actions/runs/49069093085)
passed on 53f0af4. Reproduce in the isolated workflow with the database drill
before npm run test:staff. No real mail, employee, customer or external system.
The loopback application uses built Next, Prisma, PostgreSQL and Chromium.

- PASS for bootstrap, issuer and recipient boundaries, stale/expired/cancelled
  and concurrent redemption, disallowed fields, origin, disabled signup and owner guard.
- PASS for browser login, enrollment, protected dashboard, axe on entry and
  dashboard, mobile overflow, cookie flags, stale proof and cross-request replay.
- PASS for direct API and session ownership denials, delegated role limits,
  role changes, locking, activation, password change/reset, one-time recovery,
  rate limiting, session timeouts, logout, individual and global revocation.
- PASS for restricted SQL, persistent events, sampled log redaction and recovery
  using the prior key after a versioned restart. The required job also runs
  the original PoC, migration, pricing, encrypted restore and public site tests.
- NOT VERIFIED for production TLS, timing resistance, independent security
  assessment, full manual WCAG, distributed clock skew and final key retirement.

## v0.5 database evidence, 2026-12-12

[Run 49052225895](https://github.com/cowmoonism/Cleanbury/actions/runs/49052225895/job/150883743751)
at 7de9cd0 used a pinned isolated PostgreSQL 17 service. The required
static-integrity job fails on any database assertion. Final PR checks and SHA
are linked in the review report. No production systems participated.

| Test | Status and scope |
|---|---|
| Empty migration, populated forward deployment, no-op repeat | PASS. Finished SHA-256 checksums matched SQL, operational indexes present |
| Runtime separation | PASS on source and restored DB. Schema, temp tables, role switching, database administration, state injection, direct contact reads, mutation of prices, delivery and audit denied |
| Integrity | PASS. Required fields, FK, delete restriction, mismatched customer, duplicate creation, incomplete transaction, immutable submission and lease checks |
| Atomic intake | PASS. Lead, event and audit insert permissions revoked individually, all three failures rolled back. Five concurrent requests returned one reference. Reuse accepted and different content rejected. No PII in event. FAILED event preserved NEW lead |
| Pricing | PASS. 12 approved offers, USD cents, null quote prices, revision checks, no negative amounts, no overwrite, 27900 bundle vs 31900 components |
| Recovery | PASS. Matching pg_dump and pg_restore, AES-GCM rejected corruption. Archive round trip took 228 ms in this small synthetic run, not a production RTO |
| Restored state | PASS. Two customers, properties, leads, events and audit rows each. 13 service rows and 14 revisions include a synthetic service with two versions. Linked property, pending and failed events, FK rejection and Prisma bundle query verified |
| Browser and auth | PASS. Linux 12 browser passes, four Windows snapshot skips, 11 auth scenarios plus parent. Windows 14 passes, two platform skips, six matching images |
| Local validation | PASS. Prisma generation and validation, strict typing, build, HTTP, formatting, lint, input and East Coast DST tests. Four local domain/config groups after adding separate migration URL checks |
| Local DB | NOT VERIFIED. Docker Desktop Linux Engine pipe unavailable. The database results above are CI evidence |
| Hosted recovery, WAL, key escrow and full staffing integration | NOT VERIFIED. No production or hosted staging, no real customers or external delivery |

[First drill](https://github.com/cowmoonism/Cleanbury/actions/runs/49051856414)
failed before deployment because the fixture rewrote the Prisma config import.
Preserving the directory layout corrected that. The
[second drill](https://github.com/cowmoonism/Cleanbury/actions/runs/49052029661)
correctly rejected Prisma's explicit default lifecycle columns under restricted
grants. Database-owned defaults fixed the write. Denial tests were expanded,
no grants were widened and no negative assertions were skipped. The prior
Windows checkout used CRLF for TS/MJS. Explicit LF attributes restore deterministic
formatting without changing public assets.

Reproduce with npm ci --strict-peer-deps, npm run db:generate, npm run db:validate,
npm run test:domain and the usual build, typecheck, lint and browser commands.
Use the Actions workflow for the isolated [database drill](DISASTER_RECOVERY.md).

## Foundation review — 2026-12-12

Evidence is scoped: PASS means the named test passed, not security certification or
production readiness. Historical v0.3 observations below do not describe the current
runtime. The final auth findings and exact remote commit are in the milestone report.

| Check | Status / evidence |
|---|---|
| Public content integrity | PASS: 30 pages, 731 local links/fragments, exactly one h1 each; tracked-file signature scan and git whitespace check |
| JavaScript syntax, formatting, lint, strict TypeScript, production build | PASS locally and in CI 48973986051; JS lint covers mjs/shared script; TS has strict compiler checks |
| HTTP parity and private-path denial | PASS: root, all pages and assets equal current source bytes; docs/env/experimental source/auth endpoint unavailable |
| Browser interactions and axe | PASS: final Windows run 14 pass / 2 platform skips; Linux CI 12 pass / 4 platform skips |
| Visual baseline inspection | PASS: six full-page PNGs viewed at desktop/mobile for homepage, duct service and bundle; subsequent comparisons run without updating snapshots |
| Screenshot comparison on Linux | NOT VERIFIED: Windows raster baselines intentionally not applied to Linux. TD-014 tracks a native Linux baseline or Windows CI job |
| PostgreSQL/Prisma in CI | PASS: fresh PostgreSQL 17.12, SELECT 1, committed probe migration, migration record check, transactional insert/rollback. Job 150631032966, run 48973986051 |
| Local PostgreSQL runtime | NOT VERIFIED: Docker Engine unavailable. Compose configuration alone is not a DB connection test |
| Initial MFA evaluation | FAIL at 38fc341. Eight scenario groups passed, two P0 groups failed in [48974801584](https://github.com/cowmoonism/Cleanbury/actions/runs/48974801584). See ADR-0002 |
| Auth security regression | PASS at bb0a2c1. All 11 groups passed, including both original denials and concurrent use, in [49049534775](https://github.com/cowmoonism/Cleanbury/actions/runs/49049534775) |
| Better Auth/Prisma Client adapter | NOT VERIFIED: auth experiment uses native pg adapter; Prisma probe is separate |
| Dependencies | PASS: clean CI strict-peer npm ci, npm ls locally, npm audit reports 0 advisories; direct license/engine/deprecation metadata in dependency-review.json |
| Secret protection | PASS within scope: tracked-file signatures and GitHub settings. Full history/entropy/DLP scan NOT VERIFIED |
| Production/TLS/backup restore/customer data | NOT APPLICABLE to this isolated run; not provisioned, deployed or used |

Browser configurations: Chromium desktop 1440x1000, Firefox and WebKit desktop
1280x720, Chromium iPhone 13 emulation 390x664. Each visits all 30 pages and checks
h1, horizontal overflow, console/resource status and axe WCAG 2/2.1/2.2 A/AA tags.
Other scenarios exercise five primary destinations, four approved prices ($220/$99/$119/$279),
FAQ keyboard toggling, mobile menu, named dialog, Tab focus cycle, Escape, focus
restoration, required/invalid inputs and an explicitly undelivered local preview.

Screenshots are versioned in tests/browser/site.spec.ts-snapshots. They preserve
legacy layout/content, including an inherited empty Related services section on the
bundle page (TD-006); that observation is not silently edited out. These images
are reviewed regression references, not new owner approval of business claims.
The v0.2 manifest remains immutable. Static CI compares the public sources against
32 hashes in foundation-baseline.json. Changes to that manifest require a review
of content, styles and behavior. Preserve the existing snapshot on a failed test
until the reason for the difference is understood.

On Windows, a local Chromium comparison loaded the HTML, CSS and script from
the v0.2.0 Git blobs and then from the working tree. Full-page PNGs for About,
Pricing, Service Areas and FAQ were byte-identical at 1440x1000 and 390x664
(eight comparisons, reduced motion, closed dialogs). Text from all 30 HTML pages
matched the tag after excluding the new skip link. The WCAG 2.1 A check detected
a mismatch between the logo link's accessible name and its visible label. The
accessible name now includes the brand and service text. Forward and backward
Tab checks cover the dialog, and the preview test watches for network requests.

Manual screen-reader, complete 200%/400% zoom, all touch-target conditions and real
iOS/Android device coverage remain NOT VERIFIED. Axe success is not WCAG certification.
No Core Web Vitals or production load result is claimed.

### Reproduction

Use Node from .nvmrc; on Windows ensure Node is on PATH for npm subprocesses.
Run npm ci --strict-peer-deps, npm run build, npm run typecheck, npm run format:check,
npm run lint, npm run test:site and npm run test:browser after installing pinned
Playwright browsers. Run python scripts/check_static.py after staging intended files
and git diff --check. Auth/DB instructions are in DATABASE_FOUNDATION.md and
experiments/README.md. The required CI job is still static-integrity; every critical
step can fail it. Auth runs even after another test failure, without continue-on-error.

### Test harness corrections

Early runs exposed an incorrect migration export path and invalid mock IP headers;
these were test setup errors, not authentication findings. The public migration
export is better-auth/db/migration. Mock clients now use distinct RFC 5737 addresses,
so the brute-force test does not rate-limit every other client. WebKit's link tab
policy exposed a missing explicit skip-link tab stop; tabindex=0 fixed it, and the
ordinary Tab assertion was retained. No expected security denial was weakened.

## Historical v0.3 evidence


Review date: 2026-12-11. Local Git 2.54.0.windows.1, Python 3.14.5, Node 24.19.0 on Windows.

## Executed checks

- `python scripts/check_static.py`: 30 pages, 701 local references; no broken file/fragment
  targets, duplicate IDs or missing required shared DOM contracts. Four known missing
  h1 findings (TD-004) are explicit; new/multiple heading defects fail.
- `node --check assets/main.js`: syntax check passed. This is not a runtime test.
- Original 33-file SHA-256 manifest and Git baseline byte comparison: used to verify
  site preservation before final commit; final outcome is recorded in milestone report.
- Selected secret patterns scanned over original files, later over staged/tracked text.
  No raw match values are printed. Review notes/native GitHub scanning are also needed.
- Both pages of the supplied brief were text-extracted and rendered for visual review.
  Local PDF tools were installed only under ignored `.local/pdf-tools`, not in the app.
- Browser smoke review: loopback `http://127.0.0.1:8766/index.html`; desktop viewport
  screenshot approximately 1265x712, homepage screenshot at 390x844. Hero/SVG/header and
  mobile CTA visible. Filled synthetic Audit Test data, selected Fresh Home Bundle and
  observed `Preview ready ... No data was sent.` Escape closed the dialog.
- Mobile menu opened with aria-expanded=true; Services navigation succeeded and the
  next page menu started collapsed. Services at 320x740 had scrollWidth=clientWidth=305
  (320 viewport with 15-pixel scrollbar), no measured horizontal overflow there.
  Viewport override reset after testing. These samples do not cover all pages/devices.
- Initial sandbox server was unreachable; browser verification succeeded with the
  second loopback-only server. No production endpoint or real lead destination used.

- `git diff --cached --check` and `git diff --check`: passed before the documentation commit.
- All 33 manifest digests and original Git blobs matched current bytes. Baseline main/tag
  and audit branch refs matched local commit IDs on GitHub.
- Checker negative probes on temporary copies: missing target, duplicate ID, new heading
  defect, inline handler and a synthetic GitHub-token signature were all rejected;
  scanner output did not print the synthetic secret. Clean/restored fixture passed.
- GitHub push and PR runs for 7019d54 completed successfully; links in REPOSITORY.md.
  Final evidence-only follow-up is checked again after its push.
- Repository settings were read back. Protection changes did not execute because automatic
  approval review rejected the write; see the concrete proposal in REPOSITORY.md.
- All 17 local Markdown document links resolved; proposed protection JSON parsed and its
  required review/admin safeguards were checked. Browser's implicit favicon request
  returned 404, documented under TD-006; page/CSS/JS requests returned 200.

## NOT VERIFIED / not applicable yet

No complete WCAG/screen-reader/contrast/zoom/touch audit, multi-browser/device E2E suite,
Core Web Vitals measurement, deployed headers/TLS, penetration test, full secret/DLP scan,
transitive dependency scan, application build/type/lint, database/auth/RBAC/payment/
Telegram integration/restore tests. The static prototype has no corresponding runtime
systems; documentation is not a substitute for their implementation and testing.

## Incremental strategy

Foundation: lockfile install, format/lint/strict types/build, module unit tests and
Playwright public-page/dialog/menu regression checks plus accessibility tooling/manual
keyboard review. Prefer meaningful business/security tests over snapshots of implementation.

Database/CRM: real isolated PostgreSQL with migrations/constraints/concurrency tests;
schema validation, role/object/field denial, invitation/MFA/revocation/recovery tests.
No production PII or full production database copies in fixtures.

Lead/outbox: accepted/invalid submissions, duplicate/replayed key and payload mismatch,
transaction rollback, DB outage, Telegram outage, retry-after/timeout/lease expiry/racing
workers, redaction and administrator retry permissions. Persisted lead survives delivery failure.

Scheduling/finance/files/CMS: double-booking and DST tests, decimal/minor-unit calculations,
approved discount scope, immutable historic pricing, change approvals, payment replay,
private upload type/size/path/authorization and stored-XSS/publication/revision tests.

Pre-launch: representative mobile/desktop performance conditions and measured CWV,
security regression and applicable ASVS evidence, migration/rollback and timed restoration,
monitoring/incident exercise. Tests must not be skipped/softened to obtain a green build.

## Scheduling release and website development evidence

PR #12 passed on aebeccf. Both main and annotated v0.9.0 passed at 1495070.
The MOCK clock fixture now advances beyond millisecond timestamp rounding.
Booking tests discard a committed HTTP body, restart Next, retry, inject a failed
receipt insert and count visits, assignments and business events. Calendar tests
verify the 500 warning flag on 525 visits and a narrower complete day.

On Windows the synthetic PostgreSQL and Chromium staff suite exercised website
initialization twice, live role denials, raw SQL privilege checks, invalid input,
draft isolation, review, a same-version publication race, an injected publication
failure, rollback, price and bundle arithmetic, immutable job lines, private image
rights, publication and archival, sitemap, 503 behavior and CRM UI publishing.
The fixture changed 22000 to 22123 cents in the test database only and compared
all 30 public responses, then restored the original amount. One local run took
3076 ms for the sequential body text comparison including browser navigation.
The preceding database drill deliberately deactivates camera. The staff fixture
checks that this blocks initial publication with no partial revisions, restores
the expected test catalog and disables the synthetic price-only offer.

A separate local Chromium pass with scripts enabled checked all 30 server-rendered
pages at 1440 and 390, including one heading, 26 selector entries, overflow,
console errors and automated axe rules. The 95th-percentile loopback response
start measured 12 and 15 ms respectively. The test excludes icon definitions, the dialog and scripts from text equality.
Intake has separate browser tests. Eight local Chromium comparisons without
JavaScript had zero differing RGB samples on index, pricing, air-duct-cleaning
and fresh-home-bundle at 1440 and 390 CSS pixels. These measurements are local,
not load tests. Axe checks and responsive screenshots do not certify WCAG compliance.

## Finance and scanner acceptance

Run the static checks after staging. Use Node 24, the pinned ClamAV container from
[security](SECURITY.md), Prisma generation, a build and Playwright Chromium.
Run typecheck, lint, format:check, db:validate, test:domain and test:site via npm.
CI uses isolated database roles and test:staff. Never point the fixtures at the demo
or production. Use the separate backup drill for the demo.

The dispatch fixture converts a synthetic lead to a customer, property and job.
The finance suite quotes duct service at $220, records a reviewed $22 discount,
runs field execution and manager review, and accepts a separate recommended quote.
It races conversion, issue and payment, verifies $50 plus $148 on a $198 invoice,
then records a $5 refund and a $45 reversal. It exercises expiry, cancellation,
overdue, void, replacement, read permissions, forged fields, password confirmation,
replay, immutable audit and payment rows, publication at a changed price and
inactive outbox types. Mobile and desktop browser checks include axe and overflow.
Review three generated PDF samples and the stress sample locally for page breaks,
branding, amounts and terms. They are excluded from source control.

The private media suite checks invalid, oversized and normalized images. Domain
tests reject malformed, stale and non-clean replies. During the isolated local
outage drill the stopped scanner blocked an otherwise valid synthetic image.
A full system outage drill with concurrent requests, native exploit resistance,
malware corpus validation and assistive technology certification remain open.
