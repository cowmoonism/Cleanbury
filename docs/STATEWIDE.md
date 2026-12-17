# Statewide service, search and project gallery

Cleanbury serves every ZIP in Connecticut, Massachusetts and Rhode Island. No travel fee or mileage surcharge applies. Availability still needs scheduling. System count, home size, scope, access and condition still affect quotes. Confirm extra work in advance. Sanitizing remains unavailable. Odor control is a separate service.

## Map and ZIP coverage

The green SVG is a simplified equirectangular rendering of the US Census Bureau [2024 cartographic boundaries](https://www.census.gov/geographies/mapping-files/time-series/geo/cartographic-boundary.2024.html). Regenerate in the repo with Python 3.11+ using `python scripts/build_coverage.py path/to/states.zip path/to/zcta.txt`. Inputs are [state polygons at 1:500,000](https://www2.census.gov/geo/tiger/GENZ2024/shp/cb_2024_us_state_500k.zip) and the [2020 national ZCTA-to-county table](https://www2.census.gov/geo/docs/maps-data/data/rel2020/zcta520/tab20_zcta520_county20_natl.txt). Keep source downloads outside Git. Inspect Cape Cod, islands and borders, then review the manifest.

Census [ZCTAs](https://www.census.gov/programs-surveys/geography/guidance/geo-areas/zctas.html) approximate delivery areas. We use only single-state land matches for positive hints (CT 288, MA 539, RI 80). This omits some postal codes, including newer, special or cross-state codes. Never use the index for denial, travel pricing, city selection or route promises. Preserve five digits as text. No external lookup. The lead can contain a tentative state with no city. Verify all addresses before selecting or creating a customer property. Search existing customer and property records first. Existing CRM conversion still requires a complete property or confirmed existing ID. A website request creates neither a property nor a job.

The renderer supplies current territory policy at the area slot, independent of outdated CMS snapshots. Historical revisions remain intact. Legacy area editing is retired. The static import and the public projection use the new terms. No production data update is necessary.

## Owner guide for reviewed static pairs

1. Use the isolated CMS with the Owner account and MFA. For an existing isolated development database use the existing website initializer under the local environment to append missing approved pairs. Never seed or copy production data. No production CMS role is enabled.
2. Open Website → Projects. Check both thumbnails, their order, service and descriptive alt text. The service association and file identity stay fixed. Use category for main or return duct, or dryer vent. Enter a short plain-language name and optional description without dates, addresses, identities or unverified claims. Keep the tool photo labeled During cleaning.
3. Use a positive order, active = yes for the service page and featured = yes for homepage placement. Save a draft with a summary. Preview the service page, submit for review, approve content and publish locally. Check the homepage too. To hide the pair publish active = no. Restore a previous published revision as a draft and repeat review to undo a change.
4. Export published gallery downloads only the published Projects records. Hand the reviewed JSON to the maintainer. Inspect the diff against src/cms/projects.json, validate the fixed pair IDs, service, alt text and order, run tests, open a protected PR and deploy the approved web commit. There is no direct production publishing or draft sync.
5. Hiding a card does not revoke access to a previously public file. For rights withdrawal also remove the affected derivatives from distribution, manifest and approved set in a reviewed release and check caches. Only new rights-cleared pairs can enter through code review. Review originals privately, establish a matching section, inspect for personal information and duplicates, auto-orient and resize without enlargement to 360/720/960 WebP, strip metadata and verify output. Keep originals and technician media private. No live upload path or new storage service.

## Local search plan

Use the coverage page as the hub. Keep links from home, service pages, pricing and FAQ. Start with CT (Glastonbury, Hartford, New Haven, Stamford), then MA (Springfield, Worcester, Boston) and RI (Providence). Prioritize actual demand and verified projects. Build a state guide only with distinct scheduling guidance, genuine local examples and useful questions. Link each case study to one relevant service and the hub. Add a city page only if it independently helps residents. Avoid [doorway pages](https://developers.google.com/search/docs/essentials/spam-policies#doorway-abuse). No extra offices or ranking promises.

Owner actions after launch verification
- Check exact name, public phone, URL, address eligibility and hours across citations. For a service-area business without customer visits hide the address on the Business Profile. Follow [Google's service-area rules](https://support.google.com/business/answer/9157481?hl=en) with up to 20 specific areas such as cities or postal codes, generally within about two hours of the base. Avoid state-wide profile entries and radius settings. The website can describe the full actual territory.
- Verify Search Console and Bing Webmaster Tools separately, submit /sitemap.xml and inspect the homepage, coverage and main services. Compare query, device, landing page and index coverage monthly. Check [LocalBusiness data](https://developers.google.com/search/docs/appearance/structured-data/local-business) against visible details. No fabricated ratings.
- Request honest feedback from all customers without incentives or filtering. With publication permission place short attributed reviews between projects and coverage. Do not show an empty block.

## Release and rollback

Ship only the protected, green main SHA to the existing Web. Leave worker, preview, database, DNS, billing and credentials alone. Check health, delivery, canonical redirects, unavailability of sanitizing, prices, form configuration and byte hashes. Production checks are read-only. Do not submit or send notifications. On regression deploy the previous verified Web SHA 1ead779eb785affe6f907c09164bf86609a6642f. Confirm intake and monitor delivery. Never roll back the live database or discard new leads.
