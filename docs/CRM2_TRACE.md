# CRM 2.0 · historical business scenario trace

This independent source review maps the two ID sets in [the business audit](CRM_BUSINESS_AUDIT.md) to executable assertions in commit `6d6dc4b` (PR #27). Line numbers refer to that commit. Use `git show 6d6dc4b:tests/staff/operator.mjs` to inspect the original source if the integration changes a test. Requirements covered include R-04, R-05, R-07 through R-09, R-11 through R-13 and R-17.

**The first two tables describe the historical baseline before integration. See candidate results below for actual execution.** Check the candidate run log and database observations separately before assigning a runtime PASS. The private historical S replay in the audit was outside this review. A suite name alone does not prove a scenario. PARTIAL identifies a narrower assertion. NOT VERIFIED indicates missing evidence for the requested behavior. SIMULATED refers to isolated internal workflows only. No real messages, charges, changes to hosted data or credentials are needed.

## Previous 35 cases

| ID | Scenario | Test path and lines at the baseline | Evidence and gap |
|---|---|---|---|
| 01 | Website request without street | `tests/staff/delivery.mjs` 147–155, 208–238 | Accepts the inquiry and checks null street and website origin in PostgreSQL. |
| 02 | Email only | `tests/staff/delivery.mjs` 147–155, 191–238 | Email-only sample accepted. Removing email leaves no channel and is rejected. |
| 03 | Phone only | `tests/database/domain.test.ts` 8–36 | PARTIAL. Normalization tested with email. Successful phone-only website persistence NOT VERIFIED. |
| 04 | No answer | `tests/staff/operator.mjs` 103–110 | PARTIAL. NEW remains listed with a date. No explicit unsuccessful contact outcome. |
| 05 | Tomorrow at a specific time | `tests/staff/operator.mjs` 103–110 | PARTIAL. Dates only. Exact callback instant, due delivery and suppression NOT VERIFIED. |
| 06 | Price refusal | `tests/staff/operator.mjs` 60–71 | PARTIAL. LOST disappears from follow-up. Price reason, partial refusal and reopening NOT VERIFIED. |
| 07 | Return after a month | `tests/staff/crm.mjs` 137–170 | PARTIAL. Existing identity reused immediately. Month boundary NOT VERIFIED. |
| 08 | Two homes | `tests/staff/crm.mjs` 143–207 | Second property, foreign ownership denial and composite constraint. Selecting between homes in unified booking needs separate evidence. |
| 09 | Shared family phone | `tests/staff/crm.mjs` 123–135 | PARTIAL. Duplicate email rejected. Explicit creation of two people sharing a phone NOT VERIFIED. |
| 10 | Move house | `tests/staff/operator.mjs` 185–207, 300–311 | Material edits clear proof. Completed visit and job retain prior location. |
| 11 | Inbound call | — | NOT VERIFIED. Manual lead creation alone does not establish inbound channel or confirmed contact outcome. |
| 12 | Inbound SMS | — | NOT VERIFIED. Opening a text link is insufficient evidence of an incoming message. |
| 13 | Preliminary quote before booking | — | NOT VERIFIED. The baseline financial test requires a job. Verify an independent preview with zero financial documents. |
| 14 | Fresh Home Bundle | `tests/database/checks.ts` 52–135, `tests/database/finance.test.ts` 35–65, `tests/staff/operator.mjs` 139–144 | 27900 cents, package quantity and price rules, duplicate components and discount exclusion. Residential eligibility needs separate evidence. |
| 15 | Separate services | `tests/staff/crm.mjs` 229–245 | PARTIAL. Multiple job lines for dryer and waterproofing. Distinct duct and dryer lines through lead conversion NOT VERIFIED. |
| 16 | Missing or foreign property | `tests/staff/operator.mjs` 116–124, `tests/staff/crm.mjs` 142–170, 193–207 | Missing street prevents conversion. Foreign property denied. |
| 17 | Unconfirmed appointment | `tests/staff/operator.mjs` 192–207 | Changed site leaves visit SCHEDULED. Confirmation fails until renewed proof. |
| 18 | Solo Owner | `tests/staff/operator.mjs` 150–180, 211–285 | Links one profile, starts, submits, explicitly approves and checks actor. |
| 19 | Overlapping visits | `tests/staff/scheduling.mjs` 131–147, 250–261, 408–419 | Rejects conflicts including a competing write. Different-day active work requires a separate guard. |
| 20 | Travel | `tests/staff/scheduling.mjs` 135–149, 167–194 | Configured buffer changes slot availability. No automatic travel-time estimate. |
| 21 | Move appointment | `tests/staff/scheduling.mjs` 263–293, 420–462 | Reassignment and movement through UI and competing requests. Reconfirmation after time-only change needs separate evidence. |
| 22 | Cancel | `tests/staff/scheduling.mjs` 430–438, `tests/staff/operator.mjs` 287–299 | Competing move versus cancellation, return appointment cancelled with reason. |
| 23 | Customer absent | `tests/staff/scheduling.mjs` 545–562 | Confirms and records NO_SHOW with a reason. |
| 24 | Recommend additional work | `tests/staff/field.mjs` 250–271, 312–319 | Internal technician report with recommendation reviewed. Solo approval of extra scope is a separate case. |
| 25 | Accept additional work | `tests/staff/finance.mjs` 152–180 | SIMULATED. Internal proposal adds deep cleaning, duplicate rejected. No permission to activate commercial finance. |
| 26 | Decline additional work | `tests/staff/finance.mjs` 152–171 | SIMULATED. Declined proposal leaves deep cleaning outside job scope. |
| 27 | Return visit | `tests/staff/operator.mjs` 278–299 | Open job receives a distinct second visit, then cancellation. Actual second completion NOT VERIFIED. |
| 28 | Work without payment | `tests/staff/operator.mjs` 269–305 | Completed visit with OPEN job and zero invoices, followed by separate job close. Negative closure test without completed work NOT VERIFIED. |
| 29 | Partial payment | `tests/staff/finance.mjs` 214–230 | SIMULATED. $50 against $198. The historical $279 fixture differs. |
| 30 | Settle | `tests/staff/finance.mjs` 231–242 | SIMULATED. $148 settles the $198 example, replay leaves two entries. |
| 31 | Refund | `tests/staff/finance.mjs` 257–270 | SIMULATED. $5 against a linked original payment leaves $193 net. No customer credit policy inferred. |
| 32 | Next year | `tests/staff/crm.mjs` 137–170 | PARTIAL. Returning customer recognized. Annual boundary and maintenance reminders NOT VERIFIED. |
| 33 | Duplicate submit | `tests/staff/crm.mjs` 112–122, `tests/staff/operator.mjs` 126–148, `tests/staff/scheduling.mjs` 167–194 | Conversion has one winner, standalone job and booking repeat by key. Combined operation must be checked separately. |
| 34 | Database interruption | `tests/staff/delivery.mjs` 208–225, `tests/staff/scheduling.mjs` 150–165 | PARTIAL. Forced intake and booking rollbacks. Failure after customer and property creation in a unified transaction NOT VERIFIED. |
| 35 | Concurrent edit | `tests/staff/operator.mjs` 83–108, 188–191, `tests/staff/scheduling.mjs` 408–462 | Stale contact, assignment and property versions, conflicting dispatch writes. Same job from two live tabs needs separate evidence. |

## Targeted v1.0.1 checks

| ID | Scenario | Test path and lines at the baseline | Evidence and gap |
|---|---|---|---|
| 01 | Assign self | `tests/staff/operator.mjs` 150–180 | Owner profile linked, duplicate rejected, own appointment booked through API. |
| 02 | Start own visit | `tests/staff/operator.mjs` 211–217 | ARRIVED then IN_PROGRESS. Direct completion rejected. |
| 03 | Complete field work | `tests/staff/operator.mjs` 218–259 | Empty results rejected. Browser submits completed checklist with notes. |
| 04 | Explicit approval | `tests/staff/operator.mjs` 240–277 | Early approval and missing confirmation denied. Actor, self-approval and stages checked in PostgreSQL. |
| 05 | Single identity | `tests/staff/suite.mjs` 638–655, `tests/staff/operator.mjs` 150–153, 269–277 | Owner context reused through work and approval. |
| 06 | Deny technician self-approval | `tests/staff/field.mjs` 93–103 | Both field approval and dispatch self-approval forbidden. |
| 07 | Missing address | `tests/staff/delivery.mjs` 228–238, `tests/staff/operator.mjs` 72–84 | Website and manual inquiries can start without a street. |
| 08 | Complete details later | `tests/staff/operator.mjs` 83–102 | Browser phone edit, partial and complete address via API. Original street remains null. |
| 09 | Incomplete site | `tests/staff/operator.mjs` 116–124 | Conversion missing street rejected. |
| 10 | Complete but unchecked | `tests/staff/operator.mjs` 192–207 | Complete address after material change cannot be confirmed without proof. |
| 11 | Verified booking | `tests/staff/operator.mjs` 116–124, 150–180 | Explicit new property proof, assignment and confirmation. |
| 12 | Street edit | `tests/staff/operator.mjs` 188–207 | Case and spacing preserve proof. Real street edit invalidates it. |
| 13 | Unit edit | `tests/staff/operator.mjs` 192–207 | Unit change removes confirmation. |
| 14 | ZIP edit | `tests/staff/operator.mjs` 192–207 | ZIP, city and state change invalidate proof. Baseline accepts MA with CT ZIP 06032 on reconfirmation. ZIP mismatch handling NOT VERIFIED. |
| 15 | Reconfirmation | `tests/staff/operator.mjs` 200–207 | Same visit confirmed again after proof. |
| 16 | Historical site | `tests/staff/operator.mjs` 300–311 | Old visit and job retain terminal address after later edit. |
| 17 | Duplicate job | `tests/staff/operator.mjs` 126–138 | Concurrent calls return same ID. |
| 18 | Lost response | `tests/staff/operator.mjs` 133–148, `tests/staff/scheduling.mjs` 167–194 | Same-key replay, changed-body conflict, new intent and visit replay after restart. |
| 19 | Stale phone and address | `tests/staff/operator.mjs` 83–100 | Older edit denied, normalized phone retained. |
| 20 | Dated inquiry | `tests/staff/operator.mjs` 60–71, 103–124 | Upcoming, current, past and cleared date in list. LOST and converted excluded. Timed reminders need separate tests. |
| 21 | Resume | `tests/staff/operator.mjs` 211–259 | Restart retains IN_PROGRESS. Cross-midnight continuation NOT VERIFIED. |
| 22 | Transaction failure | `tests/staff/scheduling.mjs` 150–165, `tests/staff/crm.mjs` 112–113 | Forced booking receipt failure rolls back counts. Invalid ZIP prevents conversion. Conversion lock timeout NOT VERIFIED. |
| 23 | No phantom payment | `tests/staff/operator.mjs` 278–286 | Job remains OPEN, zero FinanceDoc records. |
| 24 | Finance disabled | `tests/staff/operator.mjs` 214–217, 259–269 | Finance and field detail denied, Owner still completes via dispatch. |
| 25 | Hosted scope simulation | `tests/staff/suite.mjs` 638–655 | SIMULATED. Restricted local grants, Owner scope and test session. No claim about hosted access. |

## Acceptance implications

Keep the original reference and working values separate. Revalidate ownership, location revision, time, crew and pricing when creating a reservation. Replays should return the committed receipt even when the time has since passed. Verify failure and retry through the same authenticated UI and check row counts independently.

Use Eastern civil dates with explicit DST validation. The legacy fixed 10 AM appointment on the current date can already be in the past. A deterministic isolated clock must preserve the live guard. Calendar availability and the ability to start work are different checks. Apply the active-worker invariant on first start, resume and a rejected report's return to field work.

Only 907 single-state Census ZIP proxies are documented in [statewide coverage](STATEWIDE.md). A missing hint does not establish an out-of-area property. Distinguish incomplete, mismatch requiring review and explicitly confirmed. Verify leading zeros, a known mismatch and an unlisted but reviewed location. Never price travel from the lookup.

## Candidate results

Historical RC1. See [RC2 results](#rc2-results) below for the current assessment.

Results refer to synthetic data. PASS indicates an observed assertion or workflow, PARTIAL records a narrower path, SIMULATED uses controlled time, financial or messaging inputs. BLOCKED marks a disabled capability. NOT VERIFIED indicates missing evidence. Results do not certify an operating deployment.

| Prior case | Result | Candidate evidence beyond the historical map |
|---|---|---|
| 01 | PASS | web form without a street through job close |
| 02 | PASS | email-only submission |
| 03 | PARTIAL | phone-only manual intake and normalized storage |
| 04 | PASS | No answer retained with a scheduled callback |
| 05 | PASS | tomorrow 09:30 ET and snooze to 09:45 |
| 06 | PASS | partial and final refusals require reasons |
| 07 | PARTIAL | returning inquiry immediately, no month-long wait |
| 08 | PASS | two properties with one customer and retained typed street |
| 09 | PASS | two people deliberately sharing a phone |
| 10 | PASS | original location retained on completed records |
| 11 | SIMULATED | inbound call logged as a note |
| 12 | SIMULATED | inbound SMS logged as a note |
| 13 | PASS | preliminary amount before a financial record |
| 14 | PASS | standard $279 package and commercial individual scope |
| 15 | PARTIAL | multiple service lines in legacy test, separate duct and dryer totals need follow-up |
| 16 | PASS | absent address and mismatched customer/property |
| 17 | PASS | edited address invalidates confirmation |
| 18 | PASS | single Owner with linked worker profile |
| 19 | PASS | overlap rejected in mobile dialog and transaction |
| 20 | PASS | manual buffers and adjacency in staff suite |
| 21 | PASS | mobile move with reason, no field reset on conflict |
| 22 | PASS | visit and job cancellation, linked requalification |
| 23 | PASS | NO_SHOW retains reason |
| 24 | PASS | staff recommendation review |
| 25 | PASS | explicit approval then active visit performance and approval |
| 26 | PASS | customer withdrawal with retained approval, synthetic declined finance proposal |
| 27 | PARTIAL | rebooked return slot, second field approval not replayed |
| 28 | PASS | job completed with no financial document |
| 29 | SIMULATED | partial payment in test ledger |
| 30 | SIMULATED | settlement in test ledger |
| 31 | SIMULATED | linked reversal tests only |
| 32 | PARTIAL | two future reminders including next year, no annual live visit |
| 33 | PASS | repeated booking after committed response loss |
| 34 | PARTIAL | forced failure and late booking rejection with unchanged counts, no infrastructure outage |
| 35 | PASS | two independent pages, stale version rejected |

### Owner workflow set

The 25 rows above map directly by ID to the restricted operator suite and the integrated run. 01–19 PASS on the respective baseline assertions, including address invalidation and replay. 20 PASS for date filters and timed callbacks. 21 PASS for restart, SIMULATED across midnight. 22 PASS for forced rollback, NOT VERIFIED for a physical database outage. 23 PASS with zero finance records. 24 PASS with finance denied under restricted grants. 25 SIMULATED locally. The restricted test runs with the new desk disabled. These are not 25 separate human sessions.

### Integrated workflows

| Case | Status | Evidence |
|---|---|---|
| A | PASS | Actual browser intake without a street, contact, verified booking, Calendar, arrival, start, submit, approve and separate close. Appointment date advanced in the fixture. |
| B | SIMULATED | Real rows and one MOCK delivery after advancing the due time, successful conversation logged. |
| C | PASS | Existing customer, two sites. Entering the street before linking preserves it. |
| D | PASS | Fresh Home Bundle for 950 sq ft, one HVAC system and a standard vent. |
| E | PASS | Individual synthetic quote for 3,200 sq ft commercial property with three systems and no date. |
| F | PASS | 409 conflict, entered time retained and later rescheduled. |
| G | PASS | Cancellation preserved, new appointment ID, job cancelled and linked successor created. |
| H | PASS | Proposal, consent, stale visit refusal, performance and approved report. Separate withdrawal before execution. Calendar total 31400 cents. |
| I | PASS | Two pages tried to change the same job. The stale one was refused. |
| J | PASS | Discarded successful HTTP response, retried same intent and checked one linked job and visit. |
| K | PASS | Reload during active work, after callback and after close. |
| L | PASS | Single Owner selectable and preassigned, with separate field approval. |
| M | PARTIAL | Multiple staff schedules, crew database guard and concurrent planner tests. No live simultaneous crew trial. |
| N | SIMULATED | Shifted an active fixture to yesterday, resumed via My Day and approved. No overnight wait. |
| O | PARTIAL | Chromium workflow repeated at 320, 360, 375, 390, 393, 402, 414 and 430 px. Automated workday with isolated fixture and SQL checks. No physical keyboard or independent human workday. |

### Revision 2 findings

| Finding | Status | Boundary |
|---|---|---|
| CRM-01 | PASS | Exclusive crew trigger and common start service, continuation across dates. |
| CRM-02 | PASS | Linking preserves a typed address. A deliberate site replacement needs confirmation. |
| CRM-03 | PASS | Partial keeps callbacks, final cancels them, successor preserves closed record. |
| CRM-04 | PASS | Past booking rejected after conversion steps and related counts unchanged. Create, move and confirmation share server time rules. |
| CRM-05 | PARTIAL | Original, current and performed services separated. Replace an unstarted cancelled scope via linked inquiry. No destructive rewrite of accepted lines. |
| CRM-06 | PASS | Undated job, explicit waiting state and subsequent scheduling. |
| CRM-07 | PARTIAL | Cancellation, rebooking and linked requalification. No historical cohort analytics. |
| CRM-08 | PARTIAL | Approved extras and preview totals verified. No live balance projection. |
| CRM-09 | BLOCKED | Credit policy excluded. Existing synthetic invoice state tests retained. |
| CRM-10 | SIMULATED | Internal ledger references and reversal tests. No external settlement. |
| CRM-11 | PARTIAL | State checks, manual missing-code review in booking and individual pricing. Legacy property confirmation uses a combined prompt. |
| CRM-12 | PARTIAL | Height and geometry measured. Legacy dialog parity and physical keyboard acceptance remain open. |
| CRM-13 | PARTIAL | Real Eastern time, warnings on stale appointments and refresh on focus. No production demo clock. An unattended open page can age. |

## RC2 results

This matrix supersedes the original candidate outcomes for the stated assertions. Execution combines the integration suite, the migration rehearsal on `32e88ef` and independent local walkthroughs. [Scope and risk decisions](CRM2_RC2.md) apply. A check may cover several rows. SIMULATED marks intentionally artificial dates, delivery, scope or money. The calendar rollover in CRM-13 is synthetic. The tested clock behavior and time guards are real.

| Case | Requirement | RC1 | RC2 | Observed boundary | Main evidence |
|---|---|---|---|---|---|
| Business 01 | Website request without street | PASS | PASS | web form without a street through job close | staff/operations |
| Business 02 | Email only | PASS | PASS | email-only submission | staff/delivery |
| Business 03 | Phone only | PARTIAL | PASS | Phone-only website POST persisted a normalized phone and no email, kept leading ZIP zeros and replayed the same receipt after rollback. | rc2-rehearsal |
| Business 04 | No answer | PASS | PASS | No answer retained with a scheduled callback | staff/operations |
| Business 05 | Tomorrow at a specific time | PASS | PASS | tomorrow 09:30 ET and snooze to 09:45 | operations + rc2-reminders |
| Business 06 | Price refusal | PASS | PASS | partial and final refusals require reasons | staff/operations |
| Business 07 | Return after a month | PARTIAL | SIMULATED | One-month-old converted fixture. Reused customer and Unit 3 in a new order, with explicit address verification. Calendar age was seeded. | rc2-rehearsal |
| Business 08 | Two homes | PASS | PASS | two properties with one customer and retained typed street | staff/crm + operations |
| Business 09 | Shared family phone | PASS | PASS | two people deliberately sharing a phone | staff/operations |
| Business 10 | Move house | PASS | PASS | original location retained on completed records | staff/operator |
| Business 11 | Inbound call | SIMULATED | SIMULATED | inbound call logged as a note | staff/operations |
| Business 12 | Inbound SMS | SIMULATED | SIMULATED | inbound SMS logged as a note | staff/operations |
| Business 13 | Preliminary quote before booking | PASS | PASS | preliminary amount before a financial record | staff/operations |
| Business 14 | Fresh Home Bundle | PASS | PASS | standard $279 package and commercial individual scope | staff/operations |
| Business 15 | Separate services | PARTIAL | PASS | Owner replaced the bundle with separate duct and dryer lines for $319. The old $279 snapshot, approval, customer and slot were checked. | staff/operations |
| Business 16 | Missing or foreign property | PASS | PASS | absent address and mismatched customer/property | staff/crm + operator |
| Business 17 | Unconfirmed appointment | PASS | PASS | edited address invalidates confirmation | staff/crm + operator |
| Business 18 | Solo Owner | PASS | PASS | single Owner with linked worker profile | staff/crm + operator |
| Business 19 | Overlapping visits | PASS | PASS | overlap rejected in mobile dialog and transaction | staff/scheduling |
| Business 20 | Travel | PASS | PASS | manual buffers and adjacency in staff suite | staff/scheduling |
| Business 21 | Move appointment | PASS | PASS | mobile move with reason, no field reset on conflict | staff/operations |
| Business 22 | Cancel | PASS | PASS | visit and job cancellation, linked requalification | staff/operations |
| Business 23 | Customer absent | PASS | PASS | NO_SHOW retains reason | staff/scheduling |
| Business 24 | Recommend additional work | PASS | PASS | staff recommendation review | staff/field |
| Business 25 | Accept additional work | PASS | PASS | explicit approval then active visit performance and approval | staff/operations |
| Business 26 | Decline additional work | PASS | PASS | customer withdrawal with retained approval, synthetic declined finance proposal | staff/operations |
| Business 27 | Return visit | PARTIAL | PASS | Restricted Owner suite checks two completed visits with independent report approvals on one open job and a separate cancelled slot. | staff/operator |
| Business 28 | Work without payment | PASS | PASS | job completed with no financial document | staff/crm + operator |
| Business 29 | Partial payment | SIMULATED | SIMULATED | partial payment in test ledger | staff/finance |
| Business 30 | Settle | SIMULATED | SIMULATED | settlement in test ledger | staff/finance |
| Business 31 | Refund | SIMULATED | SIMULATED | linked reversal tests only | staff/finance |
| Business 32 | Next year | PARTIAL | SIMULATED | A separate inquiry reused a year-old synthetic identity and property. Future callbacks exercised. No automatic annual booking. | rc2-rehearsal |
| Business 33 | Duplicate submit | PASS | PASS | repeated booking after committed response loss | staff/operations |
| Business 34 | Database interruption | PARTIAL | PASS | Connection interrupted during conversion and on intake in a disposable database. HTTP 503, unchanged data, safe replay. | rc2-rehearsal |
| Business 35 | Concurrent edit | PASS | PASS | two independent pages, stale version rejected | staff/operations |
| v1.0.1 01 | Assign self | PASS | PASS | Owner profile linked, duplicate rejected, own appointment booked through API. | staff/operator |
| v1.0.1 02 | Start own visit | PASS | PASS | ARRIVED then IN_PROGRESS. Direct completion rejected. | staff/operator |
| v1.0.1 03 | Complete field work | PASS | PASS | Empty results rejected. Browser submits completed checklist with notes. | staff/operator |
| v1.0.1 04 | Explicit approval | PASS | PASS | Early approval and missing confirmation denied. Actor, self-approval and stages checked in PostgreSQL. | staff/operator |
| v1.0.1 05 | Single identity | PASS | PASS | Owner context reused through work and approval. | staff/operator |
| v1.0.1 06 | Deny technician self-approval | PASS | PASS | Both field approval and dispatch self-approval forbidden. | staff/field |
| v1.0.1 07 | Missing address | PASS | PASS | Website and manual inquiries can start without a street. | staff/operator |
| v1.0.1 08 | Complete details later | PASS | PASS | Browser phone edit, partial and complete address via API. Original street remains null. | staff/operator |
| v1.0.1 09 | Incomplete site | PASS | PASS | Conversion missing street rejected. | staff/operator |
| v1.0.1 10 | Complete but unchecked | PASS | PASS | Complete address after material change cannot be confirmed without proof. | staff/operator |
| v1.0.1 11 | Verified booking | PASS | PASS | Explicit new property proof, assignment and confirmation. | staff/operator |
| v1.0.1 12 | Street edit | PASS | PASS | Material address edit resets visit and site proof and clears instructions. Whitespace edits preserve proof. | staff/operator |
| v1.0.1 13 | Unit edit | PASS | PASS | Unit change removes confirmation. | staff/operator |
| v1.0.1 14 | ZIP edit | PASS | PASS | Restricted operator fixture invalidates proof. V2 separately flags a CT ZIP entered for MA. No deliverability assertion. | staff/operator |
| v1.0.1 15 | Reconfirmation | PASS | PASS | Same visit confirmed again after proof. | staff/operator |
| v1.0.1 16 | Historical site | PASS | PASS | Old visit and job retain terminal address after later edit. | staff/operator |
| v1.0.1 17 | Duplicate job | PASS | PASS | Concurrent calls return same ID. | staff/operator |
| v1.0.1 18 | Lost response | PASS | PASS | Same-key replay, changed-body conflict, new intent and visit replay after restart. | staff/operator |
| v1.0.1 19 | Stale phone and address | PASS | PASS | Older edit denied, normalized phone retained. | staff/operator |
| v1.0.1 20 | Dated inquiry | PASS | PASS | Date filters and scheduled callbacks checked independently. | staff/operator |
| v1.0.1 21 | Resume | PASS | PASS | Restart retains active work. The separate midnight check is simulated in N. | staff/operator |
| v1.0.1 22 | Transaction failure | PASS | PASS | Forced failure, disconnected intake and interrupted booking. Digest checks and successful replay. Hosted failover NOT VERIFIED. | rc2-rehearsal |
| v1.0.1 23 | No phantom payment | PASS | PASS | Job remains OPEN, zero FinanceDoc records. | staff/operator |
| v1.0.1 24 | Finance disabled | PASS | PASS | Finance and field detail denied, Owner still completes via dispatch. | staff/operator |
| v1.0.1 25 | Hosted scope simulation | SIMULATED | SIMULATED | Restricted local grants, Owner scope and test session. No claim about hosted access. | staff/suite |
| A | Website to completed job | PASS | PASS | Website without street, booking, arrival, checklist, return for correction, second submission and approval, separate close. Fixture date advanced. | staff/operations |
| B | Follow-up reminder | SIMULATED | SIMULATED | MOCK dispatch, due operation, locks, reschedule, suppression, downtime, retries and unknown outcomes. Real callback transport excluded. | operations + rc2-reminders |
| C | Two properties | PASS | PASS | Existing customer, two sites. Entering the street before linking preserves it. | staff/operations |
| D | Fresh Home Bundle | PASS | PASS | Fresh Home Bundle for 950 sq ft, one HVAC system and a standard vent. | staff/operations |
| E | Individual quote | PASS | PASS | Individual synthetic quote for 3,200 sq ft commercial property with three systems and no date. | staff/operations |
| F | Reschedule conflict | PASS | PASS | 409 conflict, entered time retained and later rescheduled. | staff/operations |
| G | Cancel and rebook | PASS | PASS | Cancellation preserved, new appointment ID, job cancelled and linked successor created. | staff/operations |
| H | Additional work | PASS | PASS | Proposal, consent, stale visit refusal, performance and approved report. Separate withdrawal before execution. Calendar total 31400 cents. | staff/operations |
| I | Stale tab | PASS | PASS | Two pages tried to change the same job. The stale one was refused. | staff/operations |
| J | Response loss | PASS | PASS | Discarded successful HTTP response, retried same intent and checked one linked job and visit. | staff/operations |
| K | Reload | PASS | PASS | Reload during active work, after callback and after close. | staff/operations |
| L | Assign to self | PASS | PASS | Single Owner selectable and preassigned, with separate field approval. | staff/operations |
| M | Multiple technicians | PARTIAL | PARTIAL | Concurrent planner requests and crew guard tested. Two sessions share one Owner. A live crew shift is outside scope. | staff/scheduling |
| N | Midnight | SIMULATED | SIMULATED | Shifted an active fixture to yesterday, resumed via My Day and approved. No overnight wait. | staff/operations |
| O | Mobile workday | PARTIAL | PARTIAL | Independent Codex workday at 390 px and automated paths across eight widths. No physical keyboard or field shift. | operations + layout |
| CRM-01 | Exclusive active crew | PASS | PASS | Exclusive crew trigger and common start service, continuation across dates. | staff/operations |
| CRM-02 | Link site | PASS | PASS | Linking preserves a typed address. A deliberate site replacement needs confirmation. | staff/operations |
| CRM-03 | Refusal scope | PASS | PASS | Partial keeps callbacks, final cancels them, successor preserves closed record. | staff/operations |
| CRM-04 | Past booking | PASS | PASS | Past booking rejected after conversion steps and related counts unchanged. Create, move and confirmation share server time rules. | staff/operations |
| CRM-05 | Service changes | PARTIAL | PASS | Unstarted booking replaced atomically with approval, history and slot. Stale or unapproved edits refused. Later scope uses additions or a separate order. | staff/operations |
| CRM-06 | No date | PASS | PASS | Undated job, explicit waiting state and subsequent scheduling. | staff/operations |
| CRM-07 | Rebooking | PARTIAL | PASS | Same job return, cancelled slot, successor, new booking with a known identity. No cohort reporting implied. | staff/operations |
| CRM-08 | Totals | PARTIAL | PARTIAL | Explicit consent, withdrawal, performance and cents checked. Authorized additions included in preliminary total. No live financial balance. | staff/operations |
| CRM-09 | Credit | BLOCKED | BLOCKED | Credit policy excluded. Existing synthetic invoice state tests retained. | staff/finance |
| CRM-10 | Payments | SIMULATED | SIMULATED | Internal ledger references and reversal tests. No external settlement. | staff/finance |
| CRM-11 | ZIP review | PARTIAL | PARTIAL | 907 single-state Census codes reconciled. Border, missing hints, address edits, unit, city variants and confirmation checked. USPS completeness NOT VERIFIED. | schedule.test + staff |
| CRM-12 | Booking layout | PARTIAL | PARTIAL | Matched mobile comparison, interrupted submit, sticky actions, reduced height, zoom sizing and owner walkthrough. No physical device. | operations + layout |
| CRM-13 | Current day | PARTIAL | PASS | Clock updates without background network activity, warns about aging data. Eastern rollover simulated. Server rejects past booking. Refresh for peer changes. | operations + layout |
