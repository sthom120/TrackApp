import { describe, expect, it, afterEach } from "vitest";
import Dexie from "dexie";
import { dailyQuestions } from "../src/data/dailyQuestions";
import { dailyChanges, eventInstant, localDate, visibleQuestions } from "../src/data/records";
import {
  createDatabase, db, deleteRecord, readRecords, saveDailyLog, saveSymptomEvent,
} from "../src/data/traceDb";

afterEach(async () => {
  await db.dailyLogs.clear();
  await db.symptomEvents.clear();
});

describe("Brisbane calendar", () => {
  it.each([
    ["2026-12-12T13:59:59Z", "2026-12-12"],
    ["2026-12-12T14:00:00Z", "2026-12-13"],
    ["2026-12-12T23:59:59Z", "2026-12-13"],
    ["2026-12-13T00:00:00Z", "2026-12-13"],
  ])("uses the local day at %s", (iso, day) => {
    expect(localDate(new Date(iso))).toBe(day);
  });

  it("stores an absolute instant for local midnight", () => {
    expect(eventInstant("2027-01-01", "00:00")).toBe("2026-12-31T14:00:00.000Z");
  });
});

it("distinguishes missing, zero, skipped, paused and hidden answers", () => {
  const qs = dailyQuestions.map(q => q.id === "energy-level" ? { ...q, isActive: false } : q);
  const visible = visibleQuestions(qs, true);
  const fields = dailyChanges(null, visible, {
    "pain-severity": 0, "energy-level": 5, "sleep-quality": 9, comments: " ",
  });
  expect(fields.answers).toEqual({ "pain-severity": 0 });
  expect(dailyChanges(fields, visible, { "pain-severity": null }).answers).toEqual({});
});

const fields = { date: "2026-11-14", ...dailyChanges(null, dailyQuestions, {
  "energy-level": 0, "sleep-quality": 6,
}) };

it("serializes simultaneous creates and rejects conflicting moves", async () => {
  const results = await Promise.allSettled([saveDailyLog(null, fields), saveDailyLog(null, fields)]);
  expect(results.filter(r => r.status === "fulfilled")).toHaveLength(1);
  const other = await saveDailyLog(null, { ...fields, date: "2026-10-01" });
  await expect(saveDailyLog(other, fields)).rejects.toThrow(/already/);
  expect(await db.dailyLogs.count()).toBe(2);
});

it("updates in place, retaining hidden history and rejecting stale edits or deletes", async () => {
  const first = await saveDailyLog(null, fields);
  const renamed = dailyQuestions.map(q => ({ ...q, label: "New", scaleId: "pain",
    importance: q.id === "comments" ? "essential" : q.importance }));
  const changes = dailyChanges(first, visibleQuestions(renamed, true), { comments: "Later" });
  const updated = await saveDailyLog(first, changes);
  expect(updated.id).toBe(first.id);
  expect(updated.answers).toEqual({ ...fields.answers, comments: "Later" });
  expect(updated.snapshots["energy-level"].guide.name).toBe("Fatigue");
  expect(updated.snapshots["energy-level"].label).toMatch(/fatigue/);
  await expect(saveDailyLog(first, changes)).rejects.toThrow(/changed/);
  await expect(deleteRecord(first)).rejects.toThrow(/changed/);
  await deleteRecord(updated);
  expect(await db.dailyLogs.count()).toBe(0);
});

it("edits and deletes symptoms and orders backdated entries by local day", async () => {
  const event = await saveSymptomEvent(null, {
    symptomName: "Pain", startedAt: eventInstant("2026-11-15", "00:10"), severity: null,
  });
  const edited = await saveSymptomEvent(event, { severity: 0 });
  await saveDailyLog(null, fields);
  expect((await readRecords()).entries[0]).toMatchObject({ id: event.id, severity: 0 });
  expect(await db.symptomEvents.count()).toBe(1);
  await deleteRecord(edited);
  expect(await db.symptomEvents.count()).toBe(0);
});

it.each([1, 2])("upgrades version %i without merging duplicate dates or rewriting scores and events", async version => {
  const name = "migration-test-" + version;
  const old = new Dexie(name);
  old.version(1).stores({ dailyLogs: "id, date, createdAt", symptomEvents: "id, startedAt, symptomName" });
  if (version === 2) old.version(2).stores({ dailyQuestions: "id, type, importance, isActive" });
  const logs = ["a", "b"].map(id => ({
    id, date: "2026-01-01", createdAt: "2026-01-01T22:00:00Z",
    answers: { "energy-level": 5, custom: id }, extra: id,
  }));
  const event = { id: "old", startedAt: "2026-01-02T08:15", severity: 5 };
  await old.dailyLogs.bulkAdd(logs);
  await old.symptomEvents.add(event);
  if (version === 2) await old.dailyQuestions.bulkAdd([
    { ...dailyQuestions[1], label: "How was your energy today?", isActive: false },
    { id: "custom", label: "Original", type: "text" },
  ]);
  old.close();
  const upgraded = createDatabase(name);
  try {
    const migrated = await upgraded.dailyLogs.toArray();
    expect(migrated).toMatchObject(logs);
    expect(migrated[0].snapshots["energy-level"].label).toContain("energy");
    expect(await upgraded.symptomEvents.get("old")).toEqual(event);
    if (version === 2) {
      expect(migrated[0].snapshots.custom.label).toBe("Original");
      expect(await upgraded.dailyQuestions.get("energy-level")).toMatchObject({
        label: dailyQuestions[1].label, isActive: false,
      });
    }
  } finally {
    await upgraded.delete();
  }
});

it("adds stiffness to a v3 installation without changing paused, customised or historical records", async () => {
  const name = "upgrade-mobile-v4";
  const old = new Dexie(name);
  old.version(3).stores({
    dailyLogs: "id, date, createdAt",
    symptomEvents: "id, startedAt, symptomName",
    dailyQuestions: "id, type, importance, isActive",
  });
  const custom = { id: "custom", type: "scale", label: "My scale", importance: "essential", isActive: false };
  const log = { id: "past", date: "2026-01-02", answers: { custom: 0 }, snapshots: { custom } };
  await old.dailyQuestions.bulkAdd([custom, { ...dailyQuestions[0], isActive: false }]);
  await old.dailyLogs.add(log);
  old.close();
  const upgraded = createDatabase(name);
  try {
    expect(await upgraded.dailyQuestions.get("custom")).toEqual(custom);
    expect((await upgraded.dailyQuestions.get("pain-severity")).isActive).toBe(false);
    expect((await upgraded.dailyQuestions.get("morning-stiffness")).options).toHaveLength(8);
    expect(await upgraded.dailyLogs.get("past")).toEqual(log);
    expect(await upgraded.treatments.count()).toBe(0);
  } finally {
    await upgraded.delete();
  }
});

it("preserves the stored draft when a conflicting daily write is rejected", async () => {
  await saveDailyLog(null, fields);
  const draft = { id: "retry", date: fields.date, changes: { comments: "Pending" } };
  await db.drafts.add(draft);
  await expect(saveDailyLog(null, fields, draft.id)).rejects.toThrow(/already/);
  expect(await db.drafts.get(draft.id)).toEqual(draft);
  await db.drafts.delete(draft.id);
});

it("rejects a second tab submitting the same new symptom draft", async () => {
  const fields = { symptomName: "Example", startedAt: "2026-12-01T00:00:00Z" };
  const writes = await Promise.allSettled([1,2].map(() => saveSymptomEvent(null, fields, "shared-draft")));
  expect(writes.filter(w => w.status === "fulfilled")).toHaveLength(1);
  expect(await db.symptomEvents.count()).toBe(1);
});
