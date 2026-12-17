# Trace 1.1 · Phase 2

## How to explain this project in an interview

Trace is a local-first React journal. I wanted one person to track walking distance and another to record a headache without maintaining a separate application for each person. I separated what the person wants to measure from the answers they give. A measurement describes its question, response format and when it belongs on screen. The same React component can draw a number field, a scale or a set of choices from that definition.

Imagine recording a walk. The person creates Walking distance and chooses kilometres. They enter zero in a morning check-in, 1.25 for one walk and 2.5 in the whole-day reflection. Those are three different observations. Each context gets its own measurement ID. Averaging the three would mix a point in time, an individual walk and a daily total.

Later they choose metres. Changing the unit on the old data would turn 2.5 kilometres into 2.5 metres. Trace archives the previous definition and creates a new ID. The old answer also carries a copy of its original question, unit and any scale descriptions. That copy is a snapshot. A summary groups compatible observations and reports how many numbers actually contributed. A blank stays missing. Zero contributes a real number.

## Code walkthrough

| Stage | Responsibility |
| --- | --- |
| src/data/library.js | Defines canonical symptom keys, optional suggestions, profile membership, supported measurement kinds and validation. Builds a view of existing questions and user preferences. |
| src/pages/LibraryPage.jsx | Searches and filters symptoms, previews profile selections, edits symptoms and controls enablement, archiving and favourite shortcuts. |
| src/components/MeasurementEditor.jsx | Collects type, context, wording, order, unit, options and personal scale anchors. |
| src/components/Measurement.jsx | Chooses the input for a definition. Reuses the existing scale, text, choice and tag components. Numeric fields retain the typed string until validated. |
| DailyLogForm and QuickSymptomLogForm | Select relevant measurements. Use existing answer or draft snapshots for edits. Event drafts freeze their configured fields. Earlier episode readings stay intact when a new observation is added. |
| src/data/traceDb.js | Saves settings and definition updates together, checks configuration revisions and protects earlier episode updates inside the write transaction. |
| src/data/backup.js | Validates version, stores, counts, references and compatible definitions. Rechecks the import plan inside the transaction. |
| src/data/insights.js | Keeps eligible whole days separate from current records, events and subsequent episode updates. Splits personal series by scope, ID and definition. |

## Configuration choices

- Stable built-in symptom keys match earlier event keys. New custom symptoms receive random IDs. The display name is editable. Existing named favourites are read as shortcuts and remain usable without a first-run migration. Their names change alongside explicit renames. Old unlinked free-text events retain their stored names.
- Profiles are optional lists of suggestions. Previewing writes nothing. Existing active measurements appear checked. Only selected suggestions can activate a paused item. Previously configured or archived questions are never automatically selected for reactivation. When enabling a symptom resumes other active questions the preview warns about it. Removing the profile keeps the measurements. Users can pause or archive them individually.
- A symptom and each measurement have independent controls. The symptom state gates all its measurements. A lower order number moves a question earlier. Low energy uses essential questions. When there are none, a new form starts in Detailed. Large new check-ins show six questions first and offer the rest on demand. Resumed forms expose saved edits, including paused or replaced questions. The Today settings hide shortcuts without deleting anything.
- Symptom display name, visibility and ordering are presentation changes. Question wording is conservatively treated as a possible change in meaning. Changes to scope, type, wording, choices, unit or scale definitions produce new measurement IDs and retire the previous ones. This may split a series after a typo correction. It avoids silently joining two meanings. Old standalone questions remain available in More.
- The event form keeps its original onset, duration, severity, location, relief and treatment controls. Custom event measurements supplement them. Edit details corrects original readings. Add observation appends time-stamped readings. Resolving an event with an unfinished edit requires finishing or discarding that edit. A check-in can link to one episode at a time.
- Ratings use 0–10. Durations use non-negative minutes, counts use non-negative integers and quantities require a unit. Unknown, not applicable, no symptom and ongoing are explicit choices where relevant. No unit conversion is inferred. Categorical responses are counted without calculating a mean. The report excludes free-text event measurements from its detailed event section.

## Database and backups

Dexie stays at schema 5. IndexedDB supports additional fields without creating a new object store or index. The existing dailyQuestions store holds configured definitions for all contexts. Preferences holds symptom overrides, selected profiles and dashboard settings. Factory suggestions are resolved at read time. There is no bulk rewrite, automatic profile or invented history. Version 1–4 schema upgrades still use the Phase 1 migrations.

JSON format 3 uses all seven stores. Format 1/schema 4 gains an empty observations array in memory. Format 2/schema 5 retains existing observations. Both are validated before preview. Definitions and preferences are applied before health records inside a single transaction. A different existing personal library or incompatible configured measurement ID can require restoring to a clean profile. Trace does not guess which definition should win. CSV includes the historical question, ID, type, unit and separate observation and event fields. Formula protection remains in place.

An unchanged database version does not guarantee that old application code can read new types. Preserve a private pre-upgrade JSON file. Older builds cannot import version 3. Keep the upgraded profile intact and prefer a compatible forward fix. If recovering an older export, use a separate clean profile. It cannot include later changes.

## Phase 1 review and evidence

The starting point was clean at bd5dc8e. The existing 52 tests, lint, audits, both builds, both mobile and PWA suites and the 1.0 upgrade were run before relying on the new workflow. Coverage was reviewed by behaviour.

| Phase 1 requirement | Evidence | Further checks in Phase 2 |
| --- | --- | --- |
| Repeated observations, backdating, independent edits and deletion, daily uniqueness | phase1.test.js, records.test.js, forms.test.jsx | Personal summaries split units and observation types. Browser workflow records three different values. |
| Genuine zero, missing, low energy, skipped and hidden answers | forms.test.jsx, records.test.js, phase1.test.js | personalisation.test.jsx covers a single detailed question, invalid input, a zero in an archived draft, choices and an empty setup. |
| Ongoing, estimated and unknown duration, midnight, linking, severity updates and resolution | phase1.test.js, forms.test.jsx | library.test.js checks stale and conflicting edits, partial drafts and attempted replacement of prior updates. personalisation.test.jsx verifies custom updates after name and state changes. |
| Draft recovery and historical snapshots | forms.test.jsx, backup.test.js | Pausing used to hide a draft answer. Draft definitions now remain reachable after archiving. Semantic edits and changes to units are tested in library.test.js and the browser. |
| Migration and backups | records.test.js covers versions 1–3. phase1.test.js covers version 4. backup.test.js covers rollback, duplicates, conflict detection, invalid input and safe CSV. | upgrade.mjs tests actual installations at versions 4 and 5. personalised.mjs verifies a format 3 round trip after versioning, renaming and archiving. |
| History, exclusions, statistics and overlapping events | insights.test.jsx, phase1.test.js and mobile.mjs | Personal numeric, categorical, unit and context isolation in library.test.js. Browser tests inspect restored data, History and Insights. |
| Mobile usability, offline, privacy and updates | mobile.mjs and pwa.mjs exercise both build paths, local requests, corrupt and successful updates, cached navigation and printing. | personalised.mjs covers offline configuration, many questions, no dashboard check-ins, custom events, drafts and fresh restore at four widths. |

## Reproducing the browser checks

Use Node 24 and installed Chrome. Run npm ci before preparing historical fixtures. In separate clean checkouts of ae3de11 and bd5dc8e run npm run build:root. Copy the contents of their dist directories into node_modules/trace-v1.local and node_modules/trace-phase1.local respectively in the test checkout. These ignored fixtures contain only the static application shell. The tests create synthetic journals in disposable Chrome profiles.

```powershell
npm.cmd test
npm.cmd run lint
npm.cmd audit
npm.cmd audit --omit=dev
npm.cmd run build
node scripts/mobile.mjs
node scripts/pwa.mjs
npm.cmd run build:root
node scripts/mobile.mjs --root
node scripts/pwa.mjs --root
node scripts/upgrade.mjs
node scripts/upgrade.mjs --phase1
node scripts/personalised.mjs
```

Each build replaces dist. The last three scripts require the root build. Screenshots remain in the ignored mobile-preview.local directory.

## Limits and release review

Chrome emulation cannot establish installed-app behaviour on Android or iOS. Check physical-device upgrade and offline relaunch, long-term storage retention, keyboard and screen reader navigation, larger text, local date entry, one-handed reach and interrupted draft writes. A browser closed before the draft write finishes can lose that edit. The automated suites do not cover every possible custom combination, locale or time-zone transition. Personal scales are subjective. Trend redesign and deployment remain later work.
