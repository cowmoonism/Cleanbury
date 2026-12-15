# ADR 0006 · Local website publishing

Accepted for the development milestone on 2026-12-14. Production use requires a new review.

A small fixed site needs consistent public terms and prices. Use one published JSON projection
and append-only item revisions inside PostgreSQL. Keep normalized operational services and
effective prices. Commit both projections under the staff transaction lock. The same mechanism
serializes permission revocation and schedule changes. Stale item or global versions require
review. This deliberately trades throughput for straightforward recovery at this scale.

Use a dedicated cb_cms identity because authors need private media, changes to the operational
catalog and a separate audit trail. Grant cb_runtime only the published projection and referenced
image bytes for website reads. No editor role is delegated. Restrict every operation to a live
Owner with MFA. Price publishing is exercised in the isolated test environment only.

Keep reviewed layout templates as build inputs. Compile them with Python's standard HTML parser
and render with React on the server. The parser never accepts editor markup. Preserve the
standalone prototype as a regression fixture and the reviewed static preview as a separate
delivery target. Avoid another manually edited site. A generated layout change needs a field
mapping review before deployment to an initialized database. See [operations](../WEBSITE_CMS.md).

Rejected approaches include serving drafts through a public API, persisting editor HTML,
using uploaded filenames as filesystem paths, a second login service and automatically
synchronizing local changes to Render. A per-page read model or object storage requires
measured demand and a tested invalidation or recovery strategy.
