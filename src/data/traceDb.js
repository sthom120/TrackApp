import Dexie from "dexie";

import { dailyQuestions as defaultDailyQuestions } from "./dailyQuestions";

export const db = new Dexie("traceDatabase");

db.version(1).stores({
  dailyLogs: "id, date, createdAt",
  symptomEvents: "id, startedAt, symptomName",
});

db.version(2).stores({
  dailyLogs: "id, date, createdAt",
  symptomEvents: "id, startedAt, symptomName",
  dailyQuestions: "id, type, importance, isActive",
});

export async function saveDailyLog(dailyLog) {
  return db.dailyLogs.put(dailyLog);
}

export async function saveSymptomEvent(symptomEvent) {
  return db.symptomEvents.put(symptomEvent);
}

export async function getRecentDailyLogs() {
  return db.dailyLogs.orderBy("createdAt").reverse().limit(5).toArray();
}

export async function getRecentSymptomEvents() {
  return db.symptomEvents.orderBy("startedAt").reverse().limit(5).toArray();
}

export async function getTimelineEntries() {
  const dailyLogs = await db.dailyLogs.toArray();
  const symptomEvents = await db.symptomEvents.toArray();

  const timelineDailyLogs = dailyLogs.map((log) => ({
    ...log,
    timelineType: "daily-log",
    timelineDate: log.createdAt,
  }));

  const timelineSymptomEvents = symptomEvents.map((event) => ({
    ...event,
    timelineType: "symptom-event",
    timelineDate: event.startedAt,
  }));

  return [...timelineDailyLogs, ...timelineSymptomEvents].sort(
    (a, b) => new Date(b.timelineDate) - new Date(a.timelineDate)
  );
}

export async function seedDailyQuestionsIfNeeded() {
  const questionCount = await db.dailyQuestions.count();

  if (questionCount === 0) {
    await db.dailyQuestions.bulkPut(defaultDailyQuestions);
  }
}

export async function getDailyQuestions() {
  await seedDailyQuestionsIfNeeded();

  return db.dailyQuestions.toArray();
}

export async function updateDailyQuestion(updatedQuestion) {
  return db.dailyQuestions.put(updatedQuestion);
}