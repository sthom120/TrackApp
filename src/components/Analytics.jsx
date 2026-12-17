import { useState } from "react";
import { shift, position, dayCount, display, pointTime, measureTitle, contexts, timeGroups, timeline, around, comparison, summarize } from "../data/analytics";
import { snapshot, formatMinutes } from "../data/records";
import { types } from "../data/library";

export function Bars({rows}) {
  const max = rows.reduce((a,b) => Math.max(a,b[1]),0);
  return rows.length ? rows.map(([label,n]) => <div className="bar" key={label}>
    <div className="between"><span>{label}</span><strong>{n}</strong></div>
    <meter aria-label={label} min="0" max={max || 1} value={n}/>
  </div>) : <p>No recorded values.</p>;
}

function Plot({group:g,points,from,to}) {
  if (!points.length) return null;
  const fixed = ["scale","rating"].includes(g.q.type);
  const low = fixed ? 0 : g.observations.min;
  const high = fixed ? 10 : g.observations.max;
  // One SVG path avoids a DOM node per reading. No lines bridge gaps.
  const path = points.map(p => {
    const x = 6 + 288*position(p,from,to);
    const y = high === low ? 49 : 92-86*(p.number-low)/(high-low);
    return "M"+x.toFixed(2)+" "+y.toFixed(2)+"h.01";
  }).join("");
  return <figure className="plot">
    <small>{display(g,high)}</small>
    <svg viewBox="0 0 300 98" role="img" aria-label={g.q.label+" by local date. "+points.length+" points. Gaps mean no recorded value."}>
      <path d="M0 6h300 M0 49h300 M0 92h300" stroke="#cadbd7"/>
      <path d={path} stroke="#11685f" strokeWidth={points.length > 90 ? 3 : 7} strokeLinecap="round"/>
    </svg>
    <small>{display(g,low)}</small>
    <div className="between"><small>{from}</small>
      {dayCount(from,to) >= 5 && <small>{shift(from,Math.floor((dayCount(from,to)-1)/2))}</small>}
      {from !== to && <small>{to}</small>}</div>
  </figure>;
}

function Values({g,s}) {
  return <div className="metrics">
    {[["Mean",s.mean],["Median",s.median],["Minimum",s.min],["Maximum",s.max]].map(([label,value]) =>
      <div key={label}><small>{label}</small><strong>{display(g,value)}</strong></div>)}
  </div>;
}

export function PointList({rows,group}) {
  const [limit,setLimit] = useState(40);
  return <>
    {rows.slice(0,limit).map((p,i) => <div className="point" key={i}>
      <small>{p.day} {pointTime(p)} {p.label}</small>
      {p.record ? <strong>{p.record.action} · {p.record.name} {p.record.dose}</strong> :
        p.number != null ? display(group,p.number) : Array.isArray(p.value) ? p.value.join(", ") : p.value}
    </div>)}
    {rows.length > limit && <button onClick={() => setLimit(limit+40)}>Show more records</button>}
  </>;
}

export function Summary({group:g,from,to,print=false,detailed=true}) {
  const [daily,setDaily] = useState(false);
  const guide = snapshot(g.q).guide;
  const s = daily ? g.days : g.observations;
  const points = daily ? g.daily : g.points.filter(p => p.number != null);
  return <section className={print ? "result" : "card"}>
    <small>{contexts[g.context]} · {g.q.type === "scale" ? "Scale (0–10)" : types[g.q.type]}{g.version && " · "+g.version}</small>
    <h3>{measureTitle(g)}</h3>
    <p>{g.count} recorded · {g.coverage} of {dayCount(from,to)} day{from !== to && "s"}</p>
    {guide && <small>0 = {guide.minLabel} · 10 = {guide.maxLabel}</small>}
    {print && !guide && ["rating","scale"].includes(g.q.type) && <small>0–10 · No endpoint descriptions recorded.</small>}
    {!print && !!guide?.descriptors.length && <details><summary>Recorded scale</summary>
      {guide.descriptors.map(d => <p key={d.value}>{d.value} · {d.label}</p>)}</details>}
    {!!g.excluded.length && <small>Outside numerical results · {g.excluded.map(([k,n]) => k+" ("+n+")").join(", ")}</small>}
    {g.numeric && !!s.n && <>
      {!print && <div className="segmented">
        <button aria-pressed={!daily} onClick={() => setDaily(false)}>Each reading</button>
        <button aria-pressed={daily} onClick={() => setDaily(true)}>Daily means</button>
      </div>}
      <p>{daily ? "Each recorded day has equal weight" : "Each reading has equal weight"} · n = {s.n}</p>
      <Values g={g} s={s}/>
      {print && g.days.n !== g.observations.n && <small>Day-weighted mean {display(g,g.days.mean)} · n = {g.days.n} days</small>}
      {detailed && <Plot group={g} points={points} from={from} to={to}/>}
      {s.n < 2 && <small>A single value cannot show change over time.</small>}
    </>}
    {g.numeric && !s.n && <p>No numerical readings in this range.</p>}
    {!!g.categories.length && <><small>Counts by response. Multiple selections can contribute more than once.</small><Bars rows={g.categories}/></>}
    {!print && <details><summary>Chronological records ({g.count})</summary><PointList rows={g.points} group={g}/></details>}
  </section>;
}

function Windows({ranges}) {
  return <>
    {ranges.map(g => <div className="point" key={g.from}>
      <strong>{g.from} – {g.to}</strong>
      <p>{g.observations.n} readings · {g.days.n} of {dayCount(g.from,g.to)} days</p>
      {g.days.n > 0 && <p>Daily mean {display(g,g.days.mean)} · median {display(g,g.days.median)}</p>}
    </div>)}
    <small>{ranges.some(g => g.days.n < 2) ? "Too few recorded days for a comparison." :
      "Each recorded day counts once. Different coverage or routines can affect the numbers."}</small>
  </>;
}

export function Previous({group,from,to}) {
  return <section className="card"><h3>Previous equal period</h3>
    <Windows ranges={comparison(group,from,to)}/></section>;
}

export function Times({group:g}) {
  if (g.context !== "current") return <p>Choose a current check-in to compare recorded labels.</p>;
  const rows = timeGroups(g.points);
  return <section className="card">
    <h2>{measureTitle(g)}</h2>
    <p>Labels chosen at check-in. Clock times do not assign a label.</p>
    <h3>Record count by label</h3>
    <Bars rows={rows.map(r => [r.label,r.count])}/>
    {g.numeric && rows.map(r => <div key={r.label} className="point">
      <strong>{r.label} · {display(g,r.observations.mean)}</strong>
      <small>Reading mean · n = {r.observations.n} · {r.days.n} days</small>
      {!!r.days.n && <p>Day-weighted mean {display(g,r.days.mean)}</p>}
    </div>)}
    <small>{rows.filter(r => r.days.n >= 2).length < 2 ? "Too few comparable groups with readings on multiple days." :
      "The groups may cover different days. A higher value depends on the scale."}</small>
  </section>;
}

export function EpisodeSummary({stats:s,locations=true,includeOngoing=true,concise=false}) {
  return <>
    <div className="metrics">{[["Overlapping",s.all.length],["Started in range",s.starts.length],
      ["Completed",s.completed.length],...(includeOngoing ? [["Still ongoing",s.ongoing.length]] : [])].map(([label,n]) =>
      <div key={label}><small>{label}</small><strong>{n}</strong></div>)}</div>
    <p>{s.earlier.length} carried in · {s.all.filter(e => !e.record.startedAt).length} without start times</p>
    <p>{s.estimates} approximate · {s.unknown} unknown durations</p>
    <h3>Full known durations · n = {s.exact.n}</h3>
    {s.exact.n ? <>
      <p>Median {formatMinutes(s.exact.median)} · mean {formatMinutes(s.exact.mean)}</p>
      <p>Range {formatMinutes(s.exact.min)} – {formatMinutes(s.exact.max)}</p>
      {!concise && <Bars rows={s.bins}/>}
    </> : <p>No exact completed durations.</p>}
    <small>Whole episodes, including time outside this range. Estimates, ongoing and unknown durations are excluded.</small>
    {!concise && !!s.frequency.length && <><h3>Recorded starts</h3><Bars rows={s.frequency}/></>}
    {locations && !!s.locations.length && <><h3>Recorded locations</h3><Bars rows={s.locations}/></>}
  </>;
}

export function Episodes({stats}) {
  const [limit,setLimit] = useState(25);
  return <>
    <section className="card"><h2>Episodes and duration</h2><EpisodeSummary stats={stats}/></section>
    <p>Full episode histories for overlapping records. Updates are individual observations.</p>
    {stats.all.slice().reverse().slice(0,limit).map(({record:e,day,end,updates,duration:d}) =>
      <details key={e.id} className="card"><summary>{e.symptomName} · {day} · {d.kind}</summary>
        <p>{e.startedAt ? "Started" : "Recorded"} {day}{end && " · ended "+end}</p>
        {d.minutes != null && <p>{d.kind} · {formatMinutes(d.minutes)}</p>}
        {e.severity != null && <p>Initial severity {e.severity}/10</p>}
        {updates.map(u => <p key={u.id}>{u.day} · {pointTime(u)} · {u.record.severity == null ? "Update" : u.record.severity+"/10"}</p>)}
      </details>)}
    {stats.all.length > limit && <button onClick={() => setLimit(limit+25)}>More episodes</button>}
  </>;
}

export function Timeline({stats,group,open}) {
  const [id,setId] = useState("");
  const [length,setLength] = useState(7);
  const marker = stats.treatments.find(t => t.id === id);
  return <>
    <div className="segmented"><button onClick={() => open("treatment")}>Log treatment</button>
      <button onClick={() => open("marker")}>Add marker</button></div>
    <section className="card"><h2>Before and after</h2>
      <p>Equal windows exclude the event day. Windows can extend outside this range. Future days have no coverage.</p>
      <label>Timeline event<select value={id} onChange={e => setId(e.target.value)}>
        <option value="">Choose an event</option>
        {stats.treatments.map(t => <option key={t.id} value={t.id}>{t.day} · {t.record.name} · {t.record.action}</option>)}
      </select></label>
      {marker && group?.numeric && <>
        <label>Days on each side<select value={length} onChange={e => setLength(Number(e.target.value))}>
          {[7,14,30].map(n => <option key={n}>{n}</option>)}</select></label>
        <Windows ranges={around(group,marker.day,length)}/>
      </>}
      {!group?.numeric && <p>Select a numerical measurement to compare windows.</p>}
      <small>These observations cannot establish whether a treatment or another event caused a change.</small>
    </section>
    <section className="card"><h2>Timeline</h2>
      <PointList rows={timeline(stats.treatments,group && summarize(group,stats.from,stats.to))} group={group}/>
    </section>
  </>;
}
