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
    throw new Error("This entry changed. Check the timeline before trying again.");
  }
  return current;
}

function write(table, previous, fields, type) {
  return db.transaction("rw", table, async () => {
    const original = previous ? await checkRevision(table, previous) : null;
    const now = new Date().toISOString();
    const record = {
      ...original, ...fields, type,
      id: original?.id ?? newId(),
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
    return record;
  });
}

export function saveDailyLog(previous, fields) {
  return write(db.dailyLogs, previous, fields, "daily");
}

export function saveSymptomEvent(previous, fields) {
  return write(db.symptomEvents, previous, fields, "symptom-event");
}

export function deleteRecord(record) {
  const table = record.type === "daily" ? db.dailyLogs : db.symptomEvents;
  return db.transaction("rw", table, async () => {
    await checkRevision(table, record);
    await table.delete(record.id);
  });
}

export function readRecords() {
  return db.transaction("r", db.tables, async () => {
    const questions = await db.dailyQuestions.toArray();
    const logs = (await db.dailyLogs.toArray()).map(log => ({ ...log, type: "daily" }));
    const events = (await db.symptomEvents.toArray()).map(event => ({ ...event, type: "symptom-event" }));
    const day = entry => entry.type === "daily" ? entry.date : localDate(new Date(entry.startedAt));
    const entries = [...logs, ...events].sort((a, b) =>
      day(b).localeCompare(day(a)) ||
      Number(b.type === "daily") - Number(a.type === "daily") ||
      new Date(b.startedAt ?? b.createdAt) - new Date(a.startedAt ?? a.createdAt)
    );
    return { questions, entries };
  });
}
