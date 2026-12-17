# CRM 2.0 acceptance record

2026-12-17 · local synthetic build · product review only

## Status

| Status | Scope |
| --- | --- |
| Fully interactive | Local navigation, search, presets, lead/customer entry, property selection, stage and task updates, bundle, calendar, validated booking, route log, field report, explicit approval, document history, balances, reports, persistence, reset |
| Simulated | Identities, permissions, phone, SMS, email, Telegram, directions, media, additional work decisions, approvals, documents, payments and refunds. Time advances against the Eastern demo day. |
| Static preview | Website sections, policy descriptions, service catalog reference, illustrative map and integration settings |
| Not implemented | Production adapters, real accounts, background reminders, external delivery, uploads, payment processing, shared edits, payroll, multi-user locking, tax handling, saved custom views and drag-and-drop |
| Not verified | Physical devices, assistive technology, native autofill and soft keyboard behavior, live integrations, every combination of actions or records, field usability with actual staff and strict TypeScript for the prototype |

## Reproduction

From an existing checkout with the project lockfile dependencies and Playwright browsers installed, open prototypes/crm-v2. Start node server.cjs in one terminal. In another run node checks.cjs, node test.cjs flows node test.cjs matrix and node tour.cjs from that directory. The test runner uses fresh contexts in Asia/Tokyo. It writes synthetic screenshots under ignored shots/. The standalone export command is node server.cjs --export followed by an empty output directory outside Git. Run it from source. No package, CI workflow, public directory, database or production config changes are required.

- Model checks passed for seed counts, Eastern summer and winter, spring gap and fall repetition, address reset, bundle conditions, single eligible discount, phone input and travel boundaries.
- Chromium, Firefox and WebKit passed journeys A–H in the [flow guide](CRM_V2_USER_FLOWS.md). The automated A path includes F and G. D checks the custom state and blocked incomplete booking. E collides with an existing seeded stop. B checks Home, rescheduling, completion and reload.
- Additional coverage includes pipeline, switching calendar modes, selected visit after rescheduling, role preview, search by invoice, slash shortcut, Escape, empty search, form error, phone editing, new customer, estimate revision, report periods, edit and reset. Console and page errors recorded in these runs were zero.
- 14 screens × 15 viewports × 3 engines = 630 layout checks. Sizes were 320×568, 360×800, 375×667, 390×844, 393×852, 402×874, 430×932, 768×1024, 1024×768, 1280×720, 1366×768, 1440×900, 1920×1080, 2560×1440 and 844×390 landscape. No detected document overflow above 1px. Scrollable calendar regions and visual alignment need separate human inspection.
- Axe in Chromium at 1280×800 found zero violations on the 14 base screens for the selected WCAG A/AA tags. This excludes transient dialogs. It cannot certify complete WCAG conformance. Screenshots cover the base views at 390 and 1440 plus specific interactions.
- The supplemental Chromium tour with a Los Angeles browser clock covered the six metric destinations, creation menu, simulated retry, team assignment, restricted report submission, separate approval and rejection of a missing address. No requests left loopback on this tour.
- Corrected error focus timing and mobile badge wrapping. Corrected search collisions between invoice numbers and numeric fields, offered another date when the day is full, restored mobile action order and added a direct reminder list. Seeding may deliberately surface conflicting future visits around Sunday. Newly submitted overlaps are blocked.

## Measured interaction comparison

The prior owner audit used minimum control counts from handlers and UAT screens. The comparison is with the earlier audited workflow. PR #27 has additional safeguards and has not been retimed here. No human usability study took place. The automation counts activated buttons, links and checkboxes, non-checkbox change events, hash transitions and mounted dialogs. A field fill or selection counts once. Scrolling, focus clicks and individual keystrokes are excluded. Navigation steps here equal recorded route changes.

| Task and start | Earlier audit | V2 clicks + changes | V2 routes / dialogs | Required new facts on this path | Retyped known facts | Estimated time |
| --- | --- | --- | --- | --- | --- | --- |
| Home → latest visible lead | 1–2 actions, 1–2 routes | 1 + 0 | 1 / 0 | 0 | 0 | 1–3 s |
| Reached from lead | No direct call action. Qualification alone used 4 controls | 2 + 1 | 0 / 1 | Outcome | 0 | 4–8 s |
| No answer and callback from lead | 4 controls, 2 saves, date only | 3 + 1 | 0 / 1 | Outcome and due time | 0 | 5–10 s |
| Book after contact, accepted suggested slot | Conversion 6, scheduling at least 8, confirmation 3 | 4 + 5 | 2 / 1 | Street, city, address confirmation, area, HVAC count, bundle choice, standard dryer | 0 | 18–37 s |
| New lead detail → confirmed visit including outcome | At least 21 controls with date change | 6 + 6 | 2 / 2 | 8 including outcome | 0 | 22–45 s |
| Next stop → field checklist | Separate dispatch and job context in prior audit | 1 action by design | 1 / 0 | 0 | 0 | 1–3 s |

Times are rough planning ranges at about 1–3 seconds per simple action and several seconds per typed value. They exclude conversations, review, travel and work. The last row is a walkthrough estimate. The booking comparison is asymmetric. Changing suggested date and time adds two field changes. The old path lacked the same property and package decisions. Do not claim a measured percentage speedup.

## Owner acceptance still needed

Try finding the next stop without prompting, changing the default slot, handling an interrupted call and deciding when work is actually closed. Watch whether an outstanding invoice gets mistaken for revenue, the repeated highlighted visit for two bookings, or a recommended slot for an already confirmed time. Record completion, unintended actions and recovery before approving any implementation.
