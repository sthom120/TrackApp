import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { liveQuery } from "dexie";
import { Activity, ChevronLeft } from "lucide-react";
import Updates from "./components/Updates";
import "./App.css";
import { eventConfig } from "./data/library";
import { db, updateDraft, readRecords, seedDailyQuestionsIfNeeded } from "./data/traceDb";
import { localDate, localTime, newId } from "./data/records";
import BottomNav from "./components/BottomNav";
import TodayPage from "./pages/TodayPage";
import TimelinePage from "./pages/TimelinePage";
const InsightsPage = lazy(() => import("./pages/InsightsPage"));
import MorePage from "./pages/MorePage";
import DailyLogForm from "./components/DailyLogForm";
import QuickSymptomLogForm from "./components/QuickSymptomLogForm";

const pages = { Today: TodayPage, History: TimelinePage, Insights: InsightsPage, More: MorePage };

export default function App() {
  const main = useRef(null);
  const guard = useRef(null);
  const pending = useRef(0);
  const [savingDraft, setSavingDraft] = useState(false);
  useEffect(() => {
    function guard(event) {
      if (pending.current) {
        event.preventDefault();
        event.returnValue = true;
      }
    }
    window.addEventListener("beforeunload", guard);
    return () => window.removeEventListener("beforeunload", guard);
  }, []);
  const [page, setPage] = useState("Today");
  const [data, setData] = useState(null);
  const [drafts, setDrafts] = useState([]);
  const [editor, setEditor] = useState(null);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const subscriptions = [];
    let active = true;
    const paused = "Storage upgrade paused. Finish work in other Trace tabs, close them and reopen Trace.";
    const blocked = () => setError(paused);
    db.on("blocked",blocked);
    const fail = () => setError("Cannot read local records. Check browser storage.");
    seedDailyQuestionsIfNeeded().then(() => {
      if (!active) return;
      setError(message => message === paused ? "" : message);
      subscriptions.push(liveQuery(readRecords).subscribe({ next: setData, error: fail }),
        liveQuery(() => db.drafts.toArray()).subscribe({ next: setDrafts, error: fail }));
    }).catch(fail);
    let timer;
    function tick() {
      clearTimeout(timer);
      setNow(new Date());
      timer = setTimeout(tick, 60000 - Date.now() % 60000);
    }
    timer = setTimeout(tick, 60000 - Date.now() % 60000);
    window.addEventListener("focus", tick);
    document.addEventListener("visibilitychange", tick);
    return () => {
      db.on("blocked").unsubscribe(blocked);
      active = false;
      subscriptions.forEach(sub => sub.unsubscribe());
      clearTimeout(timer);
      window.removeEventListener("focus", tick);
      document.removeEventListener("visibilitychange", tick);
    };
  }, []);

  function navigate(next) {
    setEditor(null);
    setPage(next);
    setNotice("");
    setNow(new Date());
    main.current?.focus({preventScroll:true});
    document.documentElement.scrollTop = 0;
  }

  function open(type, original, symptomName, draft, details = false) {
    if (type === "marker") {
      type = "treatment";
      draft = { id:newId(),type,action:"Marker" };
    }
    const existing = draft ?? drafts.find(d => d.type === type && (original
      ? d.original?.id === original.id
      : type === "daily" && !d.original && d.date === localDate()));
    const item = data.library.find(s => s.name === symptomName);
    const session = existing ?? { id: newId(), type, original, symptomName, details,
      ...(item ? eventConfig(item,data.questions) : {}) };
    guard.current = {id:session.id,expected:drafts.find(d => d.id === session.id)};
    if (!existing && symptomName) {
      const start = new Date();
      updateDraft(guard.current,{ ...session, date: localDate(start), time: localTime(start) })
        .catch(() => setError("Could not store the new draft. Keep this form open."));
    }
    setEditor(session);
    setNow(new Date());
    setNotice("");
    main.current?.focus({preventScroll:true});
    document.documentElement.scrollTop = 0;
  }

  async function discard(id) {
    if (!window.confirm("Discard this unfinished entry?")) return;
    try {
      await updateDraft({id,expected:drafts.find(d => d.id === id)});
      setEditor(current => current?.id === id ? null : current);
    } catch { setError("Could not discard draft."); }
  }

  function persist(values) {
    pending.current++;
    setSavingDraft(true);
    updateDraft(guard.current,{ ...values, type: editor.type, id: editor.id })
      .catch(err => setError(err.name === "Error" ? err.message : "Draft could not be stored. Keep this form open and retry saving."))
      .finally(() => {
        if (!--pending.current) setSavingDraft(false);
      });
  }

  function prefer(values) {
    db.transaction("rw",db.preferences,async () => {
      const latest = await db.preferences.get("settings") ?? data.preferences;
      await db.preferences.put({ ...latest, ...values });
    }).catch(() =>
      setError("Could not save preferences."));
  }

  const Page = pages[page];
  const Editor = ["daily", "current"].includes(editor?.type) ? DailyLogForm : QuickSymptomLogForm;
  return <div className="app-shell">
    <header><span className="brand"><Activity size={25} strokeWidth={2.6}/>Trace</span>
      {editor && <small aria-live="polite">{savingDraft ? "Saving draft…" : drafts.some(d => d.id === editor.id) && !error ? "Draft saved" : ""}</small>}
      {editor && <button className="link" aria-label={"Back to " + page} onClick={() => navigate(page)}><ChevronLeft/>{page}</button>}
    </header>
    <main ref={main} tabIndex={-1}>
      {import.meta.env.PROD && <Updates visible={!editor && page === "Today"}/>}
      {error && <p role="alert">{error}</p>}
      {notice && <p role="status">{notice}</p>}
      {!data && !error && <p>Loading local records…</p>}
      {data && <div hidden={!!editor}>
        <Suspense fallback={<p>Loading…</p>}><Page {...data} now={now} open={open} drafts={drafts.filter(d => d.type !== "appointment")} appointment={drafts.find(d => d.type === "appointment")} discard={discard}
          navigate={navigate} prefer={prefer} /></Suspense>
      </div>}
      {editor && <Editor key={editor.id} {...data} now={now} session={editor}
        draftGuard={guard} editing={editor.original} persist={persist} prefer={prefer}
        onDone={saved => {
          setData(current => ({ ...current, entries: current.entries.map(e =>
            e.id === saved.id && e.type === saved.type ? saved : e) }));
          setEditor(current => current?.id === editor.id ? null : current);
          setNotice("Changes saved.");
          main.current?.focus({preventScroll:true});
          document.documentElement.scrollTop = 0;
        }} />}
    </main>
    <BottomNav activePage={page} onPageChange={navigate} />
  </div>;
}
