import Dexie from "dexie";
import { afterEach, it, expect } from "vitest";
import { additions, dailyQuestions } from "../src/data/dailyQuestions";
import { dailyChanges, duration, eventInstant } from "../src/data/records";
import { updateDraft, saveQuestions, db, createDatabase, deleteRecord, readRecords, saveDailyLog, saveObservation,
  saveSymptomEvent, seedDailyQuestionsIfNeeded } from "../src/data/traceDb";
import { createBackup, parseBackup, recordsCsv, restore } from "../src/data/backup";
import { insights } from "../src/data/insights";

const date = "2021-03-03";
const at = eventInstant(date, "07:15");
const observation = (answers, observedAt = at) => ({
  observedAt, label: "On waking", ...dailyChanges(null, additions, answers),
});
const stiffness = observation({ "now-stiffness": 4 });
const link = id => saveObservation(null, stiffness, id, null, "now-stiffness");
const report = async () => insights((await readRecords()).entries, date, date);
afterEach(async () => {
  await Promise.all(db.tables.map(table => table.clear()));
});

it("separates repeated backdated observations, genuine zeros and reflection scores", async () => {
  const first = await saveObservation(null, observation({ "now-stiffness": 0, "now-pain": 9 }));
  const second = await saveObservation(null, observation({ "now-fatigue": 7 },eventInstant(date,"08:00")));
  const daily = await saveDailyLog(null, { date, ...dailyChanges(null,[...dailyQuestions,...additions],
    { "day-stiffness": 5, "morning-stiffness": "Ongoing", "pain-severity": 2, "energy-level": 3 }) });
  expect(first.createdAt).not.toBe(at);
  expect(first.observedAt).toBe(at);
  expect(first.answers["now-fatigue"]).toBeUndefined();
  expect(await db.symptomEvents.count()).toBe(0);
  expect(await report()).toMatchObject({
    pain:{average:2}, fatigue:{average:3}, nowPain:{average:9}, nowFatigue:{average:7},
    nowStiffness:{average:0}, dayStiffness:{average:5}, stiffness:[["Ongoing",1]],
  });
  const changed = await saveObservation(first, stiffness);
  expect(changed.createdAt).toBe(first.createdAt);
  await deleteRecord(changed);
  expect(await db.observations.toArray()).toEqual([second]);
  expect(await db.dailyLogs.toArray()).toEqual([daily]);
  await expect(saveObservation(null, observation({"now-pain":1},"2999-01-01T00:00:00Z"))).rejects.toThrow(/time/);
  await expect(saveObservation(null, observation({}))).rejects.toThrow(/question/);
});

it("serializes episode linking, preserves all check-ins and leaves onset unknown", async () => {
  const [one,two] = await Promise.all([link("one"),link("two")]);
  expect(one.eventId).toBe(two.eventId);
  expect(await db.observations.count()).toBe(2);
  expect((await report()).nowStiffness.points).toEqual([{day:date,value:4},{day:date,value:4}]);
  const events = await db.symptomEvents.toArray();
  expect(events).toHaveLength(1);
  expect(events[0]).toMatchObject({ symptomId:"stiffness", ongoing:true, observedDate:date });
  expect(events[0].startedAt).toBeUndefined();
  expect(duration(events[0])).toEqual({kind:"ongoing"});
  expect(recordsCsv([one])).toContain(at);
});

it("distinguishes carry-in, resolution across midnight, estimates and omitted duration", async () => {
  const startedAt = eventInstant("2021-03-02","23:45");
  const event = await saveSymptomEvent(null,{ symptomName:"Stiffness", startedAt, ongoing:true });
  expect(await report()).toMatchObject({ symptoms:[], overlaps:[event], ongoing:[event] });
  const resolved = await saveSymptomEvent(event,{ ongoing:false, endedAt:eventInstant(date,"01:15") });
  expect(duration(resolved)).toEqual({kind:"known",minutes:90});
  expect(await report()).toMatchObject({ overlaps:[resolved], ongoing:[] });
  const corrected = await saveSymptomEvent(resolved,{ endedAt:eventInstant(date,"02:00") });
  expect(duration(corrected).minutes).toBe(135);
  expect(duration({approxDuration:true, minutes:22})).toEqual({kind:"approximate",minutes:22});
  expect(duration({severity:4})).toEqual({kind:"unknown"});
});

it("upgrades schema 4 without touching original rows and imports the old backup", async () => {
  const old = new Dexie("v4-synthetic");
  old.version(4).stores({ dailyLogs:"id, date, createdAt", dailyQuestions:"id, type, importance, isActive",
    symptomEvents:"id, startedAt, symptomName", treatments:"id, startedAt", preferences:"id", drafts:"id" });
  const data = {
    dailyQuestions:[...dailyQuestions,{id:"custom",label:"Example",isActive:false,type:"text",importance:"useful"}],
    dailyLogs:[{id:"log",date,legacy:true,createdAt:at,...dailyChanges(null,dailyQuestions,{"morning-stiffness":"Unsure"})}],
    symptomEvents:[{id:"event",startedAt:at,symptomName:"Example",severity:0}],
    treatments:[{id:"t",type:"treatment",startedAt:at,name:"Example",action:"Taken"}],
    preferences:[{id:"settings",brief:false,favourites:["Example"]}],
    drafts:[{id:"draft",type:"daily",date:"2021-03-05",changes:{custom:"Example"}}],
  };
  const counts = {};
  for (const [key,rows] of Object.entries(data)) {
    counts[key] = rows.length;
    await old.table(key).bulkAdd(rows);
  }
  old.close();
  const upgraded = createDatabase(old.name);
  try {
    const raw = parseBackup(JSON.stringify({format:"trace",version:1,schemaVersion:4,exportedAt:at,data,counts}));
    await restore(raw,await restore(raw));
    expect((await createBackup()).data).toEqual((await createBackup(upgraded)).data);
    for (const [key,rows] of Object.entries(data)) expect(await upgraded.table(key).toArray()).toEqual(expect.arrayContaining(rows));
    expect(await upgraded.observations.count()).toBe(0);
  } finally { await upgraded.delete(); }
});

it("restores linked episodes, updates, snapshots and incomplete edits into a fresh database", async () => {
  await seedDailyQuestionsIfNeeded();
  const original = await link("saved");
  const episode = await db.symptomEvents.get(original.eventId);
  await saveSymptomEvent(episode, {updates:[{observedAt:at,note:"Example",severity:0}]});
  await db.drafts.add({id:"edit",type:"current",date,time:"07:15",label:"Other",original,
    changes:stiffness.answers,definitions:stiffness.snapshots});
  const file = parseBackup(JSON.stringify(await createBackup()));
  const fresh = createDatabase("fresh-phase1");
  try {
    await restore(file,await restore(file,null,fresh),fresh);
    expect((await createBackup(fresh)).data).toEqual(file.data);
    expect((await restore(file,null,fresh)).observations.identical).toEqual(["saved"]);
    file.data.observations[0].answers["now-stiffness"] = 11;
    expect(() => parseBackup(JSON.stringify(file))).toThrow();
  } finally { await fresh.delete(); }
});

it("blocks stale replacement or deletion of questions from another tab", async () => {
  await saveQuestions("","Draft");
  await saveQuestions("Draft","Revised");
  await expect(saveQuestions("Draft","")).rejects.toThrow(/another tab/);
  await expect(saveQuestions("Draft","Stale")).rejects.toThrow(/another tab/);
  expect((await db.drafts.get("appointment-questions")).text).toBe("Revised");
});

it("prevents deletion from stranding an unfinished edit", async () => {
  const original = await saveObservation(null,stiffness);
  await db.drafts.put({type:"current",id:"work",original});
  await expect(deleteRecord(original)).rejects.toThrow(/unfinished edit/);
  expect(await db.observations.count()).toBe(1);
  expect(await db.drafts.count()).toBe(1);
});

it("checks resumed drafts against other tabs on autosave, discard and submit", async () => {
  const first={id:"shared"};
  const row={id:first.id,type:"current",changes:{}};
  await updateDraft(first,row);
  const other={...first};
  await updateDraft(first,{...row,changes:{"now-stiffness":4}});
  await expect(updateDraft(other,row)).rejects.toThrow(/another tab/);
  await expect(updateDraft(other)).rejects.toThrow(/another tab/);
  await expect(saveObservation(null,stiffness,other)).rejects.toThrow(/another tab/);
  expect(await db.observations.count()).toBe(0);
  await saveObservation(null,stiffness,first);
  expect(await db.drafts.count()).toBe(0);
  await expect(updateDraft(other,row)).rejects.toThrow(/another tab/);
});
