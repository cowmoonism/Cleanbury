# Technical debt register

### Statewide website update · 2026-12-16

CB-14 simplified intake, CB-15 canonical homepage and CB-19 proof renewal have regression coverage. Confirm public behavior after deploy. CB-13 service specificity, CB-16 redirects, CB-17 native devices, CB-18 PC dependence, CB-21 field performance and CB-22 CSP still require follow-up. Census ZIP data needs periodic review. Live uploads remain deferred until isolated scanning, permanent private storage and a separate budget are approved. See [coverage, SEO and rollback](STATEWIDE.md).


2026-12-16 update superseding the historical statuses below. TD-029 routing, TLS and redirects passed. TD-001 independent Codex read-only review of ec98c1a found no confirmed critical code defect. TD-021 early request limits are process-local. A shared route budget can still deny legitimate traffic under sustained abuse. TD-036 workstation monitoring resumed. Verify alert receipt independently from Telegram. TD-033 and TD-037 initial restore, overnight checksum, Owner enrollment, recovery code, TOTP and two private deliveries passed. Keep password loss and independent key custody separate from the recovery-code test. See PRODUCTION_LAUNCH.md.

TD-036 update, 2026-12-15. Managed CPU, memory and disk graphs are visible, CPU limit 0.1. Independent alarms, backup verification and hosted enrollment remain open. Owner approved privacy, terms, consent and retention. Protect migration credentials inside the temporary private service and verify its removal.

Updated 2026-12-15. P0 blocks the affected release; P1 must be resolved before
production use. The v0.5 milestone does not include accepting real leads. A scope
boundary is not a waiver to launch missing functionality. No severity was reduced
for release approval. Engineering owns remediation unless an owner decision is named.

| ID / title | Root cause / component | Business impact | Security impact | Severity | Remediation and target | Status / decision |
|---|---|---|---|---|---|---|
| TD-036 Hosted sizing and alarms | Local reproduction only | Delayed alerts or surprise charges | Outage could hide pending leads | P0 before opening | Test delivery alarm, uptime email, backup age, billing, edge limits and CPU against real provider | Open. Owner paused paid resources. See PRODUCTION_LAUNCH.md |
| TD-037 Owner recovery and live routing | No hosted identity drill or provider verification | Lockout or inaccessible requests | Wrong recipient or exposure | P0 before opening | Verify independent key custody, loss of password, real delivery, proxy and MFA, permission review and retention decisions | Open. Local TOTP and recovery code confirmed |
| TD-001 Live intake | Hosted perimeter, acceptance and alerting unverified | Public demo accepts no requests | No approved perimeter or privacy policy | P0 for lead launch | Approve B-07, edge controls, availability, monitoring and independent security review | Open. Resource-limited local rehearsal passed with simulated delivery |
| TD-002 Repeated pricing | Prices duplicated in HTML | Inconsistent future estimates | Historical financial integrity risk | P1 | Typed catalog and immutable accepted lines, v0.10/0.12 | Partial. Local site now projects current amounts. Frozen prototype remains a regression fixture. Accepted financial documents deferred |
| TD-003 Legacy HTML duplication | Temporary compatibility layer | Repeated changes increase maintenance cost | DOM drift can break controls | P2 | Start component migration with route/visual gates in the first public page slice after v0.4, complete by v0.10 | Partial. All 30 configured pages use server React. Replace remaining generated layout structures by family with DOM and screenshot gates before v0.15 |
| TD-004 Missing h1 | Four content pages used h2 as page heading | Poor document navigation/SEO | Accessibility deficit, no data exposure | P2 | Semantic promotion with matching typography, v0.4 | Resolved; all 30 pages require exactly one h1 |
| TD-005 Accessibility evidence | Inherited incomplete keyboard/screen-reader audit | Assistive usability risk | Exclusion of keyboard/assistive users | P1 | Complete screen-reader, zoom, touch and manual WCAG review before public launch, v0.15 | Partially resolved: named modal, focus cycle/restoration, skip link, textarea focus; browser and axe gates added |
| TD-006 SEO/public presentation | Launch metadata pending; some empty Related services headings | Discovery/content quality | Future private routes must not leak through indexing | P2 | Domain/canonical/sitemap and conditional related-content rendering, v0.15 | Partial. Domain confirmed and local metadata tested. Public indexing, redirects and empty bundle section remain open |
| TD-007 Publication decisions | Legal/product-label/scope evidence incomplete | Misleading offer/contract exposure | Privacy/consent policy incomplete | P1 | Owner B-01/03/07/09/11 decisions and qualified review, before affected launch | Open. Federal product record and label reviewed in CONTENT_COVERAGE.md. State authorization and credentials remain open |
| TD-008 Runtime quality coverage | Foundation not complete CRM | Untested workflows may regress | Incomplete transport/auth/operational evidence | P1 | Incremental negative suites and independent review, v0.4-v0.16 | Partial: type/build/lint/browser/DB/auth gates added; see TESTING.md |
| TD-009 Global script assumptions | Shared nodes remain mandatory | Missing markup can break interactions | Availability/usability, no auth reliance | P2 | React scoped components alongside TD-003 by v0.10 | Partial. Static DOM contracts and every-page browser coverage |
| TD-010 Recovery operations | Hosting/backups not provisioned | Data loss/outage risk | Ransomware/migration recovery unproved | P1 | Owner RPO/RTO, encrypted off-host backups and timed restore, v0.5/v0.16 | Partial. Separate synthetic encrypted CI restore demonstrated. Off-host production recovery and WAL drill remain open |
| TD-011 Content/asset rights | No provenance/license grant | Publication/redistribution risk | No direct runtime security impact | P2 | Owner confirms rights, v0.15 | Open |
| TD-012 Effect override | Prisma config 7.10.1 pins affected Effect 3.20.0 | Unsafe CLI dependency without override | GHSA-7589-6fvf-x4pw ReDoS | P1 | Keep scoped patched 3.22.6; remove only after upstream safe resolution and regression checks, next Prisma update | Mitigated, open; do not remove blindly |
| TD-013 MFA acceptance | Account-wide MFA flag and reusable native TOTP window | Unauthorized staff workflow access | AUTH-01 stale sessions and AUTH-02 code replay | P0 for v0.4 auth acceptance | Session-specific proof, transactional revocation and replay checks in v0.4 | Resolved in the isolated experiment at bb0a2c1, PR CI 49049534775. Original tests remain blocking. See ADR-0002 |
| TD-016 Production identity operations | Test-only mail, loopback and key overlap | Live onboarding and recovery unavailable | Distributed abuse, recovery and audit risks | P1 | Before staff rollout, approve B-06, verify provider, nonces, TLS, clock skew, concurrency, cleanup, audit failure handling and key retirement | Partial. Prisma, restart with retained key, event recording, revocation and both MFA regressions passed on 53f0af4. Raw provider remains rejected |
| TD-014 Screenshot platform coverage | Windows baseline rasterization differs from Linux | CI cannot compare these exact visual images | UI regression risk; no auth boundary | P2 | Reviewed Linux baselines or required Windows visual job before React migration | Local Windows visual comparisons; CI functional/axe in all browser configurations |
| TD-015 Test infrastructure privileges | Disposable CI postgres role is privileged; image uses major tag | Cannot reuse CI settings in deployment | Excessive privileges if copied to production | P1 | Pin deployment image digest; separate runtime/migration/worker roles and verify permissions, v0.5 | Partial. Pinned CI image, runtime denials and separate backup/owner verified. Deployment grants and worker role deferred to provisioning/v0.8 |
| TD-017 Intake lifecycle | Operational activity and v1 acceptance coexist | No lawful erasure workflow yet | Owner can modify audit, unreviewed retention | P1 | Approve retention, secure transition/audit services and erasure process, v0.6–0.8 | Open, no live data |
| TD-018 CRM concurrency and scale | Staff and CRM serialize on one lock. Related lists are unpaged. Pickers return 100 matches and detail history shows 100 events | Contention and missed context, concurrent edits can overwrite prior edits | Availability and record accuracy | P1 | Before live CRM, benchmark, paginate related lists and add stale edit checks while preserving role and conversion ordering | Open, synthetic operation only |
| TD-019 CRM privacy | Company-wide operational roles and local evidence | Field scope and read monitoring need review | Excess visibility and retention | P1 | Approve B-06 and B-07, review read events, masked projections, access notes, throttling and retention before live access | Open |
| TD-020 Delivery operations | Only synthetic verification, one loopback CRM host and per-destination shared pause | Provider reachability and live rate behavior unknown | Lost or duplicate notices after ambiguous delivery | P0 before live alerts | Verify protected public HTTPS link after approval. Add supervised worker, telemetry, rate budget, continuity drill and reconciliation | MOCK and one private synthetic group receipt verified. Production open |
| TD-029 Domain cutover | Public DNS snapshot only, deployment disabled | Web and mail availability | Dangling alias, wrong host or cookie exposure | P0 before DNS changes | Owner to approve hosts, cost, mail inventory and rollback. Engineering to verify TLS, redirects, edge rules, access and indexing | Open. See CUSTOM_DOMAIN.md |
| TD-021 Intake load | Shared minute bucket and contact hashes | Distributed abuse may starve legitimate traffic | Availability | P1 | Benchmark concurrent writes, queue age and cleanup. Enforce trusted edge quotas and review bot controls | Open before public use |
| TD-022 Scheduling scale | Existing shared transaction lock, bounded reads and form-scoped create keys | High load or retries could delay work or cause new submissions after a refresh | Operational availability | P1 | Before live dispatch benchmark contention, paginate technician/history results and split locks with repeatable race tests | Booking replay resolved within the same operation. Profile and visit version checks mitigate lost edits only in dispatch |
| TD-023 Field workflow | Same-day intervals, manual durations, manual travel estimates and no route provider | Coverage and timing require operator review | Overly optimistic travel and privacy risks | P1 | Confirm regional limits, role scope, field visibility, retention, working rules and durations with owner. Review exceptions and offline use before rollout | Open. No travel or performance guarantee |
| TD-024 Calendar interactions | Native forms handle multi-person edits and server conflict rollback | Repetitive edits require more clicks | Keyboard and touch parity | P2 | Evaluate accessible drag after workflow acceptance, keeping equivalent forms and server validation | Deferred |

The heading allowlist was removed. The original immutable v0.2 manifest was not
rewritten; foundation-baseline.json documents intentional accessibility changes.
No failing security check may be skipped, inverted or changed to continue-on-error.

## Website publishing risks

- TD-025, P1. Fixed imported field names can drift when templates change. Freeze approved
  source files and require mapping, content diff and upgrade tests before the next layout
  change. Keep campaign, legal copy and service availability under coordinated Owner review.
  Before v0.15, project all repeated editorial variants and inactive links consistently.
- TD-026, P1. Whole-site reads, shared writer lock and full editor metadata could become
  slow. Measure concurrent publishing and large histories before real use. Add server paging
  and review multi-item campaigns and future effective prices with the Owner.
- TD-027, P0 before real uploads. Local scan gates exist. No dedicated quarantine service or rights
  documentation store. Enforce B-07/09, storage separation and restore drills first.
- TD-028, P1. Static export of a publication is deferred. Require a reproducible export,
  disabled intake and a reviewed content diff before any future client preview update.

## Field risk review · 2026-12-14

- TD-030 P0 before any real photos. Memory quarantine, type checks, WebP normalization
  and authenticated private reads reduce risk but cannot detect every malicious file.
  Engineering must harden decoder isolation and scanner operations, enforce
  per-operator quotas and test sustained outage, deletion and private restore.
  Obtain B-07 retention, consent and evidence-removal rules. TD-027 still applies to CMS.
- TD-031 P1 before field rollout. Review B-06/07, crew sharing, phone and directions,
  stale screens after revocation, report rejection and partial visit rules. Require
  owner approval of all eight checklists, real iOS/Android camera and keyboard testing,
  assistive technology and connectivity drills. Offline storage remains disabled.
- TD-032 P1 before live dispatch. Report history and bytes increase database size.
  Benchmark lock contention, queue depth, pagination beyond 250 visits and large
  galleries. Verify storage lifecycle and retry reconciliation under load. Investigate
  the pg concurrent-query deprecation observed during local fixture setup before pg 9.
  TD-018, TD-020, TD-022 and TD-023 remain open. Job envelopes have no consumer.
- TD-033 P0 before hosted use. Local backup keys and sealed demo access share the host.
  Require independently recoverable keys, isolated secret management, independent MFA
  devices, expiry drills and offsite encrypted restore. Never copy the demo profile.

The direct-completion bypass is closed in the local application. Regression tests
reject generic completion even from a manager, verify three preserved submissions,
and require a separate approval. Production assurance and all above items remain open.

## Effect override removal procedure

The official advisory identifies ReDoS in Schema.TemplateLiteral. Installed
@prisma/config 7.10.1 still specifies Effect 3.20.0. The scoped override resolves
3.22.6. At a Prisma update, inspect its dependency and lockfile, verify the selected
release is outside the affected range, then remove the override in a reviewed PR.
Require clean strict-peer installation, npm audit, Prisma validation, migration
application/rollback probe, build and full CI. Keep it if any condition fails.
[Advisory](https://github.com/advisories/GHSA-7589-6fvf-x4pw).

## Finance candidate review

- TD-027 and TD-030 remain P0. Local fail-closed ClamAV, memory quarantine, process
  separation and rescan on reads are implemented. Require OS-level native decoder
  isolation, scanner network policy, signature monitoring, safe malware fixtures,
  per-user quotas, rights evidence, retention, deletion and private restore tests.
- TD-033 remains P0. Windows DPAPI protects new local backup keys. Earlier artifacts
  remain untouched. Offsite recovery, rotation, escrow, capacity and independent MFA
  recovery require separate owner decisions. Do not lose the Windows profile.
- TD-034 P0 before any live finance. Owner and accountant must approve B-04, tax
  jurisdictions, fees, discounts, reference uniqueness, payment and correction rules,
  invoice numbering and legal retention. Require B-06 review of staff provisioning,
  least privilege, fresh MFA, independent authorization and accounting reconciliation.
  Sensitive text filtering is incomplete. No live customer documents.
- TD-035 P1. Global lock, synchronous PDF generation, full history reads and overdue
  observation on dashboard access suit synthetic loads only. Add contention tests,
  protected PDF isolation, background reconciliation, queue monitoring, signed
  archives and cross-device accessibility checks before scaling. A fresh request
  with a different payment reference requires human duplicate review. A single
  service code cannot be billed twice even when repeated work is legitimate.
- TD-032 and TD-018 remain open. The concurrent pg query warning did not reproduce
  under --trace-deprecation in the current local integration run or demo upgrade.
  Retest fixture setup under load before pg 9. Never silence the warning.

## Public website hotfix, 2026-12-16

- TD-038 P2. The owner reproduced iOS focus zoom with 12px fields. Add a real Safari device gate for keyboard, autofill, safe areas, rotation and pinch zoom before each future form release. Browser geometry checks now cover the 16px minimum and scroll restoration but cannot reproduce the native keyboard.
- TD-039 P2. Contextual estimate prompts now replace the generic introductions. Obtain approved, distinct examples of scope and access from the owner before expanding the secondary service pages. Do not invent prices or local offices.
- TD-003 follow-up. Keep the original static demonstration isolated. Test the rendered public footer and restricted projection independently of the source HTML. Roll back only Web to the last healthy reviewed commit if readiness, intake or links regress. Preserve the database, outbox, environment and Worker.
