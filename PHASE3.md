# Trace 1.1 · Personalised Insights and reports

## How a reading becomes a chart

A **symptom** is the subject a person tracks, for example concentration difficulties. A **measurement definition** describes one question about it, including the response type, unit and scale. A **version** fixes that question's meaning. An **observation** is one answer in a particular context. An **episode** describes one occurrence with an optional onset, duration, resolution and sequence of updates. Ten updates on the same episode still describe one occurrence.

In Phase 2 the main overview, completeness count and report depended on named default questions. The legacy field names remain in src/data/insights.js for regression coverage. The live pages use src/data/analytics.js directly.

1. App supplies local Dexie records. InsightsPage builds an in-memory index when the records change. It reads historical snapshots even when a question or symptom is now archived, paused or renamed. A legacy answer without a snapshot uses its identifier and known standard type where available. Unrecognised fields stay textual.
2. prepare groups answers using the measurement ID, context and semanticKey. The latter checks the meaning label, scope, symptom ID, type, unit, options, scale ID, endpoints and descriptors. The same 0–10 question in a current check-in and a whole-day reflection produces two series. Initial episode observations and updates also remain separate. Series numbers are local display labels and can change when the index is rebuilt. The stored identity and snapshot determine compatibility.
3. revise creates a new ID and archives the earlier definition for a meaning change. The editor offers an explicit spelling or formatting correction. This preserves the original meaning label across corrections only when the other semantic fields still agree. Trace cannot judge the meaning of prose, so only use this option for genuinely cosmetic edits. Existing historical versions stay separate.
4. rangeSummary filters inclusive calendar dates and memoises results through the page. summarize, weighted, timeGroups, episodeStats, comparison, around and reportData can run without React. The chart components consume these results. No derived score or chart is written to the journal.

## Counting and interpretation

Coverage counts distinct days with eligible records. Measurement coverage counts days with an answer to that specific question. Uncertain legacy daily records and conflicting daily dates are excluded and counted. Empty answers are omitted. A zero remains a value. Explicit answers such as Unknown count as responses but are listed separately from numerical samples. The chart plots discrete points without connecting gaps. Date-only answers sit in the middle of a date column without acquiring a time.

**Fictional example.** A person records 2 ten times on Monday, nothing on Tuesday and 10 once on Wednesday. The reading mean is 30 / 11, about 2.73. The median reading is 2. The range is 2 to 10. Daily means are 2 and 10, so their mean and median are both 6. Coverage is two of three days. Tuesday contributes nothing to either calculation. Equal day weighting reduces the impact of repeated check-ins without correcting for people choosing when to log.

The median is the centre value after sorting, averaging the two middle values for even samples. Values are rounded for display. A mean of ordinal ratings is a compact description of recorded numbers. Equal distances on a subjective scale may feel different. Higher ratings can mean more discomfort or better wellbeing. Read the original question and scale anchors. There are no percentage improvements, automatic rankings, clinical thresholds or significance tests.

Categorical answers use counts. A multi-select observation can contribute to several categories. Body measurements keep location and side together. Text stays chronological. Time of day uses the actual current check-in label, including Unlabelled. An early clock time never implies On waking.

## Episodes and timeline

A date range can include an earlier episode still marked ongoing or one with a known end in or after the range. Recorded starts count separately. An episode with no known start time uses its observed date and contributes no invented onset. An unknown end alone cannot establish later overlap or resolution. Exact completed durations use elapsed time or entered minutes. Hours and minutes in the form convert to minutes on save. Estimates, unknown durations and ongoing episodes are counted separately and excluded from the histogram and numerical summaries.

**Fictional example.** One episode spans Sunday night into Monday and lasts 120 minutes. Another lasts 30 minutes. The Monday median is 75 minutes using both full durations, even if only 15 minutes of the first fell on Monday. One ongoing episode and one estimated at 45 minutes would bring the total to four while the duration sample stays at two.

Treatments and date-only markers share one store. For a marker on 15 May, a seven-day comparison covers 8–14 May and 16–22 May. The marker date stays out of both windows. Ordinary trend comparisons use the immediately preceding equal-length period. Both use the same series, show sample counts and days represented, and compare daily means. Fewer than two recorded days on either side prompts a sparse-data warning. This is a display rule. It establishes no statistical significance. Changes in routine, selective recording and unrelated events can all affect the result. Personal observations cannot establish treatment efficacy or a diagnosis.

## Local dates and limitations

New timed entries and updates retain a local calendar day and the UTC offset at that instant. End dates are retained for new known ends. Calendar arithmetic uses whole date labels, while elapsed time uses the difference between instants across daylight-saving transitions. Backdating uses the recording device's zone for the chosen date. Invalid local clock times are rejected. A repeated clock time uses the browser's default occurrence. The form cannot select a different historical zone or disambiguate the repeated hour. Older timestamps without saved local metadata depend on the viewing device. Original instants are preserved on unrelated edits. No backfill guesses a historical zone.

## Privacy, accessibility and restoration

The Explore selector keeps the mobile controls compact. Read the counts, summary values and chronological records alongside the SVG points and labelled meters. Dense points can overlap. Narrow the dates or read the records for individual values. The charts use no animation or colour-only key. Results load separately and are cached with the production shell. No analytics service or chart dependency is involved.

Select dates first, then prepare an appointment report. Review the selected symptom, measurement versions, contexts, episode summaries and detailed records. Treatment records, markers, notes and episode location descriptions require selection. Check any body-location measurements separately. New questions appear in the preview as typed. Previously saved questions require checking the print option again. The editable field autosaves locally and clearing it deletes the draft. A4 print styles hide controls and navigation. PDF creation uses the browser print dialog. Check the preview and destination, especially on shared devices. Browser headers, margins and breaks in very long notes can vary.

Dexie stays at schema 5. Format 4 JSON adds the appointment draft in drafts, Marker actions in treatments with a calendar date and no start instant, optional local date metadata and meaning labels. Import accepts formats 1–3 through the existing validation and conflict workflow. CSV distinguishes markers and retains formula protection. CSV and PDF cannot restore a journal. Full JSON includes private drafts and notes, even when excluded from a report.

Before upgrading, retain a secure pre-upgrade JSON export. Older apps cannot import format 4 and may misunderstand new records even with the same database version. To roll back, use a separate profile with the compatible old backup. Preserve the current journal and its new export. Later edits need separate reconciliation. Never clear the only copy to resolve a conflict.

## Measurement and verification

The root production build was tested offline in isolated, touch-enabled headless Chrome 158.0.8127.108 on Windows with an Intel Core 5 120U, 390 × 844 CSS pixels, Australia/Brisbane and no CPU throttling. Each row gives the median and range of five runs in milliseconds. Each action includes Playwright interaction and waiting for two animation frames. The journal and application were already loaded. These timings exclude installation, importing, cold startup and printing.

| Synthetic span | Open Insights | Select all dates | Open trend | Open report preview |
| --- | ---: | ---: | ---: | ---: |
| 30 days | 88 (76–111) | 31 (30–32) | 47 (32–62) | 46 (30–97) |
| 1,826 days | 111 (92–140) | 32 (30–49) | 32 (31–63) | 49 (48–84) |

The smaller fixture contains 81 current check-ins, 27 reflections, nine episodes and one treatment. The larger contains 4,980 check-ins with three answers each, 1,660 reflections, 554 episodes and one treatment. Both omit every eleventh day and use the same custom focus question. The last record is in December 2025, so opening the default week tests indexing with sparse recent coverage. Selecting all dates loads the full series. Frame scheduling and automation add noise. The differences between similar timings do not establish a speed advantage.

The root JavaScript bundle measured 483.67 kB (148.75 kB gzip) plus 28.84 kB (8.92 kB gzip) for lazy Insights and reporting. Charts use a single SVG path with separate points. Record lists initially show 40 rows or 25 episode histories. The full journal and grouped answers remain in memory. Very dense charts, large sets of distinct definitions, full-detail printing and low-memory phones need further testing.

### Reproducing the checks

Use an isolated local checkout and synthetic data. Run from the project root. Chrome must be installed. Before the upgrade checks put static root builds of ae3de11, bd5dc8e and 5a316ad in node_modules/trace-v1.local, node_modules/trace-phase1.local and node_modules/trace-phase2.local respectively. Reinstalling packages can remove these local fixtures.

```powershell
npm.cmd test
npm.cmd run lint
npm.cmd audit
npm.cmd audit --omit=dev
npm.cmd run build
node scripts/pwa.mjs
node scripts/mobile.mjs
npm.cmd run build:root
node scripts/pwa.mjs --root
node scripts/mobile.mjs --root
node scripts/upgrade.mjs
node scripts/upgrade.mjs --phase1
node scripts/upgrade.mjs --phase2
node scripts/personalised.mjs
node scripts/analytics.mjs
node scripts/analytics.mjs --benchmark --month
node scripts/analytics.mjs --benchmark
```

All original 83 tests and 13 additions passed. Both builds passed the service worker and mobile checks. The root browser journeys cover offline custom logging, marker creation, a personalised report, A4 PDF generation, question recovery and fresh-profile import with all seven stores compared. Screenshots and PDFs go to the ignored mobile-preview.local directory. Full-page screenshots put the footer after the content for capture only. The layout checks run with the regular fixed navigation at 320, 360, 390 and 430 pixels, with an additional horizontal overflow check at 200% text at 320 pixels.

Before release, check the installed app, keyboard and screen reader operation, storage persistence, date pickers, daylight-saving transitions and system Print / Save as PDF on actual iOS and Android devices. Review report defaults and the wording of the spelling-only override with intended users.
