# Customer status and profile

Local v2.2 candidate for R-08, R-09, R-13 and R-20. The hosted Owner scope keeps the previous customer projection. This document grants no permission for live use.

## Using Customers

Search by name, stored phone number, email, street, city, state or ZIP. Pick a filter and select Apply. The list presents ten cards per page. Open the name to see the profile, then use the linked records without repeating the customer search. Call and Text open the device dialer or message composer. No message is submitted by the application.

Choose New Property to add a service address to this profile. New Job and Book Visit open the same Owner booking flow with the customer selected. Confirm the service address before dispatch. A single active address can be selected automatically. For multiple addresses, choose the correct unit before scheduling. Financial links retain the customer filter and send the Owner to the authenticated financial workspace. Record Payment opens receivables for invoice selection.

## Reading the cards

| Display | Source and meaning |
| --- | --- |
| Active | Customer.archivedAt is empty. The record is available for new work. |
| Archived | The record is retained for history and excluded from normal active workflows. |
| New Customer | Active record with no completed service. This working definition does not determine discount eligibility. |
| No Jobs Yet | No linked job of any stage. Cancelled jobs still count as records. |
| Open Job | At least one job is OPEN or IN_PROGRESS. |
| Scheduled / No Upcoming Visits | First future SCHEDULED or CONFIRMED visit, or none. Current work can continue without another future visit. |
| In Progress | Job in progress or a visit en route, arrived, in progress or paused. |
| Follow-up Required | A linked lead has a follow-up date, open or snoozed callback, or the customer has a visible pinned Follow-up note on a related record. Unpin that note when resolved. It creates no callback or external communication. |
| Completed Service | A completed visit or completed job exists. Last service uses the latest completed visit finish, falling back to its update time. For older jobs without a completed visit it uses the latest completed job update. |
| Important notes | A visible pin or an unarchived Important entry exists. See [scope and history](CRM_CUSTOMER_TIMELINE.md). |

There is no designated primary property in the existing schema. The overview uses the earliest active property, breaking ties by ID. The property count includes retained addresses. A booking always uses its own selected address. Standalone property creation checks case, whitespace, street, unit, city, state and five-digit ZIP within the same customer. This catches exact normalized matches. It cannot decide whether spelling variants denote the same residence.

Service labels can coexist. The financial summary has independent Owner-only access. It includes issued USD invoices for the customer, including standalone invoices. The outstanding amount sums total less paid in integer cents. Net payments use the adjusted paid amounts on those invoices. With no issued invoices the card reads No Invoices. Otherwise a zero balance reads Paid. A positive balance past its Eastern due date takes priority as Overdue, followed by Partially Paid if any open invoice has received money, then Balance Due. Draft, void and estimate records do not contribute. No history or tax policy is changed by reading these values.

## Control and recovery

Archive requires Owner or Administrator access, confirmation and no open or in-progress jobs. To restore a customer, select Archived, open the record, and confirm Restore customer. Restoration checks the original update timestamp under the same transaction lock as other staff changes and refuses a conflicting active contact. Review matches manually. No automatic merge occurs. Existing properties, orders, document snapshots and history retain their identifiers.

Dispatcher has no full job details or financial summaries. Technician has no directory access. The profile links and search results use the scoped server projection. Opening a record rechecks scope. The list is paginated. The linked-record selector and visit list within a single profile still scale with that customer's record count. Review TD-018 and TD-019 before expanding access.

See [timeline migration](CRM_CUSTOMER_TIMELINE.md) for the shared migration and rollback boundary. Source is in src/server/crm/customers.ts, query.ts and mutations.ts, with views in src/crm/customer.tsx and workspace.tsx. Tests use the disposable staff suite and synthetic accounts.
