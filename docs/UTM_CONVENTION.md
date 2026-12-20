# Campaign labels and first touch

Use the same lowercase finite vocabulary as [website-attribution.js](../assets/website-attribution.js). Use one value per key. Use source, medium and campaign together and add term or content only if meaningful. Repeated, unknown, personal, freeform or unique labels are dropped. Never insert customer, employee or click IDs, emails, locations, keyword strings or internal links. Do not tag internal navigation.

| Field | Supported examples |
| --- | --- |
| utm_source | google, bing, facebook, instagram, yelp, nextdoor, newsletter |
| utm_medium | organic, cpc, ppc, paid, paid-search, social, referral, email, display |
| utm_campaign | local, brand, spring-cleaning, air-duct-cleaning, dryer-vent, fresh-home |
| utm_term | duct, dryer, chimney, cleaning, maintenance |
| utm_content | hero, gallery, pricing, cta, image, video, mobile, desktop |

The label synthetic is reserved for isolated fixtures. Use google / organic / local for the Business Profile website link because gbp is not approved. Organic search and direct traffic need no invented tags. Campaign examples, not instructions to buy advertising or change links:

- /air-duct-cleaning.html?utm_source=google&utm_medium=organic&utm_campaign=local
- /?utm_source=google&utm_medium=cpc&utm_campaign=local
- /before-after.html?utm_source=facebook&utm_medium=social&utm_campaign=local&utm_content=gallery

The CRM keeps the first approved landingPage and campaign per tab with a sliding 30-minute window. It sends the current page and ctaPage with the existing estimate request. If session storage fails, only current-page attribution is available. No server shadow tracking is added. Google receives only current eligible page context after consent, using campaign_source, campaign_medium, campaign_name, campaign_term and campaign_content. It never receives stored CRM history. A user opting in later may have a different source in GA. Test the five journeys in ANALYTICS_TESTING.md. Confirm real attribution and channel grouping before comparing reports.
