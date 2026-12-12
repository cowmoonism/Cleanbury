# Cleanbury Platform

Commercial field service platform for Cleanbury Professional Cleaning Services.
Current implementation: **v0.2 static website prototype**. v0.3.0 adds an audit,
engineering documentation and static integrity CI. The proposed platform is not implemented.

## Run the prototype

Open `index.html`, or use Python 3.14:

```sh
python -m http.server 8765 --bind 127.0.0.1
```

Visit `http://127.0.0.1:8765/index.html`. Serve only locally: this command also exposes
repository files and is not a production server. There is no build or package install.
Forms preview entered information in the browser; nothing is submitted, persisted,
notified or booked. No CRM, API, database, authentication or Telegram integration exists.

## Check changes

```sh
python scripts/check_static.py
node --check assets/main.js
git diff --check
```

Requires Git and Python; Node is used only for JavaScript syntax validation. No runtime
third-party dependencies or lockfiles exist. The Python check scans Git-tracked files:
stage intended additions before the final scan. It checks local links/fragments,
required shared markup and a limited set of secret signatures. It is not a full audit.
Four existing missing h1 headings remain visible as known findings (TD-004).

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
