import { formatMinutes, localTime, answered, duration, localDate, symptomKey } from "./records";
import { additions, dailyQuestions, observationLabels } from "./dailyQuestions";
import { libraryFor, numeric, semanticKey } from "./library";
import { entryDay } from "./traceDb";

export const contexts = { current:"Current check-in", daily:"Whole day", event:"Initial episode", update:"Episode update" };
const standard = new Map(libraryFor({favourites:[]},[...dailyQuestions,...additions]).measurements.map(q => [q.id,q]));
const dayMs = 86400000;
export const dayCount = (from,to) => (Date.parse(to)-Date.parse(from))/dayMs + 1;
export const shift = (day,offset) => new Date(Date.parse(day)+offset*dayMs).toISOString().slice(0,10);
export const inRange = (day,from,to) => day >= from && day <= to;
export const eventKey = e => e.symptomId ?? symptomKey(e.symptomName);
// Date-only values sit at the centre of a calendar column. Never spread
// sparse observations evenly by array index.
export function position(point,from,to) {
  const {time,offset} = point;
  const local = time == null ? null : time-(offset ?? new Date(time).getTimezoneOffset())*60000;
  const fraction = local == null ? .5 : ((local%dayMs+dayMs)%dayMs)/dayMs;
  return (dayCount(from,point.day)-1+fraction)/dayCount(from,to);
}

const chronological = (a,b) => a.day.localeCompare(b.day) || (a.time ?? -Infinity) - (b.time ?? -Infinity);
export const rounded = n => Number(n.toFixed(2));
export function display(g,n) {
  if (n == null) return "No readings";
  if (g.q.type === "duration") return formatMinutes(n);
  return ["scale","rating"].includes(g.q.type) ? n.toFixed(1)+"/10" : rounded(n)+(g.q.unit ? " "+g.q.unit : "");
}
export const pointTime = p => p.time == null ? "" : p.offset == null ? localTime(new Date(p.time)) :
  new Date(p.time-p.offset*60000).toISOString().slice(11,16);
export const measureTitle = g => g.name && g.name !== g.q.label ? g.name+" · "+g.q.label : g.q.label;
export const description = g => [contexts[g.context],measureTitle(g),g.q.unit,g.version].filter(Boolean).join(" · ");
const byDay = points => new Set(points.map(p => p.day)).size;

export function statistics(values) {
  const sorted = values.filter(Number.isFinite).sort((a,b) => a-b);
  const n = sorted.length;
  if (!n) return {n,mean:null,median:null,min:null,max:null};
  const mid = Math.floor(n/2);
  return {n,mean:sorted.reduce((sum,x) => sum+x,0)/n, min:sorted[0],max:sorted[n-1],
    median:n%2 ? sorted[mid] : (sorted[mid-1]+sorted[mid])/2};
}

export function distribution(values) {
  const totals = new Map();
  for (const value of values) if (answered(value)) totals.set(value,(totals.get(value) ?? 0)+1);
  return [...totals].sort((a,b) => b[1]-a[1]);
}

export function weighted(points) {
  const days = new Map();
  const samples = [];
  for (const p of points) {
    if (!Number.isFinite(p.number)) continue;
    samples.push(p.number);
    const d = days.get(p.day) ?? {day:p.day,sum:0,n:0};
    d.n++;
    d.sum += p.number;
    days.set(p.day,d);
  }
  const daily = Array.from(days.values(),d => ({day:d.day,n:d.n,number:d.sum/d.n}));
  return {observations:statistics(samples),daily,days:statistics(daily.map(d => d.number))};
}

export function compatibility(q,context) {
  return JSON.stringify([context,q.id,semanticKey(q)]);
}

function category(q,value) {
  if (q.type === "body" && Array.isArray(value)) return [value.filter(Boolean).join(" · ")];
  return Array.isArray(value) ? value : [String(value)];
}

export function summarize(group,from,to) {
  const points = group.points.filter(p => inRange(p.day,from,to));
  const metrics = weighted(points);
  const categorical = !group.numeric && group.q.type !== "text";
  const exceptions = points.filter(p => group.numeric && p.number == null);
  return {...group,points,...metrics,coverage:byDay(points),count:points.length,
    excluded:distribution(exceptions.map(p => String(p.value))),
    categories:categorical ? distribution(points.flatMap(p => category(group.q,p.value))) : []};
}

export function timeGroups(points) {
  const groups = new Map();
  for (const p of points) {
    const label = p.label || "Unlabelled";
    if (!groups.has(label)) groups.set(label,[]);
    groups.get(label).push(p);
  }
  return [...observationLabels,"Unlabelled"].filter(l => groups.has(l)).map(label => {
    const rows = groups.get(label);
    return {label,count:rows.length,...weighted(rows)};
  });
}

function endDay(e) {
  if (e.endedAt) return e.endDay ?? localDate(new Date(e.endedAt));
  const d = duration(e);
  if (d.kind === "known" && e.startedAt && !e.approxStart) return e.endDay ?? localDate(new Date(Date.parse(e.startedAt)+d.minutes*60000));
}

// Index each answer once. Never expand episodes into synthetic daily scores.
export function prepare(entries) {
  const groups = new Map(), dates = new Map(), rows = [], episodes = [], treatments = [], notes = [];
  const cache = new WeakMap();
  const add = (q,value,context,row) => {
    if (!answered(value)) return;
    let keys = cache.get(q);
    if (!keys) cache.set(q,keys = {});
    const key = keys[context] ??= compatibility(q,context);
    const isNumeric = numeric.includes(q.type) || q.type === "scale";
    const group = groups.get(key) ?? {key,q,context,numeric:isNumeric,points:[],
      owner:q.symptomId ?? "question:"+q.id, name:q.symptomName ?? q.symptomId ?? q.label};
    const number = isNumeric && !Array.isArray(value) && Number.isFinite(Number(value)) ? Number(value) : null;
    group.points.push({day:row.day, time:row.time, offset:row.offset, label:row.label, value, number, id:row.id});
    groups.set(key,group);
  };
  const answers = (record,context,row) => {
    for (const [id,value] of Object.entries(record.answers ?? {})) {
      const saved = record.snapshots?.[id];
      const base = standard.get(id);
      const q = saved?.symptomId ? saved : {...(saved ?? (base ? {...base,label:base.symptomName ?? base.symptomId ?? "Earlier question"} : {id,type:"text",label:"Earlier response"})),
        symptomId:base?.symptomId,symptomName:base?.symptomName};
      add(q,value,context,row);
    }
  };
  for (const e of entries) if (e.type === "daily") dates.set(e.date,(dates.get(e.date) ?? 0)+1);
  for (const e of entries) {
    const day = entryDay(e);
    const at = e.observedAt ?? e.startedAt;
    const row = {day,id:e.id,offset:e.offsetMinutes,time:at ? Date.parse(at) : null,label:e.label,type:e.type};
    if (e.type === "daily" && (e.legacy || dates.get(day) > 1)) {
      rows.push({...row,excluded:true});
      continue;
    }
    rows.push(row);
    if (e.type === "treatment") {
      treatments.push({...row,record:e});
      if (e.comments) notes.push({id:JSON.stringify(["treatment",e.id]),day,name:e.name,text:e.comments,treatment:e.id});
      continue;
    }
    if (e.type !== "symptom-event") {
      answers(e,e.type,row);
      continue;
    }
    const owner = eventKey(e);
    const severity = {id:"episode-severity",symptomId:owner,symptomName:e.symptomName,
      type:"scale",label:"Severity",guide:e.severityGuide,scope:"event"};
    const updates = (e.updates ?? []).map((u,i) => ({day:u.localDay ?? localDate(new Date(u.observedAt)),
      time:Date.parse(u.observedAt),offset:u.offsetMinutes,id:e.id+"-"+i,type:"update",record:u}));
    episodes.push({owner,day,end:endDay(e),record:e,updates,duration:duration(e)});
    add(severity,e.severity,"event",row);
    answers(e,"event",row);
    if (e.comments) notes.push({id:JSON.stringify(["episode",e.id]),day,owner,name:e.symptomName,text:e.comments});
    for (const u of updates) {
      rows.push(u);
      add(severity,u.record.severity,"update",u);
      answers(u.record,"update",u);
      if (u.record.note) notes.push({id:JSON.stringify(["update",u.id]),owner,name:e.symptomName,day:u.day,text:u.record.note,update:true});
    }
  }
  const versions = new Map();
  for (const group of groups.values()) {
    group.points.sort(chronological);
    const family = JSON.stringify([group.owner,group.context,group.q.label]);
    if (!versions.has(family)) versions.set(family,[]);
    versions.get(family).push(group);
    if (group.q.type === "text") group.points.forEach(p => notes.push({id:JSON.stringify(["note",group.key,p.id]),owner:group.owner,name:group.q.label,text:p.value,day:p.day,context:group.context}));
  }
  for (const family of versions.values()) {
    family.sort((a,b) => chronological(a.points[0],b.points[0]) || a.key.localeCompare(b.key));
    family.forEach((g,i) => {
      g.version = family.length > 1 ? "Version "+(i+1)+" · first recorded "+g.points[0].day : "";
    });
  }
  const sorted = rows.sort(chronological);
  return {rows:sorted,first:sorted[0]?.day,groups:[...groups.values()],episodes:episodes.sort(chronological),
    treatments:treatments.sort(chronological),notes};
}

export function episodeStats(episodes,from,to,owner="") {
  const all = episodes.filter(e => (!owner || e.owner === owner) && e.day <= to &&
    (e.day >= from || e.record.ongoing || e.end >= from));
  const starts = all.filter(e => e.day >= from && e.record.startedAt);
  const earlier = all.filter(e => e.day < from);
  const ongoing = all.filter(e => e.record.ongoing);
  const completed = all.filter(e => !e.record.ongoing && (e.record.endedAt || e.duration.minutes != null));
  const exact = all.filter(e => e.duration.kind === "known").map(e => e.duration.minutes);
  const estimates = all.filter(e => e.duration.kind === "approximate").length;
  const unknown = all.filter(e => e.duration.kind === "unknown").length;
  const bins = distribution(exact.map(m => m < 15 ? "Under 15 min" : m < 60 ? "15 to <60 min" :
    m < 240 ? "1 to <4 h" : m < 1440 ? "4 to <24 h" : "24 h or more"));
  const locations = distribution(all.flatMap(({record:e}) => [...new Set([
    ...Object.entries(e.sites ?? {}).map(([place,side]) => place + (side && side !== "Not applicable" ? " · "+side : "")),
    e.location?.trim()].filter(Boolean))]));
  return {all,starts,earlier,ongoing,completed,exact:statistics(exact),bins,estimates,unknown,locations,
    frequency:distribution(starts.map(e => e.record.symptomName))};
}

export function rangeSummary(index,from,to) {
  const rows = index.rows.filter(r => inRange(r.day,from,to));
  const eligible = rows.filter(r => !r.excluded);
  return {from,to,days:dayCount(from,to),recorded:byDay(eligible),excluded:rows.length-eligible.length,
    current:eligible.filter(r => r.type === "current").length, daily:eligible.filter(r => r.type === "daily").length,
    groups:index.groups.map(g => summarize(g,from,to)),episodes:episodeStats(index.episodes,from,to),
    treatments:index.treatments.filter(t => inRange(t.day,from,to)),notes:index.notes.filter(n => inRange(n.day,from,to))};
}

export function comparison(group,from,to,marker=false) {
  const length = dayCount(from,to);
  const end = shift(from,marker ? -2 : -1);
  const start = shift(end,1-length);
  return [{from:start,to:end},{from,to}].map(range => ({...range,...summarize(group,range.from,range.to)}));
}

export function around(group,day,length) {
  return comparison(group,shift(day,1),shift(day,length),true);
}

export function timeline(treatments,group) {
  return [...treatments,...(group?.points ?? [])].sort(chronological);
}

export function reportData(summary,selection) {
  const {owners,keys,contexts:included,notes,treatments,episodes,ongoing} = selection;
  const chosen = summary.groups.filter(g => g.count && owners.includes(g.owner) && keys.includes(g.key) && (selection.scores || !g.numeric) &&
    included.includes(g.context) && g.q.type !== "text");
  const selectedEpisodes = summary.episodes.all.filter(e => owners.includes(e.owner) && (ongoing || !e.record.ongoing))
    .map(({owner,day,end,duration,record:r}) => ({owner,day,end,duration,record:{
      id:r.id,symptomName:r.symptomName,startedAt:r.startedAt,endedAt:r.endedAt,ongoing:r.ongoing,
      ...(selection.locations && {location:r.location,sites:r.sites}),
    }}));
  const coverage = byDay(chosen.flatMap(g => g.points));
  const observations = chosen.reduce((n,g) => n+g.count,0);
  return {groups:chosen, coverage, observations, episodes:episodes ? episodeStats(selectedEpisodes,summary.from,summary.to) : null,
    ongoing:ongoing ? selectedEpisodes.filter(e => e.record.ongoing) : [],
    treatments:summary.treatments.filter(t => treatments.includes(t.id))
      .map(({id,day,record:r}) => ({id,day,record:{name:r.name,action:r.action,dose:r.dose}})),
    notes:summary.notes.filter(n => notes.includes(n.id) && (n.treatment ? treatments.includes(n.treatment) :
      owners.includes(n.owner) && (n.context ? included.includes(n.context) : episodes)))};
}
