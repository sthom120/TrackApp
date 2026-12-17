import { useMemo, useState, useRef } from "react";
import { contexts, pointTime, display, measureTitle, description, reportData } from "../data/analytics";
import { localDate } from "../data/records";
import { saveQuestions } from "../data/traceDb";
import { Summary, EpisodeSummary } from "../components/Analytics";

function Tick({checked,onChange,children}) {
  return <label className="row"><input type="checkbox" checked={checked} onChange={onChange}/><span>{children}</span></label>;
}

export default function ReportPage({stats,initialOwner,initialKey,appointment,close}) {
  const s = stats.summary ?? stats;
  const groups = s.groups.filter(g => g.count && g.q.type !== "text");
  const owners = new Map(s.groups.filter(g => g.count).map(g => [g.owner,g.name]));
  for (const e of s.episodes.all) owners.set(e.owner,e.record.symptomName);
  const [selection,set] = useState(() => ({
    owners:initialOwner ? [initialOwner] : [...owners.keys()],keys:initialKey ? [initialKey] : groups.filter(g => g.q.type !== "body").map(g => g.key),
    contexts:Object.keys(contexts),notes:[],treatments:[],episodes:true,ongoing:true,
    scores:true,details:false,locations:false,questions:false,detailed:false,
  }));
  const [text,setText] = useState(appointment?.text ?? "");
  const [excludedLines,exclude] = useState([]);
  const lines = text.split("\n").filter(line => line.trim());
  const printable = lines.filter((_,i) => !excludedLines.includes(i)).join("\n");
  const last = useRef(appointment?.text ?? "");
  const pending = useRef(Promise.resolve());
  const [status,setStatus] = useState("");
  const data = useMemo(() => reportData(s,selection),[s,selection]);
  function tick(field,id) {
    const value = selection[field];
    const checked = id === undefined ? value : value.includes(id);
    return {checked,onChange:() => set({...selection,[field]:id === undefined ? !checked :
      checked ? value.filter(v => v !== id) : [...value,id]})};
  }
  function update(value) {
    if (selection.questions) set({...selection,questions:false});
    exclude([]);
    setText(value);
    setStatus("Saving locally…");
    const task = pending.current.then(async () => {
      await saveQuestions(last.current,value);
      last.current = value;
      if (pending.current === task) setStatus(value ? "Questions saved on this device." : "Draft cleared.");
    }).catch(err => setStatus(err.name === "Error" ? err.message : "Could not save this draft. Keep this page open."));
    pending.current = task;
  }
  return <>
    <div className="report-controls">
      <button className="link" onClick={close}>Back to Insights</button>
      <h1>Appointment report</h1>
      <p>{s.from} – {s.to} · Change dates in Insights.</p>
      <p>Review the preview before sharing. Only the preview prints. Select a symptom and its measurements together.</p>
      <label>Report format<select value={selection.detailed ? "full" : "short"}
        onChange={e => set({...selection,detailed:e.target.value === "full"})}>
        <option value="short">Concise summary</option><option value="full">Detailed with charts</option>
      </select></label>
      <details className="card"><summary>Symptoms and measurements</summary>
        {[...owners].map(([id,name]) => <Tick key={id} {...tick("owners",id)}>{name}</Tick>)}
        <h3>Measurement versions</h3>
        <small>Choose individual measurements, including body locations and daily functioning, for the selected symptoms.</small>
        {groups.filter(g => selection.owners.includes(g.owner)).map(g =>
          <Tick key={g.key} {...tick("keys",g.key)}>{description(g)}</Tick>)}
      </details>
      <details className="card"><summary>Include in report</summary>
        <Tick {...tick("scores")}>Check-ins and scores</Tick>
        {Object.entries(contexts).map(([id,label]) => <Tick key={id} {...tick("contexts",id)}>{label}</Tick>)}
        <Tick {...tick("episodes")}>Symptoms and locations</Tick>
        <Tick {...tick("locations")}>Include episode location descriptions</Tick>
        <Tick {...tick("ongoing")}>Ongoing symptoms</Tick>
        <Tick {...tick("details")}>Detailed records</Tick>
        <small>Individual answers for the selected measurements. Free text needs separate consent.</small>
      </details>
      <details className="card"><summary>Treatments and markers</summary>
        {!s.treatments.length && <p>None recorded in this range.</p>}
        {s.treatments.map(t => <Tick key={t.id} {...tick("treatments",t.id)}>{t.day} · {t.record.action} · {t.record.name} {t.record.dose}</Tick>)}
      </details>
      <details className="card"><summary>Personal notes</summary>
        {!s.notes.length && <p>No notes recorded.</p>}
        {s.notes.filter(n => n.treatment || selection.owners.includes(n.owner)).map(n =>
          <Tick key={n.id} {...tick("notes",n.id)}>{n.day} · {n.name} · {n.text}</Tick>)}
      </details>
      <label>Questions or concerns<textarea rows="3" value={text} onChange={e => update(e.target.value)}/></label>
      <small>One question per line. Editing turns printing off until you confirm again.</small>
      <small aria-live="polite">{status || "Saved locally as you type. Included in full JSON backups."}</small>
      <Tick {...tick("questions")}>Print these questions</Tick>
      {selection.questions && lines.length > 1 && lines.map((line,i) =>
        <Tick key={i} checked={!excludedLines.includes(i)} onChange={() => exclude(excludedLines.includes(i)
          ? excludedLines.filter(n => n !== i) : [...excludedLines,i])}>{line}</Tick>)}
      <h2>Preview</h2>
    </div>
    <article className="card report">
      <h2>Trace · Health summary</h2>
      <p>Generated {localDate()} · {s.from} – {s.to} · {s.days} day{s.days !== 1 && "s"}</p>
      <p>Patient-recorded information. No clinical assessment.</p>
      <small>{s.excluded} uncertain or duplicate daily records excluded. Missing answers are omitted. Scale direction depends on the question.</small>
      <div className="report-overview">
        <strong>{data.coverage} of {s.days} day{s.days !== 1 && "s"} with selected answers</strong>
        <p>{data.groups.length} measurement{data.groups.length !== 1 && "s"} · {data.observations} answer{data.observations !== 1 && "s"}{data.episodes && " · "+data.episodes.all.length+" overlapping episode"+(data.episodes.all.length === 1 ? "" : "s")}{selection.ongoing && " · "+data.ongoing.length+" ongoing"}</p>
        {data.groups.length ? <p>{[...new Set(data.groups.map(g => g.name))].join(", ")}</p> : <p>No measurements selected with readings in this period.</p>}
      </div>
      {selection.questions && printable && <section><h3>Appointment questions</h3><p>{printable}</p></section>}
      {data.groups.map(g => <div key={g.key}>
        <Summary group={g} from={s.from} to={s.to} print detailed={selection.detailed}/>
        {selection.details && <table>
          <thead><tr><th scope="col">Recorded</th><th scope="col">{measureTitle(g)} · {contexts[g.context]} {g.version}</th></tr></thead>
          <tbody>{g.points.map((p,i) => <tr key={i}>
            <td>{p.day} {pointTime(p)} {p.label}</td>
            <td>{p.number != null ? display(g,p.number) : Array.isArray(p.value) ? p.value.join(", ") : p.value}</td>
          </tr>)}</tbody>
        </table>}
      </div>)}
      {data.episodes && data.episodes.all.length > 0 && <section>
        <h3>Episode summary</h3><EpisodeSummary concise={!selection.detailed} stats={data.episodes} locations={selection.locations} includeOngoing={selection.ongoing}/>
        {!!data.episodes.earlier.length && <h3>Overlapping from earlier dates ({data.episodes.earlier.length})</h3>}
        {selection.details && data.episodes.earlier.map(e => <p key={e.record.id}>{e.day} · {e.record.symptomName}</p>)}
      </section>}
      {selection.ongoing && !!data.ongoing.length && <section>
        <h3>Still ongoing today among these episodes ({data.ongoing.length})</h3>
        {selection.details && data.ongoing.map(e => <p key={e.record.id}>{e.day} · {e.record.symptomName}</p>)}
      </section>}
      {!!data.treatments.length && <section><h3>Treatments and markers</h3>
        {data.treatments.map(t => <p key={t.id}>{t.day} · {t.record.name} · {t.record.action} {t.record.dose}</p>)}
      </section>}
      {!!data.notes.length && <section><h3>Selected personal notes</h3>
        {data.notes.map(n => <p key={n.id}>{n.day} · {n.name} · {n.text}</p>)}
      </section>}
    </article>
    <button className="primary report-controls" onClick={() => window.print()}>Print or save as PDF</button>
  </>;
}
