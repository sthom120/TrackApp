# Trace

[Open Trace](https://trace-health-journal.sthom120.workers.dev/) · [Case study](CASE-STUDY.md) · [Release checks](RC-REPORT.md) · [Installation and recovery](RELEASE.md) · [Android acceptance](ANDROID-ACCEPTANCE.md)

Trace is a personal health journal for phones and computers. When symptoms change throughout the day, one daily score can miss the difference between a difficult morning and an easier afternoon. Trace lets you record what is happening now, return to an ongoing symptom and prepare a concise summary for an appointment.

**Version 1.1 is a local release candidate.** The public address points to the existing deployment. The features and screenshots below describe this branch. All demonstration records are fictional.

<p>
  <img src="docs/demo/today.png" width="30%" alt="Today with a current check-in and symptom shortcuts">
  <img src="docs/demo/library.png" width="30%" alt="Searchable tracking library with optional starter profiles">
  <img src="docs/demo/report.png" width="36%" alt="One-page appointment report with coverage, a concentration chart and duration summary">
</p>

## Everyday use

- **Today** opens directly to logging. Choose Record now, answer one or more questions and save. Set the time or add On waking when relevant. Low energy mode keeps the essentials visible. A daily reflection is optional.
- **Quick logging** records a symptom, treatment or medication. When duration is uncertain, leave it blank. Mark an episode ongoing, add observations and resolve it later. Enter known durations as hours and minutes.
- **More → Tracking library** lets you start from suggestions or build your own list. Choose measurement types, units, locations, contexts and scale descriptions. Favourite, reorder, pause or archive items without erasing their history.
- **History** groups records by day. Filter by date, entry type or symptom, review original answers and resume unfinished work from Today.
- **Insights** tracks numerical readings and daily means, time labels, episodes and treatment timelines. Explore [a synthetic trend](docs/demo/trend.png). Select a period before preparing a report. Choose the symptom and its measurements, review what is included, then print or save locally as PDF. Appointment questions autosave. Printing them requires a separate choice.

## How Trace works

| Layer | Implementation |
| --- | --- |
| Interface | React, JavaScript, CSS and Lucide. Forms come from the chosen questions and saved definitions. |
| Journal | [Dexie and IndexedDB](src/data/traceDb.js) store records, preferences, definitions and drafts. Live queries refresh the interface. Transactions check revisions, prevent stale draft replacement and keep related writes together. |
| Definitions | [Measurement rules](src/data/library.js) distinguish a spelling correction from a changed question, scale, unit or context. Snapshots preserve the original meaning of recorded answers. |
| Insights | [Analytics](src/data/analytics.js) groups compatible observations, counts sample days and supplies both charts and reports. The lazy module is part of the offline cache. |
| Recovery | [Zod checks](src/data/backup.js) validate imports. A preview lists changes before an atomic restore. Trace 1.0 uses schema 4. Trace 1.1 adds an observations store in schema 5 and reads JSON formats 1–4. |
| Delivery | Vite builds a static app. A scoped service worker verifies asset hashes and caches the complete interface. The existing Cloudflare Worker serves the root build. |

**Interpreting the numbers.** Ten check-ins on one day can outweigh one answer on another day. Switch to daily means to give each observed day equal weight. Missing days remain gaps. An explicit zero counts. Current readings, daily reflections and incompatible definitions stay separate. Ongoing and approximate durations are excluded from exact averages. Before-and-after windows describe what was recorded. Trace makes no diagnosis, treatment recommendation or causal inference.

**Accessibility.** Large controls, visible focus, explicit answer states, labelled fields and text alternatives support keyboard and touch use. Numerical charts have summaries and chronological records. Browser checks include reduced motion and enlarged text. Physical devices and assistive technology remain part of acceptance.

## Install and protect your journal

Open the approved HTTPS address online once. In a supported browser use Install or Add to Home Screen. Verify offline launch and local storage in the profile you intend to use. The production worker is disabled in development.

**Back up before changing device, profile, address or version.** In More → Data and privacy, export full JSON and verify a private copy away from the device. Preview restoration in a clean compatible profile and compare records before relying on it. CSV and PDF are for review. Older versions may be unable to read the upgraded journal. See [safe recovery](RELEASE.md).

Trace has no account, cloud journal or analytics service. Data belongs to the browser origin and profile. Site-data removal, storage eviction, device loss and private browsing can cause permanent loss. Installed apps can have separate storage. The journal and exports have no application-level encryption. Protect the device, backup files and print destination. A shared browser origin is unsuitable for sensitive information.

## Development and testing

Use Node 24, npm and installed Chrome. In a clean checkout with synthetic data only, run the following in PowerShell. Use npm instead of npm.cmd on other systems.

```powershell
npm.cmd ci
npm.cmd run dev
```

Open the printed URL including /TrackApp/. Stop local Vite processes before reinstalling dependencies on Windows.

```powershell
npm.cmd test
npm.cmd run lint
npm.cmd audit
npm.cmd audit --omit=dev
npm.cmd run build
node scripts/mobile.mjs
node scripts/pwa.mjs
npm.cmd run build:root
node scripts/acceptance.mjs
node scripts/tabs.mjs
node scripts/analytics.mjs
```

Vitest, Testing Library and fake-indexeddb cover statistical logic, forms and persistence. Playwright Core drives isolated Chrome profiles. axe-core is a development-only check. Each production build replaces dist. Run the [complete checklist](RELEASE.md) for both paths and the [upgrade fixtures](RC-REPORT.md) before release.

## Performance and limits

The 1.1 candidate passed 105 automated tests. The root build loads 149.61 kB of compressed JavaScript initially and 9.67 kB for Insights and reporting. With 7,195 synthetic records in desktop Chrome, median History, Insights and report preview times were 98, 128 and 48 ms respectively. See the [benchmark results](RC-REPORT.md) for the 30-day and five-year workloads.

The browser still holds the full journal in memory. Dense points can overlap. Older timestamps can lack the original zone. Browser print pagination and storage behaviour vary. Desktop emulation does not establish performance on a phone.

## Further reading

[Current observations and migrations](PHASE1.md) · [Configurable tracking](PHASE2.md) · [Statistical methods](PHASE3.md) · [Interview guide](INTERVIEW.md) · [Changelog](CHANGELOG.md)
