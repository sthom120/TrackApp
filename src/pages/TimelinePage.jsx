import { useState } from "react";
import { Pencil, Trash2 } from "lucide-react";
import { deleteRecord, entryDay, resolveSymptom } from "../data/traceDb";
import { formatDay, title } from "../data/options";
import { newId, recordedClock } from "../data/records";
import RecordDetails from "../components/RecordDetails";
import { useWrite } from "../useWrite";

export default function TimelinePage({ entries, open }) {
  const [limit,setLimit] = useState(30);
  const [type, setType] = useState("");
  const [symptom, setSymptom] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const write = useWrite();
  const symptoms = [...new Set(entries.filter(e => e.type === "symptom-event").map(e => e.symptomName))];
  const filtered = entries.filter(e => (!type || type === (e.type === "daily" && !e.reflection ? "earlier" : e.type)) &&
    (!symptom || symptom === e.symptomName) && (!from || entryDay(e) >= from) && (!to || entryDay(e) <= to));

  function remove(e) {
    const impact = e.type === "symptom-event"
      ? " This removes its updates. Linked check-ins will be kept and unlinked." : "";
    if (window.confirm("Permanently delete " + title(e) + " for " + entryDay(e) + "?" + impact)) {
      write.run(() => deleteRecord(e), "Entry deleted.", "Deleting…");
    }
  }

  return <>
    <div className="between"><h1>History</h1>
      <button className="link" onClick={() => open("daily", null, null, {
        id: newId(), type: "daily", date: "",
      })}>Add past reflection</button>
    </div>
    <details className="card">
      <summary>Filters · {filtered.length} {filtered.length === 1 ? "entry" : "entries"}</summary>
      <div className="pair">
        <label>From<input type="date" value={from} onChange={e => setFrom(e.target.value)}/></label>
        <label>To<input type="date" value={to} onChange={e => setTo(e.target.value)}/></label>
      </div>
      <label>Entry type<select value={type} onChange={e => { setType(e.target.value); setSymptom(""); }}>
        <option value="">All entries</option><option value="current">Current check-ins</option><option value="daily">Daily reflections</option><option value="earlier">Earlier daily logs</option>
        <option value="symptom-event">Symptoms</option><option value="treatment">Treatments</option>
      </select></label>
      <label>Symptom<select value={symptom} onChange={e => { setSymptom(e.target.value); setType(""); }}>
        <option value="">All symptoms</option>{symptoms.map(s => <option key={s}>{s}</option>)}
      </select></label>
      <button onClick={() => { setType(""); setSymptom(""); setFrom(""); setTo(""); }}>Clear filters</button>
    </details>
    {write.status && <p role="status">{write.status}</p>}
    {write.error && <p role="alert">{write.error}</p>}
    {!filtered.length && <p>No matching entries.</p>}
    {filtered.slice(0,limit).map((e,i) => <div key={e.type + e.id}>
      {(!i || entryDay(filtered[i-1]) !== entryDay(e)) && <h2 className="group">{formatDay(entryDay(e))}</h2>}
      <article className="card">
        <div className="between"><h3>{title(e)}</h3>
          {(e.observedAt || e.startedAt) && <small>{recordedClock(e)}</small>}
        </div>
        {e.type === "daily" && e.createdAt && <small>First saved {new Date(e.createdAt).toLocaleString()}</small>}
        {e.legacy && <p>Older entry · date and answers may be uncertain</p>}
        {e.action && <p>{e.action} {e.dose}</p>}
        {e.eventId && <p>Linked episode · {entries.find(r => r.type === "symptom-event" && r.id === e.eventId)?.symptomName ?? "Unavailable"}</p>}
        {e.type === "symptom-event" && !!e.updates?.length && <p>{e.updates.length} updates · latest {new Date(e.updates.at(-1).observedAt).toLocaleString()}</p>}
        {e.severity != null && <p>Initial severity {e.severity}/10</p>}
        {e.type === "symptom-event" && e.ongoing && <div className="between"><strong>Ongoing</strong>
          <button disabled={write.busy} onClick={() => write.run(() => resolveSymptom(e), "Marked resolved.")}>Mark resolved</button></div>}
        <details><summary>Details</summary><RecordDetails record={e}/></details>
        <div className="row">
          <button disabled={write.busy} onClick={() => open(e.type,e)}><Pencil size={16}/>Edit</button>
          <button disabled={write.busy} className="link danger" onClick={() => remove(e)}><Trash2 size={16}/>Delete</button>
        </div>
      </article>
    </div>)}
    {filtered.length > limit && <button onClick={() => setLimit(limit+30)}>Show more entries ({filtered.length-limit} remaining)</button>}
  </>;
}
