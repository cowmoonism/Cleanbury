# Client preview boundary

[Cleanbury preview](https://cleanbury-preview.onrender.com/) is a separate Render
Static Site. Its reviewed branch is feature/client-preview. The [deployment
runbook](https://github.com/cowmoonism/Cleanbury/blob/feature/client-preview/docs/PREVIEW_DEPLOYMENT.md)
and [PR #4](https://github.com/cowmoonism/Cleanbury/pull/4) own the build,
limits, rollback and checks. Deployment of e5f6138 was observed after the
documentation update. Use the live event and artifact for subsequent revisions.

Only public HTML and two assets may ship. Never point the Blueprint at a staff
branch, expose Next endpoints, set staff secrets in Render or enable form submission.
No production deployment is authorized.
