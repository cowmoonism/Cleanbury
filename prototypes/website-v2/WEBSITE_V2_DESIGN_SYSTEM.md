# Cleanbury Website 2.0 design decisions

## Two first screens

Open the [interactive comparison](http://127.0.0.1:4177/compare) with the server running. Compare [A, selected](http://127.0.0.1:4177/) and [B, illustrated](http://127.0.0.1:4177/?direction=B) with the [previous desktop](current/index-desktop.webp) and [phone](current/index-mobile.webp). Both concepts keep the logo, the green palette, the plain service heading, the three linked starting prices and the estimate action. Holding those constant makes the effect of the image easier to judge.

**A — a homeowner can inspect the work.** One real return duct fills the right side. Drag the divider to inspect the change, or enlarge both photographs. The initial view answers three practical questions before the customer is asked for contact details. What does Cleanbury clean? What does it start at? What did one job look like? The trade-off is a close view of dust. Keep the location label, stage labels and visible clean portion. This option won both independent simulated homeowner and UX reviews.

**B — an illustrated local home.** A custom line drawing with a quiet residential silhouette echoes the current brand treatment. It lets the linked prices dominate and leaves evidence for the gallery below. This works as an introduction to About. It makes the visitor scroll farther to see actual work on Home. Keep B available for comparison. Validate with homeowners before inferring any sales effect.

## Components and states

Implementation reference is [style.css](style.css). Use semantic elements, English sentence case and one action per label.

| Element | Rule |
|---|---|
| Palette | Ink #123c30, deep evergreen #073e2b, action green #146844, secondary #496057, line #d2ded4, pale #f3f6ed, accent #c5ed88 with dark text. Text and actual stage labels carry meaning alongside color. |
| Type | Segoe UI and local system fallbacks. Body 17/1.55, mobile 16. Use serif italic sparingly on the final hero phrase. Section headings scale with width. Preserve browser zoom and at least 16px text on form controls. |
| Rhythm | 90% container up to 1300px, then 92% at intermediate widths. Section spacing clamps from 44 to 86px. Use 6–12px within controls, 14–28px between related groups. Hairline dividers separate pricing rows. The dark bundle band holds the single promotional exception. |
| Layout | Two columns for hero and evidence, three for the primary services. Collapse header navigation at 1250px, tighten grids at 1020px, stack hero at 850px and show fixed contacts at 720px and below. Reserve space for the safe area, tab focus and software keyboard. |
| Actions | Solid estimate, secondary text navigation, outline estimate on pricing rows. Small inline line icons accompany visible labels. Use real links for navigation. In the demo communication links open an explanatory dialog. |
| Feedback | Focus ring in blue with white separation. Native disclosures, aria-expanded menu and pressed filter states. Dialog close and Escape return control. Busy preview disables inputs. Explain retry and keep same-page entries. No timer or marketing overlay. |
| Photography | Hero uses a 1.28 frame on desktop. Gallery uses 1.44 with center-weighted covers. Source widths 360, 720 and 960. The enlargement displays the full image. Hide badges when they can no longer fit. Give every comparison an accessible name, arrow key support and a non-drag alternative. |

Maintain three distinct visual functions. Photography documents a specific example. Illustration provides context. Coverage artwork accompanies the exact three-state text and ZIP tool. Never reuse a duct photo as chimney evidence. Preserve the [project manifest](../../src/cms/projects.json) and the in-progress label even when making smaller crops.

## Revision 2 selection

A is the approved direction. The desktop and mobile comparison keeps the same return bend in view, with stage labels held until the divider geometry is known. Narrow screens prioritize all three services, their starting prices and a single primary estimate action. The next sections carry the package, approval, photo and eligible warranty information. On a detail page the price limit appears immediately under the price. The short service explanation and the component comparison have distinct headings.

| Real pair | Visual check | Placement decision |
| --- | --- | --- |
| return-1 | Bright dust against silver ribs, common bend, enough horizontal detail for either side of the divider. 960 × 1280 originals. | Home A. Matched crops preserve the center of the bend. Enlarge to see the complete frame. |
| return-3 | The folds align, but the shadow is stronger in a narrow crop. | A second example for the duct journey. |
| dryer-2 | Matching seam and rust are informative up close. The offset elbow reads less clearly behind a stage label. | Dryer and bundle evidence. |
| main-2 | Useful wide rectangular section, lower contrast and a different angle. | Keep in the gallery. |

Only the hero uses 400, 720 and 960 pixel WebP crops. Other evidence retains the approved variants. Keep the brush frame labeled During cleaning. Never infer a typical outcome from one example.
