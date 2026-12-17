# CRM 2.0 mobile acceptance

See the [later Owner smoke checks](CRM2_READINESS.md#december-17-isolated-evidence) for Firefox, Chromium and WebKit follow-up.

## One call, one booking

On December 17, 2026, a local Chromium run used a 390 × 844 CSS pixel viewport. The test starts at Book job after a successful conversation with a new website lead. Both forms start with Taylor, an email at example.invalid, ZIP 06033 and a Fresh Home Bundle request. The address except ZIP, property specifications and appointment have not been supplied. There is no matching customer. The generated seven-character email suffix and technician display names vary by fixture.

The target is 22 Sample Lane, Glastonbury CT, a residential home of 950 sq ft with one HVAC system and a standard dryer. The Owner takes a 90-minute appointment at noon Eastern the next day with zero buffers. The expected preliminary amount is $279.00. No financial documents or live notifications are involved.

| Measure | Revision 2 | Integrated RC2, first run | After corrections |
|---|---:|---:|---:|
| Initial height / scroll range, px | 2,739 / 1,895 | 2,273 / 1,429 | 2,021 / 1,177 |
| Filled height / scroll range, px | 3,283 / 2,439 | 2,316 / 1,472 | 2,036 / 1,192 |
| Changed fields | 11 | 9 | 9 |
| Other required actions including submit | 3 | 3 | 3 |
| Re-entered lead fields | 0 | 0 | 0 |

Scroll range is document height minus viewport height with panels left open after entry. Finger travel was not measured. Count each field edit once. Exclude keystrokes, field focus, picker internals, optional shortcuts and separate negative tests. Both paths enter street, city, state, property type, area, HVAC count, dryer configuration, date and time. Revision 2 also changes duration and travel buffer. Its actions are confirm address, expand appointment and submit. RC2 confirms address, acknowledges the review and submits. The duration and buffer defaults happen to match this case. They still require review on each call. No availability or pricing generalization follows from the lower count.

The prototype came from `1ad0bd8:prototypes/crm-v2`, served only on loopback. The test set the first unbooked fixture to the specified lead in a disposable browser context, cleared competing visits, left the app's scheduling and pricing code intact and verified the resulting local appointment and 27,900 cents. The integrated run used the authenticated application on a local synthetic database. Run the staff suite with `CRM2_SHOTS=yes` to capture the application at `test-results/crm2`. Compare the printed Booking initial and Booking filled values. The older measurements in [the RC1 report](CRM2_RC.md) used a different lead.

## Independent Owner review

The first integrated run passed the booking shortcuts, prior-day visit and checklist dialog checks. It also exposed a partially covered service selector at 390 px in the accessibility scan. Follow-up changes address these findings.

| Observed problem | Change and regression check |
|---|---|
| Email sent plus callback suggested reviewing the address without explaining why booking was unavailable. | The lead and contact form now state the conversation requirement until a qualifying outcome is recorded. The same test checks that neither action opens booking prematurely. |
| Booking was several screens away after a successful contact. | The contact action row comes into view after save. Continue to booking uses the same destination and unsaved-edit guard as Book job. |
| The previous bundle rejection remained visible after switching to a $99 dryer service. | Invalid scope takes focus at the current pricing explanation. Changing the service recomputes the explanation and clears the earlier input rejection. Network and access warnings are retained. The test changes an oversized home from bundle to dryer and back, verifying both amounts and renewed review. |
| An error overlapped the confirmation button. The sticky shortcuts could cover the service selector. | Booking errors are inline above the submit button. The form uses its own spacing, and focus moves a covered field into view. The test checks the clickable area of the service selector and submit button after rejection. |
| My Day could show no upcoming visits while the Owner was traveling or had already arrived. | The current visit leads the page. In-progress, arrived, en-route and paused visits remain visible past midnight and precede later appointments. The next planned stop has its own link. At the planned start a visit awaiting action prompts a time check. |
| Complete job appeared before visit approval. | Open visits link to the remaining step. Pending additions and submitted reports explain the required review. Completion requires an approved visit. Cancellation requires a reason and no approved visits. Both remain subject to fresh server checks. |

An isolated Chromium component test with the staff stylesheet and synthetic responses passed Email sent, No answer, Reached customer, the local booking link and the price correction. A focused axe target-size scan passed at 390 and 1,440 px in that fixture. Separate synthetic responses covered prior-day travel and arrival alongside future and completed visits. The job controls matched the applicable action across eleven states, including no visit, all seven open visit stages, completion, cancellation and no-show. These results are separate from the authenticated regression suite.

## Findings and regression coverage

- Revision 2 keeps submission on screen but its appointment panel starts closed. RC2 exposes the date, time and technician fields. A compact bar links to services, timing and final review without creating browser history entries. Its price is withheld until the scope passes the pricing rules. Long labels can truncate there. The full names, price, duration and assignment remain in review. The shortcuts stop sticking in short viewports.
- The first screen of My Day in Revision 2 exposes Resume active job. RC2 prioritizes active and paused visits, includes the actual date on prior-day work, and shows the crew and service. A single Continue visit action opens dispatch. The comparison used the booked visit moved to the previous day with work in progress. Other queues differ, so a whole-page height comparison would be misleading.
- The previous dashboard kept its initial future and overdue flags indefinitely. A local timer now advances the clock and recomputes queues each minute from the server snapshot. A visible timestamp warns after five minutes or an Eastern date change. Refresh or refocus for changes made elsewhere. The timer makes no API calls, cannot renew the idle session and does not authorize scheduling. The test simulates an Eastern midnight response in its own tab.
- Linking a customer or choosing a property now marks the editor dirty. Closing a tab or leaving a page relies on browser support for a discard prompt. Declining preserves the open form. Booking and checklist failures keep entries in memory. Consult the schedule after an uncertain outcome. Retry the original booking without editing to reuse its key. No persistent customer draft is written to browser storage.
- [The layout tests](../tests/staff/operations-layout.mjs) exercise price and appointment visibility, quick edits, invalidated review, leaving via the lead link and browser Back, reduced viewport height, Escape, Close and an HTML 503 on checklist submission. [The operational suite](../tests/staff/operations.mjs) also exercises replay after a dropped booking response and checks database counts. Test definitions alone do not establish a passing integrated run.

## Device limits

In isolated Chromium and WebKit runs, the booking form had no horizontal page overflow at 390 px and the active visit action was visible without scrolling. Chromium also exercised the reduced 428 px height and synthetic midnight rollover. The focused-control check uses a minimum computed 16 px size while retaining user zoom. A reduced viewport cannot reproduce the iOS keyboard. Physical iOS Safari focus zoom, Android input, autofill, screen readers, safe areas, rotation and OS process eviction remain NOT VERIFIED. A discarded tab or killed browser may lose edits. The optional local Firefox run exited before opening its page.
