import { useState } from "react";
import Measurement from "./Measurement";
import { validateValue } from "../data/library";
import { observationLabels } from "../data/dailyQuestions";
import { saveObservation, saveDailyLog } from "../data/traceDb";
import { dailyChanges, eventInstant, localTime, localDate, snapshot, visibleQuestions } from "../data/records";
import { useWrite } from "../useWrite";

export default function DailyLogForm({ questions, entries, now, editing, onDone,
  session, draftGuard, persist, preferences, prefer }) {
  const current = session?.type === "current";
  const [instant] = useState(() => session?.initialAt ? new Date(session.initialAt) : editing?.observedAt ? new Date(editing.observedAt) : now);
  const [expanded,setExpanded] = useState(false);
  const [selected, setSelected] = useState(session?.date ?? editing?.date);
  const [brief, setBrief] = useState(() => (preferences?.brief ?? true) &&
    questions.some(q => q.isActive && q.importance === "essential" && (q.scope ?? "daily") === (current ? "current" : "daily")));
  const [draft, setDraft] = useState(session?.changes ? session : null);
  const write = useWrite();
  const date = current ? draft?.date ?? localDate(instant) : selected ?? draft?.date ?? localDate(now);
  const time = draft?.time ?? localTime(instant);
  const label = draft?.label ?? editing?.label ?? "";
  const matches = current ? [] : entries.filter(e => e.type === "daily" && e.date === date);
  const ambiguous = !editing && matches.length > 1;
  const record = draft ? draft.original : editing ?? matches[0];
  const visible = visibleQuestions(questions.filter(q => (q.scope ?? "daily") === (current ? "current" : "daily")), brief).map(q =>
    draft?.definitions?.[q.id] ?? record?.snapshots?.[q.id] ?? snapshot(q)
  );
  const changes = draft?.changes ?? {};

  // Recover paused or replaced definitions only in their unfinished draft.
  for (const q of Object.values(draft?.definitions ?? {})) {
    if (Object.hasOwn(changes,q.id) && !questions.some(item => item.id === q.id && item.isActive)) visible.push(q);
  }
  const compact = visible.length > 10 && !expanded && !write.error && !session?.changes;
  const linkable = visible.filter(q => q.symptomId && q.type === "scale" && q.scaleId !== "sleep" &&
    (Object.hasOwn(changes, q.id) ? changes[q.id] : record?.answers[q.id]) > 0);

  function patch(fields) {
    write.reset();
    const next = { original: record, changes: {}, definitions: {}, ...draft, date, time, label, initialAt: instant.toISOString(), type: "current", ...fields };
    setDraft(next);
    persist?.(next);
  }

  function update(q, value) {
    if (current) return patch({
      changes: { ...changes, [q.id]: value }, definitions: { ...draft?.definitions, [q.id]: q },
      ongoingId: !value && draft?.ongoingId === q.id ? "" : draft?.ongoingId,
    });
    write.reset();
    const next = {
      date, original: record, type: "daily",
      changes: { ...changes, [q.id]: value },
      definitions: { ...draft?.definitions, [q.id]: q },
    };
    setDraft(next);
    persist?.(next);
  }

  function changeDate(event) {
    const next = event.target.value;
    if (draft && !editing) return;
    if (editing) {
      const changed = { type: "daily", changes: {}, definitions: {}, original: editing, ...draft, date: next };
      setDraft(changed);
      persist?.(changed);
    }
    write.reset();
    setSelected(next);
  }

  function submit(event) {
    event.preventDefault();
    if (ambiguous || !date) return;
    if (!current && editing && editing.date !== date &&
      !window.confirm("Move this check-in from " + editing.date + " to " + date + "?")) return;
    const fields = dailyChanges(record, visible, changes);
    const hidden = { ...changes };
    for (const q of visible) delete hidden[q.id];
    const remainder = Object.keys(hidden).length ? { ...draft, changes: hidden, ongoingId: "" } : null;
    if (record && Object.keys(record.answers ?? {}).some(id =>
      record.answers[id] !== "" && !Object.hasOwn(fields.answers, id)
    ) && !window.confirm("Remove the cleared answers from this check-in?")) return;
    write.run(async () => {
      for (const q of visible) validateValue(q,fields.answers[q.id]);
      const link = linkable.find(q => q.id === draft?.ongoingId);
      const saved = current ? await saveObservation(record, {
        ...fields, label, observedAt: date === localDate(instant) && time === localTime(instant)
          ? instant.toISOString() : eventInstant(date, time),
      }, draftGuard?.current ?? session.id, remainder, link?.id) : await saveDailyLog(record, { date, ...fields }, draftGuard?.current ?? session?.id, remainder);
      setDraft(remainder ? { ...remainder, original: saved } : null);
      if (!remainder) onDone?.(saved);
    }, remainder ? "Visible answers saved. Hidden changes remain in drafts." : "Entry saved.");
  }

  return <form onSubmit={submit}>
    <h1>{current ? "Current check-in" : record && !record.reflection ? "Earlier daily log" : "Daily reflection"}</h1>
    {!current && <p>Think about the day as a whole. You can come back and add more later.</p>}
    <fieldset className="stack" disabled={write.busy}>
      {current ? <>
        <details className="card">
          <summary>Observed {date === localDate(now) ? "today" : date} at {time} {label && "· " + label}</summary>
          <div className="pair">
            <label>Observation date<input type="date" required max={localDate(now)} value={date} onChange={e => patch({ date: e.target.value })}/></label>
            <label>Observation time<input type="time" required value={time} onChange={e => patch({ time: e.target.value })}/></label>
          </div>
          <label>Time of day<select value={label} onChange={e => patch({ label: e.target.value })}>
            <option value="">No label</option>{observationLabels.map(l => <option key={l}>{l}</option>)}
          </select></label>
        </details>
      </> : <label>Reflection date
        <input type="date" required max={localDate(now)} value={date}
          disabled={!!draft && !editing} onChange={changeDate} />
      </label>}
      {!current && editing && <small>Changing the date moves this entry. Use History to add a past reflection.</small>}
      {record?.eventId && <p>Linked episode · {entries.find(e => e.type === "symptom-event" && e.id === record.eventId)?.symptomName ?? "Unavailable"}</p>}
      {record?.legacy && <p>Older entry. Check the date and any prefilled 5/10 scores before saving.</p>}
      {!date ? <p>Choose a date to continue.</p> : ambiguous ? <p>Multiple older entries exist for this day. Edit each separately in History.</p> : <>
        <div className="segmented">{["Low energy", "Detailed"].map((name, i) =>
          <button key={name} type="button" aria-pressed={brief === !i} onClick={() => {
            setBrief(!i);
            prefer?.({ brief: !i });
          }}>{name}</button>)}</div>
        <small>{current ? "How do you feel right now? Choose any one or more." : "Answer what you can. Skipped questions stay blank."}</small>
        {!visible.length && <p>No active questions in this mode. Check More.</p>}
        {(compact ? visible.slice(0,6) : visible).map(q => {
          const value = Object.hasOwn(changes, q.id) ? changes[q.id] : record?.answers?.[q.id];
          return <div className="card question" key={q.id}>
            <Measurement question={q} value={value} onChange={(_, next) => update(q, next)} />
            <button className="link" type="button" aria-label={"Skip " + q.label}
              onClick={() => update(q, null)}>{value == null && Object.hasOwn(changes,q.id) ? "Skipped" : "Skip"}</button>
          </div>;
        })}
        {compact && <button type="button" onClick={() => setExpanded(true)}>Show {visible.length-6} more questions</button>}
        {current && !record?.eventId && !!linkable.length &&
          <label>Still ongoing? (optional)
            <select value={draft?.ongoingId ?? ""} onChange={e => patch({ ongoingId: e.target.value })}>
              <option value="">Check-in only</option>
              {linkable.map(q => <option key={q.id} value={q.id}>Link or start ongoing {q.symptomName ?? q.symptomId}</option>)}
            </select>
            <small>Reuses an open episode. You can add the start time later.</small>
          </label>}
        <div className="save">
          {write.status && <p role="status">{write.status}</p>}
          {write.error && <p role="alert">{write.error} Your changes are still here.</p>}
          <button className="primary" disabled={!date || (!visible.length && !editing)} type="submit">
            {current ? (record ? "Update check-in" : "Save check-in") : record ? "Update daily log" : "Save reflection"}
          </button>
        </div>
      </>}
    </fieldset>
  </form>;
}
