import { useId, useState } from "react";
import { eventInstant, localDate, localTime } from "../data/records";
import { saveSymptomEvent } from "../data/traceDb";
import { useWrite } from "../useWrite";

export default function QuickSymptomLogForm({ now, editing, onDone }) {
  const prefix = useId();
  const write = useWrite();
  const [draft, setDraft] = useState(null);
  const started = editing ? new Date(editing.startedAt) : now;
  const fields = draft ?? {
    symptomName: editing?.symptomName ?? "",
    date: localDate(started),
    time: localTime(started),
    severity: editing?.severity ?? "",
    location: editing?.location ?? "",
    context: editing?.context?.join(", ") ?? "",
    comments: editing?.comments ?? "",
  };
  const { symptomName, date, time, severity, location, context, comments } = fields;

  function change(key, value) {
    write.reset();
    setDraft({ ...fields, [key]: value });
  }

  function handleSubmit(event) {
    event.preventDefault();
    write.run(async () => {
      if (!symptomName.trim()) throw new Error("Enter a symptom or event name.");
      const unchanged = editing && date === localDate(started) && time === localTime(started);
      // Preserve precision and avoid inventing an offset for a legacy wall time.
      const startedAt = unchanged ? editing.startedAt : eventInstant(date, time);
      await saveSymptomEvent(editing, {
        symptomName: symptomName.trim(), startedAt,
        severity: severity === "" ? null : Number(severity),
        location: location.trim(),
        context: context.split(",").map(item => item.trim()).filter(Boolean),
        comments: comments.trim(),
      });
      setDraft(null);
      onDone?.();
    }, "Symptom event saved.");
  }

  return (
    <form className="quick-log-form" onSubmit={handleSubmit}>
      <fieldset className="entry-fields" disabled={write.busy}>
        <div className="form-heading">
          <h2>{editing ? "Edit symptom event" : "Quick symptom log"}</h2>
          <p>
            Use this when something happens outside your daily check-in, such as a
            headache, pain flare, stomach pain, or sudden fatigue.
          </p>
        </div>

        <div className="form-question">
          <label htmlFor={prefix + "symptom-name"}>
            <span className="question-label">What happened?</span>
            <span className="question-helper">
              Example: headache, stomach pain, joint stiffness, fatigue crash
            </span>
          </label>

          <input
            id={prefix + "symptom-name"}
            type="text"
            value={symptomName}
            placeholder="Symptom or event name"
            required
            onChange={(event) => change("symptomName", event.target.value)}
          />
        </div>

        <div className="form-row">
          <div className="form-question">
            <label htmlFor={prefix + "symptom-date"}>
              <span className="question-label">Date</span>
            </label>

            <input
              id={prefix + "symptom-date"}
              type="date" max={localDate(now)}
              value={date}
              required
              onChange={(event) => change("date", event.target.value)}
            />
          </div>

          <div className="form-question">
            <label htmlFor={prefix + "symptom-time"}>
              <span className="question-label">Time started</span>
            </label>

            <input
              id={prefix + "symptom-time"}
              type="time"
              value={time}
              required
              onChange={(event) => change("time", event.target.value)}
            />
          </div>
        </div>

        <div className="form-question">
          <label htmlFor={prefix + "symptom-severity"}>
            <span className="question-label">How intense was it?</span>
            <span className="question-helper">
              0 = not noticeable, 10 = unable to function
            </span>
          </label>

          <select id={prefix + "symptom-severity"} value={severity}
            onChange={event => change("severity", event.target.value)}>
            <option value="">Unanswered</option>
            {Array.from({ length: 11 }, (_, i) => <option key={i} value={i}>{i}/10</option>)}
          </select>
        </div>

        <div className="form-question">
          <label htmlFor={prefix + "symptom-location"}>
            <span className="question-label">Location</span>
            <span className="question-helper">Optional</span>
          </label>

          <input
            id={prefix + "symptom-location"}
            type="text"
            value={location}
            placeholder="Example: left side of head, lower back, abdomen"
            onChange={(event) => change("location", event.target.value)}
          />
        </div>

        <div className="form-question">
          <label htmlFor={prefix + "symptom-context"}>
            <span className="question-label">Context</span>
            <span className="question-helper">
              Optional. Separate items with commas.
            </span>
          </label>

          <input
            id={prefix + "symptom-context"}
            type="text"
            value={context}
            placeholder="Example: screen time, after lunch, after walking"
            onChange={(event) => change("context", event.target.value)}
          />
        </div>

        <div className="form-question">
          <label htmlFor={prefix + "symptom-comments"}>
            <span className="question-label">Comments</span>
            <span className="question-helper">Optional</span>
          </label>

          <textarea
            id={prefix + "symptom-comments"}
            value={comments}
            rows="4"
            placeholder="Add any details you want to remember..."
            onChange={(event) => change("comments", event.target.value)}
          />
        </div>
        <button className="primary-button" type="submit">
          {editing ? "Update symptom event" : "Save symptom event"}
        </button>
        {editing && <button className="small-button secondary" type="button"
          onClick={() => {
            if (!draft || window.confirm("Discard unfinished changes?")) onDone(false);
          }}>Cancel changes</button>}
      </fieldset>
      {write.status && <p role="status">{write.status}</p>}
      {write.error && <p role="alert">{write.error} Your changes are still here.</p>}
    </form>
  );
}
