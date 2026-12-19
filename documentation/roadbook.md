# Roadbook interface decisions

The driver should be able to record a rotation and up to 32 gauge values in one visit, then compare the same four tires across seasons on another device. The new interface uses the existing IndexedDB and conflict resolution contracts. The advanced page retains the previous design guide and workflows.

| Source | Purpose | User intent | Verification |
| --- | --- | --- | --- |
| index.html, .bar, .wrap, nav | Keep four destinations at the top or under a thumb below 760px. Constrain desktop tables to 1100px. Leave 16px phone gutters, 12px at the smallest width. | Move between entry and analysis without horizontal page scrolling. | 320px browser journey, phone and desktop screenshots. |
| .hero, .brand, mark.svg, road.png | Group the selected vehicle, reading and primary action. The landscape has copy space on the left. No text lives in the illustration. The icon identifies the installed app. | Check which log is active before entering mileage. | Phone framing, long vehicle test. |
| .grid, .panel, .quick, .row, .badge | Put the tire layout beside four frequent actions while they fit. Separate dated rows by a hairline. Use shape and label alongside category colors. | Log service without opening a general form. | Service and fuel journey. |
| .diagram, car.svg, .wheel, .set | Keep front at top. Align each letter with its corner. Collapse labels vertically below 580px and keep the set selector in the heading. | Choose a specific tire even after rotation. | Rotation and seasonal transfer journeys. |
| entry.js, .placement, .patterns, .tabs, .gauge | Start with one tire. Use a fixed point column and two equal number fields. Previous values are placeholders only. Hide movement controls until needed. | Enter either edge in any order, save partial sessions, check averages and swaps. | Full grid, Enter, partial and duplicate validation tests. |
| dialog, form, .footer, focus styling | Native modal containment, named close button, 44px targets, 16px inputs, 3px focus outline and a sticky save row above the phone safe area. | Reach Save without scrolling past unused notes. Avoid losing unsaved work on cancel. | Keyboard, dark and narrow tests, offline entry. |
| views.js, .plots, .scroll, table | Use a common scale, one small plot per tire and actual session points. Allow wide comparisons to scroll inside their own region. | Compare uneven wear without confounding elapsed time and storage. | Visual comparison with three sessions and unit tests of partial means. |
| app.js, .filters, .empty, .log | Keep search and filtering in History. Hide blank details and state when nothing matches. | Find and correct a specific reading. | Edit, filter and reload journey. |
| Transfer, Settings, notice, alert | Explain where data lives at export time, expose merge choices and recovery, keep a failed form open and announce success only after commit. | Move a backup without duplicating history. | Round trip between contexts, migration and invalid backup tests. |

The local palette pairs evergreen actions with a light surface, reverses text and backgrounds in dark mode and reserves red for warnings, errors and deletion. Larger corners distinguish grouped surfaces from controls. No physical phone or assistive technology audit is implied by browser emulation.

## Tread outlook

| Source | Purpose | User intent | Verification |
| --- | --- | --- | --- |
| .tread-link, .forecast, .limits | Pair dated low spots and warnings with seasonal targets. Wrap the limits on phones. | See the limiting tire and plan replacement in miles or kilometres. | Narrow browser import and seasonal switch tests. |
| #tread-warning | Keep the lowest point across the four gauge tabs visible while editing. | Catch an error or a worn edge before putting the tires away. | Partial measurement and correction journey. |
| forecast.js, details, .sources | Keep per-edge dates, wear rates and inspection references in a disclosure. | Audit the projection without losing track of a partial low reading or including storage mileage. | Installed-distance, threshold and sparse history tests. |
## Seasonal changes

| Source | Purpose | User intent | Verification |
| --- | --- | --- | --- |
| Tire swap, Taking off, Putting on | Keep one date and one odometer for the change. Name the measured set again directly on the gauge. | Attribute all readings and season distance to the tires just removed. | Browser journey saves different readings on both sets with a rotation between swaps. |
| Season output, Distance between swaps | Show the start date and odometer while entering the end reading. Allow a distance from notes when the odometers are incomplete. | Reconcile old sheets and compare seasons without counting storage. | Unit cases cover gaps, missing mileage, decreasing mileage, different sets and intermediate work. |
| Off, On, Next install, Positions unknown | Separate observed positions from future plans. Keep selectors behind summaries so the measurement grid comes first. | Use the saved rotation next season and record incomplete history without guessing. | Transfer and reload, reversal of outgoing and incoming sets. |
| Pattern buttons, remount confirmation | Offer rear cross for Summer and same-side changes for Winter. Treat a remount plan separately from confirmation at installation. | Avoid accidental left/right swaps when changing a letter. | Tests cover all four summer layouts, a blocked winter change and a confirmed remount. |
## Resume tire entry

| Source | Purpose | User intent | Verification |
| --- | --- | --- | --- |
| drafts.js, .draft-status | A local snapshot records the raw grid, date, odometer and unit, notes, layouts, checkboxes, expanded sections, active tire and field after a change. Status in the sticky footer confirms success or explains a failed write. | Stop beside the car and come back to the same unfinished reading, even offline. | Restart and offline page-close journeys, unfinished decimal and storage failure tests. |
| .draft-bar, Resume draft, Discard draft | One short row identifies the paused activity, set and date. It wraps on phones with 48px actions. Discard requires confirmation. | Close the form to use other features without adding incomplete data to History. | Edit, discard, vehicle switch and failed transaction tests. |
