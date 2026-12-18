# Website 2.0 verification record

Scope on December 17, 2026 Pacific time. Base Web and main `47ab8a15282de4d1209beee523367aac7a96c4b5`. All interactions used local demo state and synthetic values. Current-site observations involved public GETs, empty forms and screenshots. No lead submission, staff access, call, SMS, email, paid service or deployment.

## Reproduction

Use the repository checkout and its locked Playwright browsers and axe dependencies. Start `node prototypes/website-v2/serve.mjs` in one terminal. In another run the following from repository root.

```sh
node prototypes/website-v2/commercial.mjs
node prototypes/website-v2/matrix.mjs
node prototypes/website-v2/interactions.mjs
```

The standalone demo needs only Node. The optional `commercial.mjs --live` mode makes 32 read-only requests to the primary domain. `--snapshot` reads the reviewer’s ignored public captures when available. A changed signature fails closed, including on non-commercial text drift. Inspect the named page, compare against source records and obtain required approvals before editing any fingerprints. Never regenerate expectations as part of the test.

## Commercial and media integrity

The [paired reference](commercial-lock.json) locks reviewed public text and link, value and CTA attributes independently of the proposed text. Their wording intentionally differs. The checker also compares actual output with the register for page names, prices, scope, exclusions, discount and warranty blocks, option membership, consent and the held route. It pins the register, legal copy, ZIP data and photo manifest. A deliberate in-memory $279 to $280 mutation changes the signature. The initial saved responses and a second direct live check both passed. Marketing prose still requires human review. Checksums alone cannot interpret meaning. [Register](WEBSITE_COMMERCIAL_BASELINE.md) and controls.differences record ten source distinctions.

Reviewed seven pairs against the 14 supplied images. Return duct sets 1–3, main duct sets 1–2 and dryer sets 1–2 map to the same numbered keys. Return 2 had a transposed “befroe” in the original filename. The owner previously confirmed the five less distinctive pairings. Matching metal seams and marks support the other two. Main 1 shows a tool and is explicitly labeled During cleaning. Source-to-960px grayscale comparisons at 32 × 32 produced mean absolute differences of 1.25–2.31 on an 8-bit scale. These are consistency checks, not proof of the underlying job. All 14 large derivatives were free of EXIF. No raw photos or private brief are included.

## Browser results

- Chromium, Firefox and WebKit each visited all 33 paths at 320, 360, 375, 390, 393, 402, 414, 430, 768, 820, 1024, 1280, 1440 and 1920 CSS px. Each path loads once per engine before resizing. All 1,386 views passed the matrix. All 106 distinct targets resolved or matched approved communication links. 178 estimate button bindings per engine were exercised, including hidden variants. No missing image decodes, duplicate IDs, horizontal overflow, broken fragments or console errors were reported by the matrix.
- Three-engine interactions passed for menu, communication previews, 350px reduced-height ZIP edge tap with 02903, 06033, 02108 and fallback 00000, changed ZIP, manual service retention, repeated pricing selection, bundle, required contact, phone mask, email only, simulated interruption, duplicate submit guard, image filter, keyboard endpoints, enlargement and cross-page comparison. The mock holds state in memory only. No backend proof, durable idempotency, spam resistance or outbox behavior can be established by it.
- Chromium additionally decoded reference images and opened all 35 selector choices in both device modes. The filtered dryer estimate selected dryer. Tab traversal on Home at 320 and 390px had no fully obscured focus targets over 62 presses each. Reflow at 640 × 450 with 2× device scale and minimum 16px entry controls passed all paths. Doubling computed text size on seven representative desktop screens including the form produced no document or dialog width overflow. See [CRO walkthroughs](WEBSITE_V2_CRO.md) for 15 simulated journeys at two widths.
- axe-core 4.14.1 found zero violations across 35 Chromium views (33 paths, open estimate, comparison) at 390px under WCAG 2 A/AA, 2.1 A/AA and 2.2 AA tags. This is a sampled automated check. Physical Safari keyboard, native zoom, assistive technology, actual contact apps, customer behavior, search rankings and production integration remain **NOT VERIFIED**.

## Independent acceptance and retest

Seven separate Codex reviewers compared the published captures with the candidate from different perspectives. These are AI simulations. They supply no customer testimony, conversion measurements or certification.

| Role | Finding | Change and retest |
|---|---|---|
| American homeowner | Sticky CTA lost the checked ZIP. Opening the form after an error could retain an unexpected service. | Transfer revised ZIP, explain retry state and preserve the manual choice on reopening the same service page. Three-engine retry and ZIP checks passed. |
| Senior UX designer | Tab targets could disappear under the contact bar. Extreme range values showed misleading badges. | Reserve scroll space, hide badges without room, move service up and keep tablet phone access. Tab and endpoint checks passed. |
| SEO specialist | Wrong route count, provider ID drift in proposal, weak geographic H1 and sparse links to two services. | Keep #business, restore coverage context, link to repair and UV pages. Regenerated 33 unique titles, descriptions and H1s. Canonicals and links checked. |
| Marketing and CRO | Home lacked direct estimates for the three offers. Filter context did not aid selection. | Added service-bound actions and filtered estimate, focus on the missing contact field and mobile optional labels. Matrix plus filtered CTA passed. Attribution across navigations deferred. |
| American English editor | Cap price and separately billed parts were ambiguous. Slow drying implied a particular solution. | Explicit parts charge and discount exclusion, clearer symptom guide and pricing details. Checked output with the commercial register. |
| Technical QA | Pricing could reopen a different manually chosen service. Embedded navigation left the comparison on the previous screen. | Reapply clicked row and synchronize screenshot, selector and open link. Three engines passed. |
| Commercial compliance | Confirmed 23 offered codes, one hold, legal and policy terms. Flagged cap phrasing and generic CTA state. | Clarified the $149 starting price plus parts. Fresh generic opens reset untouched selections. Rechecked live signatures, available options and pricing rows. |

The initial matrix recorded 24 stale selection observations across the three engines. The final run had zero. The first comparison scan flagged an inaccessible scroll region. A labeled keyboard target resolved it.

## Lighthouse and interaction lab

Chrome headless on loopback, Lighthouse 13.8.0 defaults and desktop preset, homepage. One final sample per preset. Scores fluctuate. No real-user distribution or live Core Web Vitals result is available.

| Preset | Performance | Accessibility | Best practices | SEO | FCP | LCP | CLS | TBT |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Mobile | 96 | 100 | 100 | 66 | 0.90 s | 2.70 s | 0 | 0 ms |
| Desktop | 100 | 100 | 100 | 66 | 0.25 s | 0.57 s | 0 | 0 ms |

The deliberate robots exclusion affects the crawlability score. No change to live indexing was made. The longest qualifying Event Timing entry in one Chromium menu, estimate, gallery and slider sequence was 32 ms (16 entries). This is a local responsiveness indicator only. Field INP is unknown. Before integration, measure hero image transfer and priority, responsive sizing, minified CSS, compression and cache policy on a production-like build. Improve mobile LCP and retest under representative network conditions. Preserve truthful images and resizing support.

Repository CI runs separately on GitHub. The existing workflow does not run these new local demo commands. Verify the specific PR revision in Actions.
