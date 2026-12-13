# Trace 1.0.0 release checklist

The release branch is `release/mobile-v1`. Publication requires explicit approval. The preferred production target is a dedicated Cloudflare Pages hostname. GitHub Pages remains available as an alternative. Neither build transfers existing journal data.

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

npm.cmd run build:root
node scripts/mobile.mjs --root
node scripts/pwa.mjs --root
npm.cmd run preview:root
```

Each build replaces `dist`. Use `npm.cmd run preview` after the GitHub build and `npm.cmd run preview:root` after the dedicated-host build. Use different preview ports or separate profiles. A previously installed root worker can control subpaths on the same local origin. Production workers require HTTPS or localhost.

Both browser scripts use disposable profiles and synthetic entries. The mobile suite exercises 320, 360, 390 and 430 px widths, logging, history, settings, insights, offline reload and PDF output. The PWA suite checks scope, icons, cache contents, failed and successful worker updates, a JSON download, restore and offline navigation. Screenshots stay under ignored `mobile-preview.local` by default.

Review the exact commit, test outcomes and deployment directory before publication. The expected files are index.html, sw.js, manifest.webmanifest, three Trace PNGs and hashed JS and CSS in assets. Never upload the repository, screenshots, test output or private exports. Keep credentials outside tracked files. Vite client variables are public.

## Cloudflare Pages

Use a new project and reserve one stable HTTPS hostname exclusively for Trace. The expected address is `https://<project-name>.pages.dev/` or a dedicated custom hostname. Keep analytics, injected scripts, HTML transformations and automatic minification disabled. Changes to the files after building can invalidate offline asset checks.

### Controlled first release

After approval, run all checks above with the root build last. In Workers & Pages create a Pages project using [Direct Upload](https://developers.cloudflare.com/pages/get-started/direct-upload/). Select only the verified `dist` directory. Check the project name and publish. This option allows manual publication without linking the repository. Cloudflare requires a new project to switch a Direct Upload project to Git integration. A new hostname requires a data transfer.

### Git-backed alternative

If automated builds are preferred, choose [Git integration](https://developers.cloudflare.com/pages/get-started/git-integration/) when creating the project. Connecting and saving the project can trigger deployment. Wait for approval first.

| Setting | Value |
| --- | --- |
| Repository | sthom120/TrackApp |
| Production branch | main |
| Root directory | Repository root |
| Framework preset | None |
| Build command | `npm run build:root` |
| Output directory | `dist` |
| Build variable | `NODE_VERSION=24.19.0` |
| Secrets or runtime bindings | None |

Use the [Cloudflare build image settings](https://developers.cloudflare.com/pages/configuration/build-image/) and commit the lockfile. Restrict or disable preview builds using [branch controls](https://developers.cloudflare.com/pages/configuration/branch-build-controls/). Do not enter real journal data on previews. Git integration deploys independently of GitHub Actions. Require the GitHub verification job before merging to main and restrict direct pushes. For manual promotion, prefer Direct Upload.

The root build uses `/` for Vite, registration and manifest scope. The worker caches the canonical directory URL to avoid [Cloudflare's index.html redirects](https://developers.cloudflare.com/pages/configuration/serving-pages/). It verifies the build hashes before activation. Serve the original response bodies and allow updates to sw.js. Do not override the host's normal revalidation with a long-lived cache rule for the worker or HTML.

## GitHub Pages and independent checks

The [workflow](.github/workflows/pages.yml) runs verification on pushes to main and release/mobile-v1, pull requests into main and manual runs. It verifies both production builds regardless of hosting choice. Only the deployment job has Pages write and identity-token permissions.

Leave `TRACE_GITHUB_PAGES` unset or false for Cloudflare. To enable GitHub Pages after approval, select GitHub Actions as the Pages source, enforce HTTPS, restrict the github-pages environment to main and set the **repository variable** `TRACE_GITHUB_PAGES` to `true`. Only a verified push to main then publishes the GitHub build. See [GitHub's Pages workflow guide](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages).

The expected GitHub URL is `https://sthom120.github.io/TrackApp/`. Vite builds this path with `npm run build`. The manifest and worker use the same directory. Other projects served under `https://sthom120.github.io` share its browser origin, including access to IndexedDB. A path does not isolate private data.

## Installation and acceptance

1. Open the approved HTTPS address in a clean profile. Verify manifest, icons, standalone launch and worker scope. Check for unexpected requests, browser errors and injected scripts.
2. In [Android Chrome](https://support.google.com/chrome/answer/9658361?hl=en&co=GENIE.Platform%3DAndroid), use the menu to add Trace to the home screen and install. In [iPhone Safari](https://support.apple.com/en-au/guide/iphone/iph42ab2f3a7/ios), use Share, Add to Home Screen and Open as Web App if offered.
3. Launch online once. With synthetic data, close the app, enable airplane mode, reopen and record a zero score and an unanswered symptom. Check History, Insights, print layout, large text, screen readers, on-screen keyboard, orientation and safe areas.
4. Restart the phone. Check draft recovery, JSON export into Files and a restore into a clean profile. Verify the installed app's storage separately. Test an upgrade with a draft in progress. Record device and OS versions before wider use.

## Data protection, upgrades and rollback

Browser data belongs to the scheme, hostname, port and browser storage profile. Changing between local, GitHub, previews, custom domains or installed apps may present an empty journal. Do not clear the old site. Request persistent storage in More → Data and privacy. A grant does not protect against deletion or device loss.

Export JSON on the original site. Check the file exists before confirming the export. Preserve a separate private copy. The reminder defaults to seven days. Its dismissal and last confirmed export time stay local to this browser. Treat JSON, CSV and PDF as sensitive unencrypted files. Only import trusted backups.

On the destination review all six counts, default replacements, duplicates and conflicts. Confirm the transaction and compare History, questions and drafts with the original. Existing conflicting IDs, occupied check-in dates and edits without a matching original are skipped. Identical entries are skipped. Only untouched factory questions in a fresh profile can be replaced. For unresolved conflicts retain both files and review in separate profiles. Restoration is additive and cannot synchronise devices.

Database version 4 retains the v1–v3 migration chain. JSON format 1 requires schema 4. Existing records stay on device. A failed import rolls back. Historical daily entries and duplicate dates are excluded from check-in statistics. Zero scores count, missing answers do not. Completion uses the four standard essentials regardless of customisation. Ongoing counts refer to symptoms started during the selected period. Event times display in the current device time zone. Old timestamps without offsets have uncertain zones.

Keep an approved previous build and matching checksums. An update waits for user approval on Today or for all tabs to close. Complete saves before switching builds. If startup or data checks fail, stop rollout, keep site storage intact, export if possible and restore a previously verified compatible build on the same hostname. Never roll back to an application that cannot open the current database schema. Verify the worker and recovery with synthetic records before resuming use.
