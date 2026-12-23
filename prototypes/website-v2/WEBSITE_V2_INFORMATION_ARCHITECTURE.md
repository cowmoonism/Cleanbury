# Information architecture

The prototype retains all 32 current page paths and adds one public-facing design for [Before & After](http://127.0.0.1:4177/before-after.html). The [comparison tool](http://127.0.0.1:4177/compare) is an internal review surface. It sits outside the 33 customer pages. All local documents stay excluded from indexing. Commercial definitions come from the [catalog](WEBSITE_COMMERCIAL_BASELINE.json), with the public rendering in [site.mjs](site.mjs).

## Entry points and page responsibilities

| Path | Visitor’s decision | Next action |
|---|---|---|
| / | Does Cleanbury handle my problem in my area? | Read the three principal service names and territory, inspect a real project, see pricing or open the estimate. |
| /services.html | Which system or part needs attention? | Jump to a category for the service description, price method and detail page, or open Help me choose. |
| /pricing.html | What is covered by the price? | Compare conditions across the same five categories. Select the name for details or use the row’s Estimate button for a preselected request. |
| /before-after.html | Can I see the actual condition of a duct or vent? | Filter the seven pairs, compare, enlarge and follow the relevant cleaning link. |
| /service-areas.html | Is my ZIP covered? | Check a five-digit ZIP, take it into the estimate or ask about scheduling. One statewide coverage page serves CT, MA and RI. |
| /about.html | Who will I be contacting, and what about repeat service? | Review the Glastonbury background, see projects, read annual planning prompts and ask about reminders or referrals. |
| /faq.html | Which terms apply? | Review the general answers, discount rules, warranty exclusions and service guide. |
| /privacy | How is inquiry information used? | Review the preserved policy and contact options. The form opens this document in a separate tab to keep the original entry available. |
| /terms | What does an inquiry authorize? | Review the distinction between an inquiry, an appointment and payment. Continue to pricing or the privacy policy. |

The logo returns home. Six header destinations follow the order Services, Pricing, Before & After, Service Areas, About and FAQ. The menu button at smaller widths opens the same links and moves focus to the first one. Escape returns focus to the button. The phone layout keeps Call Now, Text Us and Get an Estimate within reach. The footer repeats the main navigation and provides direct access to the bundle, discounts, warranty, service guide and legal documents.

## Service map

Each row retains its original URL. The final column lists comparison targets by service code, so the map can be checked against the estimate selector without guessing from similar names. The two inspection pages remain distinct. The unavailable treatment has an informational page, outside the 23 selectable catalog entries. The separate **Other service** choice (code **other**) routes a general inquiry without adding a commercial page.

| Group | Public label | Path | Estimate code | Related page codes |
|---|---|---|---|---|
| Air Duct | Air Duct Cleaning | `/air-duct-cleaning.html` | `duct` | residential-duct, hvac, fresh-home |
| Air Duct | Residential Air Duct Cleaning | `/residential-air-duct-cleaning.html` | `residential-duct` | duct, fresh-home, commercial-duct |
| Air Duct | Commercial Air Duct Cleaning | `/commercial-air-duct-cleaning.html` | `commercial-duct` | duct, hvac, residential-duct |
| Air Duct | Air Duct Deodorizing | `/air-duct-deodorizing.html` | `deodorize` | duct, residential-duct |
| Air Duct | Air Duct Repair | `/air-duct-repair.html` | `duct-repair` | duct, hvac |
| Air Duct | Air Duct Sanitizing | `/air-duct-sanitizing.html` | Unavailable | duct, deodorize |
| Dryer Vent | Dryer Vent Cleaning | `/dryer-vent-cleaning.html` | `dryer` | deep, dryer-repair, fresh-home |
| Dryer Vent | Dryer Vent Deep Cleaning | `/dryer-vent-deep-cleaning.html` | `deep` | dryer, dryer-repair |
| Dryer Vent | Dryer Vent Repair | `/dryer-vent-repair.html` | `dryer-repair` | dryer-install, dryer |
| Dryer Vent | Dryer Vent Installation | `/dryer-vent-installation.html` | `dryer-install` | dryer-repair, bird-guard |
| Dryer Vent | Dryer Vent Bird Guard Installation | `/dryer-vent-bird-guard-installation.html` | `bird-guard` | dryer, dryer-repair |
| Bundle | Fresh Home Bundle | `/fresh-home-bundle.html` | `fresh-home` | duct, dryer |
| Chimney | Chimney Cleaning | `/chimney-cleaning.html` | `chimney` | inspection, camera, fireplace |
| Chimney | Chimney Inspection | `/chimney-inspection.html` | `inspection` | camera, chimney, chimney-repair |
| Chimney | Chimney Camera Inspection | `/chimney-camera-inspection.html` | `camera` | inspection, chimney |
| Chimney | Fireplace Cleaning | `/fireplace-cleaning.html` | `fireplace` | chimney, inspection |
| Chimney | Chimney Repair | `/chimney-repair.html` | `chimney-repair` | inspection, cap, waterproof |
| Chimney | Chimney Cap Replacement | `/chimney-cap-replacement.html` | `cap` | chimney-repair, waterproof, chimney |
| Chimney | Chimney Waterproofing | `/chimney-waterproofing.html` | `waterproof` | cap, chimney-repair, inspection |
| HVAC | HVAC Cleaning | `/hvac-cleaning.html` | `hvac` | blower, coil, filter |
| HVAC | Blower Motor Cleaning | `/blower-motor-cleaning.html` | `blower` | hvac, coil, filter |
| HVAC | Evaporator Coil Cleaning | `/evaporator-coil-cleaning.html` | `coil` | hvac, blower, filter |
| HVAC | HVAC Filter Replacement | `/hvac-filter-replacement.html` | `filter` | hvac, coil, blower |
| HVAC | UV Light Installation | `/uv-light-installation.html` | `uv` | hvac, filter, duct |

## How the paths connect

- **Home.** A project comparison leads the selected design. The three starting prices appear with scope notes, followed by the bundle, guide, job photos, process, coverage and questions. The illustrated alternative uses the same commercial content. The estimate can be opened before browsing or after reviewing the terms.
- **Services and Pricing.** The two views share Air Duct, Dryer Vent, Chimney, HVAC and Bundle. Services answers what the work is. Pricing answers what affects the estimate. The category jump links lead to sections on the current page. There is no separate price calculator or area surcharge.
- **Guide.** Home, Services and FAQ each include six expandable situations. Slow drying leads to standard and deep cleaning, a larger house to standard and residential duct cleaning, a move to the bundle and duct cleaning, odor to deodorizing and duct cleaning, fireplace use to fireplace, sweeping and inspection, and business premises to commercial duct and HVAC cleaning. The general inquiry remains available without making a diagnosis.
- **Details.** Each available page gives a summary, price or pricing method, eligibility, Review service details, exclusions, approval rules, comparison, related links and specific questions. The principal duct page owns standard scope and photos. Residential owns preparation for a home estimate. Component work is separate from the included visual HVAC check. Preserve the two duct URLs and service codes when either page is edited.
- **Evidence.** The gallery contains three return duct pairs, two main duct pairs and two dryer vent pairs. Duct and dryer pages use their respective projects. The bundle draws featured projects from both services. The stage label on main-1 stays During cleaning. Projects never identify a customer, generate a city page or imply that another type of work was photographed.
- **Forms.** The estimate, photo enlargement and contact preview are dialogs in the current document. A service-specific trigger supplies a catalog code. The ZIP result supplies a ZIP. A new page creates a new form. Do not depend on a draft surviving navigation.

## URL and review checks

I compared rendered HTML with the captured public page inventory. All 37 distinct current page-and-fragment combinations resolved, including the 30 legacy #home targets, category links on Services, #maintenance on About, #projects on Air Duct Cleaning and the discount and warranty sections on FAQ. The new skip link points to #main. Category headings retain #air-duct, #dryer-vent and #chimney-fireplace. Keep these identifiers stable when changing layout or editorial order. Symbols following a hash identify positions within the page and need no server redirect.

A traversal of rendered anchor destinations from / reached every available offer within two document transitions, including links inside expandable sections. This measures the link structure. Opening a menu, finding a heading and expanding a guide may require additional actions. Preserve the restricted page’s direct URL and unavailable status regardless of how it is reached.

Use [review.js](review.js) to compare a saved Production or Revision 1 screenshot with the interactive local page. The selector also offers the estimate and illustrated home variant. The estimate uses the captured form at the selected width as its reference. The Production reference for the new gallery uses the current duct service page as its reference because the current site has no stand-alone gallery. Selecting a different screen or device reloads the embedded document. Choose Open page to inspect a route at actual window size. See the [scenario checks](WEBSITE_V2_CRO.md) for paths through the interface.
