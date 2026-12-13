import { Zap, BatteryLow, PersonStanding, Hand, Utensils, Orbit, Brain, Plus,
  Pill, ChevronRight, ArrowRight, ClipboardCheck, Clock3, Star, NotebookPen } from "lucide-react";
import { answered, localDate, visibleQuestions } from "../data/records";
import { entryDay } from "../data/traceDb";
import { BackupReminder } from "../components/DataPrivacy";
import { symptoms, title, formatDay } from "../data/options";

const icons = [Zap, BatteryLow, PersonStanding, Hand, Utensils, Orbit, Brain, Plus];

export default function TodayPage({ questions, entries, preferences, now, open, drafts, discard, navigate }) {
  const day = localDate(now);
  const today = entries.filter(e => entryDay(e) === day);
  const logs = today.filter(e => e.type === "daily");
  const essential = visibleQuestions(questions, true);
  const count = essential.filter(q => answered(logs[0]?.answers?.[q.id])).length;
  const { favourites } = preferences;
  const ordered = [...new Set([...favourites, ...symptoms])];
  return <>
    <div className="between"><h1>Today</h1>
      {!!drafts.length && <a href="#drafts" className="draft-link">Drafts ({drafts.length})</a>}</div>
    <p className="date">{formatDay(day)}</p>
    <section className="checkin">
      <div className="row"><span className="badge"><ClipboardCheck/></span>
        <div><h2>Daily check-in</h2>
          <p>{logs.length > 1 ? "Multiple entries · Review in History" :
            !logs.length ? "Not started" : logs[0].legacy ? "Older entry · Review answers" :
              !essential.length ? "Saved" : count === essential.length ? "Essentials complete" : "Partially complete"}</p>
        </div>
        {!!essential.length && logs.length < 2 && !logs[0]?.legacy && <span className="count">{count} / {essential.length}</span>}
      </div>
      <button onClick={() => logs.length > 1 ? navigate("History") : open("daily", logs[0])}>
        {logs.length > 1 ? "Review entries" : logs.length ? "Edit check-in" : "Start check-in"}<ArrowRight size={19}/>
      </button>
    </section>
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
        <NotebookPen size={19}/>{title(e)} {e.ongoing && "· Ongoing"}
        <small>{new Date(e.startedAt ?? e.updatedAt ?? e.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</small>
      </button>)}
    </section>
    <BackupReminder {...{ now, preferences, entries, drafts, navigate }}/>
  </>;
}
