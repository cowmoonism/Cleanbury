# Owner journeys

Start each independent exercise with Settings → Reset Demo Data → Reset now. Use fictional data only. The Eastern demo clock starts at 11:45 AM on the seeded workday. Sunday seeds Monday. Use the header clock to move time without moving records.

```mermaid
flowchart TD
  New[New lead] --> Contact[Log Contact]
  Contact -->|No answer| Attempt[Attempted]
  Attempt --> Reminder[Timed follow-up]
  Reminder -->|Snooze or reschedule| Reminder
  Reminder -->|Call| Contact
  Contact -->|Reached| Scope[Customer and property]
  Scope --> Verify{Confirmed address?}
  Verify -->|No| Scope
  Verify -->|Yes| Price{Standard conditions?}
  Price -->|No| Quote[Individual estimate]
  Price -->|Yes| Offer[Confirm selected services]
  Quote --> Slot[Slot and worker]
  Offer --> Slot
  Slot -->|Conflict| Slot
  Slot -->|Confirm| Job[Booked job and visit]
  Job --> Calendar[Highlighted appointment]
```

```mermaid
flowchart LR
  Visit --> Start --> Checklist
  Checklist -->|Extra| Proposed[Additional estimate]
  Proposed -->|Accept or decline| Checklist
  Checklist --> Submit --> Review{Owner review}
  Review -->|Return| Open[Unscheduled job] --> Visit
  Review -->|Approve| Closed[Completed job] --> Invoice
  Invoice --> Partial --> Paid
  Paid -->|Refund| Balance[Reopened balance]
```

## Acceptance scripts

| Case | Steps | Observe |
| --- | --- | --- |
| A · Website | Home → Avery Test LD-1048 → Call → Reached customer → Save contact → Book job. Add 12 Sample Way, Glastonbury. Confirm Service Address. Choose Single Family House. Enter 950 and 1 HVAC. Select Fresh Home Bundle and Standard dryer. Review the slot and solo assignment. Confirm Booking → Open calendar → highlighted visit → Start visit. Follow Open Active Job and finish that stop. Set Demo clock to the new appointment, reopen it and start. Check each item, enter work, Complete Work → Approve My Work → review checkbox → approve. Create invoice and record payment. | ZIP 06033 carries through. The bundle replaces overlapping lines. $279, $40 saved, no travel. Exactly one job and one new visit. Invoice balance reaches zero. |
| B · Unanswered | Morgan Demo LD-1047 → Log Contact → No answer → In 30 minutes → save. Find the upcoming task on Home. Open the lead, reschedule to tomorrow morning and complete. | Attempted, no successful response. The task leaves the pending queue. Refresh preserves completion. |
| C · Repeat | New lead → type Mia and (860) 555-0100. Inspect and link Mia Bennett. Choose 11 Juniper Example Ln, Glastonbury. Create lead and book. | Identity is explicit. Property facts are reused. Still 24 customers. |
| D · Large home | Open Kit Sample LD-1046. Inspect 2,500 sq ft and two systems. Review booking. Confirm the address, try booking without an individual amount and then enter a synthetic quote. | No automatic standard total. A manual scope decision is required. |
| E · Conflict | In C enter 1:30 PM on the demo day for the owner. Choose an offered alternative and confirm. | Occupied time and travel buffer are protected. A full day offers later availability including the date. |
| F · Extra | During A, propose additional inspection for $25 and simulate acceptance. | The proposal is separate until accepted. $279 becomes $304 once. Declining keeps the prior amount. |
| G · Partial | Invoice the approved work from A + F. Record $50, then the remaining amount. Inspect a receipt. Simulate a $5 reversal against the second receipt with a reason. Repeat with a credit on a fresh paid invoice. | $254 remains after the first payment. Final balance is zero, then $5 for the reversal. A credit leaves zero due. The original invoice remains $304. |
| H · Field day | Finish the seeded active job, then My Day → Navigate → Save route log → Start job. Complete checklist and work text. Submit, review, approve and open the next appointment through My Day. | Navigation and photo evidence are simulated. The next appointment advances without a new login. |

Team exercise — In Settings enable Multiple technicians and Preview technician. Set the demo clock to the assigned date. Open Jobs for Jamie Lane's sample assignment. Submit a report. More → Return to owner demo → Jobs → Review opens the separate owner review. Role switching illustrates the workflow and grants no actual authority.

Recovery exercises — Try an incomplete checklist, an overpayment and an address change after confirmation. Cancel an appointment with a reason and reschedule its open job. Reset only when finished. Reset discards all local modifications.
