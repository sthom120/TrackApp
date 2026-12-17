# Trace 1.1 · Phase 1 data and verification notes

## Storage and rollback

Dexie opens the same traceDatabase at version 5. The only schema addition is observations, keyed by id with indexes on observedAt and eventId. Versions 1–3 still run the existing migrations through version 4. Version 4 rows are left untouched. No journal entry, question, preference, draft, timestamp, snapshot or uncertainty flag needs rewriting in the version 5 upgrade.

- Current records use absolute instants with separate observation, creation and update times. The local calendar day for timed records follows the device time zone. A time label is optional metadata. The observation defaults to when the form opened. Backdated entries use local date and time controls with minute precision.
- Daily logs retain their original date. Newly created reflections set reflection to true. Earlier daily logs occupy the same daily slot. The older legacy flag still marks uncertain data and remains independent of the reflection flag. Duplicate dates stay available for individual review. Neither legacy nor duplicate-date scores enter averages.
- A current check-in can link to one ongoing event. An explicit selection reuses a single matching ongoing episode or creates one in the same transaction. Multiple matches require review. An unknown start stores the observation day only. Deleting an event leaves the independent check-in and its historical reference intact.
- Event updates append time, optional severity and note to the event. They appear under the event in History. Correcting initial severity is distinct from adding a new rating. Exact endpoints determine elapsed minutes. Approximate starts qualify the result. A manual duration can stand alone, with a separate estimate flag. Ongoing and unknown have no completed duration.
- Insights count each answered current score once per observation and each eligible whole-day score once per day. Earlier episodes overlapping the range appear separately from episodes first recorded in range. Reports omit update notes and omit update ratings outside the selected dates. An unknown end without ongoing status or usable duration cannot establish overlap.

Before a future rollout, keep a verified, private 1.0 JSON backup. A service worker rollback cannot downgrade IndexedDB. An old build may fail to open version 5 and cannot import the new JSON. Preserve the upgraded profile and use a compatible forward fix. A clean separate 1.0 profile can restore a pre-upgrade file but will lack later entries. Never clear the only copy.

## Backups and questions

Format 2 requires schema 5 and seven stores. Format 1 with schema 4 is normalised in memory with an empty observations store before validation. The preview and confirmed transaction use the same conflict checks. Newer formats are rejected. A linked observation is skipped when its incoming episode conflicts. CSV is for review only and includes record type, observed time, event reference, duration status and timestamped updates.

Question scope defaults to daily for old definitions. Current severity questions have stable symptom keys and independent measurement IDs. Configuration changes persist in dailyQuestions. Additional defaults are overlaid when reading, leaving existing stored settings intact. Detailed mode, activation, wording, question type, scale metadata and saved answer snapshots can be reused for profiles. Label edits do not change IDs. Custom event keys initially use the normalised name and persist on subsequent edits. A full symptom catalogue, profile picker and multi-episode linking remain future work.

## Reproducing checks

Use Node 24 and Chrome with synthetic data. Run the two build and browser sequences in RELEASE.md. For the additional upgrade test, retain a copy of the root build output from main at ae3de11 in node_modules/trace-v1.local after dependency installation. Build this branch with npm run build:root. Run node scripts/upgrade.mjs. The script serves both builds sequentially over one loopback origin in a disposable profile, compares every old store after service worker activation, imports the actual synthetic version 1 export separately and verifies a version 2 round trip in a third profile.

The mobile suite uses Chrome emulation at 320, 360, 390 and 430 CSS pixels. Confirm installed app upgrades, storage retention, touch ergonomics, voice navigation, device time controls and offline relaunch on physical phones before release. Browser shutdown before the draft write finishes can interrupt persistence. Wait for the draft saved indicator.
