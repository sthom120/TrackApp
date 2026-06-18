import { useEffect, useState } from "react";

import DailyLogForm from "../components/DailyLogForm";
import QuickSymptomLogForm from "../components/QuickSymptomLogForm";

import {
  getRecentDailyLogs,
  getRecentSymptomEvents,
  saveDailyLog,
  saveSymptomEvent,
} from "../data/traceDb";

function TodayPage() {
  const [savedDailyLog, setSavedDailyLog] = useState(null);
  const [savedSymptomEvent, setSavedSymptomEvent] = useState(null);
  const [recentDailyLogs, setRecentDailyLogs] = useState([]);
  const [recentSymptomEvents, setRecentSymptomEvents] = useState([]);

  useEffect(() => {
    async function loadRecentLogs() {
      const dailyLogs = await getRecentDailyLogs();
      const symptomEvents = await getRecentSymptomEvents();

      setRecentDailyLogs(dailyLogs);
      setRecentSymptomEvents(symptomEvents);
    }

    loadRecentLogs();
  }, []);

  async function handleSaveDailyLog(dailyLog) {
    await saveDailyLog(dailyLog);
    setSavedDailyLog(dailyLog);

    const dailyLogs = await getRecentDailyLogs();
    setRecentDailyLogs(dailyLogs);
  }

  async function handleSaveSymptomEvent(symptomEvent) {
    await saveSymptomEvent(symptomEvent);
    setSavedSymptomEvent(symptomEvent);

    const symptomEvents = await getRecentSymptomEvents();
    setRecentSymptomEvents(symptomEvents);
  }

  return (
    <section className="page">
      <p className="page-eyebrow">Today</p>
      <h1>How are things today?</h1>

      <p>
        Complete a daily check-in, or quickly log a symptom or health event as
        it happens.
      </p>

      <div className="today-forms">
        <DailyLogForm onSave={handleSaveDailyLog} />
        <QuickSymptomLogForm onSave={handleSaveSymptomEvent} />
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

      <div className="recent-log-section">
        <h2>Recent saved entries</h2>

        <div className="recent-log-grid">
          <article className="recent-log-card">
            <h3>Daily logs</h3>

            {recentDailyLogs.length === 0 ? (
              <p>No daily logs saved yet.</p>
            ) : (
              <ul>
                {recentDailyLogs.map((log) => (
                  <li key={log.id}>
                    <strong>{log.date}</strong>
                    <br />
                    Pain: {log.answers["pain-severity"]}/10, Energy:{" "}
                    {log.answers["energy-level"]}/10
                  </li>
                ))}
              </ul>
            )}
          </article>

          <article className="recent-log-card">
            <h3>Symptom events</h3>

            {recentSymptomEvents.length === 0 ? (
              <p>No symptom events saved yet.</p>
            ) : (
              <ul>
                {recentSymptomEvents.map((event) => (
                  <li key={event.id}>
                    <strong>{event.symptomName}</strong>
                    <br />
                    {new Date(event.startedAt).toLocaleString([], {
                      dateStyle: "medium",
                      timeStyle: "short",
                    })}
                    <br />
                    Severity: {event.severity}/10
                  </li>
                ))}
              </ul>
            )}
          </article>
        </div>
      </div>
    </section>
  );
}

export default TodayPage;
