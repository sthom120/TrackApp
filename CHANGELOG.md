# Changelog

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
