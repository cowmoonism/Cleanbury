# Historical collections · v2.3.0 Finance Test RC2

**TD-052 is open. Commercial issuance and collection remain blocked.** This is a design review for the Owner and accountant under B-04 and B-06. The local exercise uses SAMPLE records and has no financial posting or delivery authority. It does not block a separate Operations decision.

## What the Owner can do in the test profile

Suppose a customer handed the Owner $220 cash on December 21. The Owner records the completed visit on December 22. Keep December 21 as the actual service date. If the invoice was already issued by December 21, the sample form accepts December 21 as the date received. If the invoice is first issued on December 22, stop. Keep the real collection date for accounting review. Do not enter December 22 as a substitute, backdate the invoice, create a second sale or alter a previous receipt.

When the customer actually pays on December 22 for the prior day's work, December 22 is a valid payment date on a December 22 invoice. The same test supports a partial payment followed by a different tender after rechecking the remaining balance. Each confirmed payment creates one linked receipt. Reprints never post money.

After a lost response, use **Check this payment** on the open form. It looks for the original payment identifier without resubmitting. If no matching receipt appears, check the selected invoice or the job's full financial history. After a reload or new sign-in, use that history directly. An absent match alone cannot prove a write failed. For a failed PDF, retry only the PDF from the saved receipt.

## Dates and records

| Fact | Source and limit |
|---|---|
| Service date | Approved work or explicitly verified historical date, per visit where available. Quick Sale records a separate service date. No invented work time. |
| Payment received date | Actual external handover day. The current invoice ledger requires issue day or later and no later than today in America/New_York. |
| Invoice issue date | Recorded on the transition to issued. Creating an earlier draft does not move this date. |
| Receipt issue date | Derived from the original linked payment row's timestamp in Eastern time. Reprinting preserves it. A future independent issuer would need its own timestamp. |
| Payment recorded at | UTC instant on the original payment entry, distinct from the day the customer paid. |
| Ledger posting date | No separate commercial posting policy. Payment reports group by transaction day. That is insufficient to establish accounting recognition. |
| Correction date | Future historical review must link a new event and reason to the original observation. Existing sample refunds or reversals are separate dated entries. |
| Accounting period | Unassigned in the demonstration. The accountant must specify open periods, cutoff, late entries and closing controls. |

## Options for a future decision

| Option | What the Owner would see | Accounting and integrity implications |
|---|---|---|
| A. Unallocated payment | Record money once when received. Later apply some or all to one or more invoices. | Requires a separate subledger, an approved deposit policy, unapplied-balance reconciliation and controls against allocating a cent twice. Decide which event issues evidence to the customer. |
| B. Historical observation | Save evidence with the actual received date. An authorized reviewer reconciles it before any accounting action. | Keeps uncertain cases outside posting. Requires a unique source identity, attributed review decisions, tracked unresolved cases and a later atomic link to a single recognized collection. |
| C. External reconciliation | Refer earlier collections to an approved accounting system and match its reference after independent reconciliation. | Avoids two systems independently recognizing a payment. Requires ownership of the official receipt, proof of settlement, exception handling and a reconciliation process. No external integration exists here. |

**Engineering recommendation for review** — evaluate option B first for late entries. If advance deposits and allocations across invoices are routine, compare option A using representative examples. No option is approved.

## Synthetic demonstration and limitations

Run `npm run test:domain` with the project's Node version and generated Prisma client. The [TD-052 tests](../tests/database/finance.test.ts) exercise the [test-only preview](../tests/database/historical-collections.ts) with an explicit Finance Test fixture. The preview shares the [date classification](../src/server/crm/money.ts) used by the invoice handler. Only the existing issue-to-today window can post through that handler. No flag authorizes historical posting.

The preview models option B in memory. The synthetic reviewer supplies open calendar months and already reconciled evidence identifiers. It flags periods outside that set, advance deposits, historical collections and ordinary invoice observations separately. It checks a $220 cash example and $80 cash plus $140 by credit card on two days. It rejects duplicate evidence, invalid methods, future dates and over-allocation. All results leave posting, receipt issue, correction and accounting period unset. The model has no database, endpoint, allocation or issue operation. It cannot independently identify two different references for the same cash event. Cross-session enforcement, false matches and reconciliation require further design.

The [staff suite](../tests/staff/settlement.mjs) exercises server rejection before issue, transaction rollback, exact-key replay, stale versions, split payments and response-loss recovery. The [finance suite](../tests/staff/finance.mjs) covers separate sample adjustments, void and linked corrections. Neither authorizes historical refunds or chargebacks.

## Approval and security

Keep the existing verified Owner session and explicit password confirmation for Quick Receipt. Better Auth MFA proves session access. The 30-minute inactivity and eight-hour absolute limits are session controls. They do not establish recent approval of a specific amount. The existing sensitive-operation check verifies the current password again. The form clears the field on submission and keeps no local copy.

An alternative short confirmation window for approved low-risk actions would need a server-side, revocable proof bound to the current session and action scope, expiry, independent auditing, logout and role-change invalidation and approval under B-06. A different fresh identity challenge would require equivalent controls and an approved mechanism. Neither alternative is enabled. Preserve all additional checks on refunds, voids and corrections.

Before any commercial decision, agree on evidence, allowed methods, deposits, partial and split payments, handling of closed months and years, correction chains, refunds, chargebacks, reconciliation and retention. Confirm legal identity, numbering, tax calculation and delivery separately. Unconfigured tax never establishes a zero rate. Any future implementation needs reviewed migration and grants, concurrency and restore drills, document reconciliation and explicit release authorization.
