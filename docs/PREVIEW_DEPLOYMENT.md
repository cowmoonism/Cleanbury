# Static client preview

Verified 2026-12-12 in anonymous Chromium over HTTPS on Render Static Sites.
[cleanbury-preview](https://cleanbury-preview.onrender.com/) served the deployment
from 387c197b9189348543fc0cd643474eafa5cae50a. The GitHub repository was already
public. The Blueprint uses its public URL. Limit any GitHub App connection to
cowmoonism/Cleanbury. Treat the artifact and repository as publicly readable.

## Source and limits

Use only feature/client-preview. Public inputs match v0.5.0 (fff257d).
Do not point at
main or authentication development. Build with `node scripts/preview.mjs`.
Publish only `./dist`. No secrets, custom domains, database, functions, API,
tracking or paid instance. Use the reviewed render.yaml via a Blueprint on
this branch. Disable PR previews and require successful checks before automatic
deployment. Keep branch write access limited to reviewed preview updates.
The Blueprint requests checksPass. Automatic updates from a public URL remain
unverified until a subsequent successful CI run produces a matching Render event.
If missing, connect the scoped GitHub App and check service and Blueprint settings.
Until confirmed, manually select only a reviewed green SHA in the service dashboard.

[Static sites](https://render.com/docs/static-sites) include a managed HTTPS
onrender.com address. [Hobby](https://render.com/pricing) has a $0 base fee,
5 GB outbound traffic and 500 standard pipeline minutes per workspace per month
on the verified plan. The dashboard showed $0.00 and no payment method. Check usage and
overage behavior before updates. Require a zero-cost configuration. No paid
overages are authorized. Render describes Hobby for individuals and prototypes.
Its [terms](https://render.com/terms) and [acceptable use](https://render.com/aup)
apply. This is an unpaid prototype, no hosting resale or live operations.
Specific commercial eligibility for the customer workspace needs confirmation
if unclear. No claim of contractual approval or guaranteed free hosting.

## Security and evidence

Export from the SHA-256 allowlist, exactly 30 HTML documents and two assets.
Reject stale output, unknown entries and symlinks. Add a visible preview banner,
noindex in markup and headers, no-referrer, nosniff, framing and sensor restrictions,
same-origin scripts, no connections or form actions. Inline styles support existing
approved markup. Change tel and mailto actions into demonstrations. A notice warns
against real details. Native dialog submission cannot send an inquiry, JavaScript
previews it locally and clears fields on close. The provider may log access.
Noindex is not access control. Never include private content.

Run `node tests/preview.mjs` after the build. Without PREVIEW_URL the test serves
the artifact on loopback using configured headers. Local evidence covers both
1440 and 390 widths, 778 anchor references per viewport, prices, resource and
console checks, menu, FAQ, form, no submission requests and nine excluded paths.
The same checks passed on the hosted origin, including all four prices.
Screenshots stay under ignored .local/evidence. After linking, confirm HTTPS and
the deployed SHA, set PREVIEW_URL to the actual origin without a trailing slash
and rerun the browser checks anonymously. Share only after remote verification.

## Updates and rollback

Review approved public-source, hash and output changes together before promoting
them to this branch. Verify CI, the live headers, links, screenshots and service
event SHA for each release. If checks fail, suspend sharing and automatic deployment,
roll back to the last verified Render deploy, then revert the faulty change in a
new commit and repeat verification. No force push. Remove temporary export
transforms when the React migration provides a reviewed static preview target.
The preview never serves an administrative interface.
