import Dexie from "dexie";
import { dailyQuestions } from "./dailyQuestions";
import { answered, snapshot, localDate, newId } from "./records";

const oldLabel = "How was your energy today?";

export function createDatabase(name) {
  const database = new Dexie(name);
  database.version(1).stores({
    dailyLogs: "id, date, createdAt",
    symptomEvents: "id, startedAt, symptomName",
  });
  database.version(2).stores({ dailyQuestions: "id, type, importance, isActive" });
  database.version(3).stores({}).upgrade(async tx => {
    const questions = tx.table("dailyQuestions");
    const known = new Map(dailyQuestions.map(q => [q.id, q]));
    known.set("energy-level", { ...known.get("energy-level"), label: oldLabel });
    for (const q of await questions.toArray()) known.set(q.id, q);

    // Freeze the best available wording before changing the default.
    // Old UTC dates and midpoint scores cannot be corrected with certainty.
    await tx.table("dailyLogs").toCollection().modify(log => {
      log.legacy = true;
      log.snapshots ??= {};
      for (const id of Object.keys(log.answers ?? {})) {
        if (known.has(id)) log.snapshots[id] ??= snapshot(known.get(id));
      }
    });
    const fatigue = known.get("energy-level");
    if (fatigue.label === oldLabel && fatigue.scaleId === "fatigue") {
      await questions.update(fatigue.id, {
        label: dailyQuestions.find(q => q.id === fatigue.id).label,
      });
    }
  });
  database.version(4).stores({
    treatments: "id, startedAt",
    drafts: "id",
    preferences: "id",
  }).upgrade(async tx => {
    const questions = tx.table("dailyQuestions");
    const stiffness = dailyQuestions.find(q => q.id === "morning-stiffness");
    if (await questions.count() && !(await questions.get(stiffness.id))) {
      await questions.add(stiffness);
    }
    // The original comments prompt was seeded as essential with no mode control.
    const comments = await questions.get("comments");
    if (comments?.label === "Any comments about today?" && comments.importance === "essential") {
      await questions.update("comments", { importance: "useful" });
    }
  });
  return database;
}

export const db = createDatabase("traceDatabase");

export async function seedDailyQuestionsIfNeeded() {
  await db.transaction("rw", db.dailyQuestions, async () => {
    if (!(await db.dailyQuestions.count())) await db.dailyQuestions.bulkAdd(dailyQuestions);
  });
}

export function updateDailyQuestion(question) {
  return db.dailyQuestions.put(question);
}

async function checkRevision(table, record) {
  const current = await table.get(record.id);
  if (!current || current.revision !== record.revision) {
    throw new Error("This entry changed. Check History before trying again.");
  }
  return current;
}

function write(table, previous, fields, type, draftId, remainder) {
  return db.transaction("rw", table, db.drafts, async () => {
    const original = previous ? await checkRevision(table, previous) : null;
    const now = new Date().toISOString();
    const record = {
      ...original, ...fields, type,
      // Two tabs can submit the same saved draft. Use the same key so add()
      // rejects the second write instead of silently creating another event.
      id: original?.id ?? draftId ?? newId(),
      createdAt: original?.createdAt ?? now,
      updatedAt: now,
      revision: (original?.revision ?? 0) + 1,
    };
    if (type === "daily") {
      if (!Object.values(record.answers).some(answered)) throw new Error("Answer a question first.");
      // Serialize the check with the write. A unique index would lose old duplicates.
      if (original?.date !== record.date && await table.where("date").equals(record.date).count()) {
        throw new Error("There is already a check-in for this date.");
      }
    }
    if (original) await table.put(record);
    else await table.add(record);
    if (draftId) {
      if (remainder) await db.drafts.put({ ...remainder, original: record, id: draftId });
      else await db.drafts.delete(draftId);
    }
    return record;
  });
}

export function saveDailyLog(previous, fields, draftId, remainder) {
  return write(db.dailyLogs, previous, fields, "daily", draftId, remainder);
}

export function saveSymptomEvent(previous, fields, draftId) {
  return write(db.symptomEvents, previous, fields, "symptom-event", draftId);
}

export function saveTreatment(previous, fields, draftId) {
  return write(db.treatments, previous, fields, "treatment", draftId);
}

export function resolveSymptom(event) {
  const end = new Date();
  if (end < new Date(event.startedAt)) throw new Error("Start time is in the future.");
  return saveSymptomEvent(event, { ongoing: false, endedAt: end.toISOString() });
}

export function deleteRecord(record) {
  const table = { daily: db.dailyLogs, treatment: db.treatments, "symptom-event": db.symptomEvents }[record.type];
  return db.transaction("rw", table, async () => {
    await checkRevision(table, record);
    await table.delete(record.id);
  });
}

export const entryDay = entry => entry.type === "daily" ? entry.date : localDate(new Date(entry.startedAt));

export function readRecords() {
  return db.transaction("r", db.dailyQuestions, db.dailyLogs, db.symptomEvents, db.treatments, db.preferences, async () => {
    const order = dailyQuestions.map(q => q.id);
    const rank = q => order.includes(q.id) ? order.indexOf(q.id) : order.length;
    const questions = (await db.dailyQuestions.toArray()).sort((a,b) => rank(a) - rank(b));
    const logs = (await db.dailyLogs.toArray()).map(log => ({ ...log, type: "daily" }));
    const events = (await db.symptomEvents.toArray()).map(event => ({ ...event, type: "symptom-event" }));
    const treatments = await db.treatments.toArray();
    const entries = [...logs, ...events, ...treatments].sort((a, b) =>
      entryDay(b).localeCompare(entryDay(a)) ||
      Number(b.type === "daily") - Number(a.type === "daily") ||
      new Date(b.startedAt ?? b.createdAt) - new Date(a.startedAt ?? a.createdAt)
    );
    const preferences = await db.preferences.get("settings") ?? { id: "settings", brief: true, favourites: [] };
    return { questions, entries, preferences };
  });
}
