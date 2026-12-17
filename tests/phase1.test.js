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

const episodeStart = eventInstant(date,"07:00");
const lateUpdate = {observedAt:at,note:"Later",severity:5};
async function trackedEpisode(updates=[]) {
  return saveSymptomEvent(null,{symptomName:"Stiffness",symptomId:"stiffness",startedAt:episodeStart,ongoing:true,updates});
}

it.each(["update","link"])("rejects a duration that ends before a later %s", async kind => {
  const episode = await trackedEpisode(kind==="update" ? [lateUpdate] : []);
  if (kind==="link") await link("later");
  await expect(saveSymptomEvent(episode,{ongoing:false,minutes:5})).rejects.toThrow(/episode times/i);
  expect(await db.symptomEvents.get(episode.id)).toEqual(episode);
});

it.each(["update","link"])("rejects an imported exact duration before a later %s", async kind => {
  await seedDailyQuestionsIfNeeded();
  await trackedEpisode(kind==="update" ? [lateUpdate] : []);
  if (kind==="link") await link("later");
  const file = await createBackup();
  Object.assign(file.data.symptomEvents[0],{ongoing:false,minutes:5});
  expect(() => parseBackup(JSON.stringify(file))).toThrow(/episode times/i);
});

it("deletes the episode and preserves the check-in without the link", async () => {
  const episode = await trackedEpisode();
  const original = await link("kept");
  await deleteRecord(episode);
  const kept = await db.observations.get(original.id);
  expect(kept.eventId).toBeNull();
  expect(kept.revision).toBe(original.revision+1);
  expect(kept.snapshots).toEqual(original.snapshots);
  expect(kept.answers).toEqual(original.answers);
  expect(await db.symptomEvents.count()).toBe(0);
});

it("rejects a backup referring to an absent episode", async () => {
  await seedDailyQuestionsIfNeeded();
  await link("orphan");
  const file = await createBackup();
  file.data.symptomEvents=[];
  file.counts.symptomEvents=0;
  expect(() => parseBackup(JSON.stringify(file))).toThrow(/missing episode/i);
});

it("accepts the exact end boundary and checks later edits in both directions", async () => {
  const episode = await trackedEpisode([lateUpdate]);
  const original = await link("at-end");
  await expect(saveSymptomEvent(episode,{ongoing:false,endedAt:eventInstant(date,"07:14")})).rejects.toThrow(/episode times/i);
  const ended = await saveSymptomEvent(episode,{ongoing:false,minutes:15});
  expect(ended.endedAt).toBeUndefined();
  await expect(saveObservation(original,{...stiffness,observedAt:eventInstant(date,"07:16")})).rejects.toThrow(/episode times/i);
  expect(await db.observations.get(original.id)).toEqual(original);
  await expect(saveSymptomEvent(null,{symptomName:"Example",startedAt:at,minutes:0,
    updates:[{...lateUpdate,observedAt:eventInstant(date,"07:16")}]})).rejects.toThrow(/episode times/i);
});

it("preserves estimates and unknown durations without deriving an end instant", async () => {
  await seedDailyQuestionsIfNeeded();
  const episode = await trackedEpisode([lateUpdate]);
  await link("later");
  const estimate = await saveSymptomEvent(episode,{ongoing:false,minutes:2,approxDuration:true});
  const unknown = await saveSymptomEvent(estimate,{minutes:null,approxDuration:false});
  const approximateStart = await saveSymptomEvent(unknown,{minutes:2,approxStart:true});
  const noStart = await saveSymptomEvent(approximateStart,{startedAt:null,approxStart:false,observedDate:date});
  for (const row of [estimate,unknown,approximateStart,noStart]) {
    expect(row.endedAt).toBeUndefined();
    expect(row.endDay).toBeUndefined();
    const file = await createBackup();
    file.data.symptomEvents=[row];
    expect(parseBackup(JSON.stringify(file)).data.symptomEvents[0]).toEqual(row);
  }
});

it("guards linked drafts and refuses stale edits and discarded links after deletion", async () => {
  const episode = await trackedEpisode();
  const original = await link("first");
  const second = await link("second");
  const edit = {id:"wip",type:"current",original};
  await db.drafts.add(edit);
  await expect(deleteRecord(episode)).rejects.toThrow(/linked check-in edit/);
  expect(await db.observations.get(second.id)).toEqual(second);
  expect(await db.drafts.get(edit.id)).toEqual(edit);
  await db.drafts.delete(edit.id);
  const newer = await saveSymptomEvent(episode,{comments:"Newer"});
  await expect(deleteRecord(episode)).rejects.toThrow(/changed/);
  await deleteRecord(newer);
  expect((await db.observations.toArray()).map(o => o.eventId)).toEqual([null,null]);
  await expect(updateDraft({id:edit.id},edit)).rejects.toThrow(/changed/);
  await expect(saveObservation(original,stiffness)).rejects.toThrow();
  await expect(deleteRecord(second)).rejects.toThrow(/changed/);
  expect(await db.drafts.count()).toBe(0);
});

it("rolls back the unlink if deleting the episode fails", async () => {
  const episode = await trackedEpisode();
  const original = await link("rollback");
  const fail = () => { throw new Error("Synthetic failure"); };
  db.symptomEvents.hook("deleting",fail);
  try {
    await expect(deleteRecord(episode)).rejects.toThrow(/Synthetic failure/);
  } finally {
    db.symptomEvents.hook("deleting").unsubscribe(fail);
  }
  expect(await db.symptomEvents.get(episode.id)).toEqual(episode);
  expect(await db.observations.get(original.id)).toEqual(original);
});

it("round trips unlinked records and rejects absent parents even without file preview", async () => {
  await seedDailyQuestionsIfNeeded();
  const episode = await trackedEpisode();
  await link("former");
  const file = await createBackup();
  await deleteRecord(episode);
  const target = createDatabase("unlink-fresh");
  try {
    const clean = parseBackup(JSON.stringify(await createBackup()));
    await restore(clean,await restore(clean,null,target),target);
    expect((await createBackup(target)).data).toEqual(clean.data);
    file.data.symptomEvents=[];
    file.counts.symptomEvents=0;
    await expect(restore(file,null,target)).rejects.toThrow(/missing episode/i);
  } finally { await target.delete(); }
});

it("skips a linked check-in when its parent conflicts with a local episode", async () => {
  await seedDailyQuestionsIfNeeded();
  const episode = await trackedEpisode();
  const original = await link("conflict");
  const file = await createBackup();
  await deleteRecord(original);
  await saveSymptomEvent(episode,{comments:"Local edit"});
  const plan = await restore(file);
  expect(plan.symptomEvents.conflicts).toEqual([episode.id]);
  expect(plan.observations.conflicts).toEqual([original.id]);
  await restore(file,plan);
  expect(await db.observations.count()).toBe(0);
});
