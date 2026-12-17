import { eventConfig, libraryFor, semanticKey } from "./library";
import Dexie from "dexie";
import { additions, dailyQuestions } from "./dailyQuestions";
import { checkEpisodeTimes, answered, symptomKey, snapshot, localDate, newId } from "./records";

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
  database.version(5).stores({ observations: "id, observedAt, eventId" });
  return database;
}

export const db = createDatabase("traceDatabase");

export async function seedDailyQuestionsIfNeeded() {
  await db.transaction("rw", db.dailyQuestions, async () => {
    if (!(await db.dailyQuestions.count())) await db.dailyQuestions.bulkAdd(dailyQuestions);
  });
}

export function saveConfiguration(previous, prefs, updates = []) {
  return db.transaction("rw", db.dailyQuestions, db.preferences, async () => {
    const actual = await db.preferences.get("settings");
    if ((actual?.configRevision ?? 0) !== (previous.configRevision ?? 0)) {
      throw new Error("Settings changed. Review and try again.");
    }
    for (const q of updates) {
      const existing = await db.dailyQuestions.get(q.id);
      if (existing?.configured && semanticKey(existing) !== semanticKey(q)) {
        throw new Error("This measurement changed. Review its definition before saving.");
      }
    }
    await db.dailyQuestions.bulkPut(updates.map(q => ({...q,configured:true})));
    const latest = {...prefs};
    for (const key of ["brief","reminderDays","dailyEnabled","currentEnabled","skippedSetup"]) {
      if (actual && previous[key] === prefs[key] && actual[key] !== undefined) latest[key] = actual[key];
    }
    await db.preferences.put({...actual,...latest,configRevision:(previous.configRevision ?? 0) + 1});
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

// The editor owns an in-memory snapshot. No locks or revision fields are
// persisted in older drafts. Compare within the same transaction as each write.
async function checkDraft(guard) {
  if (JSON.stringify(await db.drafts.get(guard.id)) !== JSON.stringify(guard.expected)) {
    throw new Error("Draft changed in another tab. Copy your changes before reopening the entry.");
  }
}

export function updateDraft(guard,next) {
  const source = next?.original && {current:db.observations,"symptom-event":db.symptomEvents}[next.type];
  return db.transaction("rw",source ? [db.drafts,source] : [db.drafts],async () => {
    await checkDraft(guard);
    // A tab may have opened an editor before the unlink, without typing yet.
    if (source) await checkRevision(source,next.original);
    if (next) await db.drafts.put(next);
    else await db.drafts.delete(guard.id);
    guard.expected = next;
  });
}

function write(table, previous, fields, type, draft, remainder) {
  const guard = typeof draft === "object" && draft;
  const draftId = guard ? guard.id : draft;
  return db.transaction("rw", table, db.drafts, async () => {
    if (guard) await checkDraft(guard);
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
    const instant = record.observedAt ?? record.startedAt;
    if (instant && instant !== (original?.observedAt ?? original?.startedAt)) {
      record.localDay = localDate(new Date(instant));
      record.offsetMinutes = new Date(instant).getTimezoneOffset();
    }
    if (!instant) {
      delete record.localDay;
      delete record.offsetMinutes;
    }
    if (record.endedAt) {
      if (record.endedAt !== original?.endedAt) record.endDay = localDate(new Date(record.endedAt));
    } else if (!record.startedAt || record.minutes == null || record.approxDuration || record.approxStart) {
      delete record.endDay;
    } else if (record.minutes !== original?.minutes || record.startedAt !== original?.startedAt) {
      const end = new Date(Date.parse(record.startedAt)+record.minutes*60000);
      if (!Number.isFinite(end.getTime())) throw new Error("Check the duration.");
      record.endDay = localDate(end);
    }
    if (type === "symptom-event" && original?.updates?.some((u,i) =>
      JSON.stringify(u) !== JSON.stringify(record.updates?.[i]))) {
      throw new Error("An earlier update cannot be replaced.");
    }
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
      const next = remainder ? { ...remainder, original: record, id: draftId } : undefined;
      if (next) await db.drafts.put(next);
      else await db.drafts.delete(draftId);
      if (guard) guard.expected = next;
    }
    return record;
  });
}

export function saveDailyLog(previous, fields, draftId, remainder) {
  return write(db.dailyLogs, previous, previous ? fields : { ...fields, reflection: true }, "daily", draftId, remainder);
}

export function saveObservation(previous, fields, draftId, remainder, ongoingId) {
  return db.transaction("rw", db.observations, db.symptomEvents, db.drafts, db.dailyQuestions, db.preferences, async () => {
    const at = Date.parse(fields.observedAt);
    if (!Number.isFinite(at) || at > Date.now()) throw new Error("Choose a valid observation time up to now.");
    if (!Object.values(fields.answers).some(answered)) throw new Error("Answer at least one question.");
    let eventId = previous?.eventId ?? null;
    if (ongoingId) {
      const q = fields.snapshots[ongoingId];
      if (!q?.symptomId || !(fields.answers[ongoingId] > 0)) throw new Error("Record a severity before linking.");
      const matches = await db.symptomEvents.filter(e => e.ongoing &&
        (e.symptomId ?? symptomKey(e.symptomName)) === q.symptomId).toArray();
      if (matches.length > 1) throw new Error("Multiple ongoing episodes. Review them in History first.");
      const prefs = await db.preferences.get("settings") ?? {favourites:[]};
      const {library,questions} = libraryFor(prefs,await db.dailyQuestions.toArray());
      const item = library.find(s => s.id === q.symptomId);
      const event = matches[0] ?? await saveSymptomEvent(null, {
        ...eventConfig(item,questions),
        symptomName: q.symptomName ?? q.symptomId[0].toUpperCase() + q.symptomId.slice(1), symptomId: q.symptomId,
        severityGuide: item?.guide ?? q.guide, observedDate: localDate(new Date(at)), ongoing: true, severity: null,
      });
      eventId = event.id;
    }
    if (eventId) {
      const event = await db.symptomEvents.get(eventId);
      if (!event) throw new Error("The linked episode was deleted. Reopen this check-in from History.");
      checkEpisodeTimes(event,[fields]);
    }
    return write(db.observations, previous, { ...fields, eventId }, "current", draftId, remainder);
  });
}

export function saveSymptomEvent(previous, fields, draftId) {
  const record = { ...previous, ...fields };
  if (record.endedAt && (record.ongoing || Date.parse(record.endedAt) < Date.parse(record.startedAt)
    || Date.parse(record.endedAt) > Date.now())) throw new Error("Check the resolution time.");
  if (record.minutes != null && (!Number.isFinite(record.minutes) || record.minutes < 0 ||
      record.ongoing || record.endedAt)) throw new Error("Check the duration.");
  return db.transaction("rw", db.symptomEvents, db.observations, db.drafts, async () => {
    const links = previous ? await db.observations.where("eventId").equals(previous.id).toArray() : [];
    checkEpisodeTimes(record,[...links,...(record.updates ?? [])]);
    if (previous && (previous.symptomId || links.length || previous.updates?.length) &&
        (previous.symptomId ?? symptomKey(previous.symptomName)) !== (record.symptomId ?? symptomKey(record.symptomName))) {
      throw new Error("An existing episode cannot be moved to a different symptom.");
    }
    return write(db.symptomEvents, previous, fields, "symptom-event", draftId);
  });
}

export function saveTreatment(previous, fields, draftId) {
  return write(db.treatments, previous, fields, "treatment", draftId);
}

export function resolveSymptom(event) {
  return db.transaction("rw", db.drafts, db.observations, db.symptomEvents, async () => {
    if (await db.drafts.filter(d => d.type === "symptom-event" && d.original?.id === event.id).count()) {
      throw new Error("Finish or discard the unfinished edit before resolving.");
    }
    return saveSymptomEvent(event, { ongoing: false, endedAt: new Date().toISOString() });
  });
}

export function deleteRecord(record) {
  const table = { current: db.observations, daily: db.dailyLogs, treatment: db.treatments, "symptom-event": db.symptomEvents }[record.type];
  const episode = record.type === "symptom-event";
  const stores = episode ? [table,db.drafts,db.observations] : [table,db.drafts];
  return db.transaction("rw", stores, async () => {
    await checkRevision(table, record);
    if (await db.drafts.filter(d => d.type === record.type && d.original?.id === record.id).count()) {
      throw new Error("Resume or discard the unfinished edit before deleting this entry.");
    }
    if (episode) {
      const links = db.observations.where("eventId").equals(record.id);
      const ids = new Set(await links.primaryKeys());
      if (ids.size && await db.drafts.filter(d => d.type === "current" && ids.has(d.original?.id)).count()) {
        throw new Error("Resume or discard the unfinished linked check-in edit before deleting this episode.");
      }
      const now = new Date().toISOString();
      await links.modify(row => {
        row.eventId = null;
        row.updatedAt = now;
        row.revision = (row.revision ?? 0) + 1;
      });
    }
    await table.delete(record.id);
  });
}

// Compare under the write lock so a stale tab cannot replace newer questions.
export function saveQuestions(expected,text) {
  return db.transaction("rw",db.drafts,async () => {
    const id = "appointment-questions";
    const saved = await db.drafts.get(id);
    if ((saved && saved.type !== "appointment") || (saved?.text ?? "") !== expected) {
      throw new Error("Questions changed in another tab. Copy your text before reopening the report.");
    }
    if (text) await db.drafts.put({id,type:"appointment",text});
    else await db.drafts.delete(id);
  });
}

export function entryDay(entry) {
  if (entry.type === "daily") return entry.date;
  if (entry.type === "treatment" && entry.action === "Marker") return entry.markerDate;
  if (entry.type === "symptom-event" && !entry.startedAt) return entry.observedDate;
  return entry.localDay ?? localDate(new Date(entry.type === "current" ? entry.observedAt : entry.startedAt));
}

export function readRecords() {
  return db.transaction("r", db.observations, db.dailyQuestions, db.dailyLogs, db.symptomEvents, db.treatments, db.preferences, async () => {
    const order = dailyQuestions.map(q => q.id);
    const rank = q => order.includes(q.id) ? order.indexOf(q.id) : order.length;
    const questions = (await db.dailyQuestions.toArray()).sort((a,b) => rank(a) - rank(b));
    for (const q of additions) if (!questions.some(item => item.id === q.id)) questions.push(q);
    const logs = (await db.dailyLogs.toArray()).map(log => ({ ...log, type: "daily" }));
    const events = (await db.symptomEvents.toArray()).map(event => ({ ...event, type: "symptom-event" }));
    const treatments = await db.treatments.toArray();
    const entries = [...await db.observations.toArray(), ...logs, ...events, ...treatments].sort((a, b) =>
      entryDay(b).localeCompare(entryDay(a)) ||
      Number(b.type === "daily") - Number(a.type === "daily") ||
      new Date(b.observedAt ?? b.startedAt ?? b.createdAt) - new Date(a.observedAt ?? a.startedAt ?? a.createdAt)
    );
    const preferences = await db.preferences.get("settings") ?? { id: "settings", brief: true, favourites: [] };
    return { ...libraryFor(preferences, questions), entries, preferences };
  });
}
