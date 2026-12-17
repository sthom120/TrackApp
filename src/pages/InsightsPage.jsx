import { useMemo, useState } from "react";
import { localDate } from "../data/records";
import { prepare, rangeSummary, shift, display, measureTitle, description, contexts, episodeStats } from "../data/analytics";
import { Summary, Times, Episodes, Timeline, Previous } from "../components/Analytics";
import ReportPage from "./ReportPage";

const views = ["Overview","Measurement trends","Time of day","Episodes and duration","Treatments and timeline","Appointment report"];

function Overview({stats:s,groups,choose}) {
  const recent = [...new Set(s.episodes.all.slice().reverse().map(e => e.record.symptomName))].slice(0,4);
  return <>
    <section className="checkin coverage">
      <h2>{s.recorded} of {s.days} days recorded</h2>
      <p>{s.current} current check-in{s.current !== 1 && "s"} · {s.daily} whole-day record{s.daily !== 1 && "s"}</p>
      <p>{s.episodes.all.length} episode{s.episodes.all.length !== 1 && "s"} in range · {s.episodes.ongoing.length} still ongoing</p>
    </section>
    <section>
      <h2>Recorded measurements</h2>
      {groups.slice(0,4).map(g => <button key={g.key} className="card reading" onClick={() => choose(g)}>
        <small>{contexts[g.context]} · {g.coverage} day{g.coverage !== 1 && "s"}</small>
        <strong>{measureTitle(g)}</strong>
        {g.observations.n ? <>
          <span>Average {display(g,g.observations.mean)} · n = {g.observations.n}</span>
          {g.observations.n > 1 && <small>Range {display(g,g.observations.min)} – {display(g,g.observations.max)}</small>}
        </> : <span>{g.count} responses</span>}
      </button>)}
      {!groups.length && <p>No answered measurements in this range. Try a longer period.</p>}
      {groups.length > 4 && <button onClick={() => choose(groups[0])}>Explore all {groups.length} measurements</button>}
      <small>Averages weight each reading equally. Frequency reflects logging habits. Missing days stay blank.</small>
    </section>
    <section className="card"><h3>Recent activity</h3>
      <p>Episodes · {recent.join(", ") || "None recorded"}</p>
      {s.treatments.slice(-3).reverse().map(t => <p key={t.id}>{t.day} · {t.record.action} · {t.record.name}</p>)}
    </section>
  </>;
}

export default function InsightsPage({entries,now,preferences,open,appointment}) {
  const today = localDate(now);
  const [period,setPeriod] = useState("7");
  const [start,setStart] = useState(shift(today,-6));
  const [end,setEnd] = useState(today);
  const [view,setView] = useState(0);
  const [owner,setOwner] = useState("");
  const [context,setContext] = useState("");
  const [key,setKey] = useState("");
  const index = useMemo(() => prepare(entries),[entries]);
  const from = period === "custom" ? start : period === "all" ? index.first ?? today : shift(today,1-Number(period));
  const to = period === "custom" ? end : today;
  const stats = useMemo(() => from && to && from <= to && to <= today ? rangeSummary(index,from,to) : null,[index,from,to,today]);
  const ordered = useMemo(() => {
    const priority = g => Number(preferences?.favourites.includes(g.name))*2 + Number(g.q.importance === "essential");
    return [...stats?.groups ?? []].sort((a,b) => priority(b)-priority(a) ||
      (b.points.at(-1)?.day ?? "").localeCompare(a.points.at(-1)?.day ?? ""));
  },[stats,preferences]);
  const selectedContext = view === 2 ? "current" : context;
  const choices = ordered.filter(g => (!owner || g.owner === owner) && (!selectedContext || g.context === selectedContext));
  const g = choices.find(m => m.key === key) ?? choices.find(m => m.count && m.numeric) ?? choices.find(m => m.count) ?? choices[0];
  const source = index.groups.find(item => item.key === g?.key);
  const owners = new Map(ordered.map(item => [item.owner,item.name]));
  for (const e of index.episodes) owners.set(e.owner,e.record.symptomName);
  const change = next => {
    setView(next);
    document.documentElement.scrollTop = 0;
  };
  if (stats && view === 5) return <ReportPage stats={stats} appointment={appointment} initialKey={g?.key} initialOwner={owner || g?.owner || owners.keys().next().value}
    close={() => change(0)}/>;
  return <div className="analysis-page">
    <h1>Insights</h1>
    <label>Explore<select value={view} onChange={e => change(Number(e.target.value))}>
      {views.map((name,i) => <option value={i} key={name}>{name}</option>)}
    </select></label>
    <label>Period<select value={period} onChange={e => setPeriod(e.target.value)}>
      {[7,30,90].map(n => <option key={n} value={n}>Last {n} days</option>)}
      <option value="custom">Custom range</option><option value="all">All records</option>
    </select></label>
    {period === "custom" && <div className="pair">
      <label>From<input type="date" max={today} value={start} onChange={e => setStart(e.target.value)}/></label>
      <label>To<input type="date" max={today} value={end} onChange={e => setEnd(e.target.value)}/></label>
    </div>}
    {!stats ? <p role="alert">Choose a valid range ending by today.</p> : <>
      <p className="date-range">{from} – {to}</p>
      {view !== 0 && <>
        <label>Symptom<select value={owner} onChange={e => {setOwner(e.target.value);setKey("");}}>
          <option value="">All symptoms</option>
          {[...owners].map(([id,name]) => <option key={id} value={id}>{name}</option>)}
        </select></label>
        {view !== 3 && <>
          {view !== 2 && <label>Observation context<select value={context} onChange={e => {setContext(e.target.value);setKey("");}}>
            <option value="">All contexts</option>
            {Object.entries(contexts).map(([id,name]) => <option key={id} value={id}>{name}</option>)}
          </select></label>}
          <label>Measurement and version<select value={g?.key ?? ""} onChange={e => setKey(e.target.value)}>
            {!choices.length && <option value="">No matching measurements</option>}
            {choices.map(item => <option key={item.key} value={item.key}>{description(item)} · {item.count} recorded</option>)}
          </select></label>
        </>}
      </>}
      {view === 0 && <Overview stats={stats} groups={ordered.filter(m => m.count && m.q.type !== "text")}
        choose={item => {setKey(item.key);setOwner(item.owner);setContext(item.context);change(1);}}/>}
      {view === 0 && <button className="primary" onClick={() => change(5)}>Prepare appointment report</button>}
      {(view === 1 || view === 2) && (!g?.count ? <p className="card">No readings for this selection. Try all records or a different symptom.</p> :
        view === 2 ? <Times group={g}/> : <>
          <Summary key={g.key} group={g} from={from} to={to}/>
          {g.numeric && period !== "all" && <Previous group={source} from={from} to={to}/>}
        </>)}
      {view === 3 && <Episodes stats={episodeStats(index.episodes,from,to,owner)}/>}
      {view === 4 && <Timeline stats={stats} group={source} open={open}/>}
      <p><small>{stats.excluded} uncertain or duplicate daily records excluded. Earlier timestamps without a saved local day use this device’s time zone.</small></p>
    </>}
  </div>;
}
