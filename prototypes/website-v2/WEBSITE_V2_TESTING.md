# Website 2.0 Revision 2 verification

Design branch from 6510c87. Reference main 47ab8a1. No production writes, staff access or external messages. The comparison uses saved public captures and separate reference renders from the Revision 1 checkout. The interactive side is always Revision 2.

## Reproduction

From the extracted kit or repository root with Node 24, run each check separately. Keep the server open during browser review.

```sh
node prototypes/website-v2/commercial.mjs
node prototypes/website-v2/editorial.mjs
node prototypes/website-v2/seo.mjs
node prototypes/website-v2/serve.mjs
```

Only in the complete repository with locked dependencies and installed browsers, run the following. The handler suite substitutes in-memory persistence. No running database is needed. The separate optional `commercial.mjs --live` comparison reads public HTML and requires connectivity.

```sh
node prototypes/website-v2/seo.mjs --repository
node prototypes/website-v2/matrix.mjs
node prototypes/website-v2/interactions.mjs
node prototypes/website-v2/backend-contract.mjs --browser
```

## Results and corrections

- [Commercial preservation](WEBSITE_V2_PRESERVATION.md) passed with 32 public GETs and 33 candidate documents. Both frozen files stayed unchanged. 23 offers and one held page. The additional URL is a project gallery.
- [Service copy](WEBSITE_V2_CONTENT_EN.md) and [overlap](WEBSITE_V2_DUPLICATION.md) cover the entire catalog. Ten decision checks per offer include purpose, need, deliverable, price, cost driver, comparison, action, evidence, tone and credibility.
- [SEO](WEBSITE_V2_SEO_STRATEGY.md) passed the local noindex and in-memory indexable projections. 33 unique sets of primary headings, titles and descriptions. 1,139 internal link occurrences and 107 image occurrences. The 30 proposed sitemap entries include the gallery. Privacy, Terms and the hold stay outside it. The preview never enables crawling.
- Chromium, Firefox and WebKit each passed 33 pages at 320, 360, 375, 390, 393, 402, 414, 430, 768, 820, 1024, 1280, 1440 and 1920 CSS pixels. 1,386 layouts, 168 estimate bindings per engine and 109 unique link targets. An initial WebKit run reported overflow and a missing bar on two transitions to 320. The harness now waits for the requested CSS viewport before measuring, with a hard timeout and unchanged assertions. The complete rerun passed. Firefox had a navigation timeout under concurrent load. The longer navigation budget and isolated rerun passed.
- The comparison selector loaded all 35 choices against each of two references at mobile and desktop sizes. All 140 paths decoded their reference image and loaded the intended Revision 2 frame. Revision 2 only hid the reference at both sizes.
- Interaction checks passed on all three engines. Axe 4.14.1 reported zero violations on 35 screens. Keyboard and interaction coverage complements the scan. No WCAG certification is implied.
- [Form contract](WEBSITE_V2_BACKEND.md) passed 33 browser payloads and real handler validation in isolation. Three routes need actual navigation to Services. That outcome trades original entry-page reporting for an accurate form source.

## Independent acceptance and retest

Nine separate Codex reviews simulated the following perspectives. They provide critical design and engineering feedback. There were no human subjects, sales data or field measurements.

| Perspective | Problem and correction | Follow-up |
| --- | --- | --- |
| American homeowner | Larger homes lacked a direct next step. HVAC and duct paths were easy to confuse. The pricing introduction buried the first price. | Direct residential and duct links, six selections and first price around y=606 instead of 877 at 390 px. |
| US English editor | Nine descriptions delegated explanation to the visitor. | Rechecked individual purposes, scope, limitations and 48 distinct questions. No Ask or Confirm scope openings. |
| Senior UX/UI | Labels could flash over the wrong surface. HVAC had uneven space and mobile limits were far from prices. | Rechecked divider initialization, two-column reading order and price notes across four views. |
| Marketing | Crossed-out $319 suggested an old sale price. | Both home directions now show a separate starting total, $279 offer, $40 difference and approval language. |
| Conversion | Errors could be away from the input. Filtered gallery actions lost intent. | Repeated [15 paths](WEBSITE_V2_CRO.md) at 390 and 1440. Check the local feedback, dryer handoff and reset through All. |
| Technical SEO | Similar service intents and preview directives needed separate tests. | Checked unique targeting, 23 service entities, breadcrumbs, business identity, canonical and simulated sitemap. |
| Commercial | Maintenance and repeat-customer context had been compressed. | Compared history and current text. Restored approved content and retained discount, warranty and treatment boundaries. |
| Backend | Three unsupported sources and loss of retry identity could affect intake. | Retested 30 direct and three routed journeys, lost response, service changes, keys, proof and rejection cases. |
| Mobile QA | The phone field disappeared under a reduced keyboard viewport. | 108 layout checks, simulated paste and autofill, a 34 px synthetic safe area and focused control retest in WebKit and Chromium. The field remained visible at y=174–220 in a 320 × 310 viewport. |

**NOT VERIFIED** on physical iPhones or Android devices, native keyboards, OS autofill, real telephony, assistive technologies, hosted delivery, persistence, actual search indexation or real customer conversion. Use [integration gates](WEBSITE_V2_IMPLEMENTATION_PLAN.md) for those checks.

## Lighthouse lab record

Lighthouse 13.8.0 CLI on local Home A, fresh headless Chrome runs with mobile defaults and the desktop preset. No audit exclusions within Performance, Accessibility, Best Practices or SEO. Three consecutive runs per preset after final formatting, median per column. Timings in milliseconds. The scores describe this machine and simulated throttling.

| Preset | LCP runs | LCP median | FCP | TBT | CLS | Performance | Accessibility | Best Practices | SEO | Bytes |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Mobile | 2182, 2108, 2105 | 2108 | 969 | 136 | 0 | 98 | 100 | 100 | 66 | 482405 |
| Desktop | 446, 450, 454 | 450 | 334 | 0 | 0 | 100 | 100 | 100 | 66 | 497100 |

Revision 1 recorded 2700 ms on mobile. The first optimization series measured 2406, 2407 and 2184 ms (median 2406). Both series met the 2500 ms median target. Keep the preview blocked. The failed SEO audit is is-crawlable. See the separate SEO projection above.

On the final mobile trace, compressed HTML, CSS and UI JavaScript transferred 6650, 8047 and 5536 bytes respectively, down from 32188, 23900 and 9485 in the earlier capture. Both visible 720 px hero images together transferred 156821 bytes instead of 169270. A responsive preload and priority hint bring the clean side forward. The same image candidate serves preload and display. Local system fonts avoid a web font request. Native lazy loading defers off-screen evidence. Full frames stay available in the image dialog. No metric implies that the eventual CMS, network or customer devices will match the local server.
