import { numeric, semanticKey, types, scopes } from "./library";
import { duration, localDate, answered } from "./records";
import { entryDay } from "./traceDb";

export function windowStart(end, length) {
  const date = new Date(end + "T12:00");
  date.setDate(date.getDate() - length + 1);
  return localDate(date);
}

export function counts(values) {
  const totals = new Map();
  for (const v of values) {
    if (answered(v)) totals.set(v, (totals.get(v) ?? 0) + 1);
  }
  return [...totals].sort((a,b) => b[1] - a[1]);
}

function series(logs, key) {
  const points = logs.flatMap(r => {
    const value = r.answers[key];
    return Number.isInteger(value) && value >= 0 && value <= 10 ? [{ day: entryDay(r), value }] : [];
  }).sort((a,b) => a.day.localeCompare(b.day));
  const average = points.length ? points.reduce((sum, p) => sum + p.value, 0) / points.length : null;
  return { points, average };
}

// A renamed unit or different scale can never share a mean even in older files
// which reused the same question id. Categorical answers only get a count.
export function personalSummaries(rows) {
  const groups = new Map();
  const standard = ["now-pain","now-fatigue","now-stiffness","day-stiffness","pain-severity","energy-level","daily-impact","morning-stiffness"];
  for (const r of rows) for (const [id,value] of Object.entries(r.answers ?? {})) {
    const q = r.snapshots?.[id];
    if (!q || standard.includes(id) || !answered(value) || q.type === "text") continue;
    const key = JSON.stringify([r.type,id,semanticKey(q)]);
    const group = groups.get(key) ?? {key,label:q.label,scope:r.type === "update" ? "Episode update" : scopes[q.scope ?? "daily"],type:types[q.type],
      unit:q.unit, count:0, numbers:[]};
    group.count++;
    if ((numeric.includes(q.type) || q.type === "scale") && Number.isFinite(Number(value))) group.numbers.push(Number(value));
    groups.set(key,group);
  }
  return [...groups.values()].map(({numbers,...g}) => ({
    ...g, n:numbers.length, average:numbers.length ? numbers.reduce((a,b) => a+b,0)/numbers.length : null,
  }));
}

export function insights(entries, from, to) {
  const rows = entries.filter(r => entryDay(r) >= from && entryDay(r) <= to);
  const all = rows.filter(r => r.type === "daily");
  const dates = new Map(counts(all.map(r => r.date)));
  const logs = all.filter(r => !r.legacy && dates.get(r.date) === 1);
  const symptoms = rows.filter(r => r.type === "symptom-event");
  const current = rows.filter(r => r.type === "current");
  const overlaps = entries.filter(e => {
    if (e.type !== "symptom-event" || entryDay(e) >= from) return false;
    if (e.ongoing) return true;
    const end = e.endedAt ?? (e.startedAt && duration(e).minutes != null
      ? Date.parse(e.startedAt) + duration(e).minutes * 60000 : null);
    return end != null && localDate(new Date(end)) >= from;
  });
  const updates = [...symptoms,...overlaps].flatMap(e => (e.updates ?? []).filter(u => {
    const day = localDate(new Date(u.observedAt));
    return day >= from && day <= to;
  }).map(u => ({...u,type:"update"})));
  const essential = ["pain-severity", "energy-level", "morning-stiffness", "daily-impact"];
  return {
    from, to, days: (Date.parse(to) - Date.parse(from)) / 86400000 + 1,
    personal:personalSummaries([...current,...logs,...symptoms,...updates]),
    logs, excluded: all.length - logs.length,
    complete: logs.filter(r => essential.every(k => answered(r.answers[k]))).length,
    pain: series(logs, "pain-severity"), fatigue: series(logs, "energy-level"),
    stiffness: counts(logs.map(r => r.answers["morning-stiffness"])),
    impact: counts(logs.map(r => r.answers["daily-impact"])),
    symptoms, names: counts(symptoms.map(e => e.symptomName)),
    locations: counts(symptoms.flatMap(e =>
      [...new Set([...Object.keys(e.sites ?? {}), e.location?.trim()].filter(Boolean))])),
    current, nowPain: series(current, "now-pain"), nowFatigue: series(current, "now-fatigue"),
    nowStiffness: series(current, "now-stiffness"), dayStiffness: series(logs, "day-stiffness"),
    overlaps, ongoing: [...symptoms, ...overlaps].filter(e => e.ongoing),
    treatments: rows.filter(e => e.type === "treatment"),
  };
}

export function scoreText({ points, average }) {
  return (average == null ? "No scores" : average.toFixed(1) + "/10") + " · n = " + points.length;
}

export function distribution(items, limit) {
  return items.slice(0,limit).map(([label,n]) => label + " (" + n + ")").join(", ") || "No observations";
}

export function exclusions(stats) {
  return stats.excluded + " older or duplicate-date check-ins excluded because dates or scores may be uncertain. Missing answers are omitted.";
}
