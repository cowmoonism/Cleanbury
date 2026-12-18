# Website CMS · v0.10 development

### Statewide website update · 2026-12-16

Projects uses reviewed fixed media pairs with versioned local publication. See [Owner guide](STATEWIDE.md#owner-guide-for-reviewed-static-pairs). The protected Web release uses reviewed exported metadata. Old local area revisions remain historical only. See [coverage, SEO and rollback](STATEWIDE.md).


Use [ADR 0006](ADR/0006-website.md) with [business decisions](BUSINESS.md),
[coverage](CONTENT_COVERAGE.md) and [the staff runbook](CRM_DEMO.md).
The site runs in the same Next.js application. Local demonstration only.

## Data and ownership

```mermaid
erDiagram
  User ||--o{ Session : verifies
  User ||..o{ SiteRevision : authors
  SiteRevision ||..o{ SiteAudit : records
  SiteRevision }o..|| PublishedSite : projects
  SiteRevision }o..o{ SiteMedia : references
  PublishedSite ||..o{ PublishedImage : exposes
  SiteMedia ||..o| PublishedImage : supplies
  Service ||--o{ ServicePrice : versions
  ServicePrice ||--o{ JobLine : preserves
  Service }o..|| PublishedSite : projects
```

Dotted relations are logical application references. Identity is resolved from the
same live MFA session as the CRM. Only Owner has read, edit, review, approval,
publication, rollback, media, pricing, promotions and settings permissions.
Administrator, Manager, Dispatcher, Technician and Accountant have no CMS access.
Existing CRM catalog visibility grants no CMS rights. Independent review remains optional.
Owner approval here does not establish legal clearance for launch.

The build compiles reviewed root templates to private generated/site files. A manifest
allowlist selects 30 layouts. The import adds 30 page records, 30 SEO records, 24 service
records including one bundle, five FAQ, four reference areas, one policy and one company.
Twelve price records come from the operational catalog. The generic Other service selector
has no landing page. Unknown amounts remain empty. The thirteen inquiry-only offers have
no operational price. The business settings record owns public contact links and text.
A marketing name can differ from the catalog name on initial import, notably sanitizing.

## Local operation and acceptance

1. Use Node 24 and Python 3.11 or later. Follow the encrypted backup and restore steps
   in [the runbook](RUNBOOK.md) before any existing database upgrade. Run
   `npm run build` followed by `node scripts/demo.mjs upgrade` on the existing
   loopback container. This provisions a separate random local CMS login, applies
   migrations and grants, seeds missing offers and initializes only an empty website.
   A second execution leaves all revisions intact. Never reinitialize the Owner.
2. Start `node scripts/demo.mjs start` and separately `node scripts/demo.mjs worker success`.
   No Telegram flag. Visit [CRM](http://127.0.0.1:17849/admin/crm) with the existing
   Owner password and authenticator. Choose [Website CMS](http://127.0.0.1:17849/admin/crm/website).
3. Open [About](http://127.0.0.1:17849/admin/crm/website?tab=Pages&item=Pages%2Fabout).
   Change Hero heading to “Local editorial demonstration”. Supply a change summary
   and save. Compare Preview saved draft against [published About](http://127.0.0.1:17849/about.html).
   Authenticated preview uses the same layout and only the selected revision. It has
   no lead form or main script. The URL contains a revision selector, no credential.
4. Submit for review, inspect the difference, approve content and publish locally.
   Refresh the public page. Open Revision history, find the previous Published item
   and select Restore as draft. Submit, approve and publish that revision. Confirm
   the old heading and a new Restored history entry. Review audit outcomes below it.
5. Open Pricing and Bundles. Check the USD amounts, package inclusions and savings.
   For an isolated demonstration, edit the cents input to 22123 and inspect the
   unsaved draft amount. Discard the edit when leaving. The automated test alone
   publishes this synthetic value in cleanbury_domain_test, verifies the site and
   CRM and explicitly restores it. Never change real prices for a demonstration.
6. Under Media Library use an approved synthetic PNG, JPEG or WebP. Add alt text
   and category. Upload privately. Approve rights only after reviewing consent.
   Select the image and supply page-specific alternative text on a draft.
   Remove all published references before archival. Archived media cannot be
   served or republished. A prior revision with unavailable images needs editing.
7. Open FAQ and check question, answer, category, display order and comma-separated
   page slugs without extensions. Use FAQ numbers for additional page references.
   Use service codes for related services. In SEO inspect the fixed canonical path,
   description, social preview and indexing eligibility. Check [sitemap](http://127.0.0.1:17849/sitemap.xml).
   Development and Render stay noindex even when an item is eligible.

## Transactions and security

Each save appends a Draft with author, time, change summary and next version. Review,
Approved, Rejected, Published and Restored are also new records. An approved draft
cannot be edited in place. Every save restarts review. Compare both the latest item
version and the site generation. A conflicting publication returns 409. Reload, check
the new values, save again and repeat approval. Only the current draft can be previewed.
Restoration copies one previously published item into a new draft. Pricing, promotions
and business settings have distinct confirmation scopes. No full-site rewind.

The publication transaction validates the field set, links, media rights, references
and price rules. A service rename or activation change updates Service atomically.
A price change appends a USD ServicePrice effective at publication and updates the
public snapshot. Old JobLine rows keep their original service and price references.
Cents are integers. Combined and saved amounts use BigInt. Reviewed dollar references
are compiled to tokens and cannot be added as free text through the editor.
Quote types, bundle membership and discount restrictions are fixed for this release.
Effective promotion dates use Eastern calendar dates. They control the promotion
banner. Legal terms and independent FAQ copy still require coordinated owner review.
No estimates, invoices, payroll formulas or future price activation are implemented.

Marketing media is isolated from operational files. Random UUIDs identify private
database objects. The handler checks roles, origin, type, safe filename, signature,
single frame, dimensions up to 4096, 12 million pixels and 4 MiB input/output.
Sharp decodes and re-encodes WebP without carrying original metadata. Only referenced
images enter PublishedImage. An S3 adapter would replace byte reads and writes with
private immutable keys, a quarantine bucket and an atomically switched allowlist.
Require malware scanning, resource isolation, retention review, rights evidence,
backups and revocable access before real uploads. A rights button records a decision,
not documentary proof. Never upload customer records.

## Rendering and failure policy

Configured local pages use one read of PublishedSite, an allowlisted layout and
React static markup. Shared code renders FAQ, areas, promotions, contacts, catalog
cards, pricing tokens, service selectors and metadata. Legacy navigation, layout
and scripts remain reviewed build inputs. No additional public hydration bundle.
The server returns private no-store and skips shared caching. A failed read returns
503. Unconfigured static regression mode reads the original reviewed files. No live
DB fallback occurs. Private preview rechecks the cookie against the configured
loopback origin. Do not expose the app through a public proxy.

Render remains on its separate reviewed commit. A future export must freeze an
approved generation, render all allowed pages, copy referenced public images only,
disable intake and private routes, force noindex and compare links, prices and
screenshots before a separately approved Git update. This exporter is deferred.
Local actions do not publish to Render.

## Evidence and limits

See [testing](TESTING.md) and [debt](TECH_DEBT.md). Fixed templates limit editorial
scope. A new page type or commercial rule requires reviewed import and renderer changes.
The history API pages results. The editor currently loads the complete current site
and media metadata. Benchmark and paginate larger datasets before rollout.

## Owner commercial workflow · unreleased

The 12 operational quote revisions with no default amount are excluded from public Pricing keys. Order-level amounts never feed the CMS.
