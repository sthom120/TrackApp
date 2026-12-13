import { useState } from "react";
import { eventInstant, localDate, localTime } from "../data/records";
import { saveSymptomEvent, saveTreatment } from "../data/traceDb";
import { contexts, descriptors, locations, measures } from "../data/options";
import { useWrite } from "../useWrite";
import ScaleQuestion from "./ScaleQuestion";
import Tags from "./Tags";

function initialFields(session, editing, now) {
  const start = editing ? new Date(editing.startedAt) : now;
  const end = editing?.endedAt && new Date(editing.endedAt);
  return {
    original: editing, date: localDate(start), time: localTime(start),
    symptomName: editing?.symptomName ?? session?.symptomName ?? "",
    severity: editing?.severity ?? null, location: editing?.location ?? "",
    sites: editing?.sites ?? {}, descriptors: editing?.descriptors ?? [],
    context: editing?.context ?? [], relief: editing?.relief ?? {},
    ongoing: editing?.ongoing ?? false, endDate: end ? localDate(end) : localDate(start),
    endTime: end ? localTime(end) : "", comments: editing?.comments ?? "",
    name: editing?.name ?? "", dose: editing?.dose ?? "", action: editing?.action ?? "Taken",
    ...(session?.date !== undefined ? session : {}),
  };
}

function Details({ fields, change }) {
  const { sites, relief } = fields;
  function selections(key, items, fallback) {
    change(key, Object.fromEntries(items.map(item => [item, fields[key][item] ?? fallback])));
  }
  return <>
    <details className="card">
      <summary>Location &amp; sensations</summary>
      <Tags label="Body locations" options={locations} selected={Object.keys(sites)}
        change={items => selections("sites", items, "Not applicable")}/>
      {Object.entries(sites).map(([site, side]) =>
        <label key={site}>{site} · side
          <select value={side} onChange={e => change("sites", { ...sites, [site]: e.target.value })}>
            {["Not applicable", "Left", "Right", "Bilateral"].map(s => <option key={s}>{s}</option>)}
          </select>
        </label>)}
      <label>Location details<input value={fields.location} onChange={e => change("location", e.target.value)}/></label>
      <Tags label="How it felt" options={descriptors} selected={fields.descriptors} change={v => change("descriptors",v)}/>
    </details>
    <details className="card">
      <summary>Context &amp; relief</summary>
      <p>Record observations without assuming what caused the symptoms.</p>
      <Tags label="Around that time" options={[...new Set([...contexts, ...fields.context])]}
        selected={fields.context} change={v => change("context",v)}/>
      <Tags label="Measures tried" options={measures} selected={Object.keys(relief)}
        change={items => selections("relief", items, "Not recorded")}/>
      {Object.entries(relief).map(([item, effect]) =>
        <label key={item}>{item} · observed effect
          <select value={effect} onChange={e => change("relief", { ...relief, [item]: e.target.value })}>
            {["Not recorded", "Helped", "Worsened symptoms", "No clear effect"].map(v => <option key={v}>{v}</option>)}
          </select>
        </label>)}
    </details>
  </>;
}

export default function QuickSymptomLogForm({ now, editing, session, persist, onDone, entries = [] }) {
  const write = useWrite();
  const treatment = session?.type === "treatment";
  const [draft, setDraft] = useState(() => initialFields(session, editing, now));
  const names = [...new Set(entries.filter(e => e.type === "treatment").map(e => e.name))];

  function change(key, value) {
    write.reset();
    const next = { ...draft, [key]: value };
    if (key === "date" && !draft.endTime) next.endDate = value;
    setDraft(next);
    persist?.(next);
  }

  function bind(key) {
    return { value: draft[key], onChange: e => change(key, e.target.value) };
  }

  function submit(event) {
    event.preventDefault();
    write.run(async () => {
      const { date, time, name, dose, action, symptomName, severity, sites, location,
        descriptors, relief, context, ongoing, endDate, endTime, comments } = draft;
      const start = editing && new Date(editing.startedAt);
      const startedAt = start && date === localDate(start) && time === localTime(start)
        ? editing.startedAt : eventInstant(date, time);
      let saved;
      if (treatment) {
        if (!name.trim()) throw new Error("Enter a treatment name.");
        saved = await saveTreatment(editing, { name: name.trim(), dose, action, startedAt, comments }, session.id);
      } else {
        if (!symptomName.trim()) throw new Error("Enter a symptom or event name.");
        const end = editing?.endedAt && new Date(editing.endedAt);
        const unchangedEnd = end && endDate === localDate(end) && endTime === localTime(end);
        const endedAt = ongoing || !endTime ? null :
          unchangedEnd ? editing.endedAt : eventInstant(endDate, endTime);
        if (endedAt && new Date(endedAt) < new Date(startedAt)) throw new Error("End time must follow the start.");
        saved = await saveSymptomEvent(editing, {
          symptomName: symptomName.trim(), startedAt, severity, location, sites,
          descriptors, relief, context, ongoing, endedAt, comments,
        }, session?.id);
      }
      setDraft(initialFields(null, null, now));
      onDone?.(saved);
    }, treatment ? "Treatment saved." : "Symptom event saved.");
  }

  return <form onSubmit={submit}>
    <h1>{editing ? "Edit " : "Log "}{treatment ? "treatment" : "symptom event"}</h1>
    <fieldset className="stack" disabled={write.busy}>
      {treatment ? <>
        <label>Treatment name<input required {...bind("name")}/></label>
        {!!names.length && <div className="chips">{names.map(name =>
          <button key={name} type="button" onClick={() => change("name", name)}>{name}</button>)}</div>}
        <label>Dose (optional)<input {...bind("dose")}/></label>
        <label>Status<select {...bind("action")}>
          {["Taken", "Missed", "Started", "Stopped", "Changed"].map(a => <option key={a}>{a}</option>)}
        </select></label>
      </> : <label>What happened?<input required {...bind("symptomName")}/></label>}
      <div className="pair">
        <label>Date<input type="date" required max={localDate(now)} {...bind("date")}/></label>
        <label>Time started<input type="time" required {...bind("time")}/></label>
      </div>
      {!treatment && <>
        <div className="card">
          <ScaleQuestion question={{ label: "How intense was it?" }} value={draft.severity}
            onChange={(_, v) => change("severity", v)}/>
          {draft.severity != null && <button className="link" type="button" onClick={() => change("severity", null)}>Clear severity</button>}
        </div>
        <button type="button" aria-label="Ongoing" aria-pressed={draft.ongoing}
          onClick={() => change("ongoing", !draft.ongoing)}>Ongoing</button>
        {!draft.ongoing && <details className="card">
          <summary>{draft.endTime ? "Ended " + draft.endDate + " at " + draft.endTime : "Add end time"}</summary>
          <div className="pair">
            <label>End date<input type="date" required={!!draft.endTime} {...bind("endDate")}/></label>
            <label>End time<input type="time" {...bind("endTime")}/></label>
          </div>
        </details>}
        <Details fields={draft} change={change}/>
      </>}
      <label>{treatment ? "Observations" : "Notes"} (optional)<textarea rows="2" {...bind("comments")}/></label>
      <div className="save">
        {write.status && <p role="status">{write.status}</p>}
        {write.error && <p role="alert">{write.error} Your changes are still here.</p>}
        <button className="primary" type="submit">{editing ? "Update" : "Save"} {treatment ? "treatment" : "symptom event"}</button>
      </div>
    </fieldset>
  </form>;
}
