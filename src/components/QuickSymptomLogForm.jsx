import DurationInput from "./DurationInput";
import Measurement from "./Measurement";
import { validateValue } from "../data/library";
import { canonicalMinutes, dailyChanges } from "../data/records";
import { useState } from "react";
import { symptomGuide, symptomKey, eventInstant, localDate, localTime } from "../data/records";
import { saveSymptomEvent, saveTreatment } from "../data/traceDb";
import { contexts, descriptors, locations, measures } from "../data/options";
import { useWrite } from "../useWrite";
import ScaleQuestion from "./ScaleQuestion";
import Tags from "./Tags";

function initialFields(session, editing, now) {
  const start = editing?.startedAt ? new Date(editing.startedAt) : editing?.observedDate ? new Date(editing.observedDate + "T12:00") : now;
  const end = editing?.endedAt && new Date(editing.endedAt);
  return {
    symptomId: editing?.symptomId ?? session?.symptomId,
    eventQuestions: editing?.eventQuestions ?? session?.eventQuestions ?? [],
    eventGuide: editing?.severityGuide ?? session?.eventGuide,
    hideSeverity: editing?.hideSeverity ?? session?.hideSeverity ?? false,
    changes: {}, details:session?.details ?? false, original: editing, startMode: editing && !editing.startedAt ? "unknown" : editing?.approxStart ? "approximate" : "known",
    minutes: editing?.minutes ?? "", approxDuration: editing?.approxDuration ?? false,
    updateScore: null, updateNote: "",
    date: editing?.markerDate ?? localDate(start), time: editing && !editing.startedAt ? "" : localTime(start),
    symptomName: editing?.symptomName ?? session?.symptomName ?? "",
    severity: editing?.severity ?? null, location: editing?.location ?? "",
    sites: editing?.sites ?? {}, descriptors: editing?.descriptors ?? [],
    context: editing?.context ?? [], relief: editing?.relief ?? {},
    ongoing: editing?.ongoing ?? false, endDate: end ? localDate(end) : localDate(start),
    endTime: end ? localTime(end) : "", comments: editing?.comments ?? "",
    name: editing?.name ?? "", dose: editing?.dose ?? "", action: editing?.action ?? session?.action ?? "Taken",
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

export default function QuickSymptomLogForm({ now, editing, session, draftGuard, persist, onDone, entries = [], library = [] }) {
  const write = useWrite();
  const treatment = session?.type === "treatment";
  const [draft, setDraft] = useState(() => initialFields(session, editing, now));
  const updating = editing?.ongoing && !draft.details;
  const marker = treatment && draft.action === "Marker";
  const item = library.find(s => s.id === draft.symptomId);
  const other = !editing && draft.symptomId === "other symptoms" &&
    !draft.eventQuestions.length && !draft.eventGuide;
  const typedKey = symptomKey(draft.symptomName ?? "");
  const symptomId = other ? typedKey : draft.symptomId ?? typedKey;
  const guide = draft.eventGuide ?? symptomGuide(symptomId);
  const bound = !other && (draft.symptomId || draft.eventGuide || draft.eventQuestions.length || editing?.updates?.length);
  const originalName = editing?.symptomName ?? item?.name ?? session?.symptomName;
  const matchesName = name => name && symptomKey(name).replace(/\s+/g," ") === typedKey.replace(/\s+/g," ");
  const names = [...new Set(entries.filter(e => e.type === "treatment" && (e.action === "Marker") === marker).map(e => e.name))];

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
      const start = editing?.startedAt && new Date(editing.startedAt);
      const startedAt = marker || (!treatment && draft.startMode === "unknown") ? null : start && date === localDate(start) && time === localTime(start)
        ? editing.startedAt : eventInstant(date, time);
      let saved;
      if (treatment) {
        if (!name.trim()) throw new Error("Enter a treatment name.");
        saved = await saveTreatment(editing, { name: name.trim(), dose:marker ? "" : dose, action, startedAt, comments, ...(marker && {markerDate:date}) }, draftGuard?.current ?? session.id);
      } else {
        if (!symptomName.trim()) throw new Error("Enter a symptom or event name.");
        // A name field must never transfer existing scores, answers or updates
        // to a different measurement definition. Library renames keep the ID.
        if (bound && !matchesName(originalName) && !matchesName(item?.name)) {
          throw new Error("This entry belongs to "+originalName+". Start a separate entry for a different symptom.");
        }
        if (!bound && !matchesName(editing?.symptomName) && library.some(s =>
          s.id !== "other symptoms" && (s.id === typedKey || matchesName(s.name)))) {
          throw new Error("Choose this symptom from the tracking library to use its own scale and questions.");
        }
        const end = editing?.endedAt && new Date(editing.endedAt);
        const unchangedEnd = end && endDate === localDate(end) && endTime === localTime(end);
        const endedAt = ongoing || !endTime ? null :
          unchangedEnd ? editing.endedAt : eventInstant(endDate, endTime);
        if (endedAt && startedAt && new Date(endedAt) < new Date(startedAt)) throw new Error("End time must follow the start.");
        if (startedAt && Date.parse(startedAt) > Date.now()) throw new Error("Start time is in the future.");
        const updates = [...(editing?.updates ?? [])];
        const minutes = ongoing || endedAt || draft.minutes === "" ? null : Number(canonicalMinutes(draft.minutes));
        const extra = dailyChanges(updating ? null : editing,draft.eventQuestions,draft.changes);
        for (const q of draft.eventQuestions) validateValue(q,extra.answers[q.id]);
        if (updating && (draft.updateScore != null || draft.updateNote.trim() || Object.keys(extra.answers).length)) {
          const instant = new Date();
          updates.push({ observedAt: instant.toISOString(),localDay:localDate(instant),offsetMinutes:instant.getTimezoneOffset(), severity: draft.updateScore, note: draft.updateNote, ...extra });
        }
        saved = await saveSymptomEvent(editing, {
          ...(updating ? {} : extra), eventQuestions:draft.eventQuestions, hideSeverity:draft.hideSeverity,
          severityGuide: guide, symptomId, updates,
          observedDate: startedAt ? null : date, approxStart: draft.startMode === "approximate",
          minutes, approxDuration: minutes != null && draft.approxDuration,
          symptomName: symptomName.trim(), startedAt, severity, location, sites,
          descriptors, relief, context, ongoing, endedAt, comments,
        }, draftGuard?.current ?? session?.id);
      }
      setDraft(initialFields(null, null, now));
      onDone?.(saved);
    }, treatment ? "Treatment saved." : "Symptom event saved.");
  }

  return <form onSubmit={submit}>
    <h1>{editing ? "Edit " : "Log "}{marker ? "timeline marker" : treatment ? "treatment" : "symptom event"}</h1>
    <fieldset className="stack" disabled={write.busy}>
      {treatment ? <>
        <label>{marker ? "Marker name" : "Treatment name"}<input required {...bind("name")}/></label>
        {!!names.length && <div className="chips">{names.map(name =>
          <button key={name} type="button" onClick={() => change("name", name)}>{name}</button>)}</div>}
        {!marker && <><label>Dose (optional)<input {...bind("dose")}/></label>
        <label>Status<select {...bind("action")}>
          {["Taken", "Missed", "Started", "Stopped", "Changed"].map(a => <option key={a}>{a}</option>)}
        </select></label>
        </>}
      </> : <label>What happened?<input required {...bind("symptomName")}/></label>}
      {updating && <div className="card">
        {!draft.hideSeverity && <><ScaleQuestion question={{ label: "Severity now" }} value={draft.updateScore}
          scaleGuide={guide}
          onChange={(_, v) => change("updateScore", v)}/>
        <button type="button" className="link" onClick={() => change("updateScore", null)}>Clear update</button></>}
        <label>Add observation<textarea rows="2" {...bind("updateNote")}/></label>
        <small>Saved as a separate update at the time you save.</small>
      </div>}
      {!treatment && <label>Start time<select {...bind("startMode")}>
        <option value="known">Known</option><option value="approximate">Approximate</option>
        <option value="unknown">Unknown · record day only</option>
      </select></label>}
      <div className="pair">
        <label>{draft.startMode === "unknown" ? "Day observed" : "Date"}<input type="date" required max={localDate(now)} {...bind("date")}/></label>
        {!marker && draft.startMode !== "unknown" && <label>Time started<input type="time" required {...bind("time")}/></label>}
      </div>
      {!treatment && <>
        {!draft.hideSeverity && <div className="card">
          <ScaleQuestion question={{ label: editing?.ongoing ? "Original severity" : "How intense was it?" }}
            scaleGuide={guide} value={draft.severity}
            onChange={(_, v) => change("severity", v)}/>
          {draft.severity != null && <button className="link" type="button" onClick={() => change("severity", null)}>Clear severity</button>}
        </div>}
        {updating && !!draft.eventQuestions.length && <small>These measurements will be added as a new observation.</small>}
        {draft.eventQuestions.map(q => <div className="card question" key={q.id}>
          <Measurement question={q} value={Object.hasOwn(draft.changes,q.id) ? draft.changes[q.id] : updating ? undefined : editing?.answers?.[q.id]}
            onChange={(_,v) => change("changes",{...draft.changes,[q.id]:v})}/>
          <button type="button" className="link" aria-label={"Skip " + q.label}
            onClick={() => change("changes",{...draft.changes,[q.id]:null})}>Skip</button>
        </div>)}
        {editing?.ongoing && <small>Turn off Ongoing to enter when it ended or how long it lasted.</small>}
        <button type="button" aria-label="Ongoing" aria-pressed={draft.ongoing}
          onClick={() => change("ongoing", !draft.ongoing)}>Ongoing</button>
        {!draft.ongoing && <details className="card">
          <summary>{draft.endTime ? "Ended " + draft.endDate + " at " + draft.endTime : "End time or duration"}</summary>
          <div className="pair">
            <label>End date<input type="date" required={!!draft.endTime} {...bind("endDate")}/></label>
            <label>End time<input type="time" {...bind("endTime")}/></label>
          </div>
          {!draft.endTime && <>
            <DurationInput label="Duration" value={draft.minutes} onChange={v => change("minutes",v)}/>
            <button type="button" aria-pressed={draft.approxDuration} onClick={() => change("approxDuration", !draft.approxDuration)}>Approximate duration</button>
          </>}
        </details>}
        <Details fields={draft} change={change}/>
      </>}
      <label>{treatment ? "Observations" : "Notes"} (optional)<textarea rows="2" {...bind("comments")}/></label>
      <div className="save">
        {write.status && <p role="status">{write.status}</p>}
        {write.error && <p role="alert">{write.error} Your changes are still here.</p>}
        <button className="primary" type="submit">{editing ? "Update" : "Save"} {marker ? "marker" : treatment ? "treatment" : "symptom event"}</button>
      </div>
    </fieldset>
  </form>;
}
