# Cleanbury commercial register

Reviewed December 17, 2026 against Web commit `47ab8a15282de4d1209beee523367aac7a96c4b5`. [Machine-readable register](WEBSITE_COMMERCIAL_BASELINE.json) · [Proposed US English copy](WEBSITE_V2_CONTENT_EN.md) · [Owner decisions](WEBSITE_V2_OWNER_QUESTIONS_RU.md).

## Evidence and limits

Read-only HTTPS GETs returned 200 for the [homepage](https://cleanburycleaning.com/), 29 more marketing pages, [service terms](https://cleanburycleaning.com/terms) and [privacy](https://cleanburycleaning.com/privacy). The 24 detail paths below match the corresponding live canonical links. All 23 available names matched the public selector. The separate Other service choice has no product page. No preview, customer information, CMS drafts, provider dashboard, production database or test submission was used.

The [catalog](../../src/server/catalog.ts) supplies codes, operational groups, price kinds and integer cents. The [compiler](../../scripts/compile_site.py), [model](../../src/cms/model.ts), [public projection](../../src/cms/public.tsx) and [launch controls](../../src/server/launch.ts) explain the difference between source rows and public offers. This is a cross-check of the reviewed code and public output. Private database state was outside scope. Each linked page and its corresponding entry on [Services](https://cleanburycleaning.com/services.html) and [Pricing](https://cleanburycleaning.com/pricing.html) provide commercial evidence. Technical references describe equipment only.

The internal two-page brief matches the [business digest](../../docs/BUSINESS.md), SHA-256 `5a8bcce518a5b9e391804d4bfa44154553e55870b0a51b1f82b828bc6a07b353`. Both pages reviewed within the project. The original stays private. Later approved decisions include [content additions](../../docs/CONTENT_COVERAGE.md), [treatment restrictions](../../docs/TREATMENT_REVIEW.md) and [statewide coverage](../../docs/STATEWIDE.md).

## Change history relevant to this review

| Revision | Why it matters |
|---|---|
| 3c4711c | Preserved the original static website |
| 2a825d7 | Mapped the brief, treatment language, discounts and inspection limits |
| 641a707 | Introduced owner-reviewed content, versions and catalog projections |
| 9b5c7d2 | Added limited public launch and restricted treatment handling |
| ca4be80 | Added contextual introductory prompts and alternatives |
| 5a06a53 | Replaced historical area rendering, updated photos and simplified estimates |
| 87e0e9f → 47ab8a1 | Preserved mobile ZIP access beneath sticky contacts |

## Service inventory

The register has 23 requestable entries, including one bundle, and one information-only route. Of 12 operational price records, one remains suppressed. Twelve service pages have no operational price record. The thirteenth unpriced selector entry is `other`. A null public amount never means zero. INQUIRY_ONLY and RESTRICTED are review labels. The remaining kinds follow the catalog. USD applies throughout.

| ID | Catalog name and live URL | Group | Live price or method | Kind | Requests |
|---|---|---|---|---|---|
| duct | [Air Duct Cleaning](https://cleanburycleaning.com/air-duct-cleaning.html) | Air Duct | Starting at $220 | STARTING | Yes |
| residential-duct | [Residential Air Duct Cleaning](https://cleanburycleaning.com/residential-air-duct-cleaning.html) | Air Duct | See standard air duct pricing | INQUIRY_ONLY | Yes |
| commercial-duct | [Commercial Air Duct Cleaning](https://cleanburycleaning.com/commercial-air-duct-cleaning.html) | Air Duct | Custom quote | INQUIRY_ONLY | Yes |
| deodorize | [Air Duct Deodorizing](https://cleanburycleaning.com/air-duct-deodorizing.html) | Air Duct | From $99 | STARTING | Yes |
| duct-repair | [Air Duct Repair](https://cleanburycleaning.com/air-duct-repair.html) | Air Duct | Request a quote | INQUIRY_ONLY | Yes |
| sanitize | [Air Duct Sanitizing with EnviroCON](https://cleanburycleaning.com/air-duct-sanitizing.html) | Air Duct | Temporarily unavailable | RESTRICTED | No |
| dryer | [Dryer Vent Cleaning](https://cleanburycleaning.com/dryer-vent-cleaning.html) | Dryer Vent | Starting at $99 | STARTING | Yes |
| deep | [Dryer Vent Deep Cleaning](https://cleanburycleaning.com/dryer-vent-deep-cleaning.html) | Dryer Vent | Based on condition | CONDITION_QUOTE | Yes |
| dryer-repair | [Dryer Vent Repair](https://cleanburycleaning.com/dryer-vent-repair.html) | Dryer Vent | Request a quote | INQUIRY_ONLY | Yes |
| dryer-install | [Dryer Vent Installation](https://cleanburycleaning.com/dryer-vent-installation.html) | Dryer Vent | Request a quote | INQUIRY_ONLY | Yes |
| bird-guard | [Dryer Vent Bird Guard Installation](https://cleanburycleaning.com/dryer-vent-bird-guard-installation.html) | Dryer Vent | From $79 + parts | PLUS_PARTS | Yes |
| fresh-home | [Fresh Home Bundle](https://cleanburycleaning.com/fresh-home-bundle.html) | Bundle | $279 · Save $40 | FIXED | Yes |
| chimney | [Chimney Cleaning](https://cleanburycleaning.com/chimney-cleaning.html) | Chimney | Starting at $119 | STARTING | Yes |
| inspection | [Chimney Inspection](https://cleanburycleaning.com/chimney-inspection.html) | Chimney | Request a quote | INQUIRY_ONLY | Yes |
| camera | [Chimney Camera Inspection](https://cleanburycleaning.com/chimney-camera-inspection.html) | Chimney | From $99 | STARTING | Yes |
| fireplace | [Fireplace Cleaning](https://cleanburycleaning.com/fireplace-cleaning.html) | Chimney | Request a quote | INQUIRY_ONLY | Yes |
| chimney-repair | [Chimney Repair](https://cleanburycleaning.com/chimney-repair.html) | Chimney | Request a quote | INQUIRY_ONLY | Yes |
| cap | [Chimney Cap Replacement](https://cleanburycleaning.com/chimney-cap-replacement.html) | Chimney | From $149 + parts | PLUS_PARTS | Yes |
| waterproof | [Chimney Waterproofing](https://cleanburycleaning.com/chimney-waterproofing.html) | Chimney | Custom quote | QUOTE | Yes |
| hvac | [HVAC Cleaning](https://cleanburycleaning.com/hvac-cleaning.html) | HVAC | Request a quote | INQUIRY_ONLY | Yes |
| blower | [Blower Motor Cleaning](https://cleanburycleaning.com/blower-motor-cleaning.html) | HVAC | Request a quote | INQUIRY_ONLY | Yes |
| coil | [Evaporator Coil Cleaning](https://cleanburycleaning.com/evaporator-coil-cleaning.html) | HVAC | Request a quote | INQUIRY_ONLY | Yes |
| filter | [HVAC Filter Replacement](https://cleanburycleaning.com/hvac-filter-replacement.html) | HVAC | Filter + labor | PARTS_LABOR | Yes |
| uv | [UV Light Installation](https://cleanburycleaning.com/uv-light-installation.html) | HVAC | Request a quote | INQUIRY_ONLY | Yes |

## Terms shared across the catalog

[Contact and hours](https://cleanburycleaning.com/about.html) · [Service area](https://cleanburycleaning.com/service-areas.html) · [Policy text](https://cleanburycleaning.com/faq.html) · [Request terms](https://cleanburycleaning.com/terms)

- Cleanbury Professional Cleaning Services, founded in 2022. 2389 Main St, Suite 100, Glastonbury, CT 06033.
- Call or text (860) 854-3909. Email CleanburyCleaning@gmail.com. Monday through Saturday, 9 AM to 6 PM, America/New_York.
- Every ZIP in Connecticut, Massachusetts and Rhode Island. No travel fees or mileage surcharges. A missing geographic hint cannot disqualify a ZIP. Confirm scheduling separately.
- Size, system configuration, access and condition can affect the work required. Starting prices are conditional. Standard cleanings include before and after photos.
- A request is not a booking, binding quote or authorization to charge you. Cleanbury will review availability, location, access and scope with you. The website does not collect payment. Written estimates are available upon request. Additional work and charges require your approval before work begins.

**30-Day Workmanship Warranty**

Eligible cleaning services have a 30-day workmanship warranty. Verified issues within the original scope are corrected without additional labor charges. This limited voluntary warranty does not waive rights or remedies that cannot legally be waived. Exclusions include pre-existing conditions, inaccessible or excluded areas, new contamination, equipment malfunctions, structural defects, external damage and work or materials outside the original agreement. Repair, installation and replacement may have separate written warranty terms.

**10% discount**

10% off eligible standard and additional service charges. For new customers, senior citizens, military members and veterans. Eligible additional services include Chimney Camera Inspection. One eligible discount per transaction. Cannot be combined with other promotions. Excludes bundles, promotional packages and separately charged parts and materials.

**Package**

Fresh Home Bundle includes standard air duct and dryer vent cleaning for a home up to 1,000 sq. ft. with one HVAC system and one standard dryer vent. Pay $279 and save $40 off the combined starting price of $319. Cannot be combined with other discounts or promotions. Components are duct and dryer only. See the package row below for approved extras.

**Restricted work**

Air Duct Sanitizing is temporarily unavailable. We are not accepting requests for antimicrobial treatment. Air Duct Deodorizing addresses odor only, when appropriate after cleaning. Keep the historical $119 starting value internal. No treatment price, offer, intake, order or workaround under another code. Preserve the noindex information page. B-11 remains open for any regulated use.

**Maintenance and returning customers**

Ask about annual maintenance reminders when you discuss your next visit. How often each system needs service depends on its condition, how you use it and applicable maintenance recommendations. We appreciate customers who recommend Cleanbury to friends and family. Ask us about our referral rewards and returning customer offers. No published reward value or automatic enrollment.

## Differences, version boundaries and unresolved points

- D1. Historical service hubs and radii have been superseded by statewide coverage. Do not apply radius filters.
- D2. Historical treatment and discount references remain suppressed in the launch projection.
- D3. Two versions of warranty wording coexist in the published FAQ. Preserve both pending review.
- D4. Current free estimate CTA has no published fee matrix for nonstandard requests. Avoid universal claims.
- D5. Residential pricing references duct without a separate operational price. Commercial uses custom quote without a price row.
- D6. First name and phone validation in the live interface differ from the requested last name and mask. See intake.
- D7. The generic Other service selection is outside the 24-page service catalog.
- D8. On 15 pages the contextual estimate prompt coexists with a repeated generic service paragraph.
- D9. The public headings Chimney & Fireplace and Offers correspond to UI groups Chimney and Bundle. The database groups core ducts and HVAC together.
- D10. Fresh Home Bundle and deodorizing combine price and explanatory text differently in the prototype. Both retain the public amounts and conditions.

The FAQ summary names pre-existing damage, third-party damage and work outside the agreement. The full terms also use pre-existing conditions, external damage and work or materials outside the agreement, and mention replacement terms. Keep both published texts intact. No interpretation of coverage has been adopted.

assets/main.js sets First Name, a phone example and phone validation. It sends firstName only for the name. There is no separate last name field or live phone formatting mask. Optional last name and phone formatting per the Website 2.0 request. Keep first name, phone or email, ZIP, service and consent required. Local simulation only. src/server/lead.ts normalize accepts optional lastName up to 80 characters. src/app/api/leads/route.ts separately validates the API envelope, including an approved HTML page, ZIP, honeypot, consent, held codes and request controls, then passes input through normalize. Code review only. No API submission. Validate the page against docs/foundation-baseline.json before any integration. New pages and extensionless paths require a reviewed source policy.

## Scope and links by service

The sections below separate supported scope from questions to confirm. For individualized quotes the public catalog does not specify a universal task list, equipment, timing or complete exclusions. Suggestions to ask about a part or access do not establish inclusion, a new restriction or an automatic fee. Discount eligibility on individual extras needs confirmation unless expressly listed. Follow the full policy above. Related IDs are navigation links only.

### Air Duct Cleaning · duct

[Public page](https://cleanburycleaning.com/air-duct-cleaning.html) · Starting at $220 · Available for inquiries

- **Scope** — All supply and return vents with no fixed vent limit, accessible supply and return ductwork, a free visual HVAC inspection without disassembly, and before and after photos.
- **Limits** — Furnace and HVAC component cleaning are excluded. The visual check does not involve taking equipment apart.
- **Conditions** — The starting price covers homes up to 1,000 sq. ft. with one HVAC system. Larger homes, additional systems or difficult access may require a separate quote.
- **Discount** — 10% off eligible standard service charges. See discount terms.
- **Current related IDs** — residential-duct, commercial-duct, deodorize, duct-repair
- **Proposed comparison links** — residential-duct, hvac, fresh-home, duct-repair

### Residential Air Duct Cleaning · residential-duct

[Public page](https://cleanburycleaning.com/residential-air-duct-cleaning.html) · See standard air duct pricing · Available for inquiries

- **Scope** — The standard home service covers all supply and return vents, accessible supply and return ducts, a free visual HVAC check without disassembly, and before and after photos.
- **Limits** — Standard pricing excludes furnace and HVAC component cleaning. Ask which areas are accessible in your home.
- **Conditions** — Standard Air Duct Cleaning starts at $220 for homes up to 1,000 sq. ft. with one HVAC system. Larger properties, extra systems or difficult access may require a separate quote.
- **Discount** — Ask whether the 10% discount applies to your service charges.
- **Current related IDs** — duct, commercial-duct, deodorize, duct-repair
- **Proposed comparison links** — duct, fresh-home, commercial-duct

### Commercial Air Duct Cleaning · commercial-duct

[Public page](https://cleanburycleaning.com/commercial-air-duct-cleaning.html) · Custom quote · Available for inquiries

- **Scope** — Ask for a written scope identifying the areas, ducts and vents covered by the commercial quote.
- **Limits** — Home pricing and residential package limits don’t establish the commercial scope. Confirm any equipment cleaning separately.
- **Conditions** — Building use, floor area, system count and access help define the work. Cleanbury confirms the scope and custom price before work begins.
- **Discount** — Ask whether the 10% discount applies to your service charges.
- **Current related IDs** — duct, residential-duct, deodorize, duct-repair
- **Proposed comparison links** — duct, hvac, residential-duct

### Air Duct Deodorizing · deodorize

[Public page](https://cleanburycleaning.com/air-duct-deodorizing.html) · From $99 · Available for inquiries

- **Scope** — The starting price covers odor control for the entire system when appropriate after cleaning.
- **Limits** — Duct cleaning is separate. Deodorizing addresses odor only. It does not guarantee removal of the source or include antimicrobial treatment.
- **Conditions** — Discuss the odor and previous cleaning with Cleanbury. Confirm the scope and price before approving the work.
- **Discount** — Ask whether the 10% discount applies to your service charges.
- **Current related IDs** — duct, residential-duct, commercial-duct, duct-repair
- **Proposed comparison links** — duct, residential-duct

### Air Duct Repair · duct-repair

[Public page](https://cleanburycleaning.com/air-duct-repair.html) · Request a quote · Available for inquiries

- **Scope** — Your repair estimate should identify the affected section and the work proposed for that connection or duct.
- **Limits** — Confirm any duct cleaning or equipment work separately. Ask which materials the repair estimate covers.
- **Conditions** — The location of the damage, the affected sections and access help define the repair. Cleanbury confirms the price before work begins.
- **Discount** — Ask whether the 10% discount applies to your service charges.
- **Current related IDs** — duct, residential-duct, commercial-duct, deodorize
- **Proposed comparison links** — duct, hvac

### Air Duct Sanitizing with EnviroCON · sanitize

[Public page](https://cleanburycleaning.com/air-duct-sanitizing.html) · Temporarily unavailable · Information only

- **Scope** — Cleanbury is not accepting requests for antimicrobial treatment.
- **Limits** — Neither duct cleaning nor deodorizing includes sanitizing.
- **Conditions** — This service is temporarily unavailable.
- **Discount** — Unavailable.
- **Current related IDs** — duct, deodorize
- **Proposed comparison links** — duct, deodorize

### Dryer Vent Cleaning · dryer

[Public page](https://cleanburycleaning.com/dryer-vent-cleaning.html) · Starting at $99 · Available for inquiries

- **Scope** — Complete dryer vent cleaning for standard configurations, vent system and exterior hood inspections, airflow verification after cleaning, and before and after photos.
- **Limits** — Roof access is evaluated and quoted separately. Vent cleaning doesn’t establish whether the dryer itself needs repair.
- **Conditions** — Long runs, complex bends, difficult or roof access, specialized equipment or extra labor may cost extra. Any additional work or charges require your approval first.
- **Discount** — 10% off eligible standard service charges. See discount terms.
- **Current related IDs** — deep, dryer-repair, dryer-install, bird-guard
- **Proposed comparison links** — deep, dryer-repair, fresh-home

### Dryer Vent Deep Cleaning · deep

[Public page](https://cleanburycleaning.com/dryer-vent-deep-cleaning.html) · Based on condition · Available for inquiries

- **Scope** — The quote identifies the cleaning work proposed for the condition of your vent. Ask which sections need extra attention and why.
- **Limits** — The standard starting price doesn’t set the cost of deep cleaning. Roof access needs a separate evaluation and quote.
- **Conditions** — Ask how the length of the run, bends and access affect your estimate before you approve any additional work.
- **Discount** — Ask whether the 10% discount applies to your service charges.
- **Current related IDs** — dryer, dryer-repair, dryer-install, bird-guard
- **Proposed comparison links** — dryer, dryer-repair

### Dryer Vent Repair · dryer-repair

[Public page](https://cleanburycleaning.com/dryer-vent-repair.html) · Request a quote · Available for inquiries

- **Scope** — The repair quote defines which section or connection needs work and what the proposed repair covers.
- **Limits** — Check whether the quote covers parts or cleaning. Replacing an entire vent route is a separate installation question.
- **Conditions** — The affected section and access to it help determine the scope and price. Confirm any additional work before it begins.
- **Discount** — Ask whether the 10% discount applies to your service charges.
- **Current related IDs** — dryer, deep, dryer-install, bird-guard
- **Proposed comparison links** — dryer-install, dryer

### Dryer Vent Installation · dryer-install

[Public page](https://cleanburycleaning.com/dryer-vent-installation.html) · Request a quote · Available for inquiries

- **Scope** — Ask for an estimate that identifies the proposed vent route, outlet and installation work.
- **Limits** — Verify which parts and any changes to existing openings the estimate covers before you approve the installation.
- **Conditions** — Pricing is specific to the installation. The dryer location, route and access help define the quote.
- **Discount** — Ask whether the 10% discount applies to your service charges.
- **Current related IDs** — dryer, deep, dryer-repair, bird-guard
- **Proposed comparison links** — dryer-repair, bird-guard

### Dryer Vent Bird Guard Installation · bird-guard

[Public page](https://cleanburycleaning.com/dryer-vent-bird-guard-installation.html) · From $79 + parts · Available for inquiries

- **Scope** — The starting amount is for guard installation. Confirm the proposed part and its cost for your outlet.
- **Limits** — Parts cost extra. If you suspect an existing obstruction, ask about it separately before approving installation.
- **Conditions** — Outlet location, access and existing hardware help define the work. Request a total that includes the cost of parts.
- **Discount** — The 10% discount excludes separately charged parts and materials. Ask whether your service charges qualify.
- **Current related IDs** — dryer, deep, dryer-repair, dryer-install
- **Proposed comparison links** — dryer, dryer-repair

### Fresh Home Bundle · fresh-home

[Public page](https://cleanburycleaning.com/fresh-home-bundle.html) · $279 · Save $40 · Available for inquiries

- **Scope** — All supply and return vents and accessible ductwork, a free visual HVAC inspection without disassembly, standard dryer vent cleaning and inspection, an exterior hood check, airflow verification, and before and after photos.
- **Limits** — Furnace and HVAC component cleaning are excluded. The bundle cannot be combined with other discounts or promotions.
- **Conditions** — For homes up to 1,000 sq. ft. with one HVAC system and one standard dryer vent. Complex configurations, extended runs, roof access, extra systems or specialized labor may mean additional charges. Roof access is quoted separately. Additional work and charges require your approval in advance.
- **Discount** — Cannot be combined with other discounts or promotions.
- **Current related IDs** — duct, dryer
- **Proposed comparison links** — duct, dryer

### Chimney Cleaning · chimney

[Public page](https://cleanburycleaning.com/chimney-cleaning.html) · Starting at $119 · Available for inquiries

- **Scope** — Standard sweeping, a basic visual check of the flue and chimney structure, inspection of the cap, firebox and damper, and before and after photos.
- **Limits** — Camera inspection is separate. Neither the basic visual check nor a camera view alone meets the full scope of a formal Level 2 inspection.
- **Conditions** — The starting price covers one standard wood-burning fireplace or stove with one flue. Glazed creosote, severe blockages, animal nests, specialized cleaning, more units or flues, difficult access or extra labor may require additional work and your prior approval.
- **Discount** — 10% off eligible standard service charges. See discount terms.
- **Current related IDs** — inspection, chimney-repair, fireplace, camera, cap, waterproof
- **Proposed comparison links** — inspection, camera, fireplace

### Chimney Inspection · inspection

[Public page](https://cleanburycleaning.com/chimney-inspection.html) · Request a quote · Available for inquiries

- **Scope** — Confirm which accessible areas the inspector would examine and what findings, if any, you would receive in writing.
- **Limits** — A general inquiry doesn’t guarantee a specific inspection level, camera work, report or certification. Confirm qualifications and scope before booking.
- **Conditions** — If a home inspection report calls for a follow-up, share the wording when requesting an estimate. Ask whether the quote covers any required report.
- **Discount** — Ask whether the 10% discount applies to your service charges.
- **Current related IDs** — chimney, chimney-repair, fireplace, camera, cap, waterproof
- **Proposed comparison links** — camera, chimney, chimney-repair

### Chimney Camera Inspection · camera

[Public page](https://cleanburycleaning.com/chimney-camera-inspection.html) · From $99 · Available for inquiries

- **Scope** — A separate camera view inside the flue. Confirm which areas can be viewed for your chimney.
- **Limits** — A camera inspection alone does not meet the full Level 2 inspection scope. Ask about any need for a written report or copies of images before booking.
- **Conditions** — Camera work is quoted separately from standard sweeping. Discuss the flue you want viewed and confirm the price for that scope.
- **Discount** — Chimney Camera Inspection is eligible for the 10% discount. See discount terms.
- **Current related IDs** — chimney, inspection, chimney-repair, fireplace, cap, waterproof
- **Proposed comparison links** — inspection, chimney

### Fireplace Cleaning · fireplace

[Public page](https://cleanburycleaning.com/fireplace-cleaning.html) · Request a quote · Available for inquiries

- **Scope** — Ask which parts and surfaces of your particular fireplace can be cleaned and included in the estimate.
- **Limits** — Confirm sweeping separately if you also need work inside the chimney. Ask about any surfaces or finishes that need special care.
- **Conditions** — The quote is specific to your fireplace. Its type, use and cleaning history help explain the work you’re requesting.
- **Discount** — Ask whether the 10% discount applies to your service charges.
- **Current related IDs** — chimney, inspection, chimney-repair, camera, cap, waterproof
- **Proposed comparison links** — chimney, inspection

### Chimney Repair · chimney-repair

[Public page](https://cleanburycleaning.com/chimney-repair.html) · Request a quote · Available for inquiries

- **Scope** — Ask which part of the chimney the proposed repair covers and what work the estimate allows for.
- **Limits** — A repair request doesn’t establish that sweeping, waterproofing or cap replacement is included. Confirm any related work individually.
- **Conditions** — Repair pricing depends on the agreed work and access to the affected area. Ask for a written scope before authorizing the repair.
- **Discount** — Ask whether the 10% discount applies to your service charges.
- **Current related IDs** — chimney, inspection, fireplace, camera, cap, waterproof
- **Proposed comparison links** — inspection, cap, waterproof

### Chimney Cap Replacement · cap

[Public page](https://cleanburycleaning.com/chimney-cap-replacement.html) · From $149 + parts · Available for inquiries

- **Scope** — The starting amount covers replacement work. Ask which cap is proposed and which openings it would cover.
- **Limits** — The replacement part costs extra. Confirm any work on the surrounding chimney separately.
- **Conditions** — Replacement starts at $149. The cap costs extra. Tell us how many flues you have, if you know.
- **Discount** — The 10% discount excludes separately charged parts and materials. Ask whether your service charges qualify.
- **Current related IDs** — chimney, inspection, chimney-repair, fireplace, camera, waterproof
- **Proposed comparison links** — chimney-repair, waterproof, chimney

### Chimney Waterproofing · waterproof

[Public page](https://cleanburycleaning.com/chimney-waterproofing.html) · Custom quote · Available for inquiries

- **Scope** — Ask which chimney surfaces are suitable for waterproofing and which areas the custom quote covers.
- **Limits** — Confirm repairs and cap work separately. Waterproofing alone can’t guarantee that an existing leak will stop.
- **Conditions** — The price is quoted for your chimney. Ask how the surface condition, area involved and access affect the proposed work.
- **Discount** — Ask whether the 10% discount applies to your service charges.
- **Current related IDs** — chimney, inspection, chimney-repair, fireplace, camera, cap
- **Proposed comparison links** — cap, chimney-repair, inspection

### HVAC Cleaning · hvac

[Public page](https://cleanburycleaning.com/hvac-cleaning.html) · Request a quote · Available for inquiries

- **Scope** — Ask for a written estimate naming each unit and component to be cleaned. The scope depends on the equipment involved.
- **Limits** — The name alone doesn’t establish that every component, duct or filter is covered. Confirm each item you want included.
- **Conditions** — Unit count, location, access and the components involved help define the quote. Confirm the price for the agreed work before it starts.
- **Discount** — Ask whether the 10% discount applies to your service charges.
- **Current related IDs** — uv, blower, coil, filter
- **Proposed comparison links** — blower, coil, filter, uv

### Blower Motor Cleaning · blower

[Public page](https://cleanburycleaning.com/blower-motor-cleaning.html) · Request a quote · Available for inquiries

- **Scope** — Confirm the motor and unit covered by the cleaning quote. If your report says “blower assembly,” ask which parts that refers to.
- **Limits** — Cleaning a motor doesn’t establish that a mechanical problem will be fixed. Confirm any work on the blower wheel or housing separately.
- **Conditions** — Share the unit location and any access limits so Cleanbury can discuss the scope and price for that motor.
- **Discount** — Ask whether the 10% discount applies to your service charges.
- **Current related IDs** — hvac, uv, coil, filter
- **Proposed comparison links** — hvac, coil, filter

### Evaporator Coil Cleaning · coil

[Public page](https://cleanburycleaning.com/evaporator-coil-cleaning.html) · Request a quote · Available for inquiries

- **Scope** — The estimate focuses on the evaporator coil in the unit you identify. Confirm which coil and what access the work requires.
- **Limits** — An outdoor condenser coil is a different component. Ask which parts the quote covers before agreeing to work.
- **Conditions** — Coil location and access help define the proposed cleaning and price. A change in cooling alone doesn’t establish that the coil needs cleaning.
- **Discount** — Ask whether the 10% discount applies to your service charges.
- **Current related IDs** — hvac, uv, blower, filter
- **Proposed comparison links** — hvac, blower, filter

### HVAC Filter Replacement · filter

[Public page](https://cleanburycleaning.com/hvac-filter-replacement.html) · Filter + labor · Available for inquiries

- **Scope** — The price combines the filter cost and replacement labor. Confirm the size, type and quantity for your system.
- **Limits** — Confirm equipment cleaning separately. Ask whether a specific filter type is covered by your quote.
- **Conditions** — The filter needed and the labor involved determine the total. Request an estimate for the number of filters you want replaced.
- **Discount** — The 10% discount excludes separately charged parts and materials. Ask whether your service charges qualify.
- **Current related IDs** — hvac, uv, blower, coil
- **Proposed comparison links** — hvac, coil, blower

### UV Light Installation · uv

[Public page](https://cleanburycleaning.com/uv-light-installation.html) · Request a quote · Available for inquiries

- **Scope** — Ask which unit the proposed installation would serve, where the lamp would go and what hardware the quote covers.
- **Limits** — A UV light doesn’t replace a filter change or remove accumulated dust from ductwork. No specific treatment result is promised.
- **Conditions** — Pricing is by quote. Describe your existing equipment and any UV unit already installed to clarify the proposed work.
- **Discount** — Ask whether the 10% discount applies to your service charges.
- **Current related IDs** — hvac, blower, coil, filter
- **Proposed comparison links** — hvac, filter, duct
