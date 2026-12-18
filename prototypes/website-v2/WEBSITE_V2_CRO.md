# Conversion review and customer path checks

The immediate objective is an informed inquiry. A homeowner should be able to identify the intended work, explain what affects the price and choose a contact method. The local confirmation records no lead, appointment or sale. The [public-site audit](WEBSITE_V2_AUDIT_RU.md) and [customer journeys](WEBSITE_V2_CUSTOMER_JOURNEYS.md) provide the baseline.

## Decisions before the form

| Current friction | Website 2.0 response | What would indicate a problem in a moderated review |
|---|---|---|
| The opening slogan requires reading further to identify the work. | The H1 names the three cleaning services. Starting prices and real projects are reachable independently of the estimate. | The visitor describes housekeeping or cannot find a price without completing a form. |
| Fifteen detail pages share one generic paragraph. | Each service has a distinct purpose, scope, limits, comparisons and questions. General inquiries remain available. | The visitor must diagnose an equipment fault or chooses the first similarly named offering at random. |
| A larger home falls outside the displayed standard example. | The guide offers a written estimate path and explains the size and system limits. | The visitor treats $220 as a fixed total or believes a larger house is ineligible. |
| A discount and a bundle are visible in different contexts. | The home bundle shows $279 against $319, eligibility, $40 savings and the exclusion of other discounts or promotions. | The visitor subtracts another 10% or assumes roof work is included. |
| People compare a company’s claims with evidence of actual work. | Show the original paired photos with stage labels, filters and enlargement. Keep the illustration separate. | A viewer interprets the in-progress photo as a before shot or takes a dryer photo as evidence of chimney work. |

## Fifteen prototype checks

I exercised the following paths in Chromium at 1440 × 900 and 390 × 844. Playwright fulfilled page and asset requests from the local renderer and files in memory. Both runs completed all 15 checks. The checks exercised the rendered interface independently of the server. Hosting headers, physical devices and native communication apps are outside this test. These are scripted walkthroughs. No customer outcomes or conversion gains were measured.

| ID | Action exercised | Observed result | Decision to confirm with a customer |
|---|---|---|---|
| 01 | Home → Air Duct Cleaning → Pricing terms → Get a Free Estimate | The scope mentioned vents and the dialog selected `duct`. | Can they identify included vents and excluded equipment cleaning? |
| 02 | Home guide → home over 1,000 sq. ft. → Residential Air Duct Cleaning | The size limit was visible and the dialog selected `residential-duct`. | Do they know which home details are useful for a written estimate? |
| 03 | Home guide → dryer needs a second cycle → Dryer Vent Cleaning | The page displayed $99 and selected `dryer`. | Do they understand that the symptom alone cannot predict the outcome? |
| 04 | Standard dryer page → Dryer Vent Deep Cleaning | The condition-based explanation appeared and the dialog selected `deep`. | Can they distinguish an individual quote from a fixed upgrade? |
| 05 | Home guide → just moved in → Fresh Home Bundle → Air Duct Cleaning | The one-system condition was visible and the individual service link worked. | Would they check existing records before choosing a service? |
| 06 | Home → Request bundle | The dialog selected `fresh-home`. | Can they explain the limits and why discounts cannot be combined? |
| 07 | Home guide → direct Air Duct Deodorizing link, then direct visit to the restricted page | The dialog selected `deodorize`. The unavailability notice was present. No sanitizing option or sanitizing estimate button appeared. | Do they understand the after-cleaning condition and the distinction from antimicrobial treatment? |
| 08 | Home guide → fireplace → Chimney Cleaning → Chimney Camera Inspection | The Level 2 limitation appeared and the dialog selected `camera`. | Would they confirm report requirements before ordering an inspection? |
| 09 | Services → Help me choose → general inquiry | The guide opened the form with `other` selected. | Can they ask for help without guessing a component? |
| 10 | Service Areas → check 06033 → result’s estimate action | The ZIP field retained all five digits. | Can they distinguish territory coverage from appointment availability? |
| 11 | Text Us in the desktop footer and mobile contact bar | The local contact dialog showed the business area code. No external communication opened. | Is the text option easy to find when using one hand? |
| 12 | Pricing → discount and warranty terms → Camera estimate | Eligibility text included veterans. The pricing row selected `camera`. | Can they identify exclusions and the one-discount limit? |
| 13 | About → returning customer information → footer estimate | Referral language appeared and the fresh dialog allowed an open choice. | Can a returning customer inquire without assuming automatic enrollment? |
| 14 | Home guide → commercial property → Commercial Air Duct Cleaning | The page showed Custom quote and selected `commercial-duct`. | Can the visitor describe the building without applying household pricing? |
| 15 | Before & After → Dryer vent → Enlarge → footer warranty link | The filter returned two projects. Enlargement showed both images. The warranty destination included exclusions. | Can the visitor find comparable scope, evidence and terms before requesting a written estimate? |

Revision 2 repeated all 15 paths at 390 and 1440 pixels. A gallery filter now carries its category through the page actions to Services. All clears that choice. A larger home has a direct residential destination. The comparison price is labeled as a separate starting total. Validation feedback sits with the field.

## Estimate behavior and remaining risks

The [form and dialog logic](ui.js) keeps data within the current page. Require first name, one valid contact method, a five-digit ZIP, a selected service and explicit consent. Optional street information precedes ZIP. Additional Information can hold context without asking for the same contact details twice. The production form captured during this audit has no separate last-name input. Its prototype counterpart is optional. The [in-process contract](WEBSITE_V2_BACKEND.md) accepts optional lastName. Retest persistence during integration.

- A service-specific button normally preselects the service. An unqualified button preserves an unfinished choice on the same page. A page change can discard an unfinished draft. The policy links open separately.
- A separate retry check used [the local simulated error](http://127.0.0.1:4177/?estimate=1&simulate=retry) with synthetic first name, email, ZIP 02108, consent and Air Duct Cleaning. After the error I closed the dialog, reopened it from Request bundle and confirmed the original duct selection survived. Retrying reached the simulated completion in both sizes. No request was dispatched.
- Retaining an uncertain request protects against a silent change of service. A person reopening through a different button might expect the new service. Before integration, make the retained selection prominent and explain how to review or edit it before retrying.
- The button disables while processing. The simulation exercises local validation, a honeypot and an in-memory request key. The real server must remain authoritative for validation, anti-abuse checks, duplicate handling and acceptance. The preview cannot demonstrate these controls.
- Call, text and email use local previews on ordinary activation. Real app handoff and receipt are unverified. Do not interpret a tap as a completed contact.

## Evaluation after separate approval

Begin with moderated tasks 02, 04, 06, 07 and 09. Ask the participant to state their selected service, the applicable price constraint and what will happen next before opening the form. Record misunderstandings separately from navigation failures. Compare the two home designs with the same task order rotated between participants.

If a future privacy review permits aggregate measurement, distinguish estimate openings, validation failures by field category, attempts and confirmed server acceptances. Report unique accepted inquiries per eligible visit alongside completion per opened estimate. Deduplicate retries, exclude previews and staff tests, and count call or text intent separately. Never collect form values, free text, full URLs, ZIPs, request references or contact information in analytics. Compare devices and entry pages only when sample sizes permit. No tracking service is enabled by this review.
