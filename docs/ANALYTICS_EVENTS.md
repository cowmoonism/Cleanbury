# Event contract

Only the following application events are supported. The typed contract in src/analytics/contract.ts selects finite field values at runtime and drives the GTM generator. Each event uses a dedicated exact trigger and a tag that maps only its own columns. A missing optional code clears the previous data layer value. All tags override page location, title and referrer with the safe page context. An asterisk indicates a field that may be absent.

| Event | Business parameters | When |
| --- | --- | --- |
| page_view | page_type | Once on an eligible view when granted. Restoring a previous document is a new view. No second view on reconsent within the same document |
| view_service | service_code, service_category, page_type | Available service detail, including bundle |
| view_pricing | page_type | Services or pricing page |
| view_bundle | bundle_code, placement | Fresh Home detail or first 25% visibility of the bundle block. Once per view |
| click_call | placement, page_type, service_code* | Passive tel intent only |
| click_sms | placement, page_type, service_code* | Passive sms intent only |
| estimate_open | placement, page_type, service_code* | Actual form opening, including resume. Excludes receipt redisplay |
| estimate_start | placement, page_type, service_code* | First trusted input per draft. No programmatic preselection |
| service_select | service_code | Trusted selection change to a supported code |
| generate_lead | service_code, service_category, page_type, placement | Valid durable receipt, once per operation |
| estimate_error | error_category | validation, network, server, unavailable, timeout or configuration |
| zip_check | coverage_result | covered, manual_review, invalid_format or unavailable |
| gallery_open | page_type | Open gallery page or comparison viewer |
| view_before_after | project_category | First slider interaction or enlargement per public example. Only return_duct, main_duct or dryer_vent |

Service groups are air_duct, dryer_vent, chimney, hvac, bundle and other. Use fresh-home for the bundle. Placement covers header, footer, mobile_bar, hero, catalog, bundle, contact, gallery, coverage, service, page or direct. No amount, revenue, currency, lead ID, operation key, free text, user properties, link target, ZIP, guessed lead_source or error details.

## Counting a saved request

The intake endpoint returns HTTP 200 with a reference only after acceptLead returns accepted. PostgreSQL and CRM remain authoritative. The browser creates a one-shot callback with each new idempotent body. Its snapshot holds only approved categories, placement, consent epoch and a pending bit. The original key and reference stay in intake. Busy state blocks parallel submits. No click, validation, failed response, unconfirmed result or receipt repaint counts. An unchanged retry reuses the operation and can count after a lost response. A changed request gets a new operation. A pre-consent operation or one crossing withdrawal cannot replay. A closed tab, expired preference, disabled storage, blocked script, early navigation, offline visit or missing retry can undercount. This is not cross-browser exactly-once delivery. Google recommends [generate_lead](https://developers.google.com/analytics/devguides/collection/ga4/reference/events#generate_lead). No monetary value is assigned.
