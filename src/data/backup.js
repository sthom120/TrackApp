import { z } from "zod";
import { dailyQuestions } from "./dailyQuestions";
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
  id, label: text.min(1), type: z.enum(["choice", "text", "scale"]),
  options: list.min(2).optional(), guide: guide.optional(),
  scaleId: z.enum(["pain", "fatigue", "sleep"]).optional(),
}).refine(q => q.type !== "choice" || !!q.options);
const question = z.intersection(definition, z.object({
  isActive: z.boolean(), importance: z.enum(["essential", "useful", "detailed"]),
}));
const answers = z.record(id, z.union([text, score, z.null()]));
const snapshots = z.record(id, definition).refine(map => Object.entries(map).every(([k,q]) => k === q.id));
// Also constrain optional display fields shared by History and Today, even on
// older records with extra metadata that must survive a round trip.
const base = {
  id, createdAt: instant.optional(), updatedAt: instant.optional(), revision: z.int().positive().optional(),
  name: text.optional(), action: text.optional(), dose: text.optional(), symptomName: text.optional(),
  severity: score.nullish(), ongoing: z.boolean().optional(), startedAt: instant.optional(),
};
const daily = z.object({
  ...base, type: z.literal("daily").optional(), date: day, answers,
  snapshots: snapshots.optional(), legacy: z.boolean().optional(),
});
const attributes = {
  severity: score.nullish(), location: text.optional(), context: list.optional(),
  descriptors: list.optional(), ongoing: z.boolean().optional(), comments: text.optional(),
  relief: z.record(text, text).optional(), sites: z.record(text, text).optional(),
};
const symptom = z.object({
  ...base, ...attributes, type: z.literal("symptom-event").optional(),
  symptomName: text.min(1), startedAt: instant, endedAt: instant.nullish(),
});
const action = z.enum(["Taken", "Missed", "Started", "Stopped", "Changed"]);
const treatment = z.object({
  ...base, type: z.literal("treatment"), startedAt: instant, name: text.min(1),
  action, dose: text.optional(), comments: text.optional(),
});
const editableDay = z.union([day, z.literal("")]);
const editableTime = z.union([z.iso.time(), z.literal("")]);
const eventDraft = {
  id, ...attributes, date: editableDay, time: editableTime, endDate: editableDay.optional(),
  endTime: editableTime.optional(), dose: text.optional(), action: action.optional(),
  name: text.optional(), symptomName: text.optional(),
};
const recordStores = { daily: "dailyLogs", "symptom-event": "symptomEvents", treatment: "treatments" };
const draft = z.discriminatedUnion("type", [
  z.object({ type: z.literal("daily"), id, date: editableDay, changes: answers,
    definitions: snapshots.optional(), original: daily.nullish(), time: text.optional() }),
  z.object({ ...eventDraft, type: z.literal("symptom-event"), original: symptom.nullish() }),
  z.object({ ...eventDraft, type: z.literal("treatment"), original: treatment.nullish() }),
]);
const schemas = {
  dailyLogs: daily, symptomEvents: symptom, treatments: treatment, dailyQuestions: question,
  preferences: z.object({ id: z.literal("settings"), brief: z.boolean(), favourites: list,
    reminderDays: z.int().min(1).max(365).optional() }),
  drafts: draft,
};
export const stores = Object.keys(schemas);
const backup = z.strictObject({
  format: z.literal("trace"), version: z.literal(1), schemaVersion: z.literal(4),
  exportedAt: instant, counts: z.record(text, z.int().nonnegative()),
  data: z.strictObject(Object.fromEntries(stores.map(k => [k, z.array(schemas[k])]))),
});

function validate(file) {
  if (!backup.safeParse(file).success || !file.data.dailyQuestions.length ||
    stores.some(k => file.counts[k] !== file.data[k].length ||
      new Set(file.data[k].map(row => row.id)).size !== file.data[k].length)) {
    throw new Error("Incomplete, invalid or unsupported Trace backup.");
  }
  const days = new Set();
  for (const log of file.data.dailyLogs) {
    if (log.legacy) continue;
    if (days.has(log.date)) throw new Error("Duplicate check-in date.");
    days.add(log.date);
  }
  for (const event of file.data.symptomEvents) {
    if (event.endedAt && (event.ongoing || Date.parse(event.endedAt) < Date.parse(event.startedAt))) {
      throw new Error("Invalid event duration.");
    }
  }
  const known = new Map(file.data.dailyQuestions.map(q => [q.id, q]));
  for (const q of dailyQuestions) {
    const imported = known.get(q.id);
    if (imported && (imported.type !== q.type || imported.scaleId !== q.scaleId)) {
      throw new Error("Incompatible standard question.");
    }
  }
  for (const row of [...file.data.dailyLogs, ...file.data.drafts.filter(d => d.type === "daily")]) {
    for (const [key, value] of Object.entries(row.answers ?? row.changes)) {
      const q = row.snapshots?.[key] ?? row.definitions?.[key] ?? known.get(key);
      if (value == null || value === "") continue;
      if (q && (q.type === "scale") !== (typeof value === "number")) throw new Error("Invalid answer type.");
      const standard = dailyQuestions.find(item => item.id === key);
      if (standard && (standard.type !== q?.type || standard.scaleId !== q?.scaleId)) {
        throw new Error("Incompatible answer definition.");
      }
    }
  }
}

export async function createBackup(database = db) {
  return database.transaction("r", database.tables, async () => {
    const file = { format: "trace", version: 1, schemaVersion: database.verno,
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
    for (const k of stores) {
      const group = plan[k] = { add: [], replaceDefaults: [], identical: [], conflicts: [] };
      for (const row of file.data[k]) {
        const current = local[k].get(row.id);
        if (current && canonical(current) === canonical(row)) group.identical.push(row.id);
        else if (k === "drafts" && draftConflict(row, local, file.data, plan, dates)) group.conflicts.push(row.id);
        else if (current && pristine && k === "dailyQuestions") group.replaceDefaults.push(row.id);
        else if (current || (k === "dailyLogs" && dates.has(row.date))) group.conflicts.push(row.id);
        else group.add.push(row.id);
      }
    }
    if (approved) {
      if (canonical(approved) !== canonical(plan)) throw new Error("Data changed. Preview the file again.");
      for (const k of stores) {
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
    "Context", "Relief", "Descriptors", "Ongoing", "Ended", "Status", "Dose", "Notes", "Legacy"]];
  for (const r of entries) {
    const answers = Object.entries(r.answers ?? {}).map(([k,v]) =>
      (r.snapshots?.[k]?.label ?? k) + " = " + (v ?? "")).join(" | ");
    const pairs = obj => Object.entries(obj ?? {}).map(([k,v]) => k + " (" + v + ")").join(", ");
    rows.push([entryDay(r), r.type, r.name ?? r.symptomName, r.startedAt, r.severity, answers,
      [r.location, pairs(r.sites)].filter(Boolean).join(", "), r.context?.join(", "), pairs(r.relief),
      r.descriptors?.join(", "), r.ongoing, r.endedAt, r.action, r.dose, r.comments, r.legacy]);
  }
  return rows.map(row => row.map(value => {
    const s = String(value ?? "");
    const safe = /^[\s\p{Cc}\p{Cf}]*[=+@-]/u.test(s.normalize("NFKC")) ? "'" + s : s;
    return '"' + safe.replaceAll('"', '""') + '"';
  }).join(",")).join("\r\n");
}
