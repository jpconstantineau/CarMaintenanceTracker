# Roadbook

[Open Roadbook](https://jpconstantineau.github.io/CarMaintenanceTracker/) to record vehicle maintenance, tread measurements and fuel use. This is a static, offline-capable app. Vehicle data stays in the browser's IndexedDB. There is no account, server database or automatic sync.

## At the car

* Start with **My car** or tap the name to personalize it. The first entry saves the vehicle. Set distance and fuel units before entering a reading. Costs default to CAD.
* **Measure tread** opens the paper grid for tires A through D. Each tire has four points in V, F, O, R order with inner and outer columns in millimetres. Tap a letter or press Enter to advance. Blank points remain unknown. Edit a saved session in History to finish it.
* **Rotate tires** shows the previous layout. Check the starting positions, then swap letters or use a pattern. Open Tread depth to measure in the same entry. Letters follow the tires through each move.
* In **Tires**, select a set and choose **Remove tires** to store its current positions and the next planned layout. **Install tires** records the incoming set, replacing any mounted set. Use a unique new set name for replacement tires. A measurement on its own records the current mounted positions. For tires being stored, record readings with removal.
* **Quick log** handles oil, other work, fill-ups and swaps. Dates default to today. Enter actual odometer values when known. Open any row in History to edit or delete it.

## On a larger screen

Tires compares wear, including edge averages, minimum recorded depth and outer minus inner depth. Plots show complete averages in session order. Tracked distance counts known odometer spans while mounted, excluding storage. It can be lower than lifetime distance. Start a new set with a different name when replacing tires.

Insights shows distance since service, oil intervals and measured L/100 km. Log each fill, including partials, between full tanks. A missing quantity or unknown tank state interrupts the calculation. For maintenance schedules, detailed oil reports, approximate dates, inspections, older records and replacement restores, open **Settings → Advanced tools**. Both interfaces use the same data.

## Offline use and transfer

Open the site online and look for **Ready offline** in Settings. Use the browser’s Install app or Add to Home Screen action. Close open Roadbook windows and reopen online to activate a downloaded update. Offline assets and the log are separate. Clearing site data can remove both. Keep a backup outside the browser, especially before changing devices or installing into a separate browser profile.

Choose **Transfer → Export backup** or share the JSON when available. Send it privately to the other device. There, open **Transfer**, choose the file and review the merge. Matching IDs are deduplicated. Different versions require a choice. A pre-import recovery copy is available until the next import. Import before creating a separate vehicle on the second device, as matching names alone do not link vehicles.

Schema 6 reads versions 1–5 and preserves records and IDs. Older clients cannot read a version 6 backup. The default log has no sample history.

## Development

Use Node.js 24 or newer. No runtime dependencies or build step are required.

```sh
npm ci
npx playwright install chromium webkit
npm start
```

Open http://127.0.0.1:4174/. Use `npx playwright install --with-deps chromium webkit` on Linux.

After changing files in `docs/`, run `npm run version:assets` to update module URLs and the service worker's cache list, then run `npm run check`. Tests cover both interfaces in desktop Chromium and phone Chromium and WebKit. See the [interface ledger](documentation/roadbook.md).

GitHub Pages publishes `main` from `/docs`. After pushing, run `node scripts/verify-pages.mjs` with GitHub credentials available to Git. To run the live journeys, set `APP_URL` to the site URL with a trailing slash and run `npx playwright test --grep @live` using fresh test profiles.
