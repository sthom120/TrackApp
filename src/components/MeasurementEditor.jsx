import { useState } from "react";
import { newId, snapshot } from "../data/records";
import { scopes, types, revise, measurementFields } from "../data/library";
import { useWrite } from "../useWrite";

export function Fields({question, initial = "scale"}) {
  const [type,setType] = useState(question?.type ?? initial);
  const guide = question && snapshot(question).guide;
  return <>
    <label>Measurement type<select name="type" value={type} onChange={e => setType(e.target.value)}>
      {Object.entries(types).map(([key,text]) => <option key={key} value={key}>{text}</option>)}
    </select></label>
    {type === "quantity" && <label>Unit<input required name="unit" placeholder="e.g. km" defaultValue={question?.unit}/></label>}
    {["choice","multiple"].includes(type) && <label>Options, one per line<textarea name="options" required
      defaultValue={question?.options?.join("\n")}/></label>}
    {type === "scale" && <details>
      <summary>Scale descriptions</summary>
      <small>Personal tracking only. Choose anchors that make sense to you.</small>
      <label>0 means<input name="min" defaultValue={guide?.minLabel ?? "None"}/></label>
      <label>10 means<input name="max" defaultValue={guide?.maxLabel ?? "Extreme"}/></label>
      <label>Descriptions by score, one per line<textarea rows="4" name="anchors"
        placeholder="5 Moderate" defaultValue={guide?.descriptors.map(d => d.value + " " + d.label).join("\n")}/></label>
    </details>}
  </>;
}

export default function MeasurementEditor({question:q,item,save,back}) {
  const write = useWrite();
  return <form className="card stack" onSubmit={e => {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    write.run(async () => {
      const next = readMeasurement(data,item,q);
      await save(revise(q,next,data.has("cosmetic")));
    });
  }}>
    <h2>{q ? "Edit measurement" : "Add measurement"}</h2>
    {q && <small>Changes to wording, units, scale, type or placement start a new measurement. Earlier answers keep their meaning.</small>}
    <label>Question wording<input required name="label" defaultValue={q?.label}/></label>
    {q && <label className="row"><input type="checkbox" name="cosmetic"/>Spelling or formatting only · keep the same meaning</label>}
    <label>Show in<select name="scope" defaultValue={q ? q.scope ?? "daily" : "current"}>
      {Object.entries(scopes).map(([key,text]) => <option key={key} value={key}>{text}</option>)}
    </select></label>
    <Fields question={q}/>
    <label>Display order<input name="order" type="number" min="1" max="9999" required defaultValue={q?.order ?? 100}/></label>
    <label className="row"><input type="checkbox" name="brief" defaultChecked={q?.importance === "essential"}/>Include in low energy</label>
    <label className="row"><input type="checkbox" name="active" defaultChecked={q?.isActive ?? true}/>Enabled</label>
    {write.error && <p role="alert">{write.error}</p>}
    <button className="primary" disabled={write.busy}>Save measurement</button>
    <button type="button" onClick={back}>Cancel</button>
  </form>;
}

function readMeasurement(data,item,q) {
  const label = data.get("label").trim();
  if (!label) throw new Error("Enter a question.");
  const next = {
    id:q?.id ?? newId(),symptomId:item.id,symptomName:item.name,label,scope:data.get("scope"),
    order:Number(data.get("order")),isActive:data.has("active"),
    importance:data.has("brief") ? "essential" : "useful",
  };
  const result = {...next,...measurementFields(data,item.name,q)};
  if (q?.type === "scale" && !snapshot(q).guide && result.guide?.minLabel === "None" &&
      result.guide.maxLabel === "Extreme" && !result.guide.descriptors.length) delete result.guide;
  return result;
}
