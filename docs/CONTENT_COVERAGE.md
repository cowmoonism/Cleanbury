# Client content coverage

Reviewed on 2026-12-12 against v0.5.0 (fff257d), both pages of the internal
website brief (digest in BUSINESS.md) and the owner's extended client content
instructions. All 30 public pages are listed below, grouped by identical scope.
The baseline includes 24 service and package pages. The protected source PDF
and customer data are outside this repository.

| Pages (HTML stems) | Finding before revision | Disposition and remaining evidence |
|---|---|---|
| index | Existing core prices, savings and warranty. Missing treatment and maintenance paths | Keep $220 / $99 / $119 and $279 above the added content. Link directly to treatment and maintenance. Clarify approval, visual check and discounts |
| pricing | Existing amounts and exclusions. Incomplete discount examples | Show both eligible extras, one discount and full exclusions. Keep quotes and parts separate |
| faq | Existing warranty and restrictions. Incomplete examples, shortened exclusions in summary | Align both discount explanations. Preserve warranty exclusions, remedies and rights verbatim. Anchor terms |
| about | Partial customer commitment. Maintenance and loyalty missing | Add technician conduct, property care, estimates, photos, approval, workmanship, warranty link, three maintenance links and exact referral message |
| services | Incomplete service summaries | Clarify optional treatment, whole-system scope and camera vs formal inspection |
| service-areas | Existing four reference hubs | Keep availability conditional. Confirm towns, travel and state authorizations under B-03/B-11 |
| air-duct-cleaning | Existing $220, one system, 1,000 sq. ft., all vents, accessible ducts, visual-only HVAC scope and exclusions | Add service commitment and warranty link |
| residential-air-duct-cleaning, commercial-air-duct-cleaning, air-duct-repair | Existing residential cross-reference and separate quotes | Retain. Commercial scope and repair terms need estimates |
| air-duct-sanitizing | Repeated placeholder. Catalog name could suggest a broader efficacy claim than the label supports | Keep $119 and catalog name for review. Describe permitted uses separately, suitability and approval. No whole-duct sanitization claim. B-11 blocks commercial publication |
| air-duct-deodorizing | $99 whole-system scope existed but was repeated | Explain post-cleaning odor concerns and distinguish the other service without specifying a chemical or outcome |
| dryer-vent-cleaning | Existing $99, hood, airflow, access, photos and separately evaluated roof work | Add service commitment and warranty link |
| dryer-vent-deep-cleaning, dryer-vent-bird-guard-installation, dryer-vent-installation, dryer-vent-repair | Condition-based, $79 plus parts, two individual quotes respectively | Retain pricing methods. No additional scope approved |
| chimney-cleaning | Existing $119 single wood-burning unit and flue, sweeping and visual checks. Formal inspection limit missing | Explicit Level 2 disclaimer. Identify separate camera scope, extra units and labor, approval and warranty |
| chimney-camera-inspection, chimney-inspection | $99 camera and separate inspection quote existed. Generic copy omitted the distinction | Explain limitations of camera alone and broader accessible-area scope. No credentials or Level 2 provision asserted |
| chimney-cap-replacement, chimney-waterproofing, chimney-repair, fireplace-cleaning | $149 plus parts, custom quote and two request-based quotes | Retain. Confirm job-specific scope before charging |
| hvac-cleaning, hvac-filter-replacement, blower-motor-cleaning, evaporator-coil-cleaning, uv-light-installation | Filter plus labor and other quoted work | Retain. No inclusion in standard duct cleaning inferred |
| fresh-home-bundle | Existing $279, $319 regular total, $40 savings, limits, extras and no stacking | Keep unchanged. Empty related-services section remains recorded in TD-006 |

No incorrect dollar amount found. Dollar strings in page order, form markup,
navigation header, footer, scripts and warranty exclusions were checked against
v0.5.0. No approved review, customer photo or product image rights were supplied.
No testimonials, membership, rewards schedule or operational messaging added.

## Evidence and publication limits

- [EPA live product record](https://ordspub.epa.gov/ords/pesticides/cswu/ppls/9804-3)
  returned ENVIROCON, active, Kemin Industries, Inc., EPA 9804-3. Its latest
  [accepted label file, July 7, 2014](https://www3.epa.gov/pesticides/chem_search/ppls/009804-00003-20140707.pdf)
  contains a correction and the full directions. The historical file names Bio-Cide.
  [Kemin Bio Solutions](https://www.kemin.com/na/en-us/markets/biosolutions/products/envirocon)
  describes development, odor control and absence of fragrance masking.
  Attribute development precisely. No endorsement or unconditional safety claims.
- The label distinguishes deodorization in ducts from microbial control on
  specified pre-cleaned AC components. The copy does not promise microbial
  control throughout ducts, sterilization, mold removal, disease prevention or
  health outcomes. Follow [EPA HVAC guidance](https://www.epa.gov/pesticide-labels/use-disinfectants-and-sanitizers-heating-ventilation-air-conditioning-and).
  Reconcile the actual container and current registration with proposed use before release.
- [Connecticut business registration](https://portal.ct.gov/DEEP/Pesticides/Business-Registration/Pesticide-Business-Registration)
  and [applicator certification](https://portal.ct.gov/DEEP/Pesticides/Pesticide-Certification-General/Pesticide-CertificationLicensing),
  [Massachusetts licensing](https://www.mass.gov/guides/applying-for-pesticide-exams-licenses-and-renewals)
  and [333 CMR 13.08](https://www.mass.gov/doc/333-cmr-13-standards-of-application/download),
  [Rhode Island rules](https://rules.sos.ri.gov/regulations/part/250-40-15-2).
  Section-specific exceptions for antimicrobial uses do not establish blanket
  permission. Verify state product status, business and applicator credentials
  or documented exemptions, advertising, notification, recordkeeping and insurance
  with each authority. Cleanbury-specific evidence remains outstanding.
- [CSIA inspection levels](https://www.csia.org/latest-news/levels-of-inspection)
  support distinguishing a camera view from the broader Level 2 scope.
  Confirm qualifications independently before making any formal inspection offer.

## Delivery controls

Review the content PR independently of authentication. Promote only an approved,
green revision to feature/client-preview. Keep its static allowlist, noindex and
no-submit transformations intact. Rerun tests/preview.mjs on the actual HTTPS
origin and compare served HTML with the reviewed artifact. Revert the content
change in a new commit or restore the preceding verified Render deployment on
failure. Never promote the application or staff routes through this workflow.

## Responsive review

The earlier preview overflowed at 320px in service areas and on tablets in
the navigation bar. Stack city cards through 360px and use the existing menu
through 870px. Keep the original desktop and mobile pricing layouts. Exercise
320px, 768px and 800px in Playwright, including link and menu activation.

## CMS migration matrix

Every row retained its original URL, title, meta description, approved branding and request dialog. The initial body comparison excludes SVG definitions, the dialog and scripts. Service codes also identify catalog references. Prices in related cards resolve independently. The last column records Windows Chromium evidence.

| Public URL | Service or scope | Price tokens in layout | Initial text |
|---|---|---|---|
| /about.html | General | None | PASS |
| /air-duct-cleaning.html | duct | duct, sanitize, deodorize | PASS |
| /air-duct-deodorizing.html | deodorize | deodorize, duct, sanitize | PASS |
| /air-duct-repair.html | duct-repair | duct, sanitize, deodorize | PASS |
| /air-duct-sanitizing.html | sanitize | sanitize, duct, deodorize | PASS |
| /blower-motor-cleaning.html | blower | None | PASS |
| /chimney-camera-inspection.html | camera | camera, chimney, cap | PASS |
| /chimney-cap-replacement.html | cap | cap, chimney, camera | PASS |
| /chimney-cleaning.html | chimney | chimney, camera, cap | PASS |
| /chimney-inspection.html | inspection | chimney, camera, cap | PASS |
| /chimney-repair.html | chimney-repair | chimney, camera, cap | PASS |
| /chimney-waterproofing.html | waterproof | chimney, camera, cap | PASS |
| /commercial-air-duct-cleaning.html | commercial-duct | duct, sanitize, deodorize | PASS |
| /dryer-vent-bird-guard-installation.html | bird-guard | bird-guard, dryer | PASS |
| /dryer-vent-cleaning.html | dryer | dryer, bird-guard | PASS |
| /dryer-vent-deep-cleaning.html | deep | dryer, bird-guard | PASS |
| /dryer-vent-installation.html | dryer-install | dryer, bird-guard | PASS |
| /dryer-vent-repair.html | dryer-repair | dryer, bird-guard | PASS |
| /evaporator-coil-cleaning.html | coil | None | PASS |
| /faq.html | General | None | PASS |
| /fireplace-cleaning.html | fireplace | chimney, camera, cap | PASS |
| /fresh-home-bundle.html | fresh-home | fresh-home, savings, combined | PASS |
| /hvac-cleaning.html | hvac | None | PASS |
| /hvac-filter-replacement.html | filter | None | PASS |
| /index.html | General | duct, dryer, chimney, savings, fresh-home, combined, sanitize, deodorize, bird-guard, camera, cap | PASS |
| /pricing.html | General | duct, dryer, chimney, savings, fresh-home, combined, sanitize, deodorize, bird-guard, camera, cap | PASS |
| /residential-air-duct-cleaning.html | residential-duct | duct, sanitize, deodorize | PASS |
| /service-areas.html | General | None | PASS |
| /services.html | General | duct, sanitize, deodorize, dryer, bird-guard, chimney, camera, cap, fresh-home, savings | PASS |
| /uv-light-installation.html | uv | None | PASS |
