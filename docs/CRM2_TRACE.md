# CRM 2.0 · historical business scenario trace

This independent source review maps the two ID sets in [the business audit](CRM_BUSINESS_AUDIT.md) to executable assertions in commit `6d6dc4b` (PR #27). Line numbers refer to that commit. Use `git show 6d6dc4b:tests/staff/operator.mjs` to inspect the original source if the integration changes a test. Requirements covered include R-04, R-05, R-07 through R-09, R-11 through R-13 and R-17.

**Execution status for this review is NOT VERIFIED for every row.** It is a source map. Check the candidate run log and database observations separately before assigning a runtime PASS. The private historical S replay in the audit was outside this review. A suite name alone does not prove a scenario. PARTIAL identifies a narrower assertion. NOT VERIFIED indicates missing evidence for the requested behavior. SIMULATED refers to isolated internal workflows only. No real messages, charges, changes to hosted data or credentials are needed.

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
