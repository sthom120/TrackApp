import { useEffect, useState } from "react";
import "./App.css";
import { liveQuery } from "dexie";
import { readRecords, seedDailyQuestionsIfNeeded } from "./data/traceDb";

import BottomNav from "./components/BottomNav";

import TodayPage from "./pages/TodayPage";
import TimelinePage from "./pages/TimelinePage";
import InsightsPage from "./pages/InsightsPage";
import ReportPage from "./pages/ReportPage";
import SetupPage from "./pages/SetupPage";
import MorePage from "./pages/MorePage";

const pages = {
  today: TodayPage,
  timeline: TimelinePage,
  insights: InsightsPage,
  report: ReportPage,
  setup: SetupPage,
  more: MorePage,
};

function App() {
  const [activePage, setActivePage] = useState("today");

  const [data, setData] = useState(null);
  const [failed, setFailed] = useState(false);
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    let subscription;
    let active = true;
    seedDailyQuestionsIfNeeded().then(() => {
      if (active) subscription = liveQuery(readRecords).subscribe({
        next: setData, error: () => setFailed(true),
      });
    }).catch(() => { if (active) setFailed(true); });
    let timer;
    function tick() {
      clearTimeout(timer);
      setNow(new Date());
      timer = setTimeout(tick, 60000 - Date.now() % 60000);
    }
    timer = setTimeout(tick, 60000 - Date.now() % 60000);
    window.addEventListener("focus", tick);
    document.addEventListener("visibilitychange", tick);
    return () => {
      active = false;
      subscription?.unsubscribe();
      clearTimeout(timer);
      window.removeEventListener("focus", tick);
      document.removeEventListener("visibilitychange", tick);
    };
  }, []);

  return (
    <div className="app-shell">
      <header className="app-header">
        <p className="app-name">Trace</p>
        <p className="app-tagline">Flexible symptom logging</p>
      </header>

      <main className="app-main">
        {failed && <p role="alert">Cannot read local records. Check browser storage before continuing.</p>}
        {!data && !failed && <p>Loading local records…</p>}
        {data && Object.entries(pages).map(([id, Page]) => (
          <div key={id} hidden={id !== activePage}>
            <Page {...data} now={now} active={id === activePage} />
          </div>
        ))}
      </main>

      <BottomNav activePage={activePage} onPageChange={setActivePage} />
    </div>
  );
}

export default App;
