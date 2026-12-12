# Technical debt register

Identified 2026-12-11 unless stated otherwise. P0 blocks release; P1 must be resolved
before production unless explicitly reviewed/accepted where appropriate; P2 scheduled;
P3 monitored. Records describe the baseline or planned engineering gaps, not silently
accepted production behavior. No original site defect was fixed in v0.3.0.

| ID / title | Description and root cause | Components | Business / security impact | Severity | Remediation / target | Status |
|---|---|---|---|---|---|---|
| TD-001 Preview-only leads | Static submit handler prevents transmission, no backend/outbox | All forms, main.js | Cannot accept/persist inquiries; no server abuse controls | P0 for lead launch | R-04/05/06: transactional intake + outbox, failure/race tests, 0.8 | Open |
| TD-002 Repeated pricing | Prices copied into many pages; no catalog authority | index/pricing/services/detail HTML | Inconsistent quotes; historical price risk in future CRM | P1 | Effective catalog and immutable accepted lines, 0.10/0.12; preserve approved values now | Open |
| TD-003 Repeated/minified markup | Headers/footer/SVG/dialog/options duplicated; compressed source | 30 HTML files, CSS, JS | Costly edits and DOM contract failures; unsafe future fixes easier | P2 | Shared typed layouts/components after architecture approval, 0.4 | Open |
| TD-004 Missing h1 | Four extracted content pages retain h2 hierarchy | about/faq/pricing/service-areas | Navigation/SEO/accessibility deficit; no direct data exposure | P2 | Add meaningful h1 during approved migration, fail new regressions, 0.4 | Open, reported by CI |
| TD-005 Incomplete accessibility evidence | Dialog unnamed; no skip link; textarea focus rule absent; no full audit | Shared dialog/layout/CSS | Assistive/keyboard usability risk | P1 before public launch | Name dialog, skip navigation, verify focus/contrast/zoom/targets manually and automatically, 0.4/0.15 | Open |
| TD-006 SEO foundation missing | No domain/canonical/OG/sitemap/structured data/location pages | Public pages | Reduced discovery, wrong future indexing; private routes need protection | P2 | Owner domain/content decisions and substantive pages, safe metadata/redirects, 0.15 | Open |
| TD-007 Publication decisions | Free-estimate scope, final legal/product-label/credentials evidence missing | Business copy/legal/gallery | Misleading offer or unverified claims; privacy/contract risk | P1 | Resolve B-01/03/07/09 before affected copy/lead production launch, 0.15/0.16 | Open; brief received and price/policy comparison completed |
| TD-008 Missing runtime quality/security gates | No supplied E2E/auth/backend/build tests; no deployment config | Future app/CI/infrastructure | Regressions/security failures cannot be excluded | P1 | Incremental tests and operational/security verification at each implementation milestone | Partially mitigated: static CI added |
| TD-009 Shared script DOM assumptions | Unconditional node lookups/event binding | main.js and page templates | A missing shared element breaks all interactions on that page | P2 | Current DOM-contract CI; replace with scoped components at 0.4 | Partially mitigated |
| TD-010 Backup/restore not designed in code | No database/deployment exists yet | Future data/infrastructure | Future loss of leads/financial history | P1 before data launch | Approve RPO/RTO; separate encrypted backups and measured restore rehearsal, 0.5/0.16 | Open planning prerequisite |
| TD-011 Content/asset rights unrecorded | No project license or provenance manifest supplied | Source/design/media | Cannot assume redistribution or testimonial/photo rights | P2 | Owner confirms source/media rights before public production assets, 0.15 | Open |

Debt introduced by this milestone: no new runtime dependencies or application shortcuts.
The small Python checker is intentionally limited (not full HTML validation, provider-
complete secret scanning or WCAG tooling); retain native GitHub scanning and add proper
language/tool security gates in 0.4. Known heading findings are explicit with an exact
four-page allowlist so new heading defects fail instead of being silently grandfathered.
