# One owner, two working contexts

The stable sidebar separates Workspace, Business and Manage. On small screens Home, Leads, Calendar, Jobs and More remain available at the bottom. My Day is one action from the top of each owner view. Office returns to the daily summary. The More page contains lower-frequency destinations. The address bar retains the selected record or saved view.

| Destination | Primary question | Next action or recovery |
| --- | --- | --- |
| Home | Who is waiting, where do I go and what remains unpaid? | Open a filtered metric or attention item, route stop, fresh lead or reminder. Select an appointment to see contact actions. |
| Leads | What happened to this inquiry? | Use preset views, search and sort. Switch List and Pipeline. Open an item to record a contact, task, estimate, loss or booking. Clear filters restores all. |
| Lead detail | What did they ask for and what have we confirmed? | Current services, contact, location, scope and pricing above the archived submission. The related job replaces booking after conversion. |
| Booking | Can I commit to this visit? | Choose or create customer and property, confirm location, set scope, verify quote, select time, buffer and assignee. Confirm once or save without a visit. |
| Calendar | When can we go? | Day and week use time rows. Month selects a date. Agenda lists stops. My Schedule scopes by worker. Dispatch groups by crew. Unassigned and Unscheduled distinguish missing staff from missing time. |
| Jobs | What is outstanding on this job? | Filter by lifecycle, change open scope, schedule, work, submit, review, return or close. Cancellation requires a reason. |
| Customers | Have we visited this site before? | Search across addresses. Profile links properties, communications, service and visit history, payments and documents. Select a property on a new inquiry. |
| My Day | How do I continue work or get to the next stop? | Resume active work, open the next job or simulate a route. Owners retain access to unprocessed inquiries and reminders. |
| Finances | What was proposed, billed, paid and refunded? | Inspect revisions and signed payment history. Partial settlement and refund recalculate balances. |
| Reports | Where did business come from? | Change period, inspect lead cohorts, response, completion, billing, net receipts, repeat business, scope, region, travel and utilization. |
| Website | Where will I manage public content? | Read-only illustration of pages, services, gallery and contact details. |
| Settings | What is configured? | Review sample policies and audit, preview the team or reset the demo. No account or integration edits. |

Global search via slash or the search button covers names, contact details, addresses and reference numbers. Create opens seven shortcuts. Notifications show mock delivery exceptions, retry and timed tasks. One drawer at a time keeps the source page visible. Escape closes a drawer. Cancel abandons an unsaved form. Use a single tab for edits. Reload another tab to read changes.

## Record rules

- A responsible employee owns the response. A technician owns a visit. Neither substitutes for the other.
- A new lead may have a ZIP only. A confirmed destination needs street, city, supported state, ZIP and human confirmation. A material change clears verification. ZIP syntax alone cannot prove serviceability.
- A task has a deadline independent of pipeline position. An unsuccessful attempt can advance New to Attempted. It cannot count as a successful conversation. A booking resolves open sales reminders.
- A job groups visits, approved extras and related documents. A completed visit can leave a job open. A closed job can still have unpaid invoices. History and estimates are distinct from current balances.
- Keep the pipeline click-based. Moving cards by drag would obscure validation, keyboard operation and the moment of commitment. Moving a visit uses a validated scheduling form.
- Show all small synthetic queues. Server pagination, personal saved filters and bulk actions require separate design if the queue grows.

## Revision 2 · data ownership

The lead owns the original request. The customer owns contact details and reusable properties. Booking copies the selected property into a job snapshot. Linking a customer retains working address and scope. Explicit replacement clears the old quote and verification. A job owns current scope and the visit owns performance and appointment history. An estimate or invoice has its own historical amounts. The lead links to the current job and separately displays its approved outcome.

A qualified lead can have a job awaiting scheduling. Confirming the appointment sets Booked. Cancelling the visit returns the job to scheduling. Cancelling the whole job leaves history and offers reschedule, qualification or loss. Booking history and current activity have different denominators. The report uses lead creation for qualification and lifetime conversion, job creation for job volume, first confirmation for appointment counts, close date for completions, issue date for positive fully settled jobs and transaction date for cash. Reassigning a slot retains its ID. Rebooking after cancellation creates a new visit. Unconfirmed locations demand a fresh decision.

The 13 TSX files share a single local bundle. app contains shell, shared controls and navigation. dashboard, leads, booking, calendar, jobs, customers, finance, reports and dialogs render views. model contains Eastern conversion, price and field rules. fixtures generates samples. state owns persistence reads, scheduling predicates and projections. The shell serializes saves with Web Locks when available, checks the previous snapshot and pauses on stale or failed writes. Without Web Locks the check alone cannot eliminate races. The clock starts at 11:45 AM Eastern on a working day. Switching to live time does not regenerate data.

The demo uses its own origin, port 17863, and key cleanbury.lab.v2.r2. Reset explicitly replaces local records. Keep the prior demo isolated. Roll back for comparison by opening 75ef6a5 on 17862, without migrating any browser records.
