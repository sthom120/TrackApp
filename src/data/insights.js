import { localDate, answered } from "./records";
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
    return Number.isInteger(value) && value >= 0 && value <= 10 ? [{ day: r.date, value }] : [];
  }).sort((a,b) => a.day.localeCompare(b.day));
  const average = points.length ? points.reduce((sum, p) => sum + p.value, 0) / points.length : null;
  return { points, average };
}

export function insights(entries, from, to) {
  const rows = entries.filter(r => entryDay(r) >= from && entryDay(r) <= to);
  const all = rows.filter(r => r.type === "daily");
  const dates = new Map(counts(all.map(r => r.date)));
  const logs = all.filter(r => !r.legacy && dates.get(r.date) === 1);
  const symptoms = rows.filter(r => r.type === "symptom-event");
  const essential = ["pain-severity", "energy-level", "morning-stiffness", "daily-impact"];
  return {
    from, to, days: (Date.parse(to) - Date.parse(from)) / 86400000 + 1,
    logs, excluded: all.length - logs.length,
    complete: logs.filter(r => essential.every(k => answered(r.answers[k]))).length,
    pain: series(logs, "pain-severity"), fatigue: series(logs, "energy-level"),
    stiffness: counts(logs.map(r => r.answers["morning-stiffness"])),
    impact: counts(logs.map(r => r.answers["daily-impact"])),
    symptoms, names: counts(symptoms.map(e => e.symptomName)),
    locations: counts(symptoms.flatMap(e =>
      [...new Set([...Object.keys(e.sites ?? {}), e.location?.trim()].filter(Boolean))])),
    ongoing: symptoms.filter(e => e.ongoing),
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
