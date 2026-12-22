# Cleanbury CRM Operations 2.2.0

## Scope

One existing Owner signs in with MFA. Use the current linked technician and Eastern schedule. Hosted Dispatcher, Technician and staff administration remain outside this release. The website, intake, published CMS content, prices, treatment exclusions and lead notification destination stay unchanged. A Job price is operational. Closing a Job never creates a payment or document.

Open Dashboard for calls and today's work. Search Customers before creating a profile. Check the exact site on the job, map and visit. Review pinned instructions after any address revision. Record notes at their intended visibility. Record actual contact results and explicitly keep, complete or cancel a reminder. Review old cancellations manually. A historical role, service date or customer decision cannot be inferred from an update timestamp.

For a call, start a new Calendar booking or select an existing job. Recheck date, site, confirmation, latest schedule, price and assigned person. Book Again uses current terms and a fresh approval. In My Day, record travel and arrival, start work, review any additional scope with the customer and record the actual decision before performing it. Requote inseparable items. Finish the checklist, record the actual day and submit the report. Review before approving your own work. On interruption inspect saved history before retrying.

## Activation and recovery

Keep the existing production origin, public launch, Owner gates, manual desk, CRM v2 and Owner-Operator flags. The only expanded selector is CRM_RELEASE_PROFILE=operations. Never set a test scope in production. Confirm the 28-entry ledger, role separation, CMS read access, pending delivery state and effective column rights. Apply the reviewed delta only. See [RC3 contracts](OPERATIONS_RC3.md).

For a critical fault stop CRM edits. Fence database writes with recovery-access in a controlled transaction and use CRM_RELEASE_PROFILE=recovery on the compatible build. Preserve intake, Worker and all arrivals. Check profiles, jobs, callback history, queue leases, delivery receipts and effective write denials. Regrant only the previously verified operational rights after investigation and comparison. Never reapply development bootstrap grants on serving roles. Do not roll back to a writer that cancels callbacks or restore over incoming work.
