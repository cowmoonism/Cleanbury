# CRM 2.0 Revision 2 acceptance record

2026-12-17 · local synthetic build · product review only

## Status

| Status | Scope |
| --- | --- |
| Fully interactive | Local navigation, search, presets, lead/customer entry, property selection, stage and task updates, bundle, calendar, validated booking, route log, field report, explicit approval, document history, balances, reports, persistence, reset |
| Simulated | Identities, permissions, phone, SMS, email, Telegram, directions, media, additional work decisions, approvals, documents, payments and refunds. The visible clock is fixed until edited or switched to live ET. |
| Static preview | Website sections, policy descriptions, service catalog reference, illustrative map and integration settings |
| Not implemented | Production adapters, real accounts, background reminders, external delivery, uploads, payment processing, shared edits, payroll, multi-user locking, tax handling, saved custom views and drag-and-drop |
| Not verified | Physical devices, assistive technology, native autofill and soft keyboard behavior, live integrations, every combination of actions or records, field usability with actual staff and strict TypeScript for the prototype |

## Reproduction

From an existing checkout with the project lockfile dependencies and Playwright browsers installed, open prototypes/crm-v2. Start node server.cjs in one terminal. In another run node checks.cjs, node revision.cjs, node test.cjs flows, node test.cjs matrix and node tour.cjs from that directory. The test runner uses fresh contexts in Asia/Tokyo. It writes synthetic screenshots under ignored shots/. The standalone export command is node server.cjs --export followed by an empty output directory outside Git. Run it from source. No package, CI workflow, public directory, database or production config changes are required.

- Model checks passed for seed counts, Eastern summer and winter, spring gap and fall repetition, address reset, bundle conditions, single eligible discount, phone input and travel boundaries.
- Chromium, Firefox and WebKit passed journeys A–H in the [flow guide](CRM_V2_USER_FLOWS.md). The automated A path includes F and G. D checks the custom state and blocked incomplete booking. E collides with an existing seeded stop. B checks Home, rescheduling, completion and reload.
- Additional coverage includes pipeline, switching calendar modes, selected visit after rescheduling, role preview, search by invoice, slash shortcut, Escape, empty search, form error, phone editing, new customer, estimate revision, report periods, edit and reset. Console and page errors recorded in these runs were zero.
- 14 screens × 15 viewports × 3 engines = 630 layout checks. Sizes were 320×568, 360×800, 375×667, 390×844, 393×852, 402×874, 430×932, 768×1024, 1024×768, 1280×720, 1366×768, 1440×900, 1920×1080, 2560×1440 and 844×390 landscape. No detected document overflow above 1px. Scrollable calendar regions and visual alignment need separate human inspection.
- Axe in Chromium at 1280×800 found zero violations on the 14 base screens for the selected WCAG A/AA tags. This excludes transient dialogs. It cannot certify complete WCAG conformance. Screenshots cover the base views at 390 and 1440 plus specific interactions.
- The supplemental Chromium tour with a Los Angeles browser clock covered the six metric destinations, creation menu, simulated retry, team assignment, restricted report submission, separate approval and rejection of a missing address. No requests left loopback on this tour.
- Corrected error focus timing and mobile badge wrapping. Corrected search collisions between invoice numbers and numeric fields, offered another date when the day is full, restored mobile action order and added a direct reminder list. Seeded workdays skip Sunday. Newly submitted overlaps are blocked.

## Measured interaction comparison

Run node compare.cjs against R2. For the baseline, run node compare.cjs --before with commit 75ef6a5 independently served on 17862. Chromium at 390 × 844 followed the same Avery booking from the booking URL with an explicit Single Family House selection and the suggested slot. No retyping of known phone or ZIP. Both completed at $279. These are scripted measurements, not a human time study.

| Metric | Baseline | Revision 2 |
| --- | ---: | ---: |
| Initial document height | 4095 | 2625 |
| Filled document height | 4197 | 2634 |
| Initial scroll range | 3251 | 1781 |
| Peak observed vertical offset | 3353 | 1140 |
| Activated controls + field changes | 3 + 6 | 3 + 6 |
| Repeated known fields | 0 | 0 |

The wider A flow starts at lead detail. Entering booking adds one extra button. The explicit property decision adds one change versus the earlier five-change script that left property type unknown. Keyboard resize is simulated. Test real keyboards, safe areas and long names before implementation. See [defects and residual risk](CRM_R2_DEFECTS.md).

## Owner acceptance still needed

Try finding the next stop without prompting, changing the default slot, handling an interrupted call and deciding when work is actually closed. Watch whether an outstanding invoice gets mistaken for revenue, the repeated highlighted visit for two bookings, or a recommended slot for an already confirmed time. Record completion, unintended actions and recovery before approving any implementation.
