import { beforeEach, afterEach, it, expect } from "vitest";
import { createDatabase } from "../src/data/traceDb";
import { dailyQuestions } from "../src/data/dailyQuestions";
import { dailyChanges } from "../src/data/records";
import { createBackup, parseBackup, restore, recordsCsv } from "../src/data/backup";

let source, target, file;
beforeEach(async () => {
  source = createDatabase("source-test");
  target = createDatabase("target-test");
  await target.dailyQuestions.bulkAdd(dailyQuestions);
  await source.dailyQuestions.bulkAdd([...dailyQuestions.map(q => ({ ...q, isActive: false })),
    { id: "custom", type: "text", label: "Custom", isActive: true, importance: "useful" }]);
  await source.preferences.add({ id: "settings", favourites: ["Pain"], brief: true });
  const log = { id: "a", type: "daily", date: "2026-01-01",
    ...dailyChanges(null, dailyQuestions, { "pain-severity": 0, movement: "Helped" }) };
  await source.dailyLogs.add(log);
  await source.symptomEvents.add({ id: "b", symptomName: "Pain", startedAt: "2026-01-01T08:00", severity: null });
  await source.treatments.add({ id: "c", name: "Example", action: "Changed", startedAt: "2026-01-01T01:30:00Z", type: "treatment" });
  await source.drafts.add({ id: "d", date: log.date, type: "daily", original: log, changes: { comments: "Draft" } });
  file = parseBackup(JSON.stringify(await createBackup(source)));
});

afterEach(async () => { await source.delete(); await target.delete(); });

it("round trips all six stores, restores modified defaults and skips exact repeats", async () => {
  const plan = await restore(file, null, target);
  expect(plan.dailyQuestions.replaceDefaults.length).toBe(dailyQuestions.length);
  await restore(file, plan, target);
  expect((await createBackup(target)).data).toEqual(file.data);
  const again = await restore(file, null, target);
  expect(again.dailyLogs.identical).toEqual(["a"]);
  await restore(file, again, target);
  expect((await createBackup(target)).data).toEqual(file.data);
});

it("rejects invalid, incomplete, duplicate and unsupported input", () => {
  expect(() => parseBackup("{")).toThrow();
  for (const mutate of [
    f => f.version++, f => f.schemaVersion++, f => delete f.data.preferences,
    f => f.data.treatments.pop(), f => f.data.dailyLogs[0].date = "2026-02-30",
    f => f.data.symptomEvents[0].severity = 11,
    f => f.data.drafts[0].original.answers.comments = {},
    f => { f.data.dailyLogs.push(f.data.dailyLogs[0]); f.counts.dailyLogs++; },
  ]) {
    const copy = structuredClone(file);
    mutate(copy);
    expect(() => parseBackup(JSON.stringify(copy))).toThrow();
  }
});

it("preserves conflicting IDs and same-day logs and refuses changed previews", async () => {
  const plan = await restore(file, null, target);
  const existing = { ...file.data.dailyLogs[0], id: "other", answers: { comments: "Keep" } };
  await target.dailyLogs.add(existing);
  await target.symptomEvents.add({ ...file.data.symptomEvents[0], severity: 1 });
  await expect(restore(file, plan, target)).rejects.toThrow(/changed/);
  const revised = await restore(file, null, target);
  expect(revised.dailyLogs.conflicts).toEqual(["a"]);
  expect(revised.symptomEvents.conflicts).toEqual(["b"]);
  await restore(file, revised, target);
  expect(await target.dailyLogs.toArray()).toEqual([existing]);
  expect((await target.symptomEvents.get("b")).severity).toBe(1);
});

it("rolls back earlier stores when a later write fails", async () => {
  const plan = await restore(file, null, target);
  target.drafts.hook("creating", () => { throw new Error("Simulated storage failure"); });
  await expect(restore(file, plan, target)).rejects.toThrow();
  expect(await target.dailyLogs.count()).toBe(0);
  expect(await target.preferences.count()).toBe(0);
  expect((await target.dailyQuestions.get("pain-severity")).isActive).toBe(true);
});

it("quotes CSV fields and protects spreadsheet formula prefixes", () => {
  const csv = recordsCsv([{ ...file.data.symptomEvents[0], type: "symptom-event", comments: '=SUM(1,2) "note"' }]);
  expect(csv).toContain("'=SUM(1,2)");
  expect(csv).toContain('""note""');
});

it("does not attach a restored edit to a divergent local record at the same revision", async () => {
  const local = { ...file.data.dailyLogs[0], answers: { comments: "Local" } };
  await target.dailyLogs.add(local);
  const plan = await restore(file, null, target);
  expect(plan.dailyLogs.conflicts).toEqual(["a"]);
  expect(plan.drafts.conflicts).toEqual(["d"]);
  await restore(file, plan, target);
  expect(await target.drafts.count()).toBe(0);
  expect(await target.dailyLogs.get("a")).toEqual(local);
});

it("rejects contradictory durations and incompatible standard scales", () => {
  const invalid = structuredClone(file);
  invalid.data.symptomEvents[0].endedAt = "2025-12-01T00:00:00Z";
  expect(() => parseBackup(JSON.stringify(invalid))).toThrow();
  file.data.dailyQuestions.find(q => q.id === "energy-level").scaleId = "pain";
  expect(() => parseBackup(JSON.stringify(file))).toThrow();
});

it.each(["\t+1", "\u200B=1", "＠test", "  -3", "\r\n=1"])("neutralises spreadsheet prefixes %j", comments => {
  const csv = recordsCsv([{ type: "daily", date: "2026-01-01", comments }]);
  expect(csv).toContain("\"'" + comments + "\"");
});

it("restores date-only markers and question drafts once and rejects inconsistent metadata", async () => {
  await source.drafts.add({id:"appointment-questions",type:"appointment",text:"My question"});
  await source.treatments.add({id:"mark",type:"treatment",action:"Marker",name:"Holiday",markerDate:"2025-03-01",startedAt:null});
  const data = parseBackup(JSON.stringify(await createBackup(source)));
  await restore(data,await restore(data,null,target),target);
  expect((await target.drafts.get("appointment-questions")).text).toBe("My question");
  expect((await restore(data,null,target)).treatments.add).toEqual([]);
  const rejects = () => expect(() => parseBackup(JSON.stringify(data))).toThrow();
  const marker = data.data.treatments.find(t => t.id === "mark");
  marker.startedAt = "2025-03-01T08:00Z";
  rejects();
  marker.startedAt = null;
  const draft = data.data.drafts.find(d => d.type === "appointment");
  draft.id = "wrong";
  rejects();
  draft.id = "appointment-questions";
  Object.assign(data.data.symptomEvents[0],{offsetMinutes:0,localDay:"2000-01-01"});
  rejects();
});

it("explains unsupported future formats and rejects appointment ID collisions", () => {
  expect(() => parseBackup(JSON.stringify({...file,version:99}))).toThrow(/newer version/);
  file.data.drafts[0].id = "appointment-questions";
  expect(() => parseBackup(JSON.stringify(file))).toThrow(/Reserved draft/);
});
