import { useEffect, useState } from "react";

import { getTimelineEntries } from "../data/traceDb";

function TimelinePage() {
  const [timelineEntries, setTimelineEntries] = useState([]);
  const [activeFilter, setActiveFilter] = useState("all");

  useEffect(() => {
    async function loadTimelineEntries() {
      const entries = await getTimelineEntries();
      setTimelineEntries(entries);
    }

    loadTimelineEntries();
  }, []);

const filteredEntries = timelineEntries.filter((entry) => {
  if (activeFilter === "all") {
    return true;
  }

  return entry.timelineType === activeFilter;
});
  
  return (
    <section className="page">
      <p className="page-eyebrow">Timeline</p>
      <h1>Your health timeline</h1>

      <p>
        This page shows daily logs and quick symptom events together in date and
        time order.
      </p>

            <div className="timeline-filters" aria-label="Timeline filters">
        <button
          type="button"
          className={
            activeFilter === "all" ? "filter-button active" : "filter-button"
          }
          onClick={() => setActiveFilter("all")}
        >
          All
        </button>

        <button
          type="button"
          className={
            activeFilter === "daily-log"
              ? "filter-button active"
              : "filter-button"
          }
          onClick={() => setActiveFilter("daily-log")}
        >
          Daily logs
        </button>

        <button
          type="button"
          className={
            activeFilter === "symptom-event"
              ? "filter-button active"
              : "filter-button"
          }
          onClick={() => setActiveFilter("symptom-event")}
        >
          Symptom events
        </button>
      </div>

      <div className="timeline-list">
        {filteredEntries.length === 0 ? (
          <p>No entries match this filter yet.</p>
        ) : (
          filteredEntries.map((entry) => (
            <article className="timeline-card" key={entry.id}>
              <div className="timeline-card-header">
                <p className="timeline-type">
                  {entry.timelineType === "daily-log"
                    ? "Daily log"
                    : "Symptom event"}
                </p>

                <time dateTime={entry.timelineDate}>
                  {new Date(entry.timelineDate).toLocaleString([], {
                    dateStyle: "medium",
                    timeStyle: "short",
                  })}
                </time>
              </div>

              {entry.timelineType === "daily-log" && (
                <div>
                  <h2>Daily check-in</h2>

                  <p>
                    Pain: {entry.answers["pain-severity"]}/10
                    <br />
                    Energy: {entry.answers["energy-level"]}/10
                    <br />
                    Sleep: {entry.answers["sleep-quality"]}/10
                    <br />
                    Impact: {entry.answers["daily-impact"] || "Not answered"}
                  </p>

                  {entry.answers.comments && (
                    <p className="timeline-comment">
                      “{entry.answers.comments}”
                    </p>
                  )}
                </div>
              )}

              {entry.timelineType === "symptom-event" && (
                <div>
                  <h2>{entry.symptomName}</h2>

                  <p>
                    Severity: {entry.severity}/10
                    {entry.location && (
                      <>
                        <br />
                        Location: {entry.location}
                      </>
                    )}
                  </p>

                  {entry.context.length > 0 && (
                    <p>Context: {entry.context.join(", ")}</p>
                  )}

                  {entry.comments && (
                    <p className="timeline-comment">“{entry.comments}”</p>
                  )}
                </div>
              )}
            </article>
          ))
        )}
      </div>
    </section>
  );
}

export default TimelinePage;