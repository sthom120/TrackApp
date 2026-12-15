import { useState } from "react";
import LibraryPage from "./LibraryPage";
import SetupPage from "./SetupPage";
import DataPrivacy from "../components/DataPrivacy";

export default function MorePage(props) {
  const { preferences, prefer, questions, entries } = props;
  const [view,setView] = useState(null);
  const { brief } = preferences;
  function show(next) {
    setView(next);
    document.documentElement.scrollTop = 0;
  }
  if (view) return <LibraryPage {...props} initial={view} close={() => show(null)}/>;
  return <>
    <h1>More</h1>
    <div className="card stack">
      <h2>Personalise Trace</h2>
      <p>Choose the symptoms you want to track, then star your favourites. You can also start with a few suggestions.</p>
      <button className="primary" onClick={() => show("library")}>Tracking library</button>
      <button onClick={() => show("profiles")}>Starter profiles</button>
    </div>
    <DataPrivacy entries={entries} preferences={preferences} prefer={prefer}/>
    <details className="card">
      <summary>Install Trace</summary>
      <p>Open the HTTPS site online first. Android Chrome users can open the menu, choose Add to home screen and install. On iPhone, use Safari’s Share menu, choose Add to Home Screen, enable Open as Web App if offered and tap Add.</p>
      <p>Open the installed app online once before going offline. Verify your entries appear there. Export JSON before changing browsers, devices or site addresses.</p>
    </details>
    <h2>Logging preferences</h2>
    <div className="card stack">
      <label className="row"><input type="checkbox" checked={preferences.currentEnabled !== false}
        onChange={e => prefer({currentEnabled:e.target.checked})}/>Current check-ins on Today</label>
      <label className="row"><input type="checkbox" checked={preferences.dailyEnabled !== false}
        onChange={e => prefer({dailyEnabled:e.target.checked})}/>Daily reflection on Today</label>
      <label>Preferred check-in mode
        <select value={brief ? "low" : "full"} onChange={e => prefer({ brief: e.target.value === "low" })}>
          <option value="low">Low energy</option><option value="full">Detailed</option>
        </select>
      </label>
    </div>
    <SetupPage questions={questions.filter(q => !q.symptomId)}/>
  </>;
}
