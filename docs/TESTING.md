# Verification record and strategy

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
