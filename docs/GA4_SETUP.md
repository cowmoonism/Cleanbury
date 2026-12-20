# Google Analytics 4 setup

The owner supplied **G-TPCECDJ61S**. It is used only in the GTM merge configuration. Actual property settings remain unverified. Inspect existing settings and record differences before making any changes. Do not change another site's shared stream or a linked destination.

1. Open [Analytics](https://analytics.google.com/). Choose the Cleanbury account and property. Admin → Data collection and modification → Data streams → Web. Match the existing stream URL https://cleanburycleaning.com and the Measurement ID exactly. Check stream destinations and connected site tags. Stop on mismatch. Do not create duplicates.
2. In property details verify reporting time zone America/New_York with daylight saving and currency USD. Record the impact on existing reports before any approved change.
3. Review [Enhanced Measurement](https://support.google.com/analytics/answer/9216061?hl=en). Proposed setting is off for all automatic interactions including forms, outbound links, search, scrolling, downloads, video and history-based page changes. Check the advanced page-view setting too. Disable automatic form_start and form_submit, automatic user-provided data, email and phone capture and generated rules duplicating our events. Use the Google tag setting [send_page_view=false](https://developers.google.com/analytics/devguides/collection/ga4/views) on every load. Confirm exactly one manual page_view on a fresh granted page.
4. Review data collection, data sharing, streams, links, audiences, key event rules, cross-domain measurement and ad settings. Keep Signals, ad personalization, Ads linking, enhanced conversions, User-ID and user-provided data off. Do not forward data outside the reviewed property. Review email and query parameter redaction as defense in depth. The site must never rely on downstream redaction.
5. Propose [two months retention](https://support.google.com/analytics/answer/7667196?hl=en) for events and users, reset on new activity off, subject to owner review. Do not shorten existing retention without explicit approval. Aggregated reporting follows separate rules.
6. Admin → Data display → Custom definitions → Create custom dimension. Use Event scope, one definition per exact parameter below. Check for an existing definition first. Do not register URLs, unique values or identifiers. See [Google's instructions](https://support.google.com/analytics/answer/14239696?hl=en).

| Display name | Parameter | Example |
| --- | --- | --- |
| Service | service_code | duct |
| Service group | service_category | air_duct |
| Page type | page_type | service |
| Action location | placement | mobile_bar |
| Estimate issue | error_category | validation |
| Coverage result | coverage_result | manual_review |
| Bundle | bundle_code | fresh-home |

7. Use generate_lead as the sole primary website lead Key Event, once per event, no assigned value. Do not derive it from form_submit, key presses or a success page. Keep click_call and click_sms as separate intent metrics. Verify the collection, reporting and attribution assumptions in [Marketing reports](MARKETING_REPORTS.md) before relying on numbers.
