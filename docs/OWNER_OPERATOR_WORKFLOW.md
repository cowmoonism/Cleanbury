# Owner-Operator · v1.0.1 candidate

## Handling individual quotes and on-site changes

Open the request in Leads. Verify the original service, customer, address, property details and contact outcome. For Individual quote, enter the agreed price, basis and confirmation method when booking. Do not treat a missing catalog amount as free. Keep the original request intact.

Use My Day to review the assigned visit. Before additional paid work, review added and removed services, materials, adjustments, discounts and the new total with the customer. Use the customer view. Record the actual decision and method. If only some work is approved, revise the proposal to include only that work and obtain agreement on the revised total. A declined proposal leaves the prior agreement in effect.

Choose Fresh Home Bundle only after eligibility is confirmed and the customer agrees. It replaces the eligible pair at $279. Never bill the pair twice or combine incompatible discounts. If disconnected, reopen the order and check the latest agreement before trying again. Report completed services, submit the work and review it as the linked Owner. Keep financial delivery off. For the full boundaries see [commercial workflow](CRM_COMMERCIAL.md).

Production uses published site content. Owner access does not include live CMS editing. Request a reviewed content change instead of editing the database.

## Scope and identity

One MFA Owner can be the actual sole field worker. The server checks OWNER_OPERATOR=enabled, the active assigned profile, the signed-in actor and the current visit revision. The switch defaults off. Link the existing profile in Technicians to My Owner account or create a single profile if absent. Set Eastern availability. Never share a login or invent a second worker. A duplicate account link conflicts. Assign to me selects that resource during scheduling. Manager and technician paths retain separate review.

```mermaid
flowchart TD
  L[New lead] --> W[Working details and follow-up]
  W --> Q[Contacted then qualified]
  W --> X[Lost]
  Q --> C[Customer and property]
  C --> J[Open job]
  C --> P[Confirm current service address]
  J --> S[Schedule and assign]
  P --> V[Confirm appointment]
  S --> V
  V --> A[Arrive and start]
  A --> R[Complete field checklist and submit]
  R --> O[Owner reviews own submission]
  R --> M[Separate staff reviewer]
  O --> F[Visit completed]
  M --> F
  F -->|Further work| S
  F -->|No open visits and work finished| D[Explicit job completion]
  D -. Independent internal workflows .-> B[Invoice and payment]
```

## Address and work

No address or ZIP alone means Address missing. Partial details mean Address incomplete. Street, city, supported state and ZIP, plus unit if applicable, mean Address provided. An explicit check when converting a new site or Confirm Service Address on the property records Address confirmed with actor, time and address version. Choosing an existing site never silently confirms it. This is a human check with the customer. There is no geocoder or proof of occupancy.

A change of street, unit, city, state or ZIP clears proof, advances the location version and returns pending appointments to SCHEDULED with history and assignments intact. Case and space differences alone preserve proof. Travel or field work in progress blocks destination edits. Review the appointment before travel. A completed visit and a closed job retain separate frozen locations. Prior closed locations use the best value at migration. Earlier unrecorded moves cannot be reconstructed. Financial snapshots are independent.

| Current visit | Next allowed state and conditions |
|---|---|
| SCHEDULED | CONFIRMED after an active assignment, complete verified site and contact. CANCELLED with reason. |
| CONFIRMED | EN_ROUTE or ARRIVED after recheck. NO_SHOW or CANCELLED with reason. Move or change crew before travel and reconfirm. |
| EN_ROUTE | ARRIVED, NO_SHOW or CANCELLED. |
| ARRIVED | IN_PROGRESS only with a viable field path. NO_SHOW or CANCELLED with reason. |
| IN_PROGRESS | PAUSED or SUBMITTED through a validated report. Record unfinished services and reasons. |
| PAUSED | IN_PROGRESS with the same execution checks. |
| SUBMITTED | COMPLETED through review. Staff reviewers may return staff reports to IN_PROGRESS. Solo approval requires explicit confirmation of the submitted revision. |
| COMPLETED, CANCELLED, NO_SHOW | Terminal. Book another visit on the open job when necessary. |

For existing work, locate the calendar date and open the original appointment. Verify the property, link the actual unlinked assignee if appropriate and resume paused work. Complete Field Work saves a report. Reopen the slot, review the checklist, notes and unfinished work, then check the confirmation and choose Approve My Work. This single approval completes only the visit. Preserve the job for return work. Close the job separately through IN_PROGRESS then COMPLETED. No payment or invoice is implied. Never approve a disputed report. If identity, crew or mandatory media rules cannot be satisfied, stop and request supervised reconciliation without rewriting history.

## Migration and rollback for a later approved release

1. Obtain owner acceptance, required checks and separate deployment approval. Recheck deployed revisions, aggregate stages, open work, active users, grants and migration checksums. Pause CRM writes and drain in-flight work. Keep intake protected. Take a fresh encrypted export and verify a restore offline before proceeding.
2. Use the existing isolated migration identity within the private network. Apply pending Prisma migrations including 20261217010000_owner_workflow only after verifying the expected 13 predecessors. Apply reviewed CRM grants and launch restrictions last in the same maintenance window before enabling runtime traffic. Check that CRM can read templates and cannot insert them, read media or use finance. Never seed live data.
3. Verify old confirmation fields remain null, immutable submission and price counts match, terminal snapshots are populated and no new visits or identities exist. Deploy only a reviewed commit, enable the server switch explicitly after checking assignments and templates, and verify with the owner. Do not use TEST_OWNER_SCOPE on a hosted service.
4. On failure freeze CRM writes. Disable the flag and keep the additive schema intact. Retain the new journal, pending submissions, lead edits and job keys. Revert the application and launch grants only behind a CRM maintenance boundary. Old code lacks proof and replay checks. Never let it edit new records. Prefer a forward fix. Restore to an isolated database and reconcile intervening accepted leads, outbox, identities and activities before any separately authorized cutover. Never truncate, reset, or replay notifications as a rollback.
