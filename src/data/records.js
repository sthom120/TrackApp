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

export function recordedClock(e) {
  const at = new Date(e.observedAt ?? e.startedAt);
  return e.offsetMinutes == null ? localTime(at) : new Date(at.getTime()-e.offsetMinutes*60000).toISOString().slice(11,16);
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
      answers[q.id] = q.type === "duration" ? canonicalMinutes(value) : value;
      snapshots[q.id] = snapshot(q);
    } else {
      delete answers[q.id];
      delete snapshots[q.id];
    }
  }
  return { answers, snapshots };
}

export class EpisodeIntegrityError extends Error {}

// An exact elapsed duration constrains observations, but never creates a
// recorded end timestamp. Estimates do not establish a precise boundary.
export function checkEpisodeTimes(event, observations) {
  const start = event.startedAt ? Date.parse(event.startedAt) : null;
  let end = event.endedAt ? Date.parse(event.endedAt) : null;
  if (end == null && start != null && !event.approxStart && !event.approxDuration &&
      !event.ongoing && event.minutes != null) {
    end = new Date(start + event.minutes * 60000).getTime();
    if (!Number.isFinite(end)) throw new EpisodeIntegrityError("Invalid episode duration.");
  }
  for (const observation of observations) {
    const at = Date.parse(observation.observedAt);
    if ((start != null && at < start) || (end != null && at > end)) {
      throw new EpisodeIntegrityError("Check the episode times. They must include its observations and updates.");
    }
  }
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

// While typing, a draft can retain both boxes, including incomplete input.
export function canonicalMinutes(value) {
  if (!String(value).includes(":")) return value;
  const [hours,minutes,extra] = String(value).split(":");
  if (extra != null || (!hours && !minutes)) return "Invalid duration";
  if (!/^\d*$/.test(hours) || !/^(?:\d+(?:\.\d*)?)?$/.test(minutes) || Number(minutes) >= 60) return "Invalid duration";
  return String(Number(hours)*60 + Number(minutes));
}

export function formatMinutes(minutes) {
  if (minutes > 0 && minutes < .05) return "<0.1 min";
  const rounded = Math.round(minutes*10)/10;
  return (rounded >= 60 ? Math.floor(rounded/60)+" h " : "") + Number((rounded%60).toFixed(1))+" min";
}
