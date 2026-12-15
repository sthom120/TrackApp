import { useMemo, useState } from "react";
import { contexts, pointTime, display, description, reportData } from "../data/analytics";
import { db } from "../data/traceDb";
import { Summary, EpisodeSummary } from "../components/Analytics";

function Tick({checked,onChange,children}) {
  return <label className="row"><input type="checkbox" checked={checked} onChange={onChange}/><span>{children}</span></label>;
}

export default function ReportPage({stats,initialOwner,appointment,close}) {
  const s = stats.summary ?? stats;
  const groups = s.groups.filter(g => g.count && g.q.type !== "text");
  const owners = new Map(s.groups.filter(g => g.count).map(g => [g.owner,g.name]));
  for (const e of s.episodes.all) owners.set(e.owner,e.record.symptomName);
  const [selection,set] = useState(() => ({
    owners:initialOwner ? [initialOwner] : [...owners.keys()],keys:groups.map(g => g.key),
    contexts:Object.keys(contexts),notes:[],treatments:[],episodes:true,ongoing:true,
    scores:true,details:false,locations:false,questions:!appointment?.text,
  }));
  const [text,setText] = useState(appointment?.text ?? "");
  const [status,setStatus] = useState("");
  const data = useMemo(() => reportData(s,selection),[s,selection]);
  function tick(field,id) {
    const value = selection[field];
    const checked = id === undefined ? value : value.includes(id);
    return {checked,onChange:() => set({...selection,[field]:id === undefined ? !checked :
      checked ? value.filter(v => v !== id) : [...value,id]})};
  }
  async function update(value) {
    setText(value);
    setStatus("Saving locally…");
    try {
      if (value) await db.drafts.put({id:"appointment-questions",type:"appointment",text:value});
      else await db.drafts.delete("appointment-questions");
      setStatus(value ? "Questions saved on this device." : "Draft cleared.");
    } catch { setStatus("Could not save this draft. Keep this page open."); }
  }
  return <>
    <div className="report-controls">
      <button className="link" onClick={close}>Back to Insights</button>
      <h1>Appointment report</h1>
      <p>{s.from} – {s.to} · Change dates in Insights.</p>
      <p>Review the preview before sharing. Only the preview prints.</p>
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
      <small aria-live="polite">{status || "Saved locally as you type. Included in full JSON backups."}</small>
      <Tick {...tick("questions")}>Print these questions</Tick>
      <h2>Preview</h2>
    </div>
    <article className="card report">
      <h2>Trace · Health summary</h2>
      <p>{s.from} – {s.to} · {s.days} days</p>
      <p>Patient-recorded information. No clinical assessment.</p>
      <small>{s.excluded} uncertain or duplicate daily records excluded. Missing answers are omitted. Scale direction depends on the question.</small>
      {data.groups.map(g => <div key={g.key}>
        <Summary group={g} from={s.from} to={s.to} print/>
        {selection.details && g.points.map((p,i) => <p className="point" key={i}>{p.day} {pointTime(p)} {p.label} · {p.number != null ? display(g,p.number) : Array.isArray(p.value) ? p.value.join(", ") : p.value}</p>)}
      </div>)}
      {data.episodes && data.episodes.all.length > 0 && <section>
        <h3>Episode summary</h3><EpisodeSummary stats={data.episodes} locations={selection.locations} includeOngoing={selection.ongoing}/>
        <h3>Overlapping from earlier dates ({data.episodes.earlier.length})</h3>
        {data.episodes.earlier.map(e => <p key={e.record.id}>{e.day} · {e.record.symptomName}</p>)}
      </section>}
      {selection.ongoing && !!data.ongoing.length && <section>
        <h3>Still ongoing today among these episodes ({data.ongoing.length})</h3>
        {data.ongoing.map(e => <p key={e.record.id}>{e.day} · {e.record.symptomName}</p>)}
      </section>}
      {!!data.treatments.length && <section><h3>Treatments and markers</h3>
        {data.treatments.map(t => <p key={t.id}>{t.day} · {t.record.name} · {t.record.action} {t.record.dose}</p>)}
      </section>}
      {!!data.notes.length && <section><h3>Selected personal notes</h3>
        {data.notes.map(n => <p key={n.id}>{n.day} · {n.name} · {n.text}</p>)}
      </section>}
      {selection.questions && text && <section><h3>Appointment questions</h3><p>{text}</p></section>}
    </article>
    <button className="primary report-controls" onClick={() => window.print()}>Print or save as PDF</button>
  </>;
}
