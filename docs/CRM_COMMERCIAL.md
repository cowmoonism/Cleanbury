# Owner quotes and changes · dependent release candidate

The Website 2.0 lead path accepts 23 available codes. Before this change, 12 had a Service but no ServicePrice. The offer query filtered them out before preliminary pricing could handle manual amounts. The job line requires a real revision. A free-text price on an unrelated line was never equivalent to booking the requested service.


| Website | CMS key | CRM | Name | Public price | Active revision before | Estimate | Book before | Restriction and root cause | Role and proposed resolution |
|---|---|---|---|---|---|---|---|---|---|
| duct | Services/duct | duct | Air Duct Cleaning | Starting at $220 | STARTING | Yes | Yes | Existing scope restrictions | Service, preserve existing pricing |
| residential-duct | Services/residential-duct | residential-duct | Residential Air Duct Cleaning | See standard air duct pricing | Absent | Yes | No | No revision, excluded by offers and required by JobLine | Residential presentation of duct. Resolve the current duct basis once and keep original code. QUOTE with NULL cents |
| commercial-duct | Services/commercial-duct | commercial-duct | Commercial Air Duct Cleaning | Custom quote | Absent | Yes | No | No revision, excluded by offers and required by JobLine | Commercial scope, custom only. QUOTE with NULL cents |
| deodorize | Services/deodorize | deodorize | Air Duct Deodorizing | From $99 for the entire system | STARTING | Yes | Yes | Existing scope restrictions | After cleaning only, confirm permitted odor control |
| duct-repair | Services/duct-repair | duct-repair | Air Duct Repair | Request a quote | Absent | Yes | No | No revision, excluded by offers and required by JobLine | Service, approved individual scope. QUOTE with NULL cents |
| sanitize | Services/sanitize | sanitize | Air Duct Sanitizing with EnviroCON | Temporarily unavailable | STARTING | No | No | Held | Held. Exclude regardless of stored price |
| dryer | Services/dryer | dryer | Dryer Vent Cleaning | Starting at $99 | STARTING | Yes | Yes | Existing scope restrictions | Service, preserve existing pricing |
| deep | Services/deep | deep | Dryer Vent Deep Cleaning | Based on condition | CONDITION_QUOTE | Yes | Yes | Existing scope restrictions | Additional dryer work, document condition |
| dryer-repair | Services/dryer-repair | dryer-repair | Dryer Vent Repair | Request a quote | Absent | Yes | No | No revision, excluded by offers and required by JobLine | Service, approved individual scope. QUOTE with NULL cents |
| dryer-install | Services/dryer-install | dryer-install | Dryer Vent Installation | Request a quote | Absent | Yes | No | No revision, excluded by offers and required by JobLine | Service, approved individual scope. QUOTE with NULL cents |
| bird-guard | Services/bird-guard | bird-guard | Dryer Vent Bird Guard Installation | From $79 + parts | PLUS_PARTS | Yes | Yes | Existing scope restrictions | Installation, labor floor plus parts |
| fresh-home | Services/fresh-home | fresh-home | Fresh Home Bundle | $279 | FIXED | Yes | Yes | Existing scope restrictions | Package, duct plus dryer only |
| chimney | Services/chimney | chimney | Chimney Cleaning | Starting at $119 | STARTING | Yes | Yes | Existing scope restrictions | Service, preserve existing pricing |
| inspection | Services/inspection | inspection | Chimney Inspection | Request a quote | Absent | Yes | No | No revision, excluded by offers and required by JobLine | Service, approved individual scope. QUOTE with NULL cents |
| camera | Services/camera | camera | Chimney Camera Inspection | From $99 | STARTING | Yes | Yes | Existing scope restrictions | Separate camera scope, eligible add-on |
| fireplace | Services/fireplace | fireplace | Fireplace Cleaning | Request a quote | Absent | Yes | No | No revision, excluded by offers and required by JobLine | Service, approved individual scope. QUOTE with NULL cents |
| chimney-repair | Services/chimney-repair | chimney-repair | Chimney Repair | Request a quote | Absent | Yes | No | No revision, excluded by offers and required by JobLine | Service, approved individual scope. QUOTE with NULL cents |
| cap | Services/cap | cap | Chimney Cap Replacement | From $149 + parts | PLUS_PARTS | Yes | Yes | Existing scope restrictions | Replacement, labor floor plus parts |
| waterproof | Services/waterproof | waterproof | Chimney Waterproofing | Custom quote | QUOTE | Yes | Yes | Existing scope restrictions | Service, preserve existing pricing |
| hvac | Services/hvac | hvac | HVAC Cleaning | Request a quote | Absent | Yes | No | No revision, excluded by offers and required by JobLine | Service, approved individual scope. QUOTE with NULL cents |
| blower | Services/blower | blower | Blower Motor Cleaning | Request a quote | Absent | Yes | No | No revision, excluded by offers and required by JobLine | Service, approved individual scope. QUOTE with NULL cents |
| coil | Services/coil | coil | Evaporator Coil Cleaning | Request a quote | Absent | Yes | No | No revision, excluded by offers and required by JobLine | Service, approved individual scope. QUOTE with NULL cents |
| filter | Services/filter | filter | HVAC Filter Replacement | Filter + labor | PARTS_LABOR | Yes | Yes | Existing scope restrictions | Filter and labor separately |
| uv | Services/uv | uv | UV Light Installation | Request a quote | Absent | Yes | No | No revision, excluded by offers and required by JobLine | Service, approved individual scope. QUOTE with NULL cents |

## After migration 21

All 23 active rows can retain the submitted identity. The 12 absent entries acquire a QUOTE revision with null cents only where no revision exists. The residential presentation uses the eligible duct basis and validates both timestamps. The immutable site projection keeps its 12 published price keys. No service, option, tariff or benefit was added. An inquiry for an add-on still requires the corresponding conditions to be confirmed.

Booking, pre-visit replacement and change orders use preliminary pricing. Enter a positive USD figure for each manual line and explain its scope and basis. Existing starting amounts remain floors. Enter materials separately with a customer-facing description. Confirm eligibility before selecting one permitted discount. No discounts on packages, individual quotes or materials. Check site dimensions, HVAC count and standard dryer configuration before explicitly choosing the $279 package instead of the two standalone charges. Confirm permitted odor control separately. Never substitute an open manual amount for prohibited treatment.

## Owner workflow

Use Book job after contact and address verification. Review the total with the customer and record the actual method. Assign the Owner's linked technician profile. From the job or My Day use Add Service / Edit Pricing to revise the same order. The separate pre-start Replace job action cancels the old job and rebooks its slot with a linked quote. Prefer an in-place change when the booking stays the same.

Review Updated Total shows the comparison. Show customer summary contains public service names, prices, the materials description and totals. Keep private information out of customer-facing descriptions. Return to Owner before entering the decision. Only record an approval after agreement, before starting any extra paid work. A decline records the proposed snapshot and preserves the last agreement. For partial acceptance decline the larger proposal and confirm a new smaller one. Recheck field tasks after any change. Use Correct my work to reopen submitted work before final approval. Never amend approved work, closed jobs or finance documents.

Approval is a staff attestation, not an electronic signature. Snapshots include server time, actor and method. JobLine is the original booking. Current work reads the agreed snapshot, falling back to the original lines on older jobs. The append-only history includes both sides, the reason, decision, and approved extras at the time. The original request remains separate. An ambiguous network response can be retried with the same intent. Refresh after conflicts and obtain fresh confirmation for a changed total. No automatic billing or technician price authority.

## Release order and recovery

1. Before any release obtain separate approval. Check current Render SHAs, flags, actual ledger, privileges, active jobs, published price fingerprint, alert delivery and queue. Take a fresh encrypted backup and restore in isolation. Compare schema, rows, checksums and recovery time.
2. Verify reviewed heads, required checks and conversations. Integrate #34 first without automatic deployment. Retarget the dependent PR to main, compare trees, rerun checks and merge through protection only. Pin the reviewed final SHA. Never enable automatic Blueprint synchronization.
3. With a separate scoped migration role inside Render apply outstanding migrations in order. On ledger 19 this means Website attribution (20), then order quotes (21). Apply prisma/website-attribution-access.sql using the reviewed role bindings. Confirm role access and absence of additional finance privileges. The new trigger checks finance links as the table owner with a fixed search path and no public execute permission. Check all 12 null revisions, existing price values, published CMS hash and service eligibility before opening CRM edits. Do not seed over a live database.
4. Keep the existing Web command, CRM flags, Worker and plans. Deploy Web with Website V2 disabled. Verify V1, health, Owner MFA, jobs, quotes, calendar, field workflow and delivery. Enable V2 only after acceptance. Compare pages, pricing, treatment restrictions and intake. Submit one synthetic lead only with separate authorization. Verify a single persisted request, event, Telegram delivery and authenticated CRM card. Monitor errors, CPU, memory, queue lag and backups.
5. If acceptance fails disable Website V2 first. Pause commercial writes if a quote or checklist is affected. For binary rollback retain the expanded schema and immutable data. Old CRM code may read the initial lines instead of approved changes. Reconcile changed open jobs before allowing edits, or roll forward the reviewed fix. Never drop history or restore over live leads. Reconcile post-backup writes and require a separate recovery decision for any destructive action.
