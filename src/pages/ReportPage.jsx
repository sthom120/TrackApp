import { useState } from "react";
import { counts, scoreText, distribution, exclusions } from "../data/insights";
import { entryDay } from "../data/traceDb";
import RecordDetails from "../components/RecordDetails";

const sections = ["Check-ins and scores", "Stiffness and impact", "Symptoms and locations",
  "Ongoing symptoms", "Treatments", "Detailed records"];

export default function ReportPage({ stats: s, close }) {
  const [include, setInclude] = useState([true,true,true,true,true,false]);
  const [notes, setNotes] = useState([]);
  const [concerns, setConcerns] = useState("");
  const [full, patterns, symptoms, ongoing, treatments, details] = include;
  const selected = symptoms ? s.symptoms.filter(e => notes.includes(e.id)) : [];
  const rows = [...s.logs, ...s.symptoms, ...s.treatments];
  return <>
    <div className="report-controls">
      <button className="link" onClick={close}>Back to Insights</button>
      <h1>Appointment report</h1>
      <p>Choose what to share. Review the preview before printing. This report contains sensitive information.</p>
      <details className="card"><summary>Include in report</summary>
        {sections.map((name,i) => <label key={name} className="row">
          <input type="checkbox" checked={include[i]} onChange={() => setInclude(include.map((v,j) => i === j ? !v : v))}/>{name}
        </label>)}
        <small>Detailed records include all fields for selected categories, except unselected symptom notes. Long histories may use extra pages.</small>
      </details>
      {symptoms && <details className="card"><summary>Select symptom notes</summary>
        {!s.symptoms.some(e => e.comments) && <p>No notes in this period.</p>}
        {s.symptoms.filter(e => e.comments).map(e => <label key={e.id} className="row">
          <input type="checkbox" checked={notes.includes(e.id)}
            onChange={ev => setNotes(ev.target.checked ? [...notes,e.id] : notes.filter(id => id !== e.id))}/>
          {entryDay(e)} · {e.symptomName} · {e.comments}
        </label>)}
      </details>}
      <label>Questions or concerns<textarea rows="3" value={concerns} onChange={e => setConcerns(e.target.value)}/></label>
      <small>Appointment text is temporary. Print or save it before leaving this page.</small>
      <p>Preview</p>
    </div>
    <article className="card report">
      <h2>Trace · Health summary</h2>
      <p>{s.from} – {s.to} · Patient-recorded information. No clinical assessment.</p>
      {full && <>
        <h3>Daily check-ins</h3>
        <p>Days recorded · {s.logs.length} of {s.days}. All four standard essentials completed · {s.complete}.</p>
        <p>Average pain {scoreText(s.pain)}<br/>Average fatigue {scoreText(s.fatigue)}</p>
      </>}
      {patterns && <>
        <h3>Morning stiffness</h3><p>{distribution(s.stiffness)}</p>
        <h3>Impact on normal activities</h3><p>{distribution(s.impact)}</p>
      </>}
      {(full || patterns) && <small>{exclusions(s)}</small>}
      {symptoms && <>
        <h3>Most logged symptoms and locations</h3>
        <p>Symptoms · {distribution(s.names, 5)}</p>
        <p>Locations · {distribution(s.locations, 5)}</p>
      </>}
      {ongoing && <><h3>Ongoing symptoms started in period ({s.ongoing.length})</h3>
        {s.ongoing.map(e => <p key={e.id}>{entryDay(e)} · {e.symptomName}</p>)}</>}
      {treatments && <><h3>Treatments ({s.treatments.length} events)</h3>
        <p>{distribution(counts(s.treatments.map(e => e.name)))}</p>
        {s.treatments.filter(e => e.action !== "Taken" || e.comments).map(e =>
          <p key={e.id}>{entryDay(e)} · {e.name} {e.dose} · {e.action} {e.comments}</p>)}</>}
      {!!selected.length && <><h3>Selected symptom notes</h3>
        {selected.map(e => <p key={e.id}>{entryDay(e)} · {e.symptomName} · {e.comments}</p>)}</>}
      {concerns && <><h3>Appointment questions</h3><p>{concerns}</p></>}
      {details && rows.filter(e => e.type === "daily" ? full || patterns : e.type === "treatment" ? treatments : symptoms)
        .map(e => <section key={e.type + e.id}>
          <h3>{entryDay(e)} · {e.name ?? e.symptomName ?? "Daily check-in"}</h3>
          {e.type === "treatment" && <p>{e.action} {e.dose}</p>}
          <RecordDetails record={e.type === "symptom-event" ? { ...e, comments: "" } :
            e.type === "daily" ? { ...e, answers: Object.fromEntries(Object.entries(e.answers)
              .filter(([key]) => ["morning-stiffness", "daily-impact"].includes(key) ? patterns : full)) } : e}/>
        </section>)}
    </article>
    <button className="primary report-controls" onClick={() => window.print()}>Print or save as PDF</button>
  </>;
}
