import { useState } from "react";
import { ChevronRight, Star } from "lucide-react";
import { applySuggestions, configure, measurementFields, profiles, scopes, types } from "../data/library";
import { newId } from "../data/records";
import { saveConfiguration } from "../data/traceDb";
import { useWrite } from "../useWrite";
import MeasurementEditor, { Fields } from "../components/MeasurementEditor";

function Profile({name,library,measurements,preferences,save,back}) {
  const items = library.filter(s => profiles[name].includes(s.id));
  const choices = measurements.filter(q => !q.archived && items.some(s => s.id === q.symptomId));
  const [selected,setSelected] = useState(choices.filter(q => !q.isActive &&
    !q.configured && !q.replaces && !preferences.library?.some(s => s.id === q.symptomId) &&
    q.id.startsWith("suggested-")).map(q => q.id));
  return <section>
    <button className="link" onClick={back}>All starter profiles</button>
    <h2>{name}</h2>
    <p>Choose what to enable. Your other settings stay as they are.</p>
    {items.map(s => <article className="card" key={s.id}>
      <strong>{s.name}</strong> · {s.state}
      {choices.filter(q => q.symptomId === s.id).map(q => {
        const active = q.isActive && s.state === "enabled";
        return <label key={q.id} className="row">
          <input type="checkbox" checked={active || selected.includes(q.id)} disabled={active}
            onChange={e => setSelected(e.target.checked ? [...selected,q.id] : selected.filter(k => k !== q.id))}/>
          <span>{q.label}<small>{scopes[q.scope ?? "daily"]} · {active ? "Already active" : types[q.type]}</small></span>
        </label>;
      })}
      {s.state !== "enabled" && <small>Selecting a question also enables this symptom and resumes its active measurements.</small>}
    </article>)}
    <div className="save"><button className="primary" onClick={() => {
      const {prefs,updates} = applySuggestions(preferences,measurements,name,selected);
      save(prefs,updates,back);
    }}>Apply profile · {selected.length} selected</button></div>
  </section>;
}

function SymptomForm({item,preferences,measurements,commit,cancel}) {
  const fresh = !item;
  const write = useWrite();
  const related = measurements.filter(q => q.symptomId === item?.id && !q.archived && q.scope !== "event");
  const brief = related.some(q => q.importance === "essential");
  return <form onSubmit={e => {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    write.run(async () => {
      const name = data.get("name").trim();
      const s = {id:newId(),custom:fresh,state:"enabled",...item,name,category:data.get("category").trim() || "Custom",
        order:Number(data.get("order")),quick:data.has("quick"),severity:data.has("severity")};
      if (data.has("favourite")) s.quick = true;
      const importance = data.has("brief") ? "essential" : "useful";
      let updates = [];
      if (fresh) {
        const fields = measurementFields(data,name);
        const contexts = data.getAll("scope");
        if (!contexts.length && !s.quick) throw new Error("Choose where to log this symptom.");
        updates = contexts.map(scope => ({
          ...fields,id:newId(),symptomId:s.id,symptomName:name,scope,isActive:true,importance,
          label:data.get("wording").trim() || name + (scope === "current" ? " right now" : scope === "daily" ? " overall today" : " during this episode"),
        }));
        if (s.quick && fields.type === "scale") {
          if (!contexts.length && !s.severity) throw new Error("Enable event severity or choose a check-in context.");
          s.guide = fields.guide;
        }
        if (s.quick && fields.type !== "scale") updates.push({...fields,id:newId(),symptomId:s.id,
          symptomName:name,scope:"event",label:data.get("wording").trim() || name,isActive:true,importance});
      } else if (brief !== data.has("brief")) updates = related.map(q => ({...q,importance}));
      await commit(configure(preferences,s,data.has("favourite")),updates,s.id);
    });
  }}>
    <fieldset disabled={write.busy} className="card stack">
      <h2>{fresh ? "Custom symptom" : "Edit symptom"}</h2>
      <label>Symptom name<input name="name" required defaultValue={item?.name}/></label>
      <label>Category (optional)<input name="category" defaultValue={item?.category}/></label>
      {fresh && <Fields/>}
      {fresh && <fieldset><legend>Track in</legend>
        <label className="row"><input name="scope" type="checkbox" value="current" defaultChecked/>Current check-in</label>
        <label className="row"><input name="scope" type="checkbox" value="daily"/>Daily reflection</label>
      </fieldset>}
      <label className="row"><input name="quick" type="checkbox" defaultChecked={item?.quick ?? true}/>Quick symptom events</label>
      <label className="row"><input name="favourite" type="checkbox" defaultChecked={preferences.favourites.includes(item?.name)}/>Favourite on Today</label>
      <label className="row"><input name="brief" type="checkbox" defaultChecked={fresh || brief}/>Include in low energy</label>
      <details><summary>More options</summary>
        {fresh && <label>Question wording<input name="wording" placeholder="Use symptom name"/></label>}
        <label>Shortcut order<input name="order" type="number" required min="0" max="9999" defaultValue={item?.order ?? 100}/></label>
        <label className="row"><input name="severity" type="checkbox" defaultChecked={item?.severity !== false}/>Show severity in events</label>
      </details>
      {write.error && <p role="alert">{write.error}</p>}
      <button className="primary">Save symptom</button>
      <button type="button" onClick={cancel}>Cancel</button>
    </fieldset>
  </form>;
}

export default function LibraryPage({library,measurements,preferences,navigate,close,initial}) {
  const [view,setView] = useState(initial);
  const [query,setQuery] = useState("");
  const [filter,setFilter] = useState("all");
  const [id,setId] = useState("");
  const [profile,setProfile] = useState("");
  const [editing,setEditing] = useState(null);
  const write = useWrite();
  const item = library.find(s => s.id === id);
  const fav = preferences.favourites.includes(item?.name);
  function go(next) {
    write.reset();
    setView(next);
    document.documentElement.scrollTop = 0;
  }
  function save(prefs,updates=[],done) {
    write.run(async () => {
      await saveConfiguration(preferences,prefs,updates);
      done?.();
    });
  }
  function changeState(state) {
    // Enable a factory suggestion on the first explicit opt-in only.
    const first = state === "enabled" && !preferences.library?.some(s => s.id === id);
    const updates = first ? measurements.filter(q => q.symptomId === id &&
      q.id.startsWith("suggested-") && !q.archived && !q.configured).map(q => ({...q,isActive:true})) : [];
    save(configure(preferences,{...item,state}),updates);
  }
  const visible = library.filter(s => (s.name + " " + s.category).toLowerCase().includes(query.trim().toLowerCase()) &&
    (filter === "all" || s.state === filter || (filter === "favourites" && preferences.favourites.includes(s.name))));
  return <div className="library">
    <div className="between"><button className="link" onClick={close}>Back to More</button>
      <button className="link" onClick={() => navigate("Today")}>Begin tracking</button></div>
    <h1>Tracking library</h1>
    {["library","profiles"].includes(view) && <>
      <p>Choose what matters to you. You can change it at any time.</p>
      <div className="segmented">
        <button aria-pressed={view === "library"} onClick={() => go("library")}>Symptoms</button>
        <button aria-pressed={view === "profiles"} onClick={() => go("profiles")}>Starter profiles</button>
      </div>
    </>}
    {write.status && <p role="status">{write.status}</p>}
    {write.error && <p role="alert">{write.error}</p>}
    {view === "library" && <section className="stack">
      <button className="primary" onClick={() => {setId("");go("form");}}>Add custom symptom</button>
      <label>Search symptoms or categories<input type="search" value={query} onChange={e => setQuery(e.target.value)}/></label>
      <label>Show<select value={filter} onChange={e => setFilter(e.target.value)}>
        {["all","enabled","paused","archived","favourites"].map(k => <option key={k} value={k}>{k[0].toUpperCase()+k.slice(1)}</option>)}
      </select></label>
      {!visible.length && <p>No matches. Try another search or create a symptom.</p>}
      {visible.map(s => <button className="activity" key={s.id} onClick={() => {setId(s.id);go("item");}}>
        {preferences.favourites.includes(s.name) && <Star size={18} fill="currentColor" aria-label="Favourite"/>}
        <span>{s.name}<small>{s.category} · {s.state}</small></span><ChevronRight size={18}/>
      </button>)}
    </section>}
    {view === "profiles" && <section>
      <p>Optional suggestions to get started. Combine as many as you like.</p>
      {Object.keys(profiles).map(name => <div key={name} className="card">
        <button className="activity" onClick={() => {setProfile(name);go(profiles[name].length ? "preview" : "library");}}>
          {name}<ChevronRight size={18}/></button>
        <small>{profiles[name].map(key => library.find(s => s.id === key)?.name).join(" · ") || "Choose individual symptoms and favourites"}</small>
        {preferences.profiles?.includes(name) && <button className="link" onClick={() =>
          save({...preferences,profiles:preferences.profiles.filter(p => p !== name)})}>Remove profile · keep measurements</button>}
      </div>)}
    </section>}
    {view === "preview" && <Profile {...{library,measurements,preferences,save}} name={profile} back={() => go("profiles")}/>}
    {view === "form" && <SymptomForm {...{item,preferences,measurements}} cancel={() => go(item ? "item" : "library")}
      commit={async (prefs,updates,key) => {
        await saveConfiguration(preferences,prefs,updates);
        setId(key); go("item");
      }}/>}
    {view === "item" && item && <section>
      <button className="link" onClick={() => go("library")}>All symptoms</button>
      <h2>{item.name}</h2>
      <small>{item.category} · {item.state}{item.quick ? " · Quick logging" : ""}</small>
      <div className="chips">
        <button onClick={() => go("form")}>Edit symptom</button>
        <button aria-pressed={fav} onClick={() => save(configure(preferences,{...item,quick:!fav || item.quick},!fav))}>Favourite</button>
        {["enabled","paused","archived"].filter(state => state !== item.state).map(state =>
          <button key={state} onClick={() => changeState(state)}>
            {{enabled:"Enable",paused:"Pause",archived:"Archive"}[state]}</button>)}
      </div>
      <section><div className="between"><h2>Measurements</h2>
        <button onClick={() => {setEditing(null);go("measurement");}}>Add measurement</button></div>
        <small>Lower numbers appear first. Use Edit symptom for quick logging and low energy.</small>
        {item.state !== "enabled" && <p>Enable this symptom to see its measurements when logging.</p>}
        {measurements.filter(q => q.symptomId === id).map(q => <article className="card" key={q.id}>
          <strong>{q.label}</strong>
          <small>{scopes[q.scope ?? "daily"]} · {types[q.type]} {q.unit} · order {q.order ?? 100}</small>
          <p>{q.archived ? "Archived" : q.isActive ? "Enabled" : "Paused"} · {q.scope === "event" ? "Quick log" : q.importance === "essential" ? "Both modes" : "Detailed"}</p>
          <div className="chips">
            {!q.archived && <button onClick={() => {setEditing(q);go("measurement");}}>Edit measurement</button>}
            <button onClick={() => save(preferences,[{...q,isActive:!q.isActive,archived:false}])}>
              {q.isActive ? "Pause measurement" : "Enable measurement"}</button>
            {!q.archived && <button onClick={() => save(preferences,[{...q,isActive:false,archived:true}])}>Archive measurement</button>}
          </div>
        </article>)}
      </section>
    </section>}
    {view === "measurement" && <MeasurementEditor item={item} question={editing} back={() => go("item")}
      save={async updates => {
        const prefs = updates.at(-1).scope === "event" ? configure(preferences,{...item,quick:true}) : preferences;
        await saveConfiguration(preferences,prefs,updates);
        go("item");
      }}/>}
  </div>;
}
