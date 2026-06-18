import { useState } from "react";
import "./App.css";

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

  const ActivePage = pages[activePage];

  return (
    <div className="app-shell">
      <header className="app-header">
        <p className="app-name">Trace</p>
        <p className="app-tagline">Flexible symptom logging</p>
      </header>

      <main className="app-main">
        <ActivePage />
      </main>

      <BottomNav activePage={activePage} onPageChange={setActivePage} />
    </div>
  );
}

export default App;