import { useEffect, useState } from "react";
import { createBackup, parseBackup, recordsCsv, restore, stores } from "../data/backup";
import { EpisodeIntegrityError, localDate } from "../data/records";
import { useWrite } from "../useWrite";

const names = ["Daily logs", "Symptoms", "Treatments", "Questions", "Preferences", "Current check-ins", "Drafts"];
const lastKey = "trace.backup.last";
const snoozeKey = "trace.backup.dismissed";
const dayMs = 86400000;
function read(key) {
  try { return Number(localStorage.getItem(key)) || 0; } catch { return 0; }
}

export function BackupReminder({ now, preferences, entries, drafts, navigate }) {
  const [dismissed, setDismissed] = useState(() => read(snoozeKey));
  const days = preferences.reminderDays ?? 7;
  const since = Math.max(dismissed, read(lastKey));
  if ((!entries.length && !drafts.length) || now.getTime() - since < days * dayMs) return null;
  return <aside className="card">
    <strong>Protect your journal</strong>
    <p>No confirmed backup in the last {days} days. Save a JSON copy in More.</p>
    <div className="row"><button onClick={() => navigate("More")}>Data and privacy</button>
      <button className="link" onClick={() => {
        setDismissed(Date.now());
        try { localStorage.setItem(snoozeKey, String(Date.now())); } catch { /* Session only */ }
      }}>Dismiss</button></div>
  </aside>;
}

function download(content, extension) {
  const link = document.createElement("a");
  const type = extension === "json" ? "application/json" : "text/csv";
  link.href = URL.createObjectURL(new Blob([content], { type }));
  link.download = "trace-" + extension + "-" + localDate() + "." + extension;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 60000);
}

export default function DataPrivacy({ entries, preferences, prefer }) {
  const [status, setStatus] = useState("Unavailable");
  const [last, setLast] = useState(() => read(lastKey));
  const [pending, setPending] = useState(null);
  const [preview, setPreview] = useState(null);
  const write = useWrite();
  useEffect(() => {
    navigator.storage?.persisted?.().then(ok => setStatus(ok ? "Persistent" : "Best effort")).catch(() => {});
  }, []);

  async function inspect(file) {
    setPreview(null);
    if (!file) return;
    await write.run(async () => {
      if (file.size > 64*1024*1024 && !window.confirm("This large backup may exceed the memory available on this device. Continue previewing here?")) throw new Error("Preview cancelled. Your records are unchanged.");
      try {
        const backup = parseBackup(await file.text());
        setPreview({ backup, plan: await restore(backup) });
      } catch (error) {
        if (error instanceof EpisodeIntegrityError) throw error;
        if (error.message?.startsWith("This backup needs") || error.message?.endsWith("Restore into a fresh profile.")) throw error;
        throw new Error("Cannot preview this file. Choose a complete, supported Trace JSON backup.", {cause:error});
      }
    }, "Preview ready. No changes made.", "Checking file…");
  }

  function apply() {
    if (!window.confirm("Import the previewed additions and listed default question changes? Conflicts will stay unchanged.")) return;
    write.run(async () => {
      await restore(preview.backup, preview.plan);
      setPreview(null);
    }, "Import complete. Existing conflicts and identical records were skipped.", "Importing…");
  }

  return <details className="card privacy">
    <summary>Data and privacy</summary>
    <p>Trace saves your journal in this browser on this device. Clearing site data or losing the device can erase it. Persistence reduces eviction risk but cannot guarantee recovery.</p>
    <p>Storage · {status}</p>
    {navigator.storage?.persist && status !== "Persistent" && <button onClick={() => write.run(async () => {
      setStatus(await navigator.storage.persist() ? "Persistent" : "Best effort");
    }, "Storage request finished.", "Requesting…")}>Request persistent storage</button>}
    <h3>Backup and export</h3>
    <p>Downloads contain sensitive, unencrypted health information. Keep them private and outside the project folder.</p>
    <p>Keep a secure copy away from this device before updating. Earlier versions may be unable to read an upgraded journal or backup.</p>
    <p>Last confirmed JSON export · {last ? new Date(last).toLocaleString() : "None"}</p>
    <label>Backup reminder
      <select value={preferences.reminderDays ?? 7} onChange={e => prefer({ reminderDays: Number(e.target.value) })}>
        {[1, 3, 7, 14, 30].map(n => <option key={n} value={n}>Every {n} {n === 1 ? "day" : "days"}</option>)}
      </select>
    </label>
    <fieldset className="stack" disabled={write.busy}>
      <button className="primary" onClick={() => write.run(async () => {
        const file = await createBackup();
        const json = JSON.stringify(file);
        setPending(null);
        try {
          parseBackup(json);
        } catch (error) {
          // Older candidates could leave orphan links or contradictory times.
          if (!(error instanceof EpisodeIntegrityError)) throw error;
          const warning = error.message+" This copy cannot be restored until the episode data is corrected.";
          if (window.confirm(warning+" Download the original JSON for recovery?")) download(json, "json");
          throw new Error(warning, {cause:error});
        }
        download(json, "json");
        setPending(Date.parse(file.exportedAt));
      }, "Download requested. Check your files before confirming.", "Preparing…")}>Export full JSON backup</button>
      {pending && <button onClick={() => write.run(async () => {
        localStorage.setItem(lastKey, String(pending));
        setLast(pending);
        setPending(null);
      }, "Backup confirmed.")}>I saved the JSON file</button>}
      <button onClick={() => write.run(() => download("\ufeff" + recordsCsv(entries), "csv"),
        "CSV download requested.", "Preparing…")}>Export CSV for spreadsheets</button>
      <small>Only JSON restores records, questions, preferences and drafts. CSV is a report for review.</small>
      <label>Preview JSON backup<input type="file" accept=".json,application/json"
        onChange={e => { inspect(e.target.files[0]); e.target.value = ""; }}/></label>
      {preview && <div>
        <h3>Import preview</h3>
        <p>Tracking settings · {preview.backup.data.preferences[0]?.library?.length ?? 0} personalised symptoms</p>
        <p>{new Date(preview.backup.exportedAt).toLocaleString()}</p>
        {stores.map((key,i) => {
          const p = preview.plan[key];
          return <p key={key}><strong>{names[i]} ({preview.backup.counts[key]})</strong><br/>
            {p.add.length} new · {p.identical.length} identical · {p.conflicts.length} conflicts
            {!!p.replaceDefaults.length && " · " + p.replaceDefaults.length + " default replacements"}</p>;
        })}
        <p>Only new items and listed factory defaults will change. Trace skips duplicates, conflicting records and drafts whose original entry is missing or different. Keep the source file for any skipped data.</p>
        <button onClick={apply}>Confirm import</button>
        <button className="link" onClick={() => { setPreview(null); write.reset(); }}>Cancel</button>
      </div>}
    </fieldset>
    {write.error && <p role="alert">{write.error}</p>}
    {write.status && <p role="status">{write.status}</p>}
  </details>;
}
