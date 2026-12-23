# Cleanbury Platform

Start with the [current state, profiles and handoff](docs/project/AGENT_HANDOFF.md). The following development notes describe their named historical releases.

For the active commercial scope start with [release readiness](docs/RELEASE_READINESS.md), [operations](docs/RUNBOOK.md) and [recovery](docs/DISASTER_RECOVERY.md). The following internal milestones describe isolated environments. The limited production exception covers the website, request handling, Owner CRM and delivery only.

The [financial module](docs/FINANCIAL_MODULE.md) is released internally in v0.12.0. Start the [scanner](docs/SECURITY.md) before using the private media workflow. Financial delivery is disabled.

The [Technician Portal](docs/TECHNICIAN_PORTAL.md) ships internally in v0.11.0 for synthetic local use. Checklist contents remain provisional.

v0.9.0 shipped internally at 1495070 with [Scheduling and Dispatch](docs/SCHEDULING_DISPATCH.md).
v0.10.0 adds the Owner-only [Website CMS](docs/WEBSITE_CMS.md).
Python 3.11+ compiles reviewed layout inputs during build. Use the [local demo](docs/CRM_DEMO.md)
with synthetic staff, then inspect [operations](docs/RUNBOOK.md) and [test evidence](docs/TESTING.md).
One approved synthetic Telegram probe succeeded. Normal delivery remains MOCK.
See [domain preparation](docs/CUSTOM_DOMAIN.md). Further releases need separate authorization.

Commercial field service platform for Cleanbury Professional Cleaning Services.
The v0.4 foundation serves the original public pages through Next.js. Static and unconfigured builds preview requests locally. The [v0.8 demo](docs/CRM_DEMO.md)
accepts synthetic website inquiries on loopback with a separate MOCK worker.
See the [operator runbook](docs/RUNBOOK.md) before upgrading. The local demo has no production intake. Run Node 24, `npm ci`, `npm run db:generate` and `npm run dev`, then open
http://127.0.0.1:3000/. The original HTML can also be opened directly.

Run `python scripts/check_static.py`, `npm run build`, `npm run typecheck`,
`npm run test:site`, `npm run format:check`, `npm run lint` and `npm run test:browser`.
Install browser binaries with `npx --no-install playwright install chromium firefox webkit`.
The isolated authentication experiment is described in [experiments](experiments/README.md)
and [ADR-0002](docs/ADR/0002-authentication-evaluation.md). Try the [local CRM demo](docs/CRM_DEMO.md) on the development branch. The staff foundation
uses [local setup](docs/AUTHENTICATION.md) and [role checks](docs/RBAC.md).
The [Render demo](docs/PREVIEW_DEPLOYMENT.md) contains no staff functionality.
See the [database review](docs/DATABASE_FOUNDATION.md) and
[foundation plan](docs/FOUNDATION.md) for setup and acceptance criteria.

## Project documents

- [v0.5 data model](docs/DATABASE.md), [server contracts](docs/API.md) and [recovery drill](docs/DISASTER_RECOVERY.md)
- [Database decision](docs/ADR/0003-database-foundation.md). The site still needs no running DB. Run `npm run test:domain` after generation. Real database tests use a fresh CI service.

- [Audit and evidence](docs/AUDIT.md), [testing](docs/TESTING.md)
- [Business facts and unresolved inputs](docs/BUSINESS.md), [requirements](docs/REQUIREMENTS.md)
- [Architecture proposal](docs/ARCHITECTURE.md), [proposed decisions](docs/ADR/0001-platform-foundation.md)
- [CRM and RBAC proposal](docs/CRM_SPECIFICATION.md), [Telegram test and recovery](docs/TELEGRAM_INTEGRATION.md)
- [Security](docs/SECURITY.md), [threat model](docs/THREAT_MODEL.md), [technical debt](docs/TECH_DEBT.md)
- [Roadmap](docs/ROADMAP.md), [actionable tasks](docs/TASKS.md)
- [Repository setup](docs/REPOSITORY.md), [contribution workflow](CONTRIBUTING.md)

The supplied master instructions, two-page website brief and existing website are the
project inputs. The brief was read and visually reviewed; unresolved pre-publication
decisions are recorded in BUSINESS.md. The original 33 files are preserved at `v0.2.0` and
listed with SHA-256 digests in `docs/baseline-manifest.json`.

Repository: [cowmoonism/Cleanbury](https://github.com/cowmoonism/Cleanbury).
No project license is granted by this repository; rights and asset provenance need owner confirmation.
Architecture approval and production approval are separate gates.
