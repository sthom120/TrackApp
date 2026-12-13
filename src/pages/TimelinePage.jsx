import { useState } from "react";
import { deleteRecord } from "../data/traceDb";
import RecordDetails from "../components/RecordDetails";
import DailyLogForm from "../components/DailyLogForm";
import QuickSymptomLogForm from "../components/QuickSymptomLogForm";
import { useWrite } from "../useWrite";

const filters = { all: "All", daily: "Daily logs", "symptom-event": "Symptom events" };

export default function TimelinePage({ entries, questions, now, active }) {
  const [filter, setFilter] = useState("all");
  const [editing, setEditing] = useState(null);
  const [notice, setNotice] = useState("");
  const write = useWrite();
  if (!active && !editing) return null;
  const filtered = entries.filter(e => filter === "all" || filter === e.type);
  const Editor = editing?.type === "daily" ? DailyLogForm : QuickSymptomLogForm;

  function remove(entry) {
    const description = entry.type === "daily" ? "daily log for " + entry.date :
      entry.symptomName + " at " + new Date(entry.startedAt).toLocaleString();
    if (!window.confirm("Permanently delete this " + description + "?")) return;
    setNotice("");
    write.run(() => deleteRecord(entry), "Entry deleted.", "Deleting…");
  }

  return (
    <section className="page">
      <p className="page-eyebrow">Timeline</p>
      <h1>Your health timeline</h1>
      {editing ? <Editor editing={editing} entries={entries} questions={questions} now={now}
        onDone={(saved = true) => {
          setEditing(null);
          setNotice(saved ? "Changes saved." : "");
        }} /> : <>
        <div className="timeline-filters">
          {Object.entries(filters).map(([id, name]) =>
            <button key={id} className={"filter-button" + (id === filter ? " active" : "")}
              onClick={() => setFilter(id)}>{name}</button>
          )}
        </div>
        {(notice || write.status) && <p role="status">{notice || write.status}</p>}
        {write.error && <p role="alert">{write.error}</p>}
        <div className="timeline-list">
          {!filtered.length && <p>No entries match this filter yet.</p>}
          {filtered.map(entry =>
            <article className="timeline-card" key={entry.type + entry.id}>
              <RecordDetails record={entry} />
              {entry.type === "daily" && entry.createdAt &&
                <p>First saved {new Date(entry.createdAt).toLocaleString()}</p>}
              <div className="settings-actions">
                <button className="small-button" disabled={write.busy}
                  onClick={() => { write.reset(); setEditing(entry); window.scrollTo(0, 0); }}>Edit</button>
                <button className="small-button secondary" disabled={write.busy}
                  onClick={() => remove(entry)}>Delete</button>
              </div>
            </article>
          )}
        </div>
      </>}
    </section>
  );
}
