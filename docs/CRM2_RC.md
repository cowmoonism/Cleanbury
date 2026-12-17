# CRM 2.0 integration candidate · historical RC1

**Superseded by [RC2](CRM2_RC2.md).** Use the [six-migration drill and restricted rollback grants](CRM2_REHEARSAL.md). Disabling the UI alone leaves unsafe writes available.

**Decision · GO for isolated evaluation only. NO GO for hosted use.** No public pages, business rates, secrets, DNS, infrastructure, live requests or actual communications are part of this change. Baseline main and v1.0.0 identified the same commit 28c7b89. No attempt to infer a running Render SHA from that tag. Prior drafts #27 at 6d6dc4b and #28 at 1ad0bd8 remain independent. The integration adapts #27's location proof, job receipt, staff linkage, field checklist and explicit self-approval. #28 supplies interaction targets, not runtime data or a second authorization model.

## How to evaluate

The prepared local workstation has a separate loopback demo. See its private launch instructions. The acceptance archive contains synthetic images only and cannot sign in. To reproduce in a separate CI machine, use the pinned Node and container versions, clean ephemeral cluster, antivirus scanner and ordered steps in .github/workflows/static-checks.yml. Do not point the harness at an existing database. Run the database drill before the staff suite. It provisions roles and fixtures. The staff harness creates an invited synthetic Owner, enrolls MFA, tests the old interface, exercises restricted grants, reapplies development grants only on the test database, and restarts the built server with CRM_V2 and OWNER_OPERATOR set to enabled. CRM2_SHOTS=yes is optional only here. Only test and development with MOCK are eligible for the desk. Restricted and hosted requests cannot select it.

1. Sign in as the test Owner, then open Dashboard. Review unassigned visits, new requests and callback queues. Follow the lead link and record a result. A call or text link alone never records contact.
2. Save working details or supply them directly in Book job. Confirm the property with the customer. Linking a customer does not replace the typed site. Choosing a saved property requires deliberate replacement. Reconfirm after material edits. An unmatched ZIP within a supported range needs manual review. The Census list is incomplete.
3. Select the current scope, standard characteristics or a documented individual price. Review the preliminary amount. An unscheduled job gets no assignment until a visit exists. Travel buffers are manual. Use Technicians for hours and My Day for your route.
4. Mark arrival, start the visit, then use Job & additions to record any separate proposal, customer decision and performance during that visit. Complete the checklist. Approve your work separately. Close the job explicitly. No payment is implied. A closed inquiry can start a linked qualification without reopening historical records.

## Data and control boundaries

The existing authenticated POST route revalidates the actor, active user, session, MFA, role and origin. Authorization, existing lock and related writes share the transaction. Reads return private responses. A UUID receipt binds the actor and request digest. A replay returns the original identifiers. Version checks protect concurrent changes. ReturnInquiry keeps original and successor references separate. Original lead intake and JobLine snapshots stay intact. Price preview is recomputed using current ServicePrice rows, eligible single discounts and integer USD cents. It is not an approved estimate. No new vendor or npm dependency.

| Entity | Authorized paths and consequences |
|---|---|
| Lead | NEW → CONTACTED after an attempt. Booking requires a successful conversation, qualification and verified site. QUALIFIED → CONVERTED in the booking transaction. Partial refusal retains follow-ups. Final refusal requires a reason and records LOST. A return links a new lead to a lost inquiry or cancelled job. |
| Callback | Open → Snoozed, rescheduled Open or Completed. Terminal lead status cancels live callbacks. A new operation identifier prevents claiming superseded events. Eastern civil inputs must round-trip uniquely. Leases and outcomes use existing delivery tables. Only the MOCK worker claims follow-ups. |
| Job | OPEN → IN_PROGRESS → COMPLETED, with explicit close after an approved visit. When still OPEN the close transaction records both transitions. Cancellation requires a reason, no approved visit and no open visit. Incomplete scope requires an explicit disposition. Proposed extras block closure. Approved extras require either a recorded withdrawal before execution or execution tied to an approved visit. |
| Visit | SCHEDULED → CONFIRMED → EN_ROUTE or ARRIVED → IN_PROGRESS ↔ PAUSED → SUBMITTED → COMPLETED. Change requests resume execution under the same crew guard. Cancellation and absence follow the existing transition table. Rebooking creates another visit. Assignment history is preserved. RunningCrew reserves each active technician across dates. |
| Estimate | Internal draft and review follow the existing Finance module. Sending, acceptance, decline, expiry and conversion retain independent authorization and revision checks. |
| Invoice | Existing internal issue, correction and void lifecycle stays separate from payment entries. |
| Payment | Only synthetic receipts and linked reversals in the existing isolated tests. No automatic settlement. Credit, tax decisions, commercial documents, refunds, processor integration and external delivery remain blocked for release. |

## Migration and rollback

1. Before any future rollout require authorization, a tested independent backup and encrypted key recovery. Compare the migration checksums and all existing grants. Check for unassigned or overlapping active crews, unfinished reports, stale sites, duplicate operator profiles and unmatched ZIPs in an authorized aggregate preflight. Do not import test fixtures.
2. In the isolated drill apply the owner workflow, operations, work resolution and withdrawal migrations in timestamp order. Existing closed job and visit addresses are pinned. Review the provenance of legacy snapshots. No destructive resets. The crew backfill fails closed on collisions. Use separate migration credentials and restricted roles. Apply launch-access last only in the restricted simulation. The production grants deliberately cannot run this desk.
3. Keep both flags off until post-restore and role tests pass. Enable locally for one verified Owner with a linked technician profile, shift data and MOCK only. Review alerts, callback state and job history before broadening scope. Do not turn the local gate into a production switch.
4. On errors stop new v2 writes, inspect outstanding receipts, due callbacks and active visits, disable CRM_V2 and restart web and worker together. Keep the schema, audit trail and additive data. The legacy UI does not resolve new reminders or additions. Reconcile those manually before continuing work. Restore from backup only under a separate incident decision. Do not roll backwards by dropping records.

## Verification and resources

The new authenticated browser test in tests/staff/operations.mjs compares interface outcomes, PostgreSQL rows and linked views. The acceptance matrix extends [the historical source map](CRM2_TRACE.md). A local Chromium run measured 143 layouts on 13 surfaces, 352 focused controls and 26 axe scans at desktop and mobile widths. The short keyboard viewport is simulated. The browser capture at 390 × 844 measured initial page height 2,372 px and filled height 2,448 px, scrolling 1,528 and 1,604 px. Revision 2 measured 2,625 and 2,634 px. These fixtures differ. The no-address path changes nine fields including date and time, checks two boxes and submits. The old benchmark used six changes and three clicks. Explicit customer, property and eligibility checks take priority. No assertion of native iPhone acceptance.

Local PostgreSQL 17 at 0.30 CPU and 256 MiB, built Next on Windows, same synthetic MFA session and 200 ms think time. After the mixed browser exercise, one client made 25 overview requests with p95 147.14 ms. Four clients made 100 requests with p95 165.94 ms and p99 283.51 ms. Zero request errors. Sampled peaks were 486.14 MiB web RSS, 82.21 MiB PostgreSQL, 12.60% Docker CPU and ten database sessions. Four samples per profile are indicative. Windows RSS is not Render cgroup usage. The small margin to 512 MiB blocks capacity sign-off. No claim about sustained load or independent active sessions. The approved $21.50 monthly plan remains unchanged.

A second local probe with a 224 MiB Node old-space limit peaked at 281.04 MiB web RSS, 83.70 MiB database memory, 6.56% sampled database CPU and ten sessions. All 125 overview requests succeeded. The one-client and four-client p95 values were 363.03 and 865.96 ms. Local conditions differed, so these measurements do not isolate the effect of the limit. No deployment settings changed.

## Independent review

- Database review found the report-return path into active work. PostgreSQL now checks it across dates and reserves a worker even if another endpoint writes the transition.
- Business review distinguished partial refusal, final loss, requalification, actual work and customer authorization. The desk now tracks those separately and checks the exact visit revision.
- Security review required defensive checks on previous APIs, minimum rates, stored property changes, live identity and partial completion. No external audit or live credential inspection.
- Responsive review added geometry, keyboard, focus and axe assertions. Removing the shared metrics style fixed unreadable CMS counts. The empty framework route announcer is outside the CRM alert boundary.
- The separate owner walkthrough examined synthetic browser images and handlers. It identified clipped lead columns, unsaved form loss, stale amounts, historical addresses and weak action priority. Those corrections supplement scripted testing. No claim of independent physical device or human business acceptance.

## Remaining release risks

P0 none observed in this isolated run. P1 hosted access and grants, callback transport and retention, verified memory margin, scope amendment after irreversible field work and independent live-like rollout rehearsal remain blocked. P2 includes real handset keyboards, assistive technology, long queue pagination, non-owner workflow parity, cross-user load, recovery of unsubmitted draft data and ZIP reference completeness. P3 includes remaining visual differences in legacy tools. No external actions are authorized by this document.
