import { useState } from "react";

import DailyLogForm from "../components/DailyLogForm";
import QuickSymptomLogForm from "../components/QuickSymptomLogForm";

function TodayPage() {
  const [savedDailyLog, setSavedDailyLog] = useState(null);
  const [savedSymptomEvent, setSavedSymptomEvent] = useState(null);

  return (
    <section className="page">
      <p className="page-eyebrow">Today</p>
      <h1>How are things today?</h1>

      <p>
        Complete a daily check-in, or quickly log a symptom or health event as
        it happens.
      </p>

      <div className="today-forms">
        <DailyLogForm onSave={setSavedDailyLog} />
        <QuickSymptomLogForm onSave={setSavedSymptomEvent} />
      </div>

      {savedDailyLog && (
        <article className="saved-log-card">
          <h2>Saved daily log</h2>

          <p>
            <strong>Date:</strong> {savedDailyLog.date}
          </p>

          <p>
            <strong>Pain:</strong>{" "}
            {savedDailyLog.answers["pain-severity"]}/10
          </p>

          <p>
            <strong>Energy:</strong>{" "}
            {savedDailyLog.answers["energy-level"]}/10
          </p>

          <p>
            <strong>Sleep:</strong>{" "}
            {savedDailyLog.answers["sleep-quality"]}/10
          </p>

          <p>
            <strong>Daily impact:</strong>{" "}
            {savedDailyLog.answers["daily-impact"] || "Not answered"}
          </p>

          {savedDailyLog.answers.comments && (
            <p>
              <strong>Comments:</strong> {savedDailyLog.answers.comments}
            </p>
          )}
        </article>
      )}

      {savedSymptomEvent && (
        <article className="saved-log-card">
          <h2>Saved symptom event</h2>

          <p>
            <strong>Symptom/event:</strong> {savedSymptomEvent.symptomName}
          </p>

          <p>
            <strong>Started:</strong>{" "}
            {new Date(savedSymptomEvent.startedAt).toLocaleString([], {
              dateStyle: "medium",
              timeStyle: "short",
            })}
          </p>

          <p>
            <strong>Severity:</strong> {savedSymptomEvent.severity}/10
          </p>

          {savedSymptomEvent.location && (
            <p>
              <strong>Location:</strong> {savedSymptomEvent.location}
            </p>
          )}

          {savedSymptomEvent.context.length > 0 && (
            <p>
              <strong>Context:</strong> {savedSymptomEvent.context.join(", ")}
            </p>
          )}

          {savedSymptomEvent.comments && (
            <p>
              <strong>Comments:</strong> {savedSymptomEvent.comments}
            </p>
          )}
        </article>
      )}
    </section>
  );
}

export default TodayPage;