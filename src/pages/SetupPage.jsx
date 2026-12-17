import { useState } from "react";
import { newId } from "../data/records";
import { revise } from "../data/library";
import { db, updateDailyQuestion } from "../data/traceDb";
import { useWrite } from "../useWrite";

export default function SetupPage({ questions }) {
  const [editing, setEditing] = useState(null);
  const [type, setType] = useState("text");
  const write = useWrite();

  function save(event) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    write.run(async () => {
      const label = data.get("label").trim();
      if (!label) throw new Error("Enter a label.");
      const question = { id: newId(), type, scope: data.get("scope") ?? "daily", isActive: true, ...editing, label,
        importance: data.has("essential") ? "essential" : "useful" };
      if (type === "choice") {
        question.options = [...new Set(data.get("choices").split("\n").map(s => s.trim()).filter(Boolean))];
        if (question.options.length < 2) throw new Error("Enter at least two different choices.");
      }
      if (type === "scale" && !question.scaleId) {
        question.guide = { name: "Scale", minLabel: data.get("min"), maxLabel: data.get("max"), descriptors: [] };
      }
      await db.dailyQuestions.bulkPut(revise(editing.id ? editing : null,question,data.has("cosmetic")));
      setEditing(null);
    });
  }

  return <section>
    <h2>Check-in and reflection questions</h2>
    {write.error && <p role="alert">{write.error}</p>}
    {write.status && <p role="status">{write.status}</p>}
    {editing ? <form className="card" onSubmit={save}>
      <fieldset className="stack" disabled={write.busy}>
        {!editing.id && <label>Use in<select name="scope"><option value="daily">Daily reflection</option><option value="current">Current check-in</option></select></label>}
        <label>Question label<input required name="label" defaultValue={editing.label}/></label>
        {editing.id && <label className="row"><input type="checkbox" name="cosmetic"/>Spelling or formatting only · keep the same meaning</label>}
        <label>Type<select value={type} disabled={!!editing.id} onChange={e => setType(e.target.value)}>
          <option value="text">Text</option><option value="scale">Scale (0–10)</option><option value="choice">Choice</option>
        </select></label>
        {type === "choice" && <label>Choices, one per line<textarea required name="choices" rows="5"
          defaultValue={editing.options?.join("\n")}/></label>}
        {type === "scale" && !editing.scaleId && <>
          <label>0 means<input required name="min" defaultValue={editing.guide?.minLabel}/></label>
          <label>10 means<input required name="max" defaultValue={editing.guide?.maxLabel}/></label>
        </>}
        <label className="row"><input type="checkbox" name="essential" defaultChecked={editing.importance === "essential"}/>Include in low energy</label>
        <button className="primary">Save question</button>
        <button type="button" onClick={() => setEditing(null)}>Cancel</button>
      </fieldset>
    </form> : <>
      <button className="primary" onClick={() => { setEditing({}); setType("text"); }}>Add question</button>
      {questions.map(q => <article key={q.id} className="card">
        <small>{q.scope === "current" ? "Current check-in" : "Daily reflection"}</small><br/>
        <strong>{q.label}</strong>
        <p>{q.isActive ? "Active" : "Paused"} · {q.importance === "essential" ? "Both modes" : "Detailed only"}</p>
        <div className="row"><button disabled={write.busy} onClick={() => { setEditing(q); setType(q.type); document.querySelector("main section")?.scrollIntoView(); }}>Edit</button>
          <button disabled={write.busy} onClick={() => write.run(() => updateDailyQuestion({ ...q, isActive: !q.isActive }))}>
            {q.isActive ? "Pause" : "Reactivate"}</button></div>
      </article>)}
    </>}
  </section>;
}
