# Report specifications

Use the approved GA4 property, Eastern calendar days, consented public traffic only, last 28 complete days versus the prior 28. Report the sample size. Exclude internal QA and hostnames outside scope. Prefer rates with a common denominator. Mark zero denominators unavailable. Never infer sales or customer identities from events.

| Report | Grouping | Measures and interpretation |
| --- | --- | --- |
| Traffic acquisition | Session default channel, source / medium | Sessions, engaged sessions, sessions with generate_lead / sessions |
| Organic search | Organic channel and landing page | Organic sessions and lead sessions alongside aggregate Search Console impressions, clicks and CTR, without visitor joins |
| Landing pages | First public page | Entrances, sessions, estimate opens, lead session rate |
| Service popularity | service_category and service_code | view_service and generate_lead by service, separate viewed and requested services |
| Estimate conversion | Landing page type and device | Ordered session funnel below, abandonment and estimate_error by category |
| Phone and SMS intent | placement, page_type and device | Separate click_call and click_sms counts and sessions, never completed contacts |
| Device performance | Device category and browser family | Session lead rate, start-to-lead rate, error rate |
| State | Built-in region, US only | Approximate CT, MA, RI and unknown, coverage_result separately. No ZIP or inference of service address |
| Bundle interest | bundle_code and placement | view_bundle, fresh-home requests, sessions with both in order |
| Marketing campaigns | Session campaign, source and medium | Sessions, estimate starts, lead events and lead sessions. No ROAS or spend claims |

## Ordered estimate funnel

Use page_view → estimate_open → estimate_start → generate_lead in that order within the same session, allowing intermediate actions. Count each session once per reached step. Divide reached sessions by previous-step sessions and report exits. Repeats, late consent, interrupted requests and tag loss can make this smaller than all leads. If a GA exploration reports users across sessions, label it separately. Compare aggregate counts with CRM, never force equality.

## Future operational reporting only

Keep Lead → Qualified Lead → Booked Job → Completed Job → Confirmed Revenue inside the protected CRM. Preserve immutable attribution and audited transition timestamps. Agree qualification, cancellation, repeat visit, reversal, refund, revenue recognition and currency rules first. Deduplicate transitions internally and aggregate by approved campaign, service and week. Require role checks and a reviewed small-cohort suppression policy. Compare aggregate cohorts only. Any export or downstream event requires fresh consent, retention, financial and owner review. No customer rows, revenue, tracking identifiers, payment integration or Google uploads in this phase.
