import DurationInput from "./DurationInput";
import ScaleQuestion from "./ScaleQuestion";
import TextQuestion from "./TextQuestion";
import ChoiceQuestion from "./ChoiceQuestion";
import Tags from "./Tags";
import { contexts, locations } from "../data/options";
import { numeric, special } from "../data/library";

export default function Measurement({question:q,value,onChange}) {
  const update = v => onChange(q.id,v);
  const states = q.type === "duration" ? [...special,"Ongoing"] : special;
  const state = states.includes(value);
  const v = state ? null : value;
  const options = q.type === "context" ? contexts : q.options;
  const [site="",side=""] = Array.isArray(v) ? v : [];
  return <>
    {q.type === "scale" && <ScaleQuestion question={q} value={value} scaleGuide={q.guide} onChange={onChange}/>}
    {q.type === "text" && <TextQuestion question={q} value={value ?? ""} onChange={onChange}/>}
    {q.type === "duration" && <DurationInput label={q.label} value={v} onChange={update}/>}
    {numeric.includes(q.type) && q.type !== "duration" && <label><span className="question-label">{q.label} {q.unit || (q.type === "rating" ? "(0–10)" : "")}</span>
      <input inputMode={q.type === "count" ? "numeric" : "decimal"} value={v ?? ""}
        onChange={e => update(e.target.value)}/>
    </label>}
    {["multiple","context"].includes(q.type) && <Tags label={q.label} options={options} selected={v ?? []} change={update}/>}
    {q.type === "body" && <fieldset><legend>{q.label}</legend>
      <label>Location<select value={site} onChange={e => update(e.target.value ? [e.target.value,side] : null)}>
        <option value="">Unanswered</option>{locations.map(o => <option key={o}>{o}</option>)}
      </select></label>
      <label>Side<select disabled={!site} value={side} onChange={e => update([site,e.target.value])}>
        <option value="">Unanswered</option>{["Left","Right","Bilateral","Not applicable"].map(o => <option key={o}>{o}</option>)}
      </select></label>
    </fieldset>}
    {["choice","yesno","relief"].includes(q.type) && <ChoiceQuestion question={{...q,
      options:q.type === "yesno" ? ["Yes","No"] : q.type === "relief" ? ["Helped","Worsened symptoms","No clear effect"] : options}}
      value={value} onChange={onChange}/>}
    {q.type !== "text" && <details className="answer-state">
      <summary>{state ? value : q.type !== "scale" && !String(value ?? "") ? "Unanswered · other answers" : "Other answers"}</summary>
      <div className="chips">{states.map(s => <button key={s} type="button" aria-pressed={value === s} onClick={() => update(s)}>{s}</button>)}</div>
    </details>}
  </>;
}
