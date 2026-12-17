import { z } from "zod";
import { defaults, libraryFor, numeric, profiles, semanticKey, special, types, validateValue } from "./library";
import { EpisodeIntegrityError, checkEpisodeTimes, duration, symptomKey } from "./records";
import { additions, observationLabels, dailyQuestions } from "./dailyQuestions";
import { db, entryDay } from "./traceDb";

const text = z.string();
const id = text.min(1).refine(s => !(s in Object.prototype));
const score = z.number().int().min(0).max(10);
const instant = z.iso.datetime({ offset: true, local: true }).refine(s => Number.isFinite(Date.parse(s)));
const day = z.iso.date();
const list = z.array(text);
const guide = z.object({
  name: text, minLabel: text, maxLabel: text,
  descriptors: z.array(z.object({ value: score, label: text })),
});
const definition = z.object({
  scope: z.enum(["current","daily","event"]).optional(), symptomId: text.min(1).optional(),
  meaningLabel:text.optional(), symptomName:text.optional(), unit:text.optional(), order:z.int().nonnegative().optional(),
  archived:z.boolean().optional(), configured:z.boolean().optional(), replaces:id.optional(),
  id, label: text.min(1), type: z.enum(Object.keys(types)),
  options: list.min(2).optional(), guide: guide.optional(),
  scaleId: z.enum(["pain", "fatigue", "sleep", "stiffness"]).optional(),
}).refine(q => !["choice","multiple"].includes(q.type) || !!q.options)
  .refine(q => q.type !== "quantity" || !!q.unit?.trim())
  .refine(q => q.type !== "duration" || q.unit === "min");
const question = z.intersection(definition, z.object({
  isActive: z.boolean(), importance: z.enum(["essential", "useful", "detailed"]),
}));
const answers = z.record(id, z.union([text, score, list, z.null()]));
const snapshots = z.record(id, definition).refine(map => Object.entries(map).every(([k,q]) => k === q.id));
// Also constrain optional display fields shared by History and Today, even on
// older records with extra metadata that must survive a round trip.
const zone = {localDay:day.optional(),offsetMinutes:z.int().min(-840).max(840).optional()};
const base = {
  ...zone, label:text.optional(),
  id, createdAt: instant.optional(), updatedAt: instant.optional(), revision: z.int().positive().optional(),
  observedAt: instant.optional(), eventId: id.nullish(),
  name: text.optional(), action: text.optional(), dose: text.optional(), symptomName: text.optional(),
  severity: score.nullish(), ongoing: z.boolean().optional(), startedAt: instant.optional(),
};
const daily = z.object({
  ...base, type: z.literal("daily").optional(), date: day, answers,
  reflection: z.boolean().optional(), snapshots: snapshots.optional(), legacy: z.boolean().optional(),
});
const label = z.enum(["", ...observationLabels]);
const observation = z.strictObject({
  ...zone, id, type: z.literal("current"), observedAt: instant, label, answers, snapshots,
  createdAt: instant, updatedAt: instant, revision: z.int().positive(), eventId: id.nullish(),
});
const attributes = {
  severity: score.nullish(), location: text.optional(), context: list.optional(),
  descriptors: list.optional(), ongoing: z.boolean().optional(), comments: text.optional(),
  relief: z.record(text, text).optional(), sites: z.record(text, text).optional(),
};
const eventQuestions = z.array(definition).refine(rows =>
  rows.every(q => q.scope === "event") && new Set(rows.map(q => q.id)).size === rows.length);
const symptom = z.object({
  eventQuestions:eventQuestions.optional(), hideSeverity:z.boolean().optional(),
  answers:answers.optional(), snapshots:snapshots.optional(),
  ...base, ...attributes, type: z.literal("symptom-event").optional(),
  severityGuide: guide.optional(), symptomName: text.min(1), symptomId: text.optional(), endDay:day.optional(), startedAt: instant.nullish(), endedAt: instant.nullish(),
  observedDate: day.nullish(), approxStart: z.boolean().optional(), approxDuration: z.boolean().optional(),
  minutes: z.number().nonnegative().nullish(),
  updates: z.array(z.object({ ...zone, observedAt: instant, severity: score.nullish(), note: text, answers:answers.optional(), snapshots:snapshots.optional() })).optional(),
}).refine(e => !!e.startedAt !== !!e.observedDate && (e.minutes == null || (!e.ongoing && !e.endedAt)));
const action = z.enum(["Taken", "Missed", "Started", "Stopped", "Changed", "Marker"]);
const treatment = z.object({
  ...base, type: z.literal("treatment"), markerDate:day.optional(), startedAt: instant.nullish(), name: text.min(1),
  action, dose: text.optional(), comments: text.optional(),
}).refine(r => r.action === "Marker" ? !!r.markerDate && r.startedAt == null : !!r.startedAt && !r.markerDate);
const editableDay = z.union([day, z.literal("")]);
const editableTime = z.union([z.iso.time(), z.literal("")]);
const eventDraft = {
  changes:answers.optional(), eventQuestions:eventQuestions.optional(), eventGuide:guide.optional(),
  symptomId:text.optional(), hideSeverity:z.boolean().optional(),
  startMode: z.enum(["known","unknown","approximate"]).optional(),
  minutes: z.union([text,z.number()]).optional(), approxDuration: z.boolean().optional(),
  updateScore: score.nullish(), updateNote: text.optional(),
  id, ...attributes, date: editableDay, time: editableTime, endDate: editableDay.optional(),
  endTime: editableTime.optional(), dose: text.optional(), action: action.optional(),
  name: text.optional(), symptomName: text.optional(),
};
const recordStores = { current: "observations", daily: "dailyLogs", "symptom-event": "symptomEvents", treatment: "treatments" };
const draft = z.discriminatedUnion("type", [
  z.strictObject({id:z.literal("appointment-questions"),type:z.literal("appointment"),text}),
  z.object({ type: z.literal("current"), id, date: editableDay, time: editableTime, label, initialAt: instant.optional(),
    ongoingId: text.optional(), changes: answers, definitions: snapshots, original: observation.nullish() }),
  z.object({ type: z.literal("daily"), id, date: editableDay, changes: answers,
    reflection: z.boolean().optional(), definitions: snapshots.optional(), original: daily.nullish(), time: text.optional() }),
  z.object({ ...eventDraft, type: z.literal("symptom-event"), original: symptom.nullish() }),
  z.object({ ...eventDraft, type: z.literal("treatment"), original: treatment.nullish() }),
]);
const libraryItem = z.object({
  id:text.min(1), name:text.trim().min(1), category:text, custom:z.boolean().optional(),
  state:z.enum(["enabled","paused","archived"]), quick:z.boolean(), order:z.int().nonnegative(),
  severity:z.boolean().optional(), guide:guide.optional(),
});
const schemas = {
  dailyLogs: daily, symptomEvents: symptom, treatments: treatment, dailyQuestions: question,
  preferences: z.object({ id: z.literal("settings"), brief: z.boolean(), favourites: list,
    skippedSetup:z.boolean().optional(), currentEnabled:z.boolean().optional(), dailyEnabled:z.boolean().optional(),
    library:z.array(libraryItem).optional(), configRevision:z.int().nonnegative().optional(),
    profiles:z.array(z.enum(Object.keys(profiles))).optional(),
    reminderDays: z.int().min(1).max(365).optional() }),
  observations: observation, drafts: draft,
};
export const stores = Object.keys(schemas);
const backup = z.strictObject({
  format: z.literal("trace"), version: z.literal(4), schemaVersion: z.literal(5),
  exportedAt: instant, counts: z.record(text, z.int().nonnegative()),
  data: z.strictObject(Object.fromEntries(stores.map(k => [k, z.array(schemas[k])]))),
});

function validate(file) {
  if (!backup.safeParse(file).success || !file.data.dailyQuestions.length ||
    stores.some(k => file.counts[k] !== file.data[k].length ||
      new Set(file.data[k].map(row => row.id)).size !== file.data[k].length)) {
    throw new Error("Incomplete, invalid or unsupported Trace backup.");
  }
  for (const r of [...file.data.observations,...file.data.symptomEvents,...file.data.treatments,
    ...file.data.symptomEvents.flatMap(e => e.updates ?? [])]) {
    if (r.offsetMinutes != null) {
      const t = Date.parse(r.observedAt ?? r.startedAt) - r.offsetMinutes*60000;
      if (!Number.isFinite(t) || new Date(t).toISOString().slice(0,10) !== r.localDay) throw new Error("Invalid local date.");
    } else if (r.localDay) throw new Error("Missing time zone offset.");
  }
  const days = new Set();
  for (const log of file.data.dailyLogs) {
    if (log.legacy) continue;
    if (days.has(log.date)) throw new Error("Duplicate check-in date.");
    days.add(log.date);
  }
  const episodes = new Map(file.data.symptomEvents.map(event => [event.id,event]));
  for (const observation of file.data.observations) {
    if (!observation.eventId) continue;
    const event = episodes.get(observation.eventId);
    if (!event) throw new EpisodeIntegrityError("A check-in refers to a missing episode.");
    checkEpisodeTimes(event,[observation]);
  }
  for (const event of file.data.symptomEvents) {
    checkEpisodeTimes(event,event.updates ?? []);
    if (event.action === "Marker") throw new Error("Invalid marker type.");
    if (event.endDay && !event.endedAt && (event.minutes == null || !event.startedAt)) throw new Error("Invalid episode end date.");
    if (event.eventQuestions?.some(q => q.symptomId !== event.symptomId)) {
      throw new Error("Event definitions belong to a different symptom.");
    }
    if (event.endedAt && (event.ongoing || Date.parse(event.endedAt) < Date.parse(event.startedAt))) {
      throw new Error("Invalid event duration.");
    }
  }
  const known = new Map(file.data.dailyQuestions.map(q => [q.id, q]));
  const prefs = file.data.preferences[0] ?? {favourites:[]};
  const overrides = prefs.library ?? [];
  const {library} = libraryFor(prefs,[]);
  if (new Set(overrides.map(s => s.id)).size !== overrides.length ||
      new Set(library.map(s => symptomKey(s.name))).size !== library.length ||
      overrides.some(s => !!s.custom === defaults.some(d => d.id === s.id))) {
    throw new Error("Conflicting symptom definitions.");
  }
  for (const q of known.values()) {
    if (q.symptomId && !library.some(s => s.id === q.symptomId)) throw new Error("Unknown symptom.");
  }
  const standards = [...dailyQuestions, ...additions];
  for (const q of standards) {
    const imported = known.get(q.id);
    if (imported && (imported.type !== q.type || imported.scaleId !== q.scaleId || (imported.scope ?? "daily") !== (q.scope ?? "daily"))) {
      throw new Error("Incompatible standard question.");
    }
  }
  for (const row of file.data.observations) {
    if (!Object.keys(row.answers).every(key => row.snapshots[key]?.scope === "current")) {
      throw new Error("Missing observation definition.");
    }
  }
  const updates = file.data.symptomEvents.flatMap(e => (e.updates ?? []).map(u => ({...u,type:"symptom-event"})));
  for (const row of [...file.data.dailyLogs, ...file.data.observations, ...file.data.symptomEvents, ...updates, ...file.data.drafts]) {
    if (row.id === "appointment-questions" && row.type !== "appointment" && file.data.drafts.includes(row)) {
      throw new Error("Reserved draft identifier.");
    }
    const scope = row.type === "symptom-event" || row.symptomName && !row.type ? "event" : row.type ?? "daily";
    for (const [key, value] of Object.entries(row.answers ?? row.changes ?? {})) {
      const q = row.snapshots?.[key] ?? row.definitions?.[key] ?? row.eventQuestions?.find(q => q.id === key) ?? known.get(key);
      if (value == null || value === "") continue;
      if (scope === "event" && !row.changes && !row.snapshots?.[key]) throw new Error("Missing event definition.");
      if (q && (q.scope ?? "daily") !== scope) throw new Error("Invalid measurement context.");
      if ((q?.configured || known.get(key)?.configured && q?.symptomId && !standards.some(s => s.id === key)) && (!known.has(key) || semanticKey(q) !== semanticKey(known.get(key)))) {
        throw new Error("Conflicting measurement meaning.");
      }
      if (q && !special.includes(value)) {
        if (q.type === "multiple" && (!Array.isArray(value) || value.some(v => !q.options.includes(v)))) {
          throw new Error("Unknown selection.");
        }
        if (q.type === "body" && (!Array.isArray(value) || value.length !== 2)) throw new Error("Invalid location.");
        if ((q.type === "scale") !== (typeof value === "number") ||
          ["multiple","body","context"].includes(q.type) !== Array.isArray(value)) throw new Error("Invalid answer type.");
        if (!row.changes && numeric.includes(q.type)) validateValue(q,value);
      }
      if (row.type === "current" && q?.scope !== "current") throw new Error("Invalid current question.");
      const standard = standards.find(item => item.id === key);
      if (standard && (standard.type !== q?.type || standard.scaleId !== q?.scaleId)) {
        throw new Error("Incompatible answer definition.");
      }
    }
  }
}

export async function createBackup(database = db) {
  return database.transaction("r", database.tables, async () => {
    const file = { format: "trace", version: 4, schemaVersion: database.verno,
      exportedAt: new Date().toISOString(), counts: {}, data: {} };
    for (const k of stores) {
      file.data[k] = await database.table(k).toArray();
      file.counts[k] = file.data[k].length;
    }
    return file;
  });
}

function canonical(value) {
  return JSON.stringify(value, (_, v) => v && typeof v === "object" && !Array.isArray(v)
    ? Object.fromEntries(Object.keys(v).sort().map(k => [k, v[k]])) : v);
}

export function parseBackup(json) {
  const file = JSON.parse(json, (key, value) => {
    if (["__proto__", "constructor", "prototype"].includes(key)) throw new Error("Invalid field.");
    return value;
  });
  if (file?.format === "trace" && file.version > 4) throw new Error("This backup needs a newer version of Trace. Keep the original file.");
  if (file?.version === 1 && file.schemaVersion === 4 && file.data && file.counts &&
      !("observations" in file.data) && !("observations" in file.counts)) {
    file.data.observations = [];
    file.counts.observations = 0;
    file.version = 2;
    file.schemaVersion = 5;
  }
  if (file?.version === 2 && file.schemaVersion === 5) file.version = 3;
  if (file?.version === 3 && file.schemaVersion === 5) file.version = 4;
  validate(file);
  return file;
}

// Revision numbers are local to one journal. Two devices may independently
// change the same record and produce different contents at the same revision.
function draftConflict(row, local, incoming, plan, dates) {
  if (!row.original) return row.type === "daily" && dates.has(row.date);
  const store = recordStores[row.type];
  const key = row.original.id;
  const candidate = local[store].get(key) ?? (plan[store].add.includes(key)
    && incoming[store].find(r => r.id === key));
  return !candidate || canonical({ ...candidate, type: row.type }) !==
    canonical({ ...row.original, type: row.type });
}

// Recalculate the plan under the write lock. A preview cannot authorise a
// different set of replacements if another tab edits records meanwhile.
export async function restore(file, approved = null, database = db) {
  validate(file);
  return database.transaction(approved ? "rw" : "r", database.tables, async () => {
    const plan = {};
    const local = {};
    for (const k of stores) local[k] = new Map((await database.table(k).toArray()).map(r => [r.id, r]));
    const dates = new Set([...local.dailyLogs.values()].map(r => r.date));
    const pristine = stores.every(k => k === "dailyQuestions" || !local[k].size) &&
      dailyQuestions.every(q => canonical(local.dailyQuestions.get(q.id)) === canonical(q)) &&
      local.dailyQuestions.size === dailyQuestions.length;
    // Never merge a different custom library into a non-empty journal by name.
    const incomingPrefs = file.data.preferences[0];
    const existingPrefs = local.preferences.get("settings");
    if (existingPrefs && incomingPrefs?.library &&
        canonical(existingPrefs.library ?? []) !== canonical(incomingPrefs.library)) {
      throw new Error("Tracking libraries differ. Restore into a fresh profile.");
    }
    if (!pristine) for (const incoming of file.data.dailyQuestions) {
      const current = local.dailyQuestions.get(incoming.id);
      if (current && (current.configured || incoming.configured) && semanticKey(current) !== semanticKey(incoming)) {
        throw new Error("Measurement definitions differ. Restore into a fresh profile.");
      }
    }
    for (const k of stores) {
      const group = plan[k] = { add: [], replaceDefaults: [], identical: [], conflicts: [] };
      for (const row of file.data[k]) {
        const current = local[k].get(row.id);
        if (current && canonical(current) === canonical(row)) group.identical.push(row.id);
        else if (k === "observations" && row.eventId && plan.symptomEvents.conflicts.includes(row.eventId)) group.conflicts.push(row.id);
        else if (k === "drafts" && row.type === "current" && plan.observations.conflicts.includes(row.original?.id)) group.conflicts.push(row.id);
        else if (k === "drafts" && draftConflict(row, local, file.data, plan, dates)) group.conflicts.push(row.id);
        else if (current && pristine && k === "dailyQuestions") group.replaceDefaults.push(row.id);
        else if (current || (k === "dailyLogs" && dates.has(row.date))) group.conflicts.push(row.id);
        else group.add.push(row.id);
      }
    }
    if (approved) {
      if (canonical(approved) !== canonical(plan)) throw new Error("Data changed. Preview the file again.");
      const order = ["preferences","dailyQuestions",...stores.filter(k => !["preferences","dailyQuestions"].includes(k))];
      for (const k of order) {
        const rows = new Map(file.data[k].map(r => [r.id, r]));
        await database.table(k).bulkAdd(plan[k].add.map(key => rows.get(key)));
        for (const key of plan[k].replaceDefaults) await database.table(k).put(rows.get(key));
      }
    }
    return plan;
  });
}

export function recordsCsv(entries) {
  const rows = [["Local date", "Type", "Name", "Started", "Severity", "Answers", "Locations",
    "Context", "Relief", "Descriptors", "Ongoing", "Ended", "Status", "Dose", "Notes", "Legacy", "Observed", "Time label", "Duration type", "Minutes", "Approximate start", "Event ID", "Updates"]];
  for (const r of entries) {
    const answers = Object.entries(r.answers ?? {}).map(([k,v]) => {
      const q = r.snapshots?.[k];
      const unit = q?.unit && Number.isFinite(Number(v)) ? " " + q.unit : "";
      return (q?.label ?? k) + " [" + (q?.type ?? "legacy") + ", " + k + "] = " + (v ?? "") + unit;
    }).join(" | ");
    const pairs = obj => Object.entries(obj ?? {}).map(([k,v]) => k + " (" + v + ")").join(", ");
    rows.push([entryDay(r), r.type === "daily" ? (r.reflection ? "reflection" : "earlier daily") : r.action === "Marker" ? "marker" : r.type, r.name ?? r.symptomName, r.startedAt, r.severity, answers,
      [r.location, pairs(r.sites)].filter(Boolean).join(", "), r.context?.join(", "), pairs(r.relief),
      r.descriptors?.join(", "), r.ongoing, r.endedAt, r.action, r.dose, r.comments, r.legacy,
      r.observedAt, r.label, r.type === "symptom-event" ? duration(r).kind : "", duration(r).minutes,
      r.approxStart, r.type === "symptom-event" ? r.id : r.eventId, r.updates && JSON.stringify(r.updates)]);
  }
  return rows.map(row => row.map(value => {
    const s = String(value ?? "");
    const safe = /^[\s\p{Cc}\p{Cf}]*[=+@-]/u.test(s.normalize("NFKC")) ? "'" + s : s;
    return '"' + safe.replaceAll('"', '""') + '"';
  }).join(",")).join("\r\n");
}
