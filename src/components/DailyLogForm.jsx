import { useState, useId } from "react";
import ChoiceQuestion from "./ChoiceQuestion";
import ScaleQuestion from "./ScaleQuestion";
import TextQuestion from "./TextQuestion";
import { saveDailyLog } from "../data/traceDb";
import { dailyChanges, localDate, snapshot, visibleQuestions } from "../data/records";
import { useWrite } from "../useWrite";

const controls = { scale: ScaleQuestion, choice: ChoiceQuestion, text: TextQuestion };

export default function DailyLogForm({ questions, entries, now, editing, onDone }) {
  const prefix = useId();
  const [selected, setSelected] = useState(editing?.date);
  const [brief, setBrief] = useState(false);
  const [draft, setDraft] = useState(null);
  const write = useWrite();
  const date = selected ?? draft?.date ?? localDate(now);
  const matches = entries.filter(e => e.type === "daily" && e.date === date);
  const ambiguous = !editing && matches.length > 1;
  const record = draft ? draft.original : editing ?? matches[0];
  const visible = visibleQuestions(questions, brief).map(q =>
    draft?.definitions[q.id] ?? record?.snapshots?.[q.id] ?? snapshot(q)
  );
  const changes = draft?.changes ?? {};

  function update(q, value) {
    write.reset();
    setDraft({
      date,
      original: record,
      changes: { ...changes, [q.id]: value },
      definitions: { ...draft?.definitions, [q.id]: q },
    });
  }

  function changeDate(event) {
    if (!editing && draft && !window.confirm("Discard unfinished changes for this date?")) return;
    if (!editing) setDraft(null);
    write.reset();
    const next = event.target.value;
    setSelected(!editing && next === localDate(now) ? undefined : next);
  }

  function submit(event) {
    event.preventDefault();
    if (ambiguous || !date) return;
    const fields = dailyChanges(record, visible, changes);
    const hidden = { ...changes };
    for (const q of visible) delete hidden[q.id];
    const unfinished = Object.keys(hidden).length > 0;
    if (record && Object.keys(record.answers ?? {}).some(id =>
      record.answers[id] !== "" && !Object.hasOwn(fields.answers, id)
    ) && !window.confirm("Remove the cleared answers from this check-in?")) return;
    write.run(async () => {
      const saved = await saveDailyLog(record, { date, ...fields });
      if (!editing && date !== localDate(now)) setSelected(date);
      setDraft(unfinished ? { ...draft, original: saved, changes: hidden } : null);
      if (!unfinished) onDone?.();
    }, unfinished ? "Visible answers saved. Hidden changes remain unsaved." : "Daily check-in saved.");
  }

  return (
    <form className="daily-log-form" onSubmit={submit}>
      <h2>{record ? "Update daily check-in" : "Daily check-in"}</h2>
      <label>Check-in date
        <input type="date" required max={localDate(now)} value={date}
          disabled={write.busy} onChange={changeDate} />
      </label>
      {record?.legacy && <p>Older entry. Check the date and any prefilled 5/10 scores before saving.</p>}
      {ambiguous ? <p>Multiple older entries exist for this day. Edit each separately in Timeline.</p> :
        <fieldset className="entry-fields" disabled={write.busy || !date}>
          <div className="mode-toggle">
            {["Standard", "Low energy"].map((name, i) =>
              <button type="button" key={name} aria-pressed={brief === Boolean(i)}
                className={"mode-button" + (brief === Boolean(i) ? " active" : "")}
                onClick={() => setBrief(Boolean(i))}>{name}</button>
            )}
          </div>
          {brief && <p>Only essential questions are shown. Previously saved answers are retained.</p>}
          {!visible.length && <p>No questions are active in this mode. Check Setup.</p>}
          {visible.map(q => {
            const Control = controls[q.type];
            const value = Object.hasOwn(changes, q.id) ? changes[q.id] : record?.answers[q.id];
            return Control && <Control key={q.id} question={{ ...q, id: prefix + q.id }}
              value={q.type === "text" ? value ?? "" : value}
              scaleGuide={q.guide} onChange={(_, next) => update(q, next)} />;
          })}
          <button className="primary-button" disabled={!visible.length && !editing} type="submit">
            {record ? "Update daily log" : "Save daily log"}
          </button>
        </fieldset>}
      {write.status && <p role="status">{write.status}</p>}
      {write.error && <p role="alert">{write.error} Your changes are still here.</p>}
      {(editing || draft) && <button type="button" className="small-button secondary" disabled={write.busy}
        onClick={() => {
          if (draft && !window.confirm("Discard unfinished changes?")) return;
          setDraft(null);
          write.reset();
          onDone?.(false);
        }}>Cancel changes</button>}
    </form>
  );
}
