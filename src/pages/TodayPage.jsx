import { dailyQuestions } from "../data/dailyQuestions";
import { sampleDailyLogs, sampleSymptomEvents } from "../data/sampleLogs";
import { symptomTemplates } from "../data/symptomTemplates";

function TodayPage() {
  const latestDailyLog = sampleDailyLogs[0];
  const latestSymptomEvent = sampleSymptomEvents[0];

  const essentialQuestions = dailyQuestions.filter(
    (question) => question.importance === "essential" && question.isActive
  );

  return (
    <section className="page">
      <p className="page-eyebrow">Today</p>
      <h1>How are things today?</h1>

      <p>
        This will become the daily check-in area, with quick logging options for
        symptoms and health events.
      </p>

      <div className="data-preview-grid">
        <article className="preview-card">
          <h2>Daily log questions</h2>
          <p>
            Trace currently has {dailyQuestions.length} sample daily questions.
          </p>

          <ul>
            {essentialQuestions.map((question) => (
              <li key={question.id}>{question.label}</li>
            ))}
          </ul>
        </article>

        <article className="preview-card">
          <h2>Latest daily log</h2>
          <p>
            Pain: {latestDailyLog.answers["pain-severity"]}/10
            <br />
            Energy: {latestDailyLog.answers["energy-level"]}/10
            <br />
            Impact: {latestDailyLog.answers["daily-impact"]}
          </p>

          <p className="preview-comment">
            “{latestDailyLog.answers.comments}”
          </p>
        </article>

        <article className="preview-card">
          <h2>Latest symptom event</h2>
          <p>
            {latestSymptomEvent.symptomName} at{" "}
            {new Date(latestSymptomEvent.startedAt).toLocaleTimeString([], {
              hour: "numeric",
              minute: "2-digit",
            })}
          </p>

          <p>
            Severity: {latestSymptomEvent.severity}/10
            <br />
            Location: {latestSymptomEvent.location}
          </p>

          <p className="preview-comment">“{latestSymptomEvent.comments}”</p>
        </article>

        <article className="preview-card">
          <h2>Starter templates</h2>
          <p>
            Trace has {symptomTemplates.length} non-diagnostic starter
            templates.
          </p>

          <ul>
            {symptomTemplates.slice(0, 4).map((template) => (
              <li key={template.id}>{template.name}</li>
            ))}
          </ul>
        </article>
      </div>
    </section>
  );
}

export default TodayPage;