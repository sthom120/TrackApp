# Changelog

## 1.1.0-rc.1 · Release candidate

- Applied exact duration bounds to linked check-ins and updates on save and restore. Episode deletion now warns before unlinking check-ins atomically and protects unfinished edits. Backup validation rejects missing episodes. A selected symptom can no longer pass its measurements to an unrelated name.
- Handover checks added the local report generation date, preserved scale endpoints for older scale IDs and kept individual episode dates behind Detailed records. The separate Android test harness labels the test installation before building its offline cache.

- Added repeatable current check-ins, optional daily reflections and episodes with updates, uncertain onset and duration handling.
- Added a configurable symptom library, optional profiles, measurement versions, archived history and hours-and-minutes entry.
- Added separate reading and daily summaries, time labels, categorical counts, timelines and local appointment reports.
- Refined A4 print styles with concise and chart views, selection-specific coverage, opt-in questions and per-line exclusions. Saved questions and notes stay in full JSON exports.
- Protected edits from stale draft writes and deletions, added blocked-upgrade guidance, limited initial History rendering to 30 entries and improved keyboard focus and mobile controls.
- Kept Dexie schema 5 and JSON format 4. Trace 1.0 upgrades from schema 4. Formats 1 through 4 remain readable. Back up before updating. See [release and recovery](RELEASE.md).
- Added development-only accessibility automation and patched the transitive development dependency semver. No production dependency or hosting change.

## 1.0.0 — Release candidate

### Journal and mobile experience

- Added a phone dashboard, four-tab navigation, favourite symptoms, reusable treatment names and low-energy check-ins.
- Added editable, backdated daily records, multi-location symptom observations, relief measures, treatment events and local drafts.
- Added custom questions and scale snapshots, grouped history, filters and confirmed deletion.

### Data and reporting

- Added versioned Dexie migrations through schema 4. Existing ambiguous records are retained.
- Added JSON backup and transactional import with conflict preview, CSV export, storage status and backup reminders.
- Added date-based insights, observation counts, accessible pain and fatigue charts and printable appointment reports.
- Preserved zero scores and omitted unanswered values. Uncertain legacy daily entries and duplicate dates are excluded from summaries.

### Installation and release safeguards

- Added standalone installation, offline application caching, controlled updates and integrity checks for cached assets.
- Supported dedicated root hosting and the GitHub Pages project path. GitHub verification runs independently of optional GitHub Pages publication.
- Guarded against stale imported edits, duplicate draft submissions, inconsistent event times, CSV formula prefixes and excluded report content.
- Added tests for database upgrades, drafts, restoration, statistics, report selection, mobile layouts and production offline behaviour.

### Limitations

- Local storage can be cleared or lost. Trace supplies no encryption, remote backup, account recovery or cross-device sync.
- A new hostname or browser profile requires manual JSON transfer. Appointment questions are temporary.
- Physical device installation, hosted delivery and accessibility acceptance remain release checks. See [RELEASE.md](RELEASE.md).
