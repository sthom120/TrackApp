import { useState } from "react";

function getTodayDate() {
  return new Date().toISOString().slice(0, 10);
}

function getCurrentTime() {
  return new Date().toTimeString().slice(0, 5);
}

function QuickSymptomLogForm({ onSave }) {
  const [symptomName, setSymptomName] = useState("");
  const [date, setDate] = useState(getTodayDate());
  const [time, setTime] = useState(getCurrentTime());
  const [severity, setSeverity] = useState(5);
  const [location, setLocation] = useState("");
  const [context, setContext] = useState("");
  const [comments, setComments] = useState("");

  function handleSubmit(event) {
    event.preventDefault();

    const symptomEvent = {
      id: `event-${Date.now()}`,
      type: "symptom-event",
      symptomName: symptomName.trim(),
      startedAt: `${date}T${time}`,
      severity,
      location: location.trim(),
      context: context
        .split(",")
        .map((item) => item.trim())
        .filter(Boolean),
      comments: comments.trim(),
    };

    onSave(symptomEvent);

    setSymptomName("");
    setDate(getTodayDate());
    setTime(getCurrentTime());
    setSeverity(5);
    setLocation("");
    setContext("");
    setComments("");
  }

  return (
    <form className="quick-log-form" onSubmit={handleSubmit}>
      <div className="form-heading">
        <h2>Quick symptom log</h2>
        <p>
          Use this when something happens outside your daily check-in, such as a
          headache, pain flare, stomach pain, or sudden fatigue.
        </p>
      </div>

      <div className="form-question">
        <label htmlFor="symptom-name">
          <span className="question-label">What happened?</span>
          <span className="question-helper">
            Example: headache, stomach pain, joint stiffness, fatigue crash
          </span>
        </label>

        <input
          id="symptom-name"
          type="text"
          value={symptomName}
          placeholder="Symptom or event name"
          required
          onChange={(event) => setSymptomName(event.target.value)}
        />
      </div>

      <div className="form-row">
        <div className="form-question">
          <label htmlFor="symptom-date">
            <span className="question-label">Date</span>
          </label>

          <input
            id="symptom-date"
            type="date"
            value={date}
            required
            onChange={(event) => setDate(event.target.value)}
          />
        </div>

        <div className="form-question">
          <label htmlFor="symptom-time">
            <span className="question-label">Time started</span>
          </label>

          <input
            id="symptom-time"
            type="time"
            value={time}
            required
            onChange={(event) => setTime(event.target.value)}
          />
        </div>
      </div>

      <div className="form-question">
        <label htmlFor="symptom-severity">
          <span className="question-label">How intense was it?</span>
          <span className="question-helper">
            0 = not noticeable, 10 = unable to function
          </span>
        </label>

        <div className="scale-row">
          <span>0</span>

          <input
            id="symptom-severity"
            type="range"
            min="0"
            max="10"
            value={severity}
            onChange={(event) => setSeverity(Number(event.target.value))}
          />

          <span>10</span>
        </div>

        <p className="scale-value">
          Selected: <strong>{severity}/10</strong>
        </p>
      </div>

      <div className="form-question">
        <label htmlFor="symptom-location">
          <span className="question-label">Location</span>
          <span className="question-helper">Optional</span>
        </label>

        <input
          id="symptom-location"
          type="text"
          value={location}
          placeholder="Example: left side of head, lower back, abdomen"
          onChange={(event) => setLocation(event.target.value)}
        />
      </div>

      <div className="form-question">
        <label htmlFor="symptom-context">
          <span className="question-label">Context</span>
          <span className="question-helper">
            Optional. Separate items with commas.
          </span>
        </label>

        <input
          id="symptom-context"
          type="text"
          value={context}
          placeholder="Example: screen time, after lunch, after walking"
          onChange={(event) => setContext(event.target.value)}
        />
      </div>

      <div className="form-question">
        <label htmlFor="symptom-comments">
          <span className="question-label">Comments</span>
          <span className="question-helper">Optional</span>
        </label>

        <textarea
          id="symptom-comments"
          value={comments}
          rows="4"
          placeholder="Add any details you want to remember..."
          onChange={(event) => setComments(event.target.value)}
        />
      </div>

      <button className="primary-button" type="submit">
        Save symptom event
      </button>
    </form>
  );
}

export default QuickSymptomLogForm;