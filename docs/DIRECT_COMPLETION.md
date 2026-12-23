# Operations 2.2.1 candidate

Based on the 28-migration Operations baseline. No Finance dependency, change of grants, new process, site change or activation. Keep Finance disabled. Test and authorize this draft independently.

## Operator contract

Open Complete Job from the assigned visit or its job. Check the customer, property, Eastern service date and agreed scope. Select only work actually done. A simple selection attests to the visible required check. Use detailed results for exceptions and templates with more requirements. Mandatory photos remain mandatory. Add service uses existing quote revisions, including partial approval and refusal. Outstanding proposals block sign-off. Select performed, previously approved additions separately. No quote is inferred from the public price list.

Only the sole active assigned Owner can combine their own report, approval and eligible close. A Scheduled visit requires an assignment acknowledgement. This is not appointment confirmation. Early service requires an explicit attestation. Dates later than today are invalid. If there is another open visit or remaining work, finish the visit only, leave the job open and arrange the return. Check the open job and reminders before leaving. Never treat an open job with a completed visit as ready for billing.

Technicians may submit against their active assignment. The office must review. Dispatcher and technician roles gain no self-approval or payment authority. Old reports retain the exact submitted templates. An accepted scope change invalidates stale visit versions. A previous draft with a different service list cannot supply checked results.

## Data and recovery

The same CRM transaction lock, rechecked session, job revision, schedule stamp, visit version, template versions and intent digest protect the command. Submit and approval use consecutive FieldEntry versions with separate calendar events. The report contains the service day, skipped milestones, previous stage and recording time. Actual finish stays unknown. Only a recorded start transition provides a start. Visit.finished remains the registration time under the existing database constraint. Never use it as actual elapsed field time. Historic payloads without these fields remain unknown.

On connection loss reopen the record and check for submission and approval before retrying. Identical intents replay the original result. Refresh on conflict and review all selections.

## Migration and rollback

After separate authorization, reconcile the 28 applied checksums and active visits, pause CRM writes, take and restore-test an independent backup. Run migration 20261226010000_direct_completion through the isolated migration role before deploying Web. It replaces check_addition in place. The original active-visit path is preserved. A submitted visit additionally requires the matching version, recorded Owner author, action, job, performer and performed addition array. No historical rewrite. Verify roles, counts, checks and one permitted and one denied synthetic transaction on a restored copy. Restart with the existing limited flags only. Stop on mismatch.

If necessary pause writes and revert Web first. Preserve appended reports, intents, approval records and historical dates. Older UI may not explain skipped milestones or pending return work. Reconcile those manually before resuming. Leave the compatible function in place or deploy a separately reviewed forward migration restoring the exact previous definition, with the same privileges, after reconciling in-flight additions. Never edit applied migrations or replay a backup over accepted leads.

## RC2 date review and additions

The release candidate requires a visible explanation for date corrections, including pending reports. A required item marked Not done conflicts with checking that service as performed. Clear the service, explain the unfinished work and finish only the visit. On open jobs, the saved template and answers determine which earlier services can count toward completion. Closed history is unchanged.

Partial close requires the warning, explicit confirmation and a recorded customer decision, including for legacy orders without preliminary quotes. Refresh any pre-upgrade tab before editing. An older form lacks the partial confirmation and must be reopened. Keep the job open if the customer has not made a decision.

Use the Eastern date on which the reported work was completed. Starting on a prior calendar day is valid. A report entered later may omit unrecorded intermediate steps. A date before the recorded arrival or start requires resolution even if early service was authorized. A technician must correct the date or ask the office. Only an assigned Owner reporting their own work may confirm a mistaken time and record the reason. Keep the transition, original timestamp and correction together. Unknown start and end times cannot support duration reporting. Review a pending conflict before approval. Never rewrite an approved report.

Use the short in-person decision only after checking the actual new price and obtaining consent. Other decisions use full review. Confirm each performed service separately. A missing photo, outstanding proposal or uncertain work history requires follow-up. Do not use a synthetic event to clear the block. See [release profiles and verification](project/AGENT_HANDOFF.md).
