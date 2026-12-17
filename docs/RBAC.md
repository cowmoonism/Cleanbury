# Active staff permissions and ownership

## v1.0.1 additions

| Actor | Assignment and execution | Approval |
|---|---|---|
| MFA Owner with operator switch | Link own single profile, schedule and report as sole active assignee | Explicit decision on own current solo submission only |
| Owner without switch | Existing planning and internal review | No solo approval |
| Administrator or Manager | Existing internal oversight | Separate reviewer of another worker's submission |
| Dispatcher | Existing internal planning scope | No report approval |
| Technician | Own assigned work through existing internal portal | No approval |
| Accountant, CMS staff, anonymous | No new dispatch authority | None |

Hosted CRM stays restricted to Owner. The switch grants no finance, private photo or template authoring rights.

## Field workflow in development

| Actor | Read visits and private photos | Change execution and submit | Decide report | Publish templates |
| --- | --- | --- | --- | --- |
| Technician | Current crew only, summary after closure | Own assigned visit in allowed stages | No | No |
| Owner, Administrator | Organization | Dispatch transitions only | Yes, never own submission | Yes |
| Manager | Organization | Dispatch transitions only | Yes, never own submission | No |
| Dispatcher | Existing dispatch projection only, no portal or photos | Existing scheduling transitions | No | No |
| Accountant, guest, pending MFA | No | No | No | No |

Report and image scope is visit-specific even for visits of the same job.
Reassignment revokes detail and image tickets. No generic COMPLETED edge remains.
The Technician cannot search customers, open full job records, read prices, publish
CMS content, administer staff or change billing. See [portal](TECHNICIAN_PORTAL.md).

## Scheduling extension in development

See the [scheduling matrix](SCHEDULING_DISPATCH.md). Owner, Administrator, Manager
and Dispatcher read and change visits and hours. Profile writes exclude Dispatcher.
Only Owner and Administrator link an eligible staff account. Technician has only
assigned open visits and limited transitions. Accountant has no scheduling access.
Staff directory rights are unchanged. Session verification, assignment checks and
the current user role govern each request independently of navigation links.

## Website delivery access

Website submission confers no staff access. Only Owner and Admin may inspect delivery
history, notification indicators and operational details. Only Owner may retry a
failed website event at its current attempt number. The server checks role and scope
before the database conditionally resets the event and records the actor. The shared
cb_crm database login cannot establish staff identity. Keep application authorization
and credential isolation intact. Dispatcher and technician have no diagnostic rights.
cb_worker has no staff login or customer table access. See [security](SECURITY.md).

## CRM operational grants in development

| Role | Leads, customers, properties and notes | Dashboard and active catalog | Jobs | Customer archive |
|---|---|---|---|---|
| Owner, Administrator | Read, write, assign lead, convert | Full | Read, create, transition, note | Yes |
| Manager | Same | Full | Same | Denied |
| Dispatcher | Same, conversion without job | Excludes full job records | Denied | Denied |
| Technician, Accountant | Denied | Denied | Denied | Denied |

This is one organization. Authorized operational roles share records across the company.
A lead assignee indicates responsibility. Field access requires an active visit assignment, independently of the lead assignee.
Only active customers and their own active properties qualify for new associations.
Archive requires no open work. A record ID confers no permissions. Hidden links, related
records, activity, metrics, option queries and direct actions follow server-side scope.
No price edits, bulk changes, exports, deletion or finance permissions exist.
See src/crm/shared.ts, src/app/api/crm/route.ts and src/server/crm. Production approval
of staff and field scope is pending B-06.

## Staff account controls

Deny by default in src/server/staff/policy.ts and handler.ts. All six roles
require a live enabled account and session-specific MFA. Public flows only
authenticate, initiate recovery, redeem a bound link or complete a challenge.

| Role | Overview, own profile, password and own sessions | Event history | Directory, invitations and role or status changes | Reset another factor | Future scope, currently denied |
|---|---|---|---|---|---|
| Owner | Yes | All | Other users of all roles | Yes | Authorized management and ownership |
| Administrator | Yes | Own actor | Manager, Dispatcher, Technician and Accountant only | No | Delegated operations |
| Manager | Yes | Own actor | No | No | Estimates and financial overrides |
| Dispatcher | Yes | Own actor | No | No | Full job administration |
| Technician | Yes | Own actor | No | No | Expenses, unrelated reports and unassigned uploads |
| Accountant | Yes | Own actor | No | No | Authorized financial records with minimal customer data |

No user deletion, self role change, self deactivation or
self factor reset. Both existing and proposed roles must be manageable. A shared
transaction lock serializes management with acceptance. SQL additionally rejects a
last active Owner downgrade. Changes invalidate target sessions, verification
records and outstanding invitations issued by that user. Individual session
revocation is scoped by actor and session ID. A page link never grants authority.

B-06 must confirm Owner-to-Owner delegation, administrator scope, the MFA
requirement for all staff, operator identity proof and emergency recovery.
Extend denial tests before enabling any future technician, scheduling or accounting privileges.

## Website permission matrix

| Principal | Read drafts and history | Edit, review, publish, restore | Media and rights | Commercial changes |
|---|---|---|---|---|
| Verified active Owner | Yes | Yes | Yes | Explicit approval by kind. Price publication confined to isolated tests |
| Administrator, Manager | No | No | No | No |
| Technician, Dispatcher, Accountant | No | No | No | No |
| Guest or unverified session | No | No | No | No |

All protected text is Owner-only. No delegation is implied by staff administration,
calendar permissions or pricing visibility. A different policy needs B-06 review.

## Finance candidate

| Verified role | Estimates | Invoices, payments and receivables | Critical exceptions |
|---|---|---|---|
| Owner | All | All | Test tax rules, special pricing approval, refunds, reversal, void, correction |
| Manager | Create, revise, submit, approve standard pricing, record external decisions, cancel | None | No conversion or invoice PDFs |
| Accountant | Read accepted and converted estimates, convert accepted estimates | Read, edit billing drafts, issue and record payments | No general CRM directory access, void or adjustments |
| Administrator, Dispatcher, Technician, unverified | None | None | No financial documents or exports |

Financial roles cover the single company's records within their permitted classes.
Manager and accountant history appears only through authorized documents. A receipt
must belong to the requested invoice. Role permissions are checked inside the locked
transaction. Existing administrative user provisioning is a separate escalation
risk pending B-06. No administrative finance permission is inferred.
