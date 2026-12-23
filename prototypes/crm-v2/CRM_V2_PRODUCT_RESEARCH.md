# Field service research for Cleanbury

Decision memo · December 17, 2026

The key cost for one person is reconstructing context after an interruption. A call during a visit should end with a recorded outcome or a booked appointment. The owner should be able to resume the route without changing identity. Board density and automated outreach are secondary.

## Comparison matrix

D means we read public instructions. M means a vendor product claim. R means examples from user reviews. No account, private trial, contract, paid feature or product telemetry was used. Friction and fit are our analysis. Review samples identify failure modes to test and provide no estimate of frequency.

| Product and evidence | Strength and pattern | Reported friction | Small-team risk | Adopt | Leave out |
| --- | --- | --- | --- | --- | --- |
| [Jobber workflow](https://help.getjobber.com/en/articles/jobber-workflow-overview/) D | Requests, quotes, jobs and invoices preserve commercial stages | [Reviews](https://www.capterra.com/p/127994/Jobber/reviews/) R mention mobile scheduling differences and slowdowns | A simple booking can feel like paperwork if every stage needs its own screen | Keep optional estimate and independent invoice | Forced quote for a standard, confirmed package |
| [Housecall Pro Pipeline](https://help.housecallpro.com/en/articles/6185127-getting-started-with-pipeline) D | Separate boards for leads, estimates and jobs help specialists track different work | [Reviews](https://www.capterra.com/p/140363/HouseCall-Pro/reviews/) R mention phone reliability and support delays | Maintaining multiple queues during a field day | Stage list plus optional visual pipeline and separate dated tasks | Integrated telephony as a dependency and automatic outreach |
| [ServiceTitan dispatch](https://help.servicetitan.com/residential-s-r/docs/use-the-job-details-flyout-to-view-and-edit-job-details-on-the-dispatch-board) D | Inspect and change a job in context from a board flyout | [Reviews](https://www.capterra.com/p/150053/ServiceTitan/reviews/) R describe scheduling complexity and difficulty reaching specialist support | A dense dispatch board takes training on a small screen | Compact appointment drawer plus link to full job | Desktop control center as the default mobile home |
| [Workiz lead management](https://help.workiz.com/hc/en-us/articles/18054365163665-How-to-manage-new-leads) D | A potential job can exist before the booking decision | [Reviews](https://www.capterra.com/p/147525/Workiz/reviews/) R raise filter persistence, invoice reminders and accounting sync | Ambiguous state if follow-up is treated as conversion | Preserve the inquiry, qualify working details and link explicitly | Dragging a lead into a binding commitment or automatic accounting sync |
| [FieldPulse job management](https://www.fieldpulse.com/features/job-management/) M | Vendor presents job information and field activity together | [Reviews](https://www.capterra.com/p/153475/FieldPulse/reviews/) R mention small controls and re-entry between records | An all-in-one form is difficult to use on site | One task card, large controls, work checklist and contextual notes | Every back-office action on the technician screen |
| [Service Fusion filters](https://servicefusion.zendesk.com/hc/en-us/articles/360029766571-Filters-on-the-Dispatch-Grid-and-Calendar) D | User-oriented filtering across dispatch and calendar | [Reviews](https://www.capterra.com/p/135788/Service-Fusion/reviews/) R include time tracking and support concerns | Hidden filters can make a booked visit look missing | Visible filters, reset, date and highlighted visit | Dependence on time tracking for pay or customer totals |

## Evidence by workflow

| Owner decision | Evidence and interpretation | Cleanbury experiment |
| --- | --- | --- |
| Capture a call or website lead, recognize a customer, choose an address | Workiz distinguishes prospective work. Jobber describes progression through requests. Our multi-property rule comes from the Cleanbury schema and audit. | Search by contact, offer a possible match, require explicit linking and select a property. Keep the original intake read-only. |
| Scope a service and give an estimate | Jobber separates quoting and work. Pricing eligibility comes from Cleanbury's brief. | Suggest the bundle only once standard conditions are known. Preserve a manual quote path with no new rate. |
| Book and dispatch | ServiceTitan reduces context switches. Service Fusion exposes schedule filtering. | A visible calendar, solo defaults, travel check, schedule drawer and source record links. |
| Perform mobile work and approve completion | FieldPulse promotes field context. The requirement for audited self-review comes from the v1.0.1 candidate. | One owner identity with a separate approval action. Team users can propose work and submit reports. |
| Collect money, follow up and communicate | [Housecall Pro training](https://help.housecallpro.com/en/articles/4372680-scheduling-invoicing-and-payments-training) D groups scheduling, invoices and payments. Its Pipeline separates sales work. | Display each balance, record signed transactions, keep a timed callback independent of status. |
| Assess the business | Distinct stages in Jobber and Housecall Pro inform the distinction between conversion and collection. Report formulas are local design choices. | Separate lead cohorts, billed scope and cash events. Show today's work before analytics. |

Public video discovery included Jobber's [request walkthrough](https://www.youtube.com/watch?v=G9hT_9hnEzI) and [schedule overview](https://www.youtube.com/watch?v=HMaNBceP2G0). Only indexed descriptions and the linked training material were available for this pass. Playback, exact tap sequences, plan entitlements and cross-product feature parity remain unverified. No vendor screenshots, proprietary artwork or customer examples were reproduced.

## Baseline and decision

Reviewed the local business audit, customer lifecycle, gap analysis, owner workflow, UX recommendations, implementation roadmap and scenarios, plus the earlier HTML experiment, UAT images, Prisma schema and candidate UI. The earlier lead card buried service and contact actions below the initial viewport. The candidate already addresses some booking and review risks. Keep those safeguards. Replace the user's need to infer a stage from several screens with a saved result, visible next step and optional history. Test this decision on unfamiliar tasks before funding integration.
