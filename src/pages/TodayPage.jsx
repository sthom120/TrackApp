import { Zap, BatteryLow, PersonStanding, Hand, Utensils, Orbit, Brain, Plus,
  Pill, ChevronRight, ArrowRight, ClipboardCheck, Clock3, Star, NotebookPen } from "lucide-react";
import { localDate, localTime } from "../data/records";
import { useWrite } from "../useWrite";
import { entryDay, resolveSymptom } from "../data/traceDb";
import { BackupReminder } from "../components/DataPrivacy";
import { symptoms, title, formatDay } from "../data/options";

const icons = [Zap, BatteryLow, PersonStanding, Hand, Utensils, Orbit, Brain, Plus];

export default function TodayPage({ entries, preferences, now, open, drafts, discard, navigate }) {
  const day = localDate(now);
  const today = entries.filter(e => entryDay(e) === day);
  const logs = today.filter(e => e.type === "daily");
  const checks = today.filter(e => e.type === "current");
  const ongoing = entries.filter(e => e.type === "symptom-event" && e.ongoing);
  const write = useWrite();
  const clock = e => localTime(new Date(e.observedAt ?? e.startedAt));
  const scores = e => Object.entries(e.answers).flatMap(([key,value]) => {
    const q = e.snapshots[key];
    return q?.symptomId && typeof value === "number" ? [(q.guide?.name ?? q.symptomId) + " " + value] : [];
  }).join(" · ");
  const { favourites } = preferences;
  const ordered = [...new Set([...favourites, ...symptoms])];
  return <>
    <div className="between"><h1>Today</h1>
      {!!drafts.length && <a href="#drafts" className="draft-link">Drafts ({drafts.length})</a>}</div>
    <p className="date">{formatDay(day)}</p>
    <section className="checkin">
      <div className="row"><span className="badge"><ClipboardCheck/></span>
        <div><h2>Current check-in</h2>
          <p>{checks.length ? "Latest at " + clock(checks[0]) + (checks[0].label ? " · " + checks[0].label : "") : "How do you feel right now?"}</p>
          {!!checks.length && <p>{scores(checks[0])}</p>}
        </div>
      </div>
      <button onClick={() => open("current")}>Record now<ArrowRight size={19}/></button>
      {!!checks.length && <details><summary>Today’s check-ins ({checks.length})</summary>
        {checks.map(e => <button key={e.id} onClick={() => open("current",e)}>
          Edit {clock(e)} {e.label} · {scores(e) || "View answers"}
        </button>)}
      </details>}
    </section>
    <button className="activity reflection" onClick={() => logs.length > 1 ? navigate("History") : open("daily", logs[0])}>
      <NotebookPen size={19}/>{logs.length > 1 ? "Review daily logs" : logs.length ? "Edit " + title(logs[0]).toLowerCase() : "Daily reflection"}
      <small aria-hidden="true">Whole day</small>
    </button>
    {write.error && <p role="alert">{write.error}</p>}
    {write.status && <p role="status">{write.status}</p>}
    {!!ongoing.length && <section><h2>Ongoing symptoms</h2>
      {ongoing.map(e => <article className="card" key={e.id}>
        <div className="between"><strong>{e.symptomName}</strong><small>{e.startedAt ? (e.approxStart ? "Around " : "Since ") : "Recorded "}{entryDay(e)}</small></div>
        <div className="chips">
          <button onClick={() => open(e.type,e)}>Update severity or add observation</button>
          <button onClick={() => open(e.type, e, null, null, true)}>Edit details</button>
          <button disabled={write.busy} onClick={() => write.run(() => resolveSymptom(e), "Marked resolved.")}>Mark resolved</button>
        </div>
      </article>)}
    </section>}
    <section>
      <div className="between"><h2>Quick symptom log</h2>
        <button className="link" onClick={() => navigate("More")}>Customise</button></div>
      <div className="tiles">{ordered.map(name => {
        const Icon = icons[symptoms.indexOf(name)] ?? Star;
        return <button key={name} onClick={() => open("symptom-event", null, name)}>
          <Icon size={25}/>{name}{favourites.includes(name) && <Star size={13} className="star" fill="currentColor" aria-label="Favourite"/>}
        </button>;
      })}</div>
      <button className="treatment" onClick={() => open("treatment")}><Pill/>Log treatment<ChevronRight/></button>
    </section>
    {!!drafts.length && <section id="drafts"><h2>Unfinished entries</h2>
      {drafts.map(d => <article className="draft" key={d.id}>
        <strong>{title(d)} · {d.date} {d.time}</strong>
        <div className="row"><button onClick={() => open(d.type, d.original, null, d)}>Resume</button>
          <button className="link danger" onClick={() => discard(d.id)}>Discard</button></div>
      </article>)}
    </section>}
    <section>
      <div className="between"><h2>Today’s activity</h2><button className="link" onClick={() => navigate("History")}>View all <ChevronRight size={16}/></button></div>
      {!today.length && <p className="empty"><Clock3 size={20}/>No entries yet today</p>}
      {today.slice(0,5).map(e => <button className="activity" key={e.type + e.id} onClick={() => open(e.type,e)}>
        <NotebookPen size={19}/>Edit {title(e)} {e.ongoing && "· Ongoing"}
        <small>{e.startedAt || e.observedAt ? clock(e) : e.type === "daily" ? "Whole day" : ""}</small>
      </button>)}
    </section>
    <BackupReminder {...{ now, preferences, entries, drafts, navigate }}/>
  </>;
}
