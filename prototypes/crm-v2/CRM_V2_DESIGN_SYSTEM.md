# Cleanbury operations design system

Use the supplied Cleanbury wordmark on the forest rail. System sans-serif keeps numeric references and times legible without downloading fonts. A pale selected row and persistent SVG shapes orient the operator. The route illustration is schematic. No tile provider receives an address.

| Token | Value or rule |
| --- | --- |
| Brand | Rail #0c392e, primary action #126648, white cards |
| Text | #182e29 body, #536861 supporting copy. Keep high contrast for times and totals. |
| Structure | Canvas #f4f7f5, hairline #dce5df, 15px card radius, low shadow 0 2px 4px #10311f06 |
| Type | Segoe UI first, desktop body 15px with 1.47 line height, form controls at least 16px. Labels stay visible above fields. |
| Rhythm | Desktop 22px card inset and 20px grid gap, narrow cards 15px. Group short related fields, stack at phone widths. |
| State | Blue for intake and scheduled work, violet for active work, green for positive outcomes, amber for pending attention, red for risk or loss. Every status has text. |
| Width | Adjust rail and density at 1220px. Bottom navigation at 980px, route order rules at 850px, single column at 760px, compact forms at 480px and compact metrics at 360px. |

## Components and behavior

Use Title for a single screen heading. Card, JobList, Schedule, PersonRow and Docs render related rows with a deliberate reading order. Use a grid where comparisons are meaningful, such as time slots. Avoid forcing users to read a desktop table on a phone. Use B and I for actions and SVGs. An icon-only action needs a title and accessible name. Reserve the filled action for the next commitment. Keep destructive actions visually distinct.

Field wraps native inputs, selects, dates and times. The local browser controls picker appearance. The phone field keeps digit positions across formatting and deletion. Quote explains pricing as scope changes. Tabs expose pressed state. Tag and text pair color with meaning. Role preview routes restrict navigation. Native dialog hosts the drawer and its confirmation actions. Forms show a focused alert for invalid entries and a status message after save. Empty lists explain missing data. Initial HTML includes an opening state. Network wait and retry states require real contracts later.

Mobile controls use larger buttons and a bottom safe-area allowance. Complete Work remains close to the thumb on long checklists. Test touch, zoom, screen-reader announcements, native keyboards, autofill and reduced viewport height on physical devices before reuse. A clean automated scan is only one accessibility signal.

## Revision 2 booking

Preserve the existing typography and colors. On narrow screens collapse complete contact and property groups into editable summaries. Keep selected services visible. Add Service reveals the longer list. The primary action uses bottom safe area and visual viewport offsets. Very short layouts keep the action in flow. Validation opens the relevant section and focuses the alert. The Eastern clock is an explicit control in the context row.
