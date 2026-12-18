# Editorial overlap · Revision 2

Run `node prototypes/website-v2/editorial.mjs`. The left data set comes from the frozen register. The right applies the checked overlay. Compare 24 records including the unavailable treatment. Each has seven explanatory fields and two question/answer pairs. The 264 fragments per version include editorial material even where a treatment hold suppresses presentation.

| Measure | Revision 1 | Revision 2 |
| --- | ---: | ---: |
| Scope fields beginning with Ask or Confirm | 9 | 0 |
| Exact repeated service fragments | 0 | 0 |
| Repeated FAQ questions | 0 | 0 |
| Similar fragment pairs at 0.50 or higher | 7 | 3 |
| Rendered copies of the old blanket pricing paragraph | 23 | 0 |
| Rendered copies of the old “Ask whether” discount prompt | 15 | 0 |

The last two rows concern presentation outside the editorial JSON. A shared Pricing & Service Terms section now selects the approved discount and warranty scope. Price qualifications stay next to each offer. The legal pages, header, contact bar, area coverage, navigation, corporate footer and required consent have separate purposes and remain consistent. Catalog summaries necessarily mention the same services as the detail pages.

## Near matches and meaning

The script compares pairs of sets containing at least seven distinct words each. The score is the intersection size divided by the union size. Apostrophes and an inclusive boundary account for differences from the [editor's separate pass](WEBSITE_V2_CONTENT_EN.md). This is a review signal. It cannot determine intent.

| Pair | Score | Editorial disposition |
| --- | ---: | --- |
| duct / residential-duct price limits | 0.55 | Keep the shared home size and system limit. The general page explains the work. The residential page helps a homeowner price a larger or multi-system home. |
| dryer / fresh-home scope | 0.50 | The package includes that same dryer work. Keep the dryer route accurate and also name the duct portion on the bundle page. |
| deep first question / dryer-install second question | 0.50 | Both help a visitor choose. One asks if length requires deep cleaning. The other asks if a replacement dryer requires a new vent. Read the answers together with their service headings. |

Three-word openings recur most often for “Air Duct Cleaning” (4), “Can I use”, “What if I” and “Can I request” (3 each). Short standalone answers include nine “No” and four “Yes” openings. Other repeated starts occur twice at most. The old six “Ask for a” and three “Tell us where” starts are gone. Across the measured fragments Ask, Confirm, Discuss, Explore, Address, Plan, Focus on, Depending on, May require and Tell us now each occur zero times. This count excludes necessary form labels such as address.

For the manual pass, trace each comparison to the neighboring service. Commercial scope uses a quote, equipment pages distinguish the component from the duct path, repair preserves an existing route where applicable, and installation concerns a new run. A camera view has its own limit. Fireplace work and chimney work have different locations. Odor control remains conditional and the antimicrobial page remains informational. The [page grid](WEBSITE_V2_CONTENT_EN.md) records the decision and cost driver for each. The [keyword map](WEBSITE_V2_KEYWORD_MAP.md) describes corresponding search intents. Search overlap still requires observation after any separately approved release.
