# Trace 1.1 · Phase 3 development

Trace is a mobile health journal for recording symptoms, daily functioning and treatments. It summarises patient-entered observations for appointments. It makes no diagnoses or recommendations.

## Everyday use

- **Record now** saves a current check-in. Tap the observation time to backdate or add a label. Record any one or more answers. Detailed mode adds sleep, other symptoms and notes. Blank scores stay blank and zero counts.
- **Daily reflection** covers the day overall. Return to it at any time. Earlier daily logs keep their original questions. Enable whole-day stiffness severity or wellbeing in More.
- **Ongoing symptoms** can span days. Choose one symptom to link when saving a current score, or log an event separately. Add observations over time. Mark resolved uses the current time. To enter a different end, edit the episode, turn off Ongoing and open End time or duration. Select Unknown for the start if only the day or duration is known.
- **Quick logging** saves a symptom in two taps. Optional fields include severity, multiple body locations and sides, descriptors, context, relief observations, notes and duration. Treatment events support reusable names, status, optional dose and observations.
- **History** groups entries by local day. Filter by date, type or symptom, add past reflections, edit entries, resolve symptoms and confirm deletions.
- **Insights** opens a summary for the last week. Use Explore to switch to trends, time labels, episodes, the timeline or an appointment report. Choose a period first. The timeline accepts date-only markers. Review selected measurements, notes and questions before printing or saving a PDF. Appointment questions autosave on this device and travel in full JSON backups. Clear the field to delete the draft.
- **More → Tracking library** lets you search by symptom or category. Open a symptom to enable, pause, favourite or archive it. Use Edit symptom for shortcut order and low energy. Add measurements to the current check-in, reflection or event. Lower display numbers come first.
- **Starter profiles** preview optional suggestions. Combine profiles or choose Build my own. Remove a profile to forget the shortcut. Pause individual measurements to hide their questions.
- **More** also manages standalone questions, dashboard shortcuts, preferred mode, storage and backups.

## Privacy and recovery

Records and unfinished entries stay in this browser's IndexedDB database. Trace has no accounts, cloud sync, analytics or health-data upload endpoint. The hosting provider still receives ordinary requests for the application files. The service worker caches a fixed list of application files for offline use. Open online first and verify offline reopening.

**Export a full JSON backup before moving devices or changing sites.** Use More → Data and privacy and verify the downloaded file. Store it securely away from the device. CSV and PDF are for review only. Trace does not encrypt the journal or downloads. Anyone with access to the unlocked browser profile may see them. Clearing site data, private browsing, storage eviction or device loss can result in permanent loss.

The browser separates storage by origin and profile. Use one dedicated HTTPS hostname. Paths on the same host share an origin. An installed app can have different storage from a browser tab. See [installation, deployment and recovery](RELEASE.md).

## Personalisation and compatibility

See the [Phase 3 analytics, backup and verification guide](PHASE3.md), [Phase 2 architecture, coverage and upgrade guide](PHASE2.md) and [earlier migration notes](PHASE1.md). This branch is for local testing with synthetic records. The production release checklist still describes 1.0.

## Local development

Use Node 24 and npm. From a clean checkout run the following in PowerShell. On other platforms use `npm` in place of `npm.cmd`.

```powershell
npm.cmd ci
npm.cmd run dev
```

Open the printed URL including `/TrackApp/`. Development mode does not register the production worker. Use a separate browser profile for testing. Stop running Vite processes before reinstalling dependencies on Windows.

Trace uses React, JavaScript, CSS, Vite, Lucide, Dexie and Zod. Vitest, fake-indexeddb and Testing Library cover application behaviour. Playwright Core drives installed Chrome against production builds.

See the [release checklist](RELEASE.md) for both hosting configurations and the [changelog](CHANGELOG.md) for Release 1.
