# Website 2.0 editorial mapping

This document supplements [Website CMS](WEBSITE_CMS.md), [statewide coverage and reviewed photography](STATEWIDE.md) and the [treatment decision](TREATMENT_REVIEW.md). It covers R-03, R-10, R-11, R-18 and R-19.

## How to edit

Use the existing isolated Owner session with MFA. In the CRM open **Website CMS** and select a page or service. The Website 2.0 section displays optional text overrides and the reviewed default below each field. The original and shared fields remain available below them. Check the preview version shown by Studio. A blank override means the site uses the corresponding previously edited shared text when mapped, then the reviewed template default. Always inspect the saved preview to see the effective composition.

1. For a service introduction, open **Services → Air Duct Cleaning** and edit **V2 summary**. For its primary button, open the linked page and edit **V2 estimate**. Give each item a change summary.
2. Save, open the authenticated draft preview, check the affected pages and compare against the published version. Review each service limit, eligibility statement and claim against the approved terms. Publishing text cannot change a catalog amount, a guarantee or an entitlement.
3. Submit, review, approve, then publish locally using the existing controls. If another publication changed the site generation, refresh and recheck the draft. Publish and verify one item at a time.
4. For editorial rollback, restore a previous published revision of that item through **Revision history**. The restore creates a draft. Review, approve and publish it. A revision from before Website 2.0 has no overrides and therefore resumes inherited content. Reapprove or replace any unavailable private media before publishing.

## Mapping and scope

| Studio item | Public use | Boundaries |
|---|---|---|
| Pages / index | Hero heading, introduction, primary CTA, service heading and benefit | The original first hero heading, introduction, first CTA and first section heading carry through when edited. Gallery heading, instructions and CTA use the **V2 before-after** fields here. The legal route CTAs share this item under their route prefixes. |
| Pages / services, pricing, faq | Heading, introduction and primary CTA | Inherits edited hero, lead or first body copy and first CTA. Navigation, compact controls and layout labels remain template text. |
| Pages / about | Heading, tagline, story, approval process, annual maintenance, referral and returning-customer copy | The original story combines Text and Text 2. Approval combines Text 3 and Text 4. Maintenance combines Text 7 and Text 11. Returning customers use Text 12. Each can be overridden independently. |
| Pages / service-areas | Heading, introduction, planning paragraph and CTA | Old four-radius wording and Service Areas items stay historical. ZIP guidance, statewide coverage and the travel policy remain fixed. |
| Services / service code | Summary, description, included work, limits, conditions, comparison, follow-up and two FAQ pairs | Edited short description, description, included-work lines and first conditions/exclusions paragraph map to the corresponding slots. Service H1 uses the service name. Each linked Pages item owns its primary CTA. Sanitizing has fixed informational copy and no offer. |
| FAQ | Existing questions, answers, order and page references | Shared warranty and discount answers are protected in V2. The travel answer is fixed. Pages / faq supplies the full warranty and discount paragraphs. The approved public restriction removes the sanitizing example. |
| SEO / page slug | Title, description, social fields, approved image and indexing preference | Unchanged imported title and description use the V2 template. Edited text wins. SEO / index carries text metadata for before-after, privacy and terms. Routing controls canonical URLs and mandatory indexing exclusions. |
| Business Settings / company | Telephone, SMS destination, email, street, city, hours and short hours | Use the existing settings approval scope. Keep both hours formats consistent. |
| Projects / pair | Reviewed files, category, active flag, homepage feature, order, title and alternative text | Fixed pair identity and service association. Hosted use remains limited to the reviewed gallery export. Hiding an item does not revoke a distributed asset. |
| Pages, Services, SEO / image | Approved marketing illustrations and social images | Existing private media, approval, publication reference counts and archive rules apply. Real hosted uploads remain disabled. |

Privacy and terms bodies, business rules, service identities, ZIP data, layout-specific helper text, and restricted treatment status remain reviewed release inputs. The two version layouts have different numbers of slots. Unmapped legacy fragments remain in the original layout and revision history. Before any future hosted switch compare the approved publication with both projections, review unmatched custom text and reconcile legitimate differences through the authorized editorial workflow. Never replace the publication with the build import.

## Compatibility and controls

The database schema and role grants are unchanged. `src/cms/website2.ts` uses the build's original import only to identify unchanged template text. `src/cms/service-copy.json` contains reviewed prose and price tokens. The service list, membership, availability, pricing kinds, USD cents and derived bundle savings come from the existing publication. The renderer receives one generation or the authenticated single-item preview. No drafts enter a public response.

The CMS returns the optional field list separately from stored revisions. A save writes the supplied item only. The workflow rejects unknown keys, missing original fields and accidental omission of saved V2 overrides. Explicit restore accepts historical field sets. The server checks plain text, length and the exact allowed amount-token sequence. Price symbols and user-supplied amount tokens are rejected. The Website 2.0 switch also locks pricing, promotions, service identity, category, activation, package composition, the shared warranty and discount terms, and the restricted service. Validation runs again on publication, including previously approved drafts. Marketing-only updates skip operational service writes. Plain text validation cannot establish the business meaning of a sentence. Owner review remains required.

The existing Owner-only CMS, preview and upload API stays confined to development and test. No production CMS login, draft synchronization, seed, backfill or database migration is needed. Switching the public layout back to V1 in the same release ignores V2 fields while retaining revisions, audit, shared publications and all operational records. Keep the new dual-layout code when rolling back the presentation so the editor can still understand both field sets.

## Verification

`tests/staff/cms.mjs` covers the original layout and legacy imports, rejected HTML and price references, isolated publication, restore and rights checks. The Website 2.0 portion uses the same database after a process restart, checks every allowed editorial field against the server renderer and exercises authenticated preview, public isolation, publication and exact restoration for service text, About, gallery copy and gallery metadata. It compares the final publication with the original and leaves the revision and audit history intact. Consult the release run for actual HTTP and database results.

For ongoing risks see TD-025 through TD-028. The current design still reads the full publication and editor metadata. Measure the shared lock, response size and revision growth before expanding editorial access. Automated mapping checks do not verify a private production publication, legal compliance or the rights to new media.
