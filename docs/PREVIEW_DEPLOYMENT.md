# Client preview boundary

[Cleanbury preview](https://cleanbury-preview.onrender.com/) is a separate Render
Static Site. Its reviewed branch is feature/client-preview. The [deployment
runbook](https://github.com/cowmoonism/Cleanbury/blob/feature/client-preview/docs/PREVIEW_DEPLOYMENT.md)
and [PR #4](https://github.com/cowmoonism/Cleanbury/pull/4) own the build,
limits, rollback and checks. [PR #10](https://github.com/cowmoonism/Cleanbury/pull/10) deployed
20892063077559178867a0d8847464b8642d48eb in [Render Events](https://dashboard.render.com/static/srv-dcf26ft6e07s73ba7n00/deploys/dep-dcf58tjbc2fs73cp2gtg).
Verified the free static service, all 36 artifacts (30 pages, CSS, JS and four brand files),
789 links per viewport at 390, 768 and 1440, noindex, CSP, disabled submission and
14 denied routes. Recheck with tests/preview.mjs from the exact preview revision.
The application branch has a different form. Never publish that tree as the static preview.

Only explicitly allowlisted assets may ship. Never point the Blueprint at a staff
branch, expose Next endpoints, set staff secrets in Render or enable form submission.
No production deployment is authorized.

## Isolation from v0.10

Local publication updates PostgreSQL only. The existing Render static site
continues to use the reviewed preview branch. No CMS login, database or automatic
CMS publication is authorized there. See [controlled export evaluation](WEBSITE_CMS.md).
Never publish the working tree, generated layout inputs or .local evidence.
