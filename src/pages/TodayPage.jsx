import DailyLogForm from "../components/DailyLogForm";
import QuickSymptomLogForm from "../components/QuickSymptomLogForm";
import RecordDetails from "../components/RecordDetails";

export default function TodayPage({ questions, entries, now }) {
  return (
    <section className="page">
      <p className="page-eyebrow">Today</p>
      <h1>How are things today?</h1>
      <p>Save what you can now. Return to the same date to finish your check-in.</p>
      <div className="today-forms">
        <DailyLogForm questions={questions} entries={entries} now={now} />
        <QuickSymptomLogForm now={now} />
      </div>
      <div className="recent-log-section">
        <h2>Recent saved entries</h2>
        <p>Open Timeline to edit or delete records.</p>
        <div className="recent-log-grid">
          {entries.slice(0, 5).map(record =>
            <article className="recent-log-card" key={record.type + record.id}>
              <RecordDetails record={record} />
            </article>
          )}
        </div>
      </div>
    </section>
  );
}
