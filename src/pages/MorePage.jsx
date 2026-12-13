import { useState } from "react";
import { symptoms, toggle } from "../data/options";
import Tags from "../components/Tags";
import SetupPage from "./SetupPage";
import DataPrivacy from "../components/DataPrivacy";

export default function MorePage({ preferences, prefer, questions, entries }) {
  const [custom, setCustom] = useState("");
  const { favourites, brief } = preferences;
  return <>
    <h1>More</h1>
    <DataPrivacy entries={entries} preferences={preferences} prefer={prefer}/>
    <details className="card">
      <summary>Install Trace</summary>
      <p>Open the HTTPS site online first. Android Chrome users can open the menu, choose Add to home screen and install. On iPhone, use Safari’s Share menu, choose Add to Home Screen, enable Open as Web App if offered and tap Add.</p>
      <p>Open the installed app online once before going offline. Verify your entries appear there. Export JSON before changing browsers, devices or site addresses.</p>
    </details>
    <h2>Logging preferences</h2>
    <div className="card stack">
      <label>Preferred check-in mode
        <select value={brief ? "low" : "full"} onChange={e => prefer({ brief: e.target.value === "low" })}>
          <option value="low">Low energy</option><option value="full">Detailed</option>
        </select>
      </label>
      <Tags label="Favourite symptoms" options={[...new Set([...symptoms, ...favourites])]}
        selected={favourites} change={list => prefer({ favourites: list })}/>
      <small>Favourites appear first on Today. Unselect a custom favourite to remove its shortcut.</small>
      <form onSubmit={e => {
        e.preventDefault();
        const name = custom.trim();
        if (name && !favourites.includes(name)) prefer({ favourites: toggle(favourites, name) });
        setCustom("");
      }}>
        <label>Custom symptom<input value={custom} onChange={e => setCustom(e.target.value)}/></label>
        <button>Add favourite</button>
      </form>
    </div>
    <SetupPage questions={questions}/>
  </>;
}
