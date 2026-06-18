import { useState } from "react";

import DailyLogForm from "../components/DailyLogForm";

function TodayPage() {
  const [savedDailyLog, setSavedDailyLog] = useState(null);

  return (
    <section className="page">
      <p className="page-eyebrow">Today</p>
      <h1>How are things today?</h1>

      <p>
        Complete a daily check-in, or later you will be able to quickly log a
        symptom or health event as it happens.
      </p>

      <DailyLogForm onSave={setSavedDailyLog} />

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
    </section>
  );
}

export default TodayPage;