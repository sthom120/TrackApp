# Trace 1.1 release checklist

**Hold publication until owner acceptance.** The live journal may contain irreplaceable data. Before approving any production change, finish or preserve drafts, export full JSON from the original installed profile, confirm the file exists and keep two secure copies. The owner should privately verify a restore into an isolated compatible profile, check counts, original wording, dates, zero scores, ongoing episodes and unfinished edits. Keep real backups out of this repository, test scripts and shared reports.

- [ ] Record the candidate commit, successful checks and the deployed version.
- [ ] Verify the pre-upgrade backup and physical-device acceptance below.
- [ ] Check that the production Worker still points to main and that the review branch cannot publish to the production hostname.
- [ ] Obtain explicit release approval before merging or deploying.
- [ ] Verify the same origin, build identity, update prompt, storage and offline behaviour after deployment. Pause rollout immediately on a discrepancy.

Production uses the existing [Trace Worker](https://trace-health-journal.sthom120.workers.dev/). GitHub Pages remains available as an alternative. Neither build transfers existing journal data.

## Verify the candidate

Use Node 24, npm and installed Google Chrome. Stop local Vite servers before a clean installation on Windows. Run in PowerShell from the reviewed checkout.

```powershell
git status --short --branch
npm.cmd ci
npm.cmd run lint
npm.cmd test
npm.cmd audit
npm.cmd audit --omit=dev

npm.cmd run build
node scripts/mobile.mjs
node scripts/pwa.mjs
node scripts/acceptance.mjs --pages

npm.cmd run build:root
node scripts/mobile.mjs --root
node scripts/pwa.mjs --root
node scripts/acceptance.mjs
node scripts/personalised.mjs
node scripts/analytics.mjs
node scripts/tabs.mjs
node scripts/analytics.mjs --benchmark --month
node scripts/analytics.mjs --benchmark
npm.cmd run preview:root
```

Run the four upgrade checks using the [fixture instructions](RC-REPORT.md) after the clean install and final root build. Inspect all generated PDFs, including a long question, no measurements and multiple charts. Confirm charts and report text are visible and selection controls and excluded fields are absent.

Each build replaces `dist`. Use `npm.cmd run preview` after the GitHub build and `npm.cmd run preview:root` after the dedicated-host build. Use different preview ports or separate profiles. A previously installed root worker can control subpaths on the same local origin. Production workers require HTTPS or localhost.

Both browser scripts use disposable profiles and synthetic entries. The mobile suite exercises 320, 360, 390 and 430 px widths, logging, history, settings, insights, offline reload and PDF output. The PWA suite checks scope, icons, cache contents, failed and successful worker updates, a JSON download, restore and offline navigation. Screenshots stay under ignored `mobile-preview.local` by default.

Review the exact commit, test outcomes and deployment directory before publication. The expected files are index.html, sw.js, manifest.webmanifest, three Trace PNGs and hashed JS and CSS in assets. Never upload the repository, screenshots, test output or private exports. Keep credentials outside tracked files. Vite client variables are public.

## Cloudflare Workers with Git integration

Keep the existing Worker and hostname. Open **Workers & Pages → trace-health-journal → Settings → Build** and check the Git connection and [Workers Builds settings](https://developers.cloudflare.com/workers/ci-cd/builds/configuration/).

| Setting | Value |
| --- | --- |
| Connected repository | `sthom120/TrackApp` |
| Production branch | `main` |
| Root directory | Repository root (`/` in the dashboard) |
| Build command | `npm run build:root` |
| Deploy command | `npx wrangler@4 deploy --config wrangler.jsonc --autoconfig=false` |
| Node version | Node 24 (tested with `NODE_VERSION=24.19.0`) |
| Workers.dev address | Keep `https://trace-health-journal.sthom120.workers.dev/` enabled under Domains & Routes |

Keep the existing build credentials. No application secrets, runtime bindings, backend or framework plugin are needed. Leave analytics and HTML transformations disabled. Use the existing preview policy. Production deployment should only follow an approved merge to main.

To check the configuration locally without uploading, run `npx.cmd wrangler@4 deploy --config wrangler.jsonc --autoconfig=false --dry-run` immediately after the root build.

The build runs Vite once with base `/`. The checked-in [Wrangler configuration](wrangler.jsonc) selects the existing Worker and serves only `./dist` as [static assets](https://developers.cloudflare.com/workers/static-assets/). It intentionally has no script entry point or custom build command. A valid config prevents [automatic framework configuration](https://developers.cloudflare.com/workers/framework-guides/automatic-configuration/). Keep the build and deploy commands separate. Running `npm run build` after the root build replaces it with the GitHub Pages version, whose `/TrackApp/` URLs break this hostname.

After merging, confirm the production build uses the merged commit. Retry that commit if necessary. Check that the log shows a single root build followed by asset upload, with no plugin installation or second Vite build. A deployment of an older commit will lack this configuration.

Open the live site in a fresh profile. Verify the JS and CSS under `/assets/` return their correct content types, and that `/manifest.webmanifest`, `/trace-180.png`, `/trace-192.png`, `/trace-512.png` and `/sw.js` load directly. Check the worker scope is `/`, then reload offline. Do not clear an existing journal's site data while troubleshooting.

## GitHub Pages and independent checks

The [workflow](.github/workflows/pages.yml) runs verification on pushes to main, release/mobile-v1 and release/personalised-v1.1, pull requests into main and manual runs. It verifies both production builds regardless of hosting choice. Only the deployment job has Pages write and identity-token permissions.

Leave `TRACE_GITHUB_PAGES` unset or false for Cloudflare. To enable GitHub Pages after approval, select GitHub Actions as the Pages source, enforce HTTPS, restrict the github-pages environment to main and set the **repository variable** `TRACE_GITHUB_PAGES` to `true`. Only a verified push to main then publishes the GitHub build. See [GitHub's Pages workflow guide](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages).

The expected GitHub URL is `https://sthom120.github.io/TrackApp/`. Vite builds this path with `npm run build`. The manifest and worker use the same directory. Other projects served under `https://sthom120.github.io` share its browser origin, including access to IndexedDB. A path does not isolate private data.

## Installation and acceptance

For pre-release testing use [the isolated Android procedure](ANDROID-ACCEPTANCE.md). Leave the existing production installation untouched. Independent code review and owner acceptance are required before publication.

1. Open the approved HTTPS address in a clean profile. Verify manifest, icons, standalone launch and worker scope. Check for unexpected requests, browser errors and injected scripts.
2. In [Android Chrome](https://support.google.com/chrome/answer/9658361?hl=en&co=GENIE.Platform%3DAndroid), use the menu to add Trace to the home screen and install. In [iPhone Safari](https://support.apple.com/en-au/guide/iphone/iph42ab2f3a7/ios), use Share, Add to Home Screen and Open as Web App if offered.
3. Launch online once. With synthetic data, close the app, enable airplane mode, reopen and record a zero score and an unanswered symptom. Check History, Insights, print layout, large text, screen readers, on-screen keyboard, orientation and safe areas.
4. Restart the phone. Check draft recovery, JSON export into Files and a restore into a clean profile. Verify the installed app's storage separately. Test an upgrade with a draft in progress. Record device and OS versions before wider use.

## Data protection, upgrades and rollback

Browser data belongs to the scheme, hostname, port and browser storage profile. Changing between local, GitHub, previews, custom domains or installed apps may present an empty journal. Do not clear the old site. Request persistent storage in More → Data and privacy. A grant does not protect against deletion or device loss.

Export JSON on the original site. Check the file exists before confirming the export. Preserve a separate private copy. The reminder defaults to seven days. Its dismissal and last confirmed export time stay local to this browser. Treat JSON, CSV and PDF as sensitive unencrypted files. Only import trusted backups.

On the destination review all seven store counts for 1.1, default replacements, duplicates and conflicts. Confirm the transaction and compare History, questions and drafts with the original. Existing conflicting IDs, occupied check-in dates and edits without a matching original are skipped. Identical entries are skipped. Only untouched factory questions in a fresh profile can be replaced. For unresolved conflicts retain both files and review in separate profiles. Restoration is additive and cannot synchronise devices.

### Compatibility and safe recovery

| Source | Dexie | JSON | Candidate behaviour |
| --- | --- | --- | --- |
| Trace 1.0 | 4 | 1 | Adds an empty observations store, keeps the existing six |
| Phase 1 | 5 | 2 | Preserves records and upgrades the import envelope |
| Phase 2 | 5 | 3 | Preserves configuration and snapshots |
| Phase 3 and 1.1 RC | 5 | 4 | Same schema and export format |

For a pre-1.0 database, the earlier migrations retain uncertain dates and answers with a legacy flag. Do not infer their accuracy. The release browser matrix begins at 1.0.

1. For a blocked upgrade, finish work in other tabs, close them and reopen the original site. A failed transaction should leave the prior version intact. Never initialise another journal over the original to troubleshoot.
2. For an empty view, check the exact hostname, browser profile and standalone app. Preserve the original storage. Avoid repeated imports. Record non-sensitive error details and exact versions. Keep both the pre-upgrade file and any later export.
3. If schema 5 is present, do not redeploy Trace 1.0 over it. Prefer a forward correction that understands schema 5 and all format 4 fields. Even Phase 1 and 2 clients use schema 5 but cannot safely interpret every newer record.
4. If necessary, restore the matching earlier JSON into an isolated compatible profile. Verify all seven stores or the six original stores for 1.0. A pre-upgrade file lacks later edits. Reconcile them separately before resuming. Never delete the only journal or overwrite a newer backup.

Keep an approved previous build and matching checksums. An update waits for user approval on Today or for all tabs to close. Complete saves before switching builds. If startup or data checks fail, stop rollout, keep site storage intact, export if possible and restore a previously verified compatible build on the same hostname. Never roll back to an application that cannot open the current database schema. Verify the worker and recovery with synthetic records before resuming use.
