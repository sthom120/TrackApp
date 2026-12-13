import { useState } from "react";
import ChoiceQuestion from "./ChoiceQuestion";
import ScaleQuestion from "./ScaleQuestion";
import TextQuestion from "./TextQuestion";
import { saveDailyLog } from "../data/traceDb";
import { dailyChanges, localDate, snapshot, visibleQuestions } from "../data/records";
import { useWrite } from "../useWrite";

const controls = { scale: ScaleQuestion, choice: ChoiceQuestion, text: TextQuestion };

export default function DailyLogForm({ questions, entries, now, editing, onDone,
  session, persist, preferences, prefer }) {
  const [selected, setSelected] = useState(session?.date ?? editing?.date);
  const [brief, setBrief] = useState(preferences?.brief ?? true);
  const [draft, setDraft] = useState(session?.changes ? session : null);
  const write = useWrite();
  const date = selected ?? draft?.date ?? localDate(now);
  const matches = entries.filter(e => e.type === "daily" && e.date === date);
  const ambiguous = !editing && matches.length > 1;
  const record = draft ? draft.original : editing ?? matches[0];
  const visible = visibleQuestions(questions, brief).map(q =>
    draft?.definitions?.[q.id] ?? record?.snapshots?.[q.id] ?? snapshot(q)
  );
  const changes = draft?.changes ?? {};

  function update(q, value) {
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
    if (editing && editing.date !== date &&
      !window.confirm("Move this check-in from " + editing.date + " to " + date + "?")) return;
    const fields = dailyChanges(record, visible, changes);
    const hidden = { ...changes };
    for (const q of visible) delete hidden[q.id];
    const remainder = Object.keys(hidden).length ? { ...draft, changes: hidden, type: "daily" } : null;
    if (record && Object.keys(record.answers ?? {}).some(id =>
      record.answers[id] !== "" && !Object.hasOwn(fields.answers, id)
    ) && !window.confirm("Remove the cleared answers from this check-in?")) return;
    write.run(async () => {
      const saved = await saveDailyLog(record, { date, ...fields }, session?.id, remainder);
      setDraft(remainder ? { ...remainder, original: saved } : null);
      if (!remainder) onDone?.(saved);
    }, remainder ? "Visible answers saved. Hidden changes remain in drafts." : "Daily check-in saved.");
  }

  return <form onSubmit={submit}>
    <h1>Daily check-in</h1>
    <fieldset className="stack" disabled={write.busy}>
      <label>Check-in date
        <input type="date" required max={localDate(now)} value={date}
          disabled={!!draft && !editing} onChange={changeDate} />
      </label>
      {editing && <small>Changing the date moves this entry. Use History to add a past check-in.</small>}
      {record?.legacy && <p>Older entry. Check the date and any prefilled 5/10 scores before saving.</p>}
      {!date ? <p>Choose a check-in date to continue.</p> : ambiguous ? <p>Multiple older entries exist for this day. Edit each separately in History.</p> : <>
        <div className="segmented">{["Low energy", "Detailed"].map((name, i) =>
          <button key={name} type="button" aria-pressed={brief === !i} onClick={() => {
            setBrief(!i);
            prefer?.({ brief: !i });
          }}>{name}</button>)}</div>
        <small>Answer what you can. Skipped questions stay blank.</small>
        {!visible.length && <p>No active questions in this mode. Check More.</p>}
        {visible.map(q => {
          const Control = controls[q.type];
          const value = Object.hasOwn(changes, q.id) ? changes[q.id] : record?.answers?.[q.id];
          return Control && <div className="card question" key={q.id}>
            <Control question={q} value={q.type === "text" ? value ?? "" : value}
              scaleGuide={q.guide} onChange={(_, next) => update(q, next)} />
            <button className="link" type="button" aria-label={"Skip " + q.label}
              onClick={() => update(q, null)}>{value == null && Object.hasOwn(changes,q.id) ? "Skipped" : "Skip"}</button>
          </div>;
        })}
        <div className="save">
          {write.status && <p role="status">{write.status}</p>}
          {write.error && <p role="alert">{write.error} Your changes are still here.</p>}
          <button className="primary" disabled={!date || (!visible.length && !editing)} type="submit">
            {record ? "Update daily log" : "Save daily log"}
          </button>
        </div>
      </>}
    </fieldset>
  </form>;
}
