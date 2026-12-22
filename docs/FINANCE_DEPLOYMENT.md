# v2.2 local acceptance and future release plan

**Commercial activation blocked.** Only isolated development and CI are authorized. Commercial version metadata stays at 2.1.0. No Render resource, external recipient, DNS, GTM or marketing PR change is part of this branch. Estimated recurring infrastructure remains the existing $21.50 plan. No billing statement was retrieved.

## Baseline and sequence

1. Obtain separate owner decisions below, independent business acceptance and a protected PR with successful checks and resolved conversations. Identify the exact application, schema, role profiles and immutable artifact to roll back to. Compare the live checksums to the expected 21 migrations in a separately authorized window. Stop on discrepancies.
2. Before any authorized release, quiesce CRM changes, drain workers safely and protect ongoing intake with an explicit maintenance and reconciliation plan. Take a fresh encrypted independent export. Verify recovery offline, with the correct database owner and roles, no egress, and compare counts, balances, outbox state, audit continuity and a few authorized snapshots. Never restore live customers into development.
3. Use a separate migration identity on the private network. No migration rights on Web or Worker. Apply pending migrations once via Prisma deploy. 22 adds scoped TeamNote and immutable revisions. 23 adds FinanceDoc customer/property scope, nullable job, restricted ownership, receipt running totals, decimal quantity validation and FinanceDelivery. 24 adds InvoiceItemRevision. 25 records the property address version on new scoped notes. Earlier unversioned site notes remain in office history and require review before reuse. Review the exclusive FinanceDoc lock and the guarded backfill inside its transaction. Stop on lock timeout or missing source links. Do not retry individual SQL fragments. Confirm triggers, constraints, version counts, source uniqueness, cent totals, historical JSON, customer/property joins and receipt order before reopening writes.
4. In isolation only, apply access, staff, CRM, notification, CMS and website attribution grants as the migration owner. Verify explicit denials and run [tests](FINANCE_TESTING.md). A restored database also requires schema access for the owner of definer functions. Restoring table data alone proved insufficient in the isolated rehearsal.
5. A future limited hosted rehearsal must finish with the launch restrictions and only the separately authorized Owner desk and attribution grants. CRM runtime loses access to financial documents, new notes and internal items under these restrictions. A general grant file alone is unsafe. Expanded roles, environment gates and the render path for private PDFs need a new reviewed profile and a separate release. No switch in this candidate authorizes hosted finance.
6. After explicit change authorization, verify role matrix, sign-in, MFA, session revocation, issue/void controls, duplicate retries, restricted services, narrow screens, form attribution and delivery health. A live test lead or notification needs its own approval. Monitor CPU, memory, latency, outbox age, duplicate events and balance exceptions. Stop for lost writes, unexpected delivery, disclosure, ledger imbalance, OOM or persistent latency. Use [rollback](FINANCE_ROLLBACK.md).

## Decisions before commercial use

| Decision | Required evidence |
| --- | --- |
| B-04 and tax policy | Owner and accounting review by jurisdiction, taxable basis and exclusions, rounding, effective dates and corrections. Missing policy remains unconfigured. Test rates are synthetic. |
| Document identity | Confirm exact legal entity, address, payment instructions, due terms, numbering, retention and void/correction procedure. Sample brand text is provisional. |
| Methods and reconciliation | Approve accepted methods, safe references, refunds, reversals and separation of duties. No payment processor. |
| B-06 | Confirm staff grants, any financial delegation and approvals. Retain older restricted Manager and Accountant grants only for the original local flows pending review. |
| Field and customer handling | Confirm pin visibility, contact preferences, data retention, cancellation and re-confirmation after a crew change. Validate the mobile flow on actual devices. |
| Infrastructure | Approve any separate capacity, hosted PDF runtime, mail transport, sender identity, domain changes, alerts and recovery rehearsal. No automatic upgrade. |

## Future email delivery

Current attempts and intentional resends are recorded in the protected MOCK journal. A replay with the same intent must not deliver twice. Before enabling transport design an outbox consumer keyed by document revision, recipient and send intent. Resolve the approved recipient server-side, use short-lived authenticated retrieval, honor suppression and bounce reports, bound retries and reconcile ambiguous responses before resending. Keep document payloads out of telemetry and ordinary notifications.

- [Amazon SES pricing](https://aws.amazon.com/ses/pricing/) lists outbound email at $0.10 per thousand plus $0.12 per GB of attachment data. Plan for sandbox exit, identity verification and bounce handling.
- [Resend pricing](https://resend.com/pricing) lists a free allowance of 3,000 per month with a daily cap of 100, and Pro starting at $20 monthly. The latter exceeds the current combined budget.

Recheck pricing, region, limits and contractual processing terms at selection. Use a verified sender subdomain, DKIM, aligned SPF and monitored DMARC. Require explicit approval before touching DNS or provisioning a provider.

## Voucher proposal

Keep a provider and redemption identifier unique per merchant. An immutable redemption would link the agreed covered service amount and invoice lines to a voucher. Record face value separately. The customer's additional payment belongs in the ordinary receipt ledger. Reconcile a provider statement using separate gross payable, commission, adjustments and actual payout entries with statement date and currency. A payout can settle several redemptions. Require allocations and a balanced reconciliation before closing it. Never infer commission, cash or a tax rule from face value. No voucher workflow is enabled.
