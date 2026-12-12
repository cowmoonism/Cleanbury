# Cleanbury Platform

Commercial field service platform for Cleanbury Professional Cleaning Services.
The v0.4 foundation serves the original public pages through Next.js. Forms preview
requests locally. Run Node 24, `npm ci` and `npm run dev`, then open
http://127.0.0.1:3000/. The original HTML can also be opened directly.

Run `python scripts/check_static.py`, `npm run build`, `npm run typecheck` and
`npm run test:site`. Database configuration, environment setup and acceptance
criteria are in the [foundation plan](docs/FOUNDATION.md).

## Project documents

- [Audit and evidence](docs/AUDIT.md), [testing](docs/TESTING.md)
- [Business facts and unresolved inputs](docs/BUSINESS.md), [requirements](docs/REQUIREMENTS.md)
- [Architecture proposal](docs/ARCHITECTURE.md), [proposed decisions](docs/ADR/0001-platform-foundation.md)
- [CRM and RBAC proposal](docs/CRM_SPECIFICATION.md), [Telegram proposal](docs/TELEGRAM_INTEGRATION.md)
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
