import { scaleGuides } from "./ScaleGuides";

const pad = value => String(value).padStart(2, "0");

// getRandomValues also works in mobile browsers previewing a local HTTP build.
export function newId() {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)),
    byte => byte.toString(16).padStart(2, "0")).join("");
}

export function localDate(now = new Date()) {
  return [now.getFullYear(), pad(now.getMonth() + 1), pad(now.getDate())].join("-");
}

export function localTime(now = new Date()) {
  return pad(now.getHours()) + ":" + pad(now.getMinutes());
}

export function eventInstant(date, time) {
  const value = new Date(date + "T" + time);
  if (localDate(value) !== date || localTime(value) !== time) {
    throw new RangeError("Invalid local time");
  }
  return value.toISOString();
}

export function snapshot(question) {
  return { ...question, guide: question.guide ?? scaleGuides[question.scaleId] };
}

export function answered(value) {
  return value != null && String(value).trim() !== "";
}

export function visibleQuestions(questions, brief) {
  return questions.filter(q => q.isActive && (!brief || q.importance === "essential"));
}

// Only explicit edits can replace or clear saved answers. Never regenerate
// metadata for an untouched answer from today's question settings.
export function dailyChanges(record, visible, changes) {
  const answers = { ...record?.answers };
  const snapshots = { ...record?.snapshots };
  for (const q of visible) {
    if (!Object.hasOwn(changes, q.id)) continue;
    const value = changes[q.id];
    if (answered(value)) {
      answers[q.id] = value;
      snapshots[q.id] = snapshot(q);
    } else {
      delete answers[q.id];
      delete snapshots[q.id];
    }
  }
  return { answers, snapshots };
}

export function duration(event) {
  if (event.ongoing) return { kind: "ongoing" };
  const minutes = event.startedAt && event.endedAt
    ? (Date.parse(event.endedAt) - Date.parse(event.startedAt)) / 60000 : event.minutes;
  if (minutes == null) return { kind: "unknown" };
  return { minutes, kind: (event.endedAt ? event.approxStart : event.approxDuration) ? "approximate" : "known" };
}

export function symptomKey(name) {
  return name.trim().toLowerCase();
}

export function symptomGuide(key) {
  return Object.hasOwn(scaleGuides, key) ? scaleGuides[key] : undefined;
}
