# Integration proposal for a separate release

This design branch ends at a draft PR. The existing Web service runs CRM 2.0 through its start command. Keep automatic Blueprint sync off. Leave Render, Web command and flags, Worker, Telegram, PostgreSQL, DNS, permissions, authentication, MFA, admin routes and production intake untouched. No migration, new paid component or live test is part of this exercise.

## 1. Confirm scope and freeze the public contract

- Resolve [owner questions](WEBSITE_V2_OWNER_QUESTIONS_RU.md) before adopting affected copy. Compare [commercial records](WEBSITE_COMMERCIAL_BASELINE.md), current public output, CMS published projection and catalog. Record any subsequent difference for owner review. Keep all 24 service URLs, separate codes and public price labels. The held informational page stays unpriced, unavailable, excluded from search and out of intake.
- Retain eligible terms verbatim, including both published warranty passages pending reconciliation. Have the owner approve copy, estimate wording and new gallery URL. Recheck existing legal and accessibility links.
- Exit when the paired public and candidate fingerprints pass, any differences are dispositioned in writing, the owner approves the design and the latest protected main is known. If main changes, repeat the comparison.

## 2. Port presentation on a new reviewed branch

Rebuild accepted components inside the existing rendering layer. Use the existing CMS publication boundary, validated content fields, approved image variants and role restrictions. Respect hidden, reordered or unpublished projects. Keep the server-side launch restrictions authoritative in lists, related links, structured data, forms and validation. Do not import the demonstration server, lock, sample code, baseline JSON, comparison UI or screenshots into the public bundle. No embedded staff URLs, third-party trackers or new remote font dependency.

Preserve HTML URLs, root canonical, heading order, existing fragment destinations, Open Graph data, provider identity and the sitemap allowlist. The demo universally denies indexing. The future release must use the existing production indexing policy and retain private exclusions. Verify category links, legacy inbound anchors, social previews and eligibility of each new URL separately. Follow [SEO strategy](WEBSITE_V2_SEO_STRATEGY.md).

## 3. Protect the working lead flow

Reuse the approved form handler and origin checks. Keep firstName, optional lastName, either phone or email, optional street before zip, requestedCode, comments, company honeypot and explicit consent. Use the original source page and bounded allowlisted attribution. The mock reads only the current URL and drops campaign context on navigation. Decide attribution and retention separately before tracking. Do not persist form contents in URLs or analytics.

The current route validates an approved HTML page against the foundation manifest. Decide whether to allow a specific reviewed gallery source and how to handle /privacy and /terms, or route those users to an actual supported form page. Never spoof a source or widen the allowlist to all paths. Keep request limits, validation, time proof, anti-spam controls, replay protection and stable idempotency on uncertain delivery. A changed body requires an explicit decision after an ambiguous response. Test the original receipt before inviting a second submission. Preserve atomic lead and outbox creation, bounded retry, redaction, authenticated links and CRM role enforcement. Do not represent a lead as an appointment.

## 4. Acceptance, release and rollback

Use disposable local infrastructure and synthetic fixtures with mock delivery. Cover normal, invalid, held, replayed and parallel submissions, failed notification, stale proof, retry and unauthorized CRM access. Verify one lead and one outbox record, service identity, ZIP, consent, source and optional surname. Run full application CI, security, manual keyboard and screen reader checks plus physical iOS and Android keyboard, autofill, real browser zoom and slow network tests. Inspect image sizing and mobile LCP. Have actual homeowners walk the [15 journeys](WEBSITE_V2_CUSTOMER_JOURNEYS.md).

Require protected PR checks, resolved conversations, a verified rollback target and explicit approval for merge and production deployment in a later task. Any production test notification needs separate authorization. Observe errors, rejected submissions, delivery backlog and existing SEO signals without customer content. If scope changes, intake fails, private data appears or availability regresses, halt promotion and use the prior reviewed Web artifact with the exact existing configuration. Preserve accepted records and outbox history. Reconcile outstanding requests with an authorized operator. No database rollback or blanket Blueprint resync.
