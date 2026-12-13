import { useState } from "react";
import { symptoms, toggle } from "../data/options";
import Tags from "../components/Tags";
import SetupPage from "./SetupPage";

export default function MorePage({ preferences, prefer, questions }) {
  const [custom, setCustom] = useState("");
  const { favourites, brief } = preferences;
  return <>
    <h1>More</h1>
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
