import PersonalSummary from "../components/PersonalSummary";
import { useState } from "react";
import { localDate } from "../data/records";
import { entryDay } from "../data/traceDb";
import { insights, windowStart, scoreText, exclusions } from "../data/insights";
import ReportPage from "./ReportPage";

function Trend({ label, series, stats }) {
  const { points } = series;
  return <article className="card">
    <h3>{label} · average</h3>
    <strong className="average">{scoreText(series)}</strong>
    {!!points.length && <>
      <svg viewBox="0 0 300 124" className="trend" role="img" aria-label={label + " by day. Individual observations follow."}>
        {[0,5,10].map(n => <g key={n}>
          <text x="0" y={108 - n * 9}>{n}</text>
          <path d={"M25 " + (103 - n * 9) + " h268"} stroke="#c0d4cf"/>
        </g>)}
        {points.map(p => {
          const day = (Date.parse(p.day) - Date.parse(stats.from)) / 86400000;
          return <circle key={p.day} cx={stats.days === 1 ? 159 : 26 + 266 * day / (stats.days - 1)}
            cy={103 - p.value * 9} r={stats.days > 45 ? 2.5 : 4.5} fill="#105f58">
            <title>{p.day} · {p.value}/10</title>
          </circle>;
        })}
      </svg>
      <div className="between"><small>{stats.from}</small><small>{stats.to}</small></div>
      <details><summary>Daily {label.toLowerCase()} scores</summary>
        {points.map(p => <p key={p.day}>{p.day} · {p.value}/10</p>)}
      </details>
    </>}
  </article>;
}

function Frequency({ label, items }) {
  const total = items.reduce((sum, [, n]) => sum + n, 0);
  return <article className="card">
    <h3>{label} · n = {total}</h3>
    {!total && <p>No observations</p>}
    {items.map(([item, n]) => <p className="between" key={item}><span>{item}</span><strong>{n}</strong></p>)}
  </article>;
}

export default function InsightsPage({ entries, now }) {
  const today = localDate(now);
  const [period, setPeriod] = useState("7");
  const [start, setStart] = useState(windowStart(today, 7));
  const [end, setEnd] = useState(today);
  const [report, setReport] = useState(false);
  const from = period === "custom" ? start : windowStart(today, Number(period));
  const to = period === "custom" ? end : today;
  const valid = from && to && from <= to && to <= today;
  const stats = valid && insights(entries, from, to);

  if (report && valid) return <ReportPage stats={stats} close={() => setReport(false)}/>;
  return <>
    <h1>Insights</h1>
    <label>Period<select value={period} onChange={e => setPeriod(e.target.value)}>
      {[7,30,90].map(n => <option key={n} value={n}>Last {n} days</option>)}
      <option value="custom">Custom range</option>
    </select></label>
    {period === "custom" && <div className="pair">
      <label>From<input type="date" max={today} value={start} onChange={e => setStart(e.target.value)}/></label>
      <label>To<input type="date" max={today} value={end} onChange={e => setEnd(e.target.value)}/></label>
    </div>}
    {!valid ? <p role="alert">Choose a valid date range ending by today.</p> : <>
      <p>{from} – {to}</p>
      <button className="primary" onClick={() => setReport(true)}>Prepare appointment report</button>
      <article className="card">
        <h2>Current check-ins · {stats.current.length}</h2>
        <p>Average pain {scoreText(stats.nowPain)}<br/>Fatigue {scoreText(stats.nowFatigue)}<br/>Stiffness {scoreText(stats.nowStiffness)}</p>
      </article>
      <article className="card">
        <h2>Whole day · reflections and earlier logs</h2>
        <p>Stiffness severity {scoreText(stats.dayStiffness)}</p>
        <p>Days recorded · {stats.logs.length} of {stats.days}</p>
        <small>{exclusions(stats)}</small>
      </article>
      <PersonalSummary items={stats.personal}/>
      <Trend label="Whole-day pain" series={stats.pain} stats={stats}/>
      <Trend label="Whole-day fatigue" series={stats.fatigue} stats={stats}/>
      <Frequency label="Morning stiffness duration and status" items={stats.stiffness}/>
      <Frequency label="Impact on normal activities" items={stats.impact}/>
      <Frequency label="Symptoms" items={stats.names}/>
      <Frequency label="Location mentions" items={stats.locations}/>
      <article className="card"><h3>Overlapping from earlier dates · {stats.overlaps.length}</h3>
        {stats.overlaps.map(e => <p key={e.id}>{entryDay(e)} · {e.symptomName}</p>)}
        <h3>Still ongoing today among these episodes · {stats.ongoing.length}</h3>
        {stats.ongoing.map(e => <p key={e.id}>{entryDay(e)} · {e.symptomName}</p>)}
      </article>
      <article className="card"><h3>Treatment events · {stats.treatments.length}</h3>
        {stats.treatments.map(e => <p key={e.id}>{new Date(e.startedAt).toLocaleString()} · {e.name} {e.dose} · {e.action} {e.comments}</p>)}
      </article>
    </>}
  </>;
}
