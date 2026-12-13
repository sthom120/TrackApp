# Trace mobile release

## Local production verification

Use Node 24, npm and installed Chrome. From the checkout run the following in PowerShell.

```powershell
npm.cmd ci
npm.cmd run lint
npm.cmd test
npm.cmd run build
node scripts/mobile.mjs
node scripts/pwa.mjs
npm.cmd audit
npm.cmd audit --omit=dev
npm.cmd run preview
```

Open the preview URL with the /TrackApp/ path. Localhost supports service workers. A plain HTTP LAN address does not offer the same installation environment. Development mode uses npm.cmd run dev and does not register the production worker.

The browser checks use disposable profiles, generated records and a local preview server. Screenshots stay under mobile-preview.local by default. Keep private files outside the checkout. Only the build in dist is published. Its public files are limited to the icon set and manifest alongside compiled assets, the worker and index.

## Deployment when authorised

The expected URL is [https://sthom120.github.io/TrackApp/](https://sthom120.github.io/TrackApp/). The repository's Pages settings must use GitHub Actions as the source. Enable HTTPS enforcement and allow the main branch to deploy to the github-pages environment. The [GitHub Pages workflow guide](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages) describes these deployment jobs.

A future push to main runs dependency installation, lint, tests, the production build and two Chrome checks. Only the deployment job can publish the verified dist artifact. No release branch push triggers publication.

Check the final HTTPS URL in a clean profile. Open online once, close and reopen offline, log an entry, reload and verify History. Confirm the next release waits for approval while a draft is open. An update can also activate after all existing tabs close.

## Installation

On [Android Chrome](https://support.google.com/chrome/answer/9658361?hl=en&co=GENIE.Platform%3DAndroid), open the HTTPS site and use the browser menu to add it to the home screen and install. On [iPhone Safari](https://support.apple.com/en-au/guide/iphone/iph42ab2f3a7/ios), use Share, Add to Home Screen and Open as Web App when available. Launch the installed app online once. Verify storage and offline reopening on each actual device before relying on it.

## Data and recovery

The IndexedDB journal is local to browser storage for a particular origin (scheme, hostname and port). Local development, local preview and GitHub Pages normally have separate data. Installed apps and browser profiles can also have separate storage. A subpath does not isolate IndexedDB from other apps on the same origin. Only host trusted projects on the same GitHub Pages origin. Consider a dedicated origin before entering sensitive information.

Under More → Data and privacy, request persistent storage and export a full JSON backup. Keep a private copy away from the device. Check that the download exists before confirming. Trace does not encrypt exports. The last confirmed download and reminder dismissal are local to this browser. Browser eviction, device loss and clearing data can destroy the journal. CSV and appointment reports cannot restore it.

On the destination, select the JSON file and review all six counts, skipped items and any changes to factory questions. Confirm only after checking the proposed import. A fresh profile with untouched defaults gives the most complete restoration. Existing conflicting IDs and occupied daily dates are kept. Identical items are skipped. If conflicts remain, retain both backups and compare them in separate profiles. A restore does not synchronise devices.

Daily statistics exclude legacy and duplicate-date daily entries. The completion measure uses the four standard essentials regardless of the active configuration. Symptom and treatment periods use local start dates. An ongoing count includes still-open symptoms that started during the selected range. Only selected symptom notes appear in print. Appointment concerns are temporary. Review the print preview, including browser headers and footers, before saving or sharing.
