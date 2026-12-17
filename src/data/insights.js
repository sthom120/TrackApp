// Compatibility projection for the Phase 1/2 callers. All aggregation, including
// for these old field names, uses the same version-separated index as the UI.
import { answered } from "./records";
import { numeric } from "./library";
import { compatibility, statistics, prepare, rangeSummary, shift, distribution } from "./analytics";

export const windowStart = (end,length) => shift(end,1-length);

export function personalSummaries(rows) {
  const groups = new Map();
  for (const r of rows) for (const [id,v] of Object.entries(r.answers ?? {})) {
    const q = r.snapshots?.[id];
    if (!q || !answered(v) || q.type === "text") continue;
    const key = compatibility(q,r.type);
    const g = groups.get(key) ?? {count:0,values:[]};
    g.count++;
    if (q.type === "scale" || numeric.includes(q.type)) g.values.push(Number(v));
    groups.set(key,g);
  }
  return Array.from(groups.values(),g => {
    const {n,mean} = statistics(g.values);
    return {count:g.count,n,average:mean};
  });
}

export function insights(entries,from,to) {
  const index = prepare(entries);
  const summary = rangeSummary(index,from,to);
  const group = key => summary.groups.find(g => g.q.id === key && g.count);
  function series(key) {
    const g = group(key);
    return {average:g?.observations.mean ?? null,points:(g?.points ?? [])
      .filter(p => p.number != null).map(p => ({day:p.day,value:p.number}))};
  }
  const essential = ["pain-severity","energy-level","morning-stiffness","daily-impact"];
  const days = essential.map(key => new Set(group(key)?.points.map(p => p.day)));
  const symptoms = summary.episodes.all.filter(e => e.day >= from).map(e => e.record);
  return {summary,from,to,days:summary.days,excluded:summary.excluded,
    complete:[...days[0]].filter(day => days.every(set => set.has(day))).length,
    pain:series("pain-severity"),fatigue:series("energy-level"),dayStiffness:series("day-stiffness"),
    nowPain:series("now-pain"),nowFatigue:series("now-fatigue"),nowStiffness:series("now-stiffness"),
    stiffness:group("morning-stiffness")?.categories ?? [], symptoms,
    locations:distribution(symptoms.flatMap(e => Object.keys(e.sites ?? {}))),
    overlaps:summary.episodes.earlier.map(e => e.record),ongoing:summary.episodes.ongoing.map(e => e.record),
  };
}
