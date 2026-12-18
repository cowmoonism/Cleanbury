# Website 2.0 integration candidate

The approved design is [Revision 2, #33](https://github.com/cowmoonism/Cleanbury/pull/33) at `7374d6fd7044503a1edfc16eb259ea5844012d3e`. [Draft #34](https://github.com/cowmoonism/Cleanbury/pull/34) starts from `47ab8a15282de4d1209beee523367aac7a96c4b5`. At inspection that was both main and the hosted Web revision. The separate Worker ran `4695aba9428f1a26d38e5569fc3d7249c1a0d06c`. Preserve the service-level CRM 2.0 start command, manual deployment, independent Preview and disabled automatic Blueprint sync. This record authorizes no hosted action.

## What changed

- The Next.js public handler renders 33 routes from one publication. `WEBSITE_V2=enabled` selects the new layout at runtime. Absent or other values select V1. The legal routes share reviewed bodies with V1. The local beforeFiles rule avoids a second network request and normalizes the two legacy HTML aliases. A client cannot select V2 with a header.
- [Editorial mapping](WEBSITE2_CMS.md) explains defaults, stored overrides, protected fields and restore. The historical layout is retained for rollback. Public V2 loads its own form and gallery. No browser-side prototype catalog, demo handler, ad tracking or new third-party package is required.
- [Intake](API.md#website-20-estimate-requests) preserves request proof, idempotency, consent, immutable submission, transactional outbox and authenticated CRM links. [Database changes](DATABASE.md#website-20-source-attribution) add first and CTA routes. Existing records retain their original form page. Unknown historical origins stay unknown. Only allowlisted campaign labels survive. The short-lived tab context may be unavailable when browser storage is disabled.
- The eight browser journeys include Google to duct cleaning, home to package pricing, two gallery filters, ZIP lookup, both legal pages and direct chimney entry. The same mobile package lead feeds the Owner workflow in `tests/staff/operations.mjs`. Calendar advancement is synthetic. There is no real delivery, dispatch or payment.

## Commercial and design review

The normalized Revision 2 fingerprints matched the catalog reference, legal source, gallery and ZIP data. The local publication matched 23 names and rate labels including duct $220, dryer $99 and chimney $119 starting prices, $279 Fresh Home with $40 savings and deodorizing from $99 for the entire system. CT 288, MA 539 and RI 80 ZIP entries remain covered without travel fees. Other is an inquiry only. Air Duct Sanitizing reads “Currently unavailable” in place of the reference status “Temporarily unavailable”. It has no selectable service, offer schema or index entry. No permission or treatment was inferred.

Keep the CMS order on Services and Pricing, including chimney and HVAC card positions. Privacy and Terms discard the demonstration notice. At 390 px the home page retains its 7,453 px height and three starting prices in the first view. Compact spacing at 320 × 568 leaves 26, 26 and 10 px between the first estimate action and contact controls in Chromium, Firefox and WebKit. Named landmarks and an explicit skip-link focus stop address the keyboard review.

Engineering and independent Codex reviews covered frontend, backend, PostgreSQL, security, CMS, mobile QA, SEO, commercial integrity, homeowner usability and conversion. Several perspectives were covered by the same reviewer. Findings included the untouched gallery selection reset, obscured short-screen action, skip focus, held-service whitespace, preview interaction, gallery counts, breadcrumbs, direct internal aliases and the legal-page host rewrite. Tests cover the corrected paths. This is an internal review.

## Local evidence and limits

Use the pinned toolchain and `.github/workflows/static-checks.yml` on a disposable PostgreSQL instance. Never point the test suite at a retained or hosted database. The workflow provisions synthetic identities and scoped roles, restores the previous ledger, applies migration 20, exercises the browser journeys with MOCK and runs CRM closeout. On a separate initialized loopback V2 stand, run `node tests/website-form.mjs` with `WEB_TEST_URL` set to the local origin. That suite intercepts the API to exercise proof renewal, connection loss, retry, phone editing, ZIP and invalid form states.

The local comparison covers 33 pages at 14 widths on three engines (1,386 checks). All 70 Chromium axe scans returned zero violations. The incomplete error contrast check measured 7.25:1 separately. A private interactive report records per-route differences. Screenshots precede the final skip-link tabindex change. The final keyboard check uses the updated markup. The non-public stand keeps noindex. The isolated index-enabled projection checks 33 distinct titles and descriptions, 30 eligible routes, canonical, Open Graph, business, service and breadcrumb data. Privacy, Terms and the held page stay excluded.

A 92-second local sample combined three visitors, an authenticated Owner, a polling MOCK Worker and PostgreSQL. Web and Worker had 0.5 CPU and 512 MiB each. PostgreSQL had 0.1 CPU and 256 MiB. All 557 responses succeeded. HTML p95/p99 was 10/112 ms, images 6/182 ms, form configuration 56/282 ms, CRM 46/599 ms and CMS 199/199 ms. Only eight CMS reads were sampled. The run included read traffic, with intake writes verified separately. Eight application connections peaked concurrently. One-second sampling saw no active query older than 500 ms. Database CPU averaged 8.6% of quota and peaked at 25.7%. Peak working sets were 387.1 MiB Web, 43.9 Worker and 56.3 database. Web total charged memory including cache reached 512 MiB. No OOM kill or restart was observed. The local driver shared the Web container. Sustained throughput remains unverified.

Lighthouse 13.8.0 ran three times per device profile on Home, Pricing and Air Duct Cleaning. Across 18 local runs performance ranged from 97 to 100, accessibility and best practices scored 100, CLS was zero and the slowest mobile LCP was 2.420 seconds. The non-public SEO score was 69 with indexing intentionally blocked. These are laboratory readings.

## Future release sequence

1. Require separate authorization, passing checks on the exact reviewed commit, resolved conversations and a protected merge. Reconcile main, deployed SHA, production start command, active flags, queue, approved publication, legal text and schema ledger. Stop on drift. Verify native-device intake before scheduling the change.
2. Obtain a fresh independent encrypted backup, verify an isolated restore and capture aggregate baselines for submissions, outbox, orders, revisions, grants and service availability. Freeze editorial writes during comparison. Keep the public form available. Preserve the existing $21.50 monthly resource plan. Any additional paid process needs explicit approval.
3. In a separately authorized private migration process verify 19 applied entries and scoped roles. Follow [the database sequence](DATABASE.md#website-20-source-attribution) through 20, validation and the narrow grants. Stop on lock timeout, failed validation, permission drift or lost writes. Never run the test initializer or grant development access. Keep migration credentials away from both runtime services.
4. Deploy reviewed Web with Website V2 off. Check existing forms, legal routes, staff protection, Owner MFA, CRM day, readiness and Worker queue. Keep the current Worker, CMS restrictions, DNS, indexing controls and CRM settings. Verify the actual publication under both layouts in a protected rehearsal. Review unpublished overrides separately.
5. Enable only `WEBSITE_V2=enabled` for Web during the approved window. Check HTTPS, apex redirects, all routes, headers, sitemap, links, gallery, form challenge, held offer and contacts. A real synthetic submission with Telegram requires separate approval. Reconcile one reference, consent, route fields and one event through protected CRM. Monitor errors, memory, database CPU, connections and delivery lag immediately, at one hour, four hours and the next day.

## Rollback and priority

On failed acceptance, intake loss, duplication, inaccessible CRM, changed commercial terms or indexing leakage, disable only `WEBSITE_V2` on the same reviewed build and restart Web. Check the V1 quote form and CRM 2.0, compare ledger and inventory allowing for new writes, verify pending delivery and monitor until stable. Never reverse the additive migration, reseed, replay a lead blindly, restore over live writes or revert CRM flags. The local V2 → V1 → V2 drill produced matching checksums over 19 tables plus role state and column grants. A schema issue requires forward repair under a separate decision.

| Priority | Remaining action |
|---|---|
| P0 | No known local data-loss or authorization defect. Stop for any failing integrity gate. |
| P1 | No hosted switch without an approved window, verified fresh recovery, publication reconciliation, exact-SHA checks and device acceptance. |
| P2 | Extend the short load sample, observe Web memory headroom, repeat field accessibility checks and verify the eventual live notification with authorization. |
| P3 | Maintain the finite campaign dictionary, record editorial slot differences and retire V1 only after a separately approved rollback period. |
