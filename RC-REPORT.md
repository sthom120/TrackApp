# Trace 1.1.0-rc.1 · Local verification report

**Release status — pending owner acceptance.** This review started from 54668cd on release/personalised-v1.1. Live storage, the Cloudflare dashboard and production credentials were outside the test environment. No publication was performed.

## Independent review corrections

Seven regression cases failed on 40c126d before code changes. The corrected suite passes 122 tests, including the original 105. Database schema 5 and backup format 4 are unchanged.

- A 07:00 episode with a 07:15 update or check-in accepted a five-minute duration on save and import. Explicit end times already constrained edits. Exact elapsed durations now constrain saves and restores too, including later edits to a check-in. An observation exactly at the end is allowed. Estimated or missing timing does not generate a precise end timestamp.
- Deletion kept check-ins but left their episode IDs behind. History now explains that updates are removed and check-ins are kept. One transaction clears links, advances check-in revisions and deletes the episode. Existing episode draft and revision checks now also protect linked edits. Rollback and snapshot preservation are covered.
- Restore already skipped check-ins with conflicting parent records. It now rejects missing parents and contradictory episode times before writing. Older journals with these problems can still export the original JSON for recovery with a warning. Keep the original secure. The data needs correction before import.
- Typing Fatigue over Pain saved a Pain identifier. The form now requires a separate entry for a different symptom. Case and spacing edits and registered display renames retain historical measurement definitions. Free-text symptoms can still be created. Existing records are never reclassified by guessing from the name.

## Final handover verification

The final check started from 130c983. The Phase 4 results below are the original baseline. That candidate passed 105 tests, including two additional report regressions. Both production paths, offline operation, upgrade and restore checks, lint and both audits passed again locally. Root JavaScript is 149.61 kB gzip plus 9.67 kB for Insights. The six synthetic PDFs retained their page counts. Their extracted text was checked for the generation date and excluded sample content.

Reports resolve original endpoint descriptions before using a recognised built-in scale ID. Unknown anchors are explicitly labelled. Individual episode dates require Detailed records. The concise default and in-session choices are preserved. The existing settings model stores appointment question drafts but contains no saved format or disclosure flags. Reopening requires fresh consent.

The [Android test copy](ANDROID-ACCEPTANCE.md) passed a loopback check for its distinct manifest, header and offline Insights. The private HTTPS route and actual handset still require owner testing. No production release is authorised.

## Findings and fixes

| Priority | Exposure | Action and evidence |
| --- | --- | --- |
| High | An autosave, submission or discard in a stale tab could replace another tab's resumed draft. An entry could also be deleted beneath an unfinished edit. | Compare the editor's last stored draft inside each write transaction. Check the original record revision and refuse deletion while an edit exists. Tests cover autosave, submission, discard, stale questions and deletion. |
| High | A schema upgrade blocked by an old connection looked like indefinite loading. | Announce the blocked state and clear it on recovery. In Chrome, hold a separate connection open, close it, abort store creation and check native version 40 (Dexie 4). Reload, upgrade and compare all original data. |
| High | New appointment questions printed automatically, and selecting a symptom could include unrelated measurements. | Default to the selected compatible series. Require consent for questions, reset consent on edit and permit per-line exclusions. Notes and treatments remain opt-in. Inspect the preview before sharing. |
| Medium | A large journal created thousands of History cards on each visit. | Render 30 entries initially. Filters search the complete collection. Measure large-journal navigation separately. |
| Medium | Printed internal series numbers, redundant averages, crowded page breaks and isolated questions reduced clarity. | Use context and definition labels, disambiguate same-title versions by first recorded date, group statistics with charts, put questions up front, repeat table headings and add print margin identifiers. |
| Medium | Newer backup versions, oversized files or a reserved draft ID could lead to unclear recovery decisions. | Explain unsupported future formats, request confirmation before reading more than 64 MiB, validate the reserved ID and preserve originals. A large file still requires sufficient memory. |
| Medium | The full dependency audit flagged semver 6.3.1 during the clean-install review. | Update the transitive lock entry to 6.3.2. Both subsequent audits returned zero findings. |
| Low | Clock labels could disagree with stored local dates when travelling. Several controls needed stronger contrast or focus behaviour. | Today and History list times use recorded offsets when available. Refine control borders, status styling, navigation focus and reduced-motion behaviour. |

## Upgrade and recovery evidence

The old builds ran on a disposable loopback origin, each in a fresh Chrome context. The harness writes synthetic records with the original UI and adds a legacy row and custom definition directly to the isolated old database. Phase 2 and 3 also have a paused replacement in metres and an archived kilometre definition with separate answers. The UI exports the original before the application worker changes. The harness compares every store against that export, imports the earlier JSON separately and checks unfinished draft recovery. It then adds check-ins and an episode update and compares a full re-export after restoring into a new profile.

| Source commit | Format | Expected change |
| --- | --- | --- |
| ae3de11 · Trace 1.0 | 1 | Six stores preserved. Empty observations store added. Interrupted upgrade rolls back. |
| bd5dc8e · Phase 1 | 2 | Seven stores preserved |
| 5a316ad · Phase 2 | 3 | Seven stores preserved, including both measurement versions |
| 54668cd · Phase 3 | 4 | Seven stores preserved, no version change |

Use the original root assets from those commits in node_modules/trace-v1.local, node_modules/trace-phase1.local, node_modules/trace-phase2.local and node_modules/trace-phase3.local respectively. Prepare those disposable builds after npm ci, which replaces node_modules. Each directory contains its own index.html, sw.js, manifest, icons and assets. Run the following after building the candidate at the root.

```powershell
node scripts/upgrade.mjs
node scripts/upgrade.mjs --phase1
node scripts/upgrade.mjs --phase2
node scripts/upgrade.mjs --phase3
```

Unit tests also exercise changed previews, duplicate IDs, unsupported envelopes, malformed records, cross-store conflicts, storage failure during import and rollback. Injected failure tests cannot predict every form of OS eviction or storage corruption. See [recovery steps](RELEASE.md).

## Statistics and report review

The audit used independent expected results for equal-day weighting versus individual readings, inclusive day counts, zero, missing values, clock and DST boundaries, categorical choices, version changes, carried episodes and before/after windows. New checks place day 1 and day 9 at 5% and 85% of a ten-day plot and distinguish two times on one date. Summary coverage uses only selected answers. A recorded category can count as an answer while being excluded from numerical statistics. No symptom-free days, clinical scores or causal claims are inferred.

The original 96 test cases remain. The report assertions now require consent before showing questions, check the human-readable heading in place of a raw field ID, and verify the same means once in their labelled statistics. Seven new cases cover draft integrity, individual questions, reserved IDs, future versions, selected coverage and actual date positioning.

## Security and privacy boundaries

The production CSP, static file allowlist, SHA-256 asset hashes and worker scopes are unchanged. Cache installation must finish before activation. Root and Pages tests exercise a corrupt update, a successful update and offline relaunch. Browser request listeners check for outside HTTP requests, and the synthetic workflows run offline after installation. No external journal submission was observed. This is limited evidence from these builds and workflows.

The UI renders user strings as text. Backup parsing rejects dangerous object keys and validates record shapes, counts, identifiers, contexts and definitions. CSV values are quoted and potential formula prefixes are neutralised after Unicode normalisation. Treat all exports as sensitive. The browser profile, downloaded files, extensions, shared origin, device access, print destinations and OS backups are outside the app's control. There is no account, remote recovery or app-level encryption. Use only trusted files. Screenshots in docs/demo contain synthetic data.

## Automated verification

- Clean npm ci installed 203 packages from the candidate lockfile. A running local Vite process locked a native module in the project directory on Windows. The clean installation ran in a separate ignored directory and the resulting packages were copied back. The Pages build also ran directly in the clean directory. No development server was terminated.
- Vitest passed 103 tests in eight files. ESLint passed. Full and production-only npm audits found zero known vulnerabilities after the patch. Neither audit guarantees security.
- The root and /TrackApp/ builds passed mobile, offline and worker checks. Chrome emulated 320, 360, 390, 430, 768 and 1280 CSS pixels. Both paths passed the acceptance journeys. The last change to print-only spacing was followed by rebuilding both paths, repeating worker checks and generating the root PDF matrix.
- Offline tests cover current scores, a waking label, repeated observations, an optional reflection, ongoing stiffness without a known duration, updating and resolving, treatment, history filtering, personalisation, pause and re-enable, interrupted edits, lazy Insights, reports, export and fresh restore. The two-tab test rejected the stale edit and preserved a draft after a simulated quota exception.
- The GitHub verification job now covers the release branch, personalised workflow, analytics, cross-tab and accessibility checks. The optional Pages publication condition is unchanged. Hosted CI has not been run here. The migration matrix remains a local release gate requiring prior compiled fixtures.

### Accessibility and manual review

The WCAG 2.2 AA review targeted keyboard operation, visible focus, controls and names, status announcements, contrast, reflow, touch targets and chart alternatives. axe-core scanned ten views at 390, 768 and 1280 pixels on each build with WCAG A and AA tags through 2.2. The initial scan raised partial target occlusion at one scroll position on check-in, episode and reflection screens. The harness focuses flagged targets and scrolls them to the centre to verify their rectangles and clearance above the footer. These cases passed the follow-up geometry check. No other violations were reported in the assessed views. This does not establish that every focus transition clears sticky controls naturally.

At all six widths the script checked document overflow at regular and 200% root text sizes with reduced motion enabled. The mobile scripts also check visible control geometry. Keyboard automation checked visible Tab focus, Enter activation, cancelling the native deletion prompt and focus return. These are partial checks. The tests do not cover all dialog, keyboard or screen-reader interactions. This is not a WCAG certification.

**Manual visual inspection** covered Chrome captures of the dashboard, current and daily forms, episode, History, tracking library, custom form, settings, trends and report controls, including comparisons of phone, tablet and desktop layouts. Browser interaction was automated. The centred desktop layout retains the single-column phone workflow. Long native select captions may truncate on narrow screens. The selected question is repeated in the results.

Rendered A4 PDFs were inspected with Poppler, including the default concise summary (one page), the pictured detailed report (one), no selected measurements (one), sparse data with an ongoing episode (one), multiple symptoms with a long label and long questions (three), and the individual-record option (ten). The browser printed identifying margin text and page counters. Other engines may omit them. Individual record tables repeat headings. The synthetic output is local to mobile-preview.local. The tracked portfolio images are a reviewed subset.

### Performance and workload

Windows, Intel Core 5 120U, Chrome 158.0.8127.108, 390 × 844 touch emulation, Brisbane time, no CPU throttle. Production root app after worker installation with the browser offline. The comparison run was repeated without concurrent browser suites. The 30-day fixture has 81 current entries, 27 daily logs, nine episodes and one treatment. The 1,826-day fixture has 4,980 current entries with three readings each, 1,660 daily logs, 554 episodes and one treatment. Both include gaps and a custom measurement.

| Action | 118 records, ms | 7,195 records, ms |
| --- | ---: | ---: |
| Offline page reload to Record now | 99 | 385 |
| Open, rate and save current check-in | 285 | 296 |
| History | 112 (85–115) | 98 (96–115) |
| Insights | 87 (83–89) | 128 (92–175) |
| All dates | 31 (31–48) | 48 (47–49) |
| Trend | 48 (31–72) | 63 (32–71) |
| Report preview | 48 (31–104) | 48 (40–84) |
| Export and read JSON | 228 | 1,438 |
| Restore including preview and confirmation | 160 | 1,868 |

Rows with ranges are five-run medians with minimum and maximum. Other rows are one timing per fixture. The automation includes interaction and two animation frames for view transitions. The opening week has sparse data. All dates includes the full series. A separate pass recorded 157 ms for large Insights and 64 ms for the report, illustrating variability. Phase 3 medians were 111 ms and 49 ms respectively. The difference is insufficient to isolate a regression. The large restore was checked by comparing every exported store after sorting by ID.

At 390 px the root acceptance run took 555 ms for three automated current entries, nine button activations total. A treatment took 196 ms with two button activations and one filled field. Setting On waking adds the observation disclosure and label choice. Scrolling and human reading or typing time are not represented. A person with fatigue should test reach, comprehension and interruption recovery on their own device.

| Production path | Entry JS kB (gzip) | Insights JS kB (gzip) | CSS kB (gzip) |
| --- | ---: | ---: | ---: |
| Cloudflare / | 486.17 (149.61) | 31.13 (9.59) | 9.46 (3.07) |
| Pages /TrackApp/ | 486.19 (149.62) | 31.13 (9.59) | 9.46 (3.07) |

Compared with Phase 3 the root entry grew by 0.86 kB gzip and Insights by 0.67 kB gzip. The additional code covers integrity checks, report controls and tables. axe-core is development-only.

## Owner acceptance before release

- [ ] Privately export and verify the existing 1.0 journal in its original profile before any production upgrade. Do not use real data in development.
- [ ] In a separate synthetic installation, verify home-screen installation, airplane-mode restart, device reboot, worker update with a draft and recovery after interruption.
- [ ] Check waking entry, date and time controls, a symptom without duration, short and long forms, orientation, large text, soft keyboard and one-handed reach.
- [ ] Check TalkBack or VoiceOver, hardware keyboard order, visible focus around the sticky save bar, confirmation prompts and status announcements.
- [ ] Test Files export, private restore and the phone's native A4 print or PDF destination. Review report selections and question consent.
- [ ] Confirm the production dashboard configuration, deployment approval and recovery plan in RELEASE.md. Use a forward fix if the upgraded database cannot be opened by 1.0.
