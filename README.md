# Trace 1.0.0

Trace is a mobile health journal for recording symptoms, daily functioning and treatments. It summarises patient-entered observations for appointments. It makes no diagnoses or recommendations.

## Everyday use

- **Today** starts with four essential questions. Daily records can be updated in stages. Detailed mode adds sleep, movement, comments and custom questions. A blank answer stays blank. A score of zero counts.
- **Quick logging** saves a symptom in two taps. Optional fields include severity, multiple body locations and sides, descriptors, context, relief observations, notes and duration. Treatment events support reusable names, status, optional dose and observations.
- **History** groups entries by local day. Filter by date, type or symptom, add past check-ins, edit entries, resolve symptoms and confirm deletions.
- **Insights** shows recorded observations over 7, 30 or 90 days or a custom period. Preview a report, choose sections and notes, and print or save a PDF. Appointment questions are temporary.
- **More** manages favourites, questions, preferred mode, storage and backups.

## Privacy and recovery

Records and unfinished entries stay in this browser's IndexedDB database. Trace has no accounts, cloud sync, analytics or health-data upload endpoint. The hosting provider still receives ordinary requests for the application files. The service worker caches a fixed list of application files for offline use. Open online first and verify offline reopening.

**Export a full JSON backup before moving devices or changing sites.** Use More → Data and privacy and verify the downloaded file. Store it securely away from the device. CSV and PDF are for review only. Trace does not encrypt the journal or downloads. Anyone with access to the unlocked browser profile may see them. Clearing site data, private browsing, storage eviction or device loss can result in permanent loss.

The browser separates storage by origin and profile. Use one dedicated HTTPS hostname. Paths on the same host share an origin. An installed app can have different storage from a browser tab. See [installation, deployment and recovery](RELEASE.md).

## Local development

Use Node 24 and npm. From a clean checkout run the following in PowerShell. On other platforms use `npm` in place of `npm.cmd`.

```powershell
npm.cmd ci
npm.cmd run dev
```

Open the printed URL including `/TrackApp/`. Development mode does not register the production worker. Use a separate browser profile for testing. Stop running Vite processes before reinstalling dependencies on Windows.

Trace uses React, JavaScript, CSS, Vite, Lucide, Dexie and Zod. Vitest, fake-indexeddb and Testing Library cover application behaviour. Playwright Core drives installed Chrome against production builds.

See the [release checklist](RELEASE.md) for both hosting configurations and the [changelog](CHANGELOG.md) for Release 1.
