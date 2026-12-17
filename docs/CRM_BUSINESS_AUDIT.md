# CRM business audit · v1.0.1 candidate

The baseline mixed operational gaps with test-only features. INTERNAL in the previous column means a successful internal control. PASS now describes only the stated test. 25 passed, 9 partial, one blocked in the original set. The 25 targeted candidate checks passed locally. Previous targeted outcomes refer to baseline capabilities where no identical test existed.

Evidence from disposable PostgreSQL 17, synthetic users, no external delivery or live billing:

- S: owner replay of previous scenario script, private local rc101/retest.txt. Website POSTs through loopback, manual CRM, injected property lock timeout, Eastern clock gap and fold, isolated ledger. No actual month or year elapsed.
- O: [operator tests](../tests/staff/operator.mjs) after applying launch grants in [staff suite](../tests/staff/suite.mjs). Restricted CRM with synthetic authentication and restart. Assignment via API, corrections and approval via browser and API. Not a hosted deployment.
- D: [scheduling integration](../tests/staff/scheduling.mjs) with concurrent writers and assignment scope.
- F: [field](../tests/staff/field.mjs) and [finance](../tests/staff/finance.mjs) suites. Internal multi-role controls only. Rows 24–26 and 29–31 remain unavailable on the hosted service.
- See [workflow](OWNER_OPERATOR_WORKFLOW.md) and [gaps](CRM_GAP_ANALYSIS.md). No separate ARCHIVED Lead state exists. Only NEW, CONTACTED and QUALIFIED with dates qualify. The visit restart test does not simulate every historic staffing pattern.

## Previous scenarios

ID | Scenario | Previous | Current | Expectation | Observed | Evidence
---|---|---|---|---|---|---
1 | Accept no street | PASS | PASS | Keep intake open | 200 NEW, street null | S
2 | Email only | PASS | PASS | One channel sufficient | Email 200, neither 400 | S
3 | Phone only | PASS | PASS | One channel sufficient | Phone MA and both channels RI accepted | S
4 | No answer | FAIL | PASS | Keep dated NEW visible | Note saved and one matching callback | S O
5 | Tomorrow at a time | PARTIAL | PARTIAL | Schedule timed call | Date retained, time rejected | S O
6 | Price refusal | PARTIAL | PARTIAL | Retain reason and permit later follow-up | Note and LOST accepted, reopen rejected | S
7 | Repeat after month | PARTIAL | PARTIAL | Recognize prior customer | New lead linked immediately, no elapsed-month test | S
8 | Two homes | PASS | PASS | Separate sites under same person | Second property and job accepted, wrong owner denied | S
9 | Shared family phone | PASS | PASS | Review duplicates | 400 then explicit review 200 | S
10 | Customer moves | FAIL | PASS | Reconfirm and protect history | Pending stage reset, closed site stayed frozen | S O
11 | Inbound call | PARTIAL | PARTIAL | Record origin | Manual lead with Call note only | S
12 | Inbound SMS | PARTIAL | PARTIAL | Record origin | Manual lead with SMS note only | S
13 | Preliminary quote | FAIL | BLOCKED | Quote before job | No job rejected, internal estimate with job accepted. Hosted finance disabled | S O
14 | Fresh Home | PARTIAL | PASS | One bundle with no duplicated component | 27900 cents accepted internally, overlap rejected at job entry | S
15 | Separate services | PARTIAL | PARTIAL | Carry all services | Standalone duct and dryer accepted, one quick lead service | S
16 | Missing site | PASS | PASS | Require property for job | No street or site 400, foreign property 403 | S
17 | Unconfirmed visit | FAIL | PASS | Block dispatch | Provisional slot allowed, confirmation 400 until verified | S O
18 | Owner solo | FAIL | PASS | Finish as one identity | Off denies linking, enabled owner submits and approves own revision | S O
19 | Overlap | PASS | PASS | Reject same worker | Conflicting slot 409 | S D
20 | Travel | PARTIAL | PARTIAL | Allow enough travel | 30 min buffer conflicts, zero permits cross-state adjacency | S
21 | Move | PASS | PASS | Reconfirm moved visit | 13:00 move returned SCHEDULED | S
22 | Cancel | PASS | PASS | Release before work | Cancellation accepted with reason | S
23 | Absent customer | PASS | PASS | Record absence | Confirmed then NO_SHOW 200 | S
24 | Extra work | INTERNAL | PASS | Document recommendation | Staff report reviewed, no automatic order | F
25 | Accept extra | INTERNAL | PASS | Add once | Approved proposal added deep, duplicate rejected | F
26 | Decline extra | INTERNAL | PASS | Leave job unchanged | Decline left deep outside scope | F
27 | Return visit | INTERNAL | PASS | Keep job open | Second booking on same open job, test slot then cancelled | O
28 | Work unpaid | PARTIAL | PARTIAL | Keep work independent of payment | Visit completed, job open, no invoice. Administrative completion without visit still possible | O S
29 | Partial payment | INTERNAL | PASS | Record partial balance | Synthetic 5000 of 27900 cents | S F
30 | Settle | INTERNAL | PASS | Reach paid | Synthetic additional 22900 cents, PAID | S F
31 | Refund | INTERNAL | PASS | Preserve refund trail | Synthetic 500 refund, net 27400 | S F
32 | Next year | PARTIAL | PARTIAL | Reuse identity | Immediate follow-on inquiry linked, no annual automation or elapsed year | S
33 | Double submit | FAIL | PASS | One result per operation | One conversion, one visit and one standalone ID across duplicate calls | S O D
34 | DB interruption | PASS | PASS | No partial conversion | Blocked property writer timed out. Zero people, sites, jobs or visits. Lead stayed qualified | S D
35 | Concurrent edit | FAIL | PASS | Reject stale submissions | Two dated writes 200 and 409. Stale address preserved newer phone | S O

## Targeted regressions

ID | Scenario | Previous | Current | Expectation | Observed | Evidence
---|---|---|---|---|---|---
1 | Assign self | FAIL | PASS | One linked resource | Linked active owner booked, duplicate profile 409 | O
2 | Start own visit | FAIL | PASS | Allow after verification | ARRIVED then IN_PROGRESS | O
3 | Complete field work | FAIL | PASS | Require answers and notes | Invalid report 400, browser submitted valid report | O
4 | Explicit approval | FAIL | PASS | Separate decision | Premature and unconfirmed denied. Actor, from, to and selfApproval recorded | O
5 | One account | FAIL | PASS | Complete without second login | Same Owner completed the visit | O
6 | No technician self-approval | PASS | PASS | Deny both routes | Field and dispatch approvals 403 | F
7 | Lead without address | PASS | PASS | Allow inquiry | Website and manual intake succeeded | S O
8 | Complete by phone | FAIL | PASS | Edit later | Phone edited in mobile UI, partial then complete address stored via API | O
9 | Incomplete site | PARTIAL | PASS | No confirmation | Missing street blocked at conversion, no site for job | O S
10 | Full but unchecked | FAIL | PASS | No confirmation | Property without proof blocked | S O
11 | Verified booking | PARTIAL | PASS | Permit valid confirmation | Active resource and verified address accepted | O
12 | Street edit | FAIL | PASS | Invalidate | SCHEDULED and confirmation denied | O
13 | Unit edit | NOT VERIFIED | PASS | Invalidate | Unit changed to 5B, proof cleared | O
14 | ZIP edit | NOT VERIFIED | PASS | Invalidate | ZIP, city and state edits each reset proof | O
15 | Reconfirm | FAIL | PASS | Recover without deletion | Same appointment confirmed again | O
16 | History | NOT VERIFIED | PASS | Freeze terminal site | Visit and job retained prior street | O
17 | Duplicate job | FAIL | PASS | Single insert | Concurrent requests returned same ID | O S
18 | Lost response | FAIL | PASS | Safe replay | Reissued payload returned same ID, changed data 409, new key accepted | O
19 | Stale phone/address | FAIL | PASS | Reject stale address | 409 and original working phone intact | O
20 | New dated inquiry | FAIL | PASS | Include all open dates | Upcoming, today, overdue, cancellation and reassignment verified. Lost and converted absent | O
21 | Resume | FAIL | PASS | Continue existing started work | Restart preserved in-progress visit and allowed submission. No live legacy case modified | O
22 | Transaction failure | PASS | PASS | Atomic rollback | Conversion lock failure preserved source. Booking failure preserved counts | S D
23 | No phantom payment | PARTIAL | PASS | No financial side effect | No finance document, no finance rights, open job | O
24 | Finance off | FAIL | PASS | Finish without finance | Finance and field API denied, visit completed | O
25 | Hosted feature scope | FAIL | PASS | Run under restricted CRM grants | Launch SQL, Owner allowlist and restricted UI. Local MFA and MOCK transport | O
