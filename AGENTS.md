# Cleanbury development rules

Communicate with the project owner in Russian. Write source, comments, documentation,
commits and customer interfaces in English. This is a commercial project.

## Current scope and sources

- Internal v0.12.0 released. For the owner-directed release/production-launch
  branch only, see docs/PRODUCTION_LAUNCH.md and docs/TREATMENT_REVIEW.md.
  The limited hosted exception to the local-only rules requires all release gates.
  Provision only the approved limited plan. Never connect preview or demo data to live services.
  Preserve the approved catalog. Keep restricted offers out of the launch projection.

- The original static website is preserved at `v0.2.0`; see `docs/baseline-manifest.json`.
- v0.12.0 is released internally with MOCK delivery by default. Read docs/FINANCIAL_MODULE.md before changing financial records. Keep payments synthetic, price snapshots immutable and financial delivery disabled. Read docs/WEBSITE_CMS.md
  before publishing changes. Preserve the Owner gate, separate CMS role, private
  media and published projection. Never synchronize a draft to Render. Read docs/SCHEDULING_DISPATCH.md
  before dispatch changes. Preserve the transaction lock, version checks, role and
  object scope, Eastern clock rules and separate assignment history. Follow docs/DATABASE.md for the service boundaries.
  Keep staff and CRM access in development/test only, with synthetic mail,
  scoped database roles and all ADR-0002 gates. Read docs/AUTHENTICATION.md and
  docs/RBAC.md before modifying authentication. Require PR, CI and resolved conversations on main.
  Independent approval is optional during solo development.
- Read `docs/BUSINESS.md`, `docs/REQUIREMENTS.md`, `docs/TECH_DEBT.md` and
  `docs/TASKS.md` before changes. The two-page website brief was reviewed on 2026-12-11;
  see BUSINESS.md for its digest and approved scope. Do not publish the internal PDF.
- Preserve the v0.2 visual direction and approved prices. Existing warranty/discount
  copy matches the brief at the business-policy level but still requires pre-launch legal review.

## Authorization and workflow

Routine local edits, justified dependencies, branches, commits, development pushes
and PRs are authorized. Use `main` plus short-lived `feature/*` or `fix/*` branches,
Conventional Commits and CI-checked PRs. Never force push, rewrite history, bypass
protection, overwrite remote work, or delete unrelated files. Inspect remote state
before a push. Do not declare push/CI success without verification.

Owner approval is required for major architectural rewrites, production deployment,
destructive database operations, publication of private information, changing repository
visibility to public, paid infrastructure or subscriptions, price/legal/warranty/payroll
changes, production test notifications and unrelated external systems.

## Engineering requirements

- Prefer a modular monolith; verify maintained versions, licenses and security advisories
  from official sources before adding dependencies. Pin versions and commit lockfiles.
- Server-side validation and authorization are mandatory. Invitation-only staff accounts;
  MFA for privileged roles; deny by default and test object ownership boundaries.
- Accepted leads and outbox events must commit atomically before returning success.
  Telegram failure must never lose a lead. Use bounded retries, redacted logs and an
  authenticated CRM link. No customer addresses/contact details in Telegram by default.
- Secrets stay on servers and outside Git/client bundles. Never request passwords or
  tokens in chat. Authenticate using Git Credential Manager or supported CLI login.
- No production customer data in development. Private uploads require authorization,
  content/size checks, quarantine, scanning and short-lived access links.
- Use integer minor units or decimal for money with explicit currency and historical
  line-item snapshots. Store UTC instants; business scheduling uses America/New_York
  with explicit DST handling. Do not invent taxes, discounts or compensation formulas.
- Never fabricate reviews, credentials, offices, performance metrics or completed work.
- Preserve independent entity lifecycles and audited business transitions.
- Accessibility targets WCAG 2.2 AA, verified with automated and manual checks.
- Document decisions, migration/rollback plans and technical debt with impact and owner
  decisions. Do not create empty checklist documentation or suppress failing checks.

## Verification and reporting

For the static prototype run `python scripts/check_static.py`,
`node --check assets/main.js` and `git diff --check`. The Python check scans tracked
files, so stage intended changes before the final secret check. It is not a full
HTML validator, security scanner, accessibility certification or browser test suite.
The four heading defects are fixed; the checker now rejects every missing h1.
Auth experiments stay outside src. Failing security gates block release.
Check release metadata with node scripts/release.mjs and the proposed tag.
Production is a separate scoped release. Never deploy unreviewed branches.
For platform milestones add type/lint/build, integration, authorization and E2E gates.

Update CHANGELOG, ROADMAP, TASKS and TECH_DEBT when relevant. Report milestones in
Russian with actual scope, decisions, changed files, executed tests, security/debt,
branch, commit, verified push and CI, limitations and owner decisions. Mark unavailable
checks NOT VERIFIED. Never call the prototype production-ready.
