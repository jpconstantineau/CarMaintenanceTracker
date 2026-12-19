# Roadbook

[Open Roadbook](https://jpconstantineau.github.io/CarMaintenanceTracker/) to record vehicle maintenance, tread measurements and fuel use. This is a static, offline-capable app. Vehicle data stays in the browser's IndexedDB. There is no account, server database or automatic sync.

## At the car

* Start with **My car** or tap the name to personalize it. The first entry saves the vehicle. Set distance and fuel units before entering a reading. Costs default to CAD.
* **Measure tread** opens the paper grid for tires A through D. Each tire has four points in V, F, O, R order with inner and outer columns in millimetres. Tap a letter or press Enter to advance. Blank points remain unknown. Edit a saved session in History to finish it.
* Tire entries and corrections save automatically as you type. Once you see **Draft saved on this device**, you can lock your phone or close the app. Reopen in the same browser or installed app to continue. Closing the form with **×** pauses it and leaves a **Resume draft** button. **Discard draft** clears only the unfinished changes.
* One tire draft per vehicle stays local to this browser. **Save entry** or **Save changes** commits it to History, charts and exported backups. A draft alone is excluded from transfers. If draft storage fails, keep the form open and save the entry explicitly.
* **Tire swap** takes one date and odometer reading. Confirm the set coming off and the set going on. Measure the outgoing tires, check the incoming layout and save the next planned positions. The app calculates seasonal distance from the previous swap. When a boundary reading is missing, enter the distance from your notes or leave it unknown.
* **Rotate tires** changes positions within a set. The summer shortcut crosses the rear tires to the front and moves the fronts straight back. The default Winter set and names containing the word “Winter” use same-side front-to-back moves. A side change requires explicit confirmation of remounting. A plan to remount still requires confirmation at installation.
* For standalone changes use **Remove tires** or **Install tires**. Pick a unique new set name for replacement tires. A standalone measurement records the current mounted positions. For tires going into storage, record readings with the swap or removal.
* **Quick log** handles oil, other work, fill-ups and swaps. Dates default to today. Enter actual odometer values when known. Open any row in History to edit or delete it.

## On a larger screen

**Tires → Tread outlook** estimates distance in miles and kilometres to 3.2 mm for summer or 4.0 mm for sets named with the word Winter. A 4.8 mm winter starting margin and the 1.6 mm Saskatchewan inspection floor are shown separately. Check the lowest reading and expand the calculation for each edge. An estimate requires comparable readings at distinct installed distances. Check actual tire condition before driving. Trends cannot guarantee safe mileage.

Tires compares wear, including edge averages, minimum recorded depth and outer minus inner depth. Plots show complete averages in session order. Tracked distance counts known odometer spans while mounted, excluding storage. It can be lower than lifetime distance. Start a new set with a different name when replacing tires.

Insights shows distance since service, oil intervals and measured L/100 km. Log each fill, including partials, between full tanks. A missing quantity or unknown tank state interrupts the calculation. For maintenance schedules, detailed oil reports, approximate dates, inspections, older records and replacement restores, open **Settings → Advanced tools**. Both interfaces use the same data.

## Offline use and transfer

Open the site online and look for **Ready offline** in Settings. Use the browser’s Install app or Add to Home Screen action. Close open Roadbook windows and reopen online to activate a downloaded update. Offline assets and the log are separate. Clearing site data can remove both. Keep a backup outside the browser, especially before changing devices or installing into a separate browser profile.

Choose **Transfer → Export backup** or share the JSON when available. Send it privately to the other device. There, open **Transfer**, choose the file and review the merge. Matching IDs are deduplicated. Different versions require a choice. A pre-import recovery copy is available until the next import. Import before creating a separate vehicle on the second device, as matching names alone do not link vehicles.

Schema 7 reads versions 1–6 and preserves records and IDs. Older clients cannot read a version 7 backup. The default log has no sample history.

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
