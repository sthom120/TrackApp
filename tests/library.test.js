import { it, expect, afterEach } from "vitest";
import { dailyQuestions } from "../src/data/dailyQuestions";
import { applySuggestions, configure, eventConfig, libraryFor, revise, validateValue, profiles } from "../src/data/library";
import { dailyChanges, visibleQuestions } from "../src/data/records";
import { personalSummaries } from "../src/data/insights";
import { createDatabase, db, resolveSymptom, saveConfiguration, saveSymptomEvent, seedDailyQuestionsIfNeeded } from "../src/data/traceDb";
import { createBackup, parseBackup, restore, recordsCsv } from "../src/data/backup";

const prefs = {id:"settings",brief:false,favourites:["Existing"],reminderDays:14};
const item = {id:"custom",custom:true,state:"enabled",quick:true,category:"Activity",name:"Distance",order:2};
const first = {id:"length",symptomId:item.id,label:"Distance today",type:"quantity",unit:"km",
  scope:"daily",importance:"essential",isActive:true,order:1};
const configured = configure(prefs,item,true);
const later = {...first,unit:"m"};
afterEach(async () => { await Promise.all(db.tables.map(t => t.clear())); });

it.each(Object.keys(profiles))("previews %s without automatically enabling unselected measurements", name => {
  const before = libraryFor(prefs,dailyQuestions);
  const result = applySuggestions(prefs,dailyQuestions,name,[]);
  expect(result.updates).toEqual([]);
  expect(result.prefs).toMatchObject(prefs);
  expect(libraryFor(result.prefs,dailyQuestions)).toEqual(before);
});

it("combines profiles by ID and preserves a paused customisation and other preferences", () => {
  const custom = {...dailyQuestions[0],label:"My wording",isActive:false};
  const a = applySuggestions(configured,[custom],"Digestive symptoms",["suggested-nausea"]);
  expect(a.updates.map(q => q.id)).toEqual(["suggested-nausea"]);
  const b = applySuggestions(a.prefs,[custom,...a.updates],"Medication and side effects",["suggested-nausea","suggested-dizziness"]);
  const {measurements} = libraryFor(b.prefs,[custom,...a.updates,...b.updates]);
  expect(b.updates.map(q => q.id)).toEqual(["suggested-dizziness"]);
  expect(measurements.filter(q => q.id === "suggested-nausea")).toHaveLength(1);
  expect(measurements.find(q => q.id === custom.id)).toMatchObject(custom);
  expect(b.prefs.favourites).toEqual(["Existing","Distance"]);
  expect(b.prefs.reminderDays).toBe(14);
  expect(libraryFor({...b.prefs,profiles:[]},[...a.updates,...b.updates]).questions.some(q => q.id === "suggested-nausea")).toBe(true);
});

it("keeps custom identity across favourite renames and rejects duplicate names", () => {
  const renamed = configure(configured,{...item,name:"Steps"});
  expect(renamed.favourites).toEqual(["Existing","Steps"]);
  const {library,questions} = libraryFor(renamed,[first]);
  expect(library.filter(s => s.name === "Steps").map(s => s.id)).toEqual(["custom"]);
  expect(questions[0].symptomName).toBe("Steps");
  expect(() => configure(renamed,{...item,name:"  PAIN "})).toThrow(/unique/);
});

it("orders questions, filters low energy and leaves archived answers unchanged", () => {
  const stored = [dailyQuestions[0],first,{...first,id:"other",order:2,importance:"useful"}];
  const {questions} = libraryFor(configured,stored);
  expect(questions.slice(0,2).map(q => q.id)).toEqual(["length","other"]);
  expect(visibleQuestions(questions,true).some(q => q.id === "other")).toBe(false);
  const original = dailyChanges(null,questions,{length:"0"});
  for (const state of ["paused","archived"]) {
    const active = libraryFor(configure(configured,{...item,state}),stored).questions;
    expect(active.some(q => q.symptomId === item.id)).toBe(false);
    expect(dailyChanges(original,active,{length:"9"})).toEqual(original);
  }
});

it("versions semantic edits but retains identity for ordering and visibility", () => {
  for (const patch of [{unit:"m"},{label:"Other meaning"},{scope:"event"},{type:"rating"},{type:"scale",guide:{minLabel:"Low",maxLabel:"High",descriptors:[]}}]) {
    const [old,next] = revise(first,{...first,...patch});
    expect(old.archived).toBe(true);
    expect(next.id).not.toBe(first.id);
    expect(next.replaces).toBe(first.id);
  }
  expect(revise(first,{...first,order:9,isActive:false})).toHaveLength(1);
});

it("separates units and contexts, counts categorical values and excludes missing values", () => {
  const row = (q,value) => ({type:q.scope,...dailyChanges(null,[q],{[q.id]:value})});
  const groups = personalSummaries([row(first,"0"),row(first,"2"),row(first,"Unknown"),row(first,null),
    row(later,"100"),row({...first,scope:"current"},"4"),row({...first,type:"yesno"},"Yes")]);
  expect(groups.map(g => [g.average,g.n])).toEqual([[1,2],[100,1],[4,1],[null,0]]);
});

it.each([["duration","-1"],["duration","1h"],["rating","11"],["count","0.5"],["count","-2"],["quantity","1e309"]])(
  "rejects invalid %s values such as %s", (type,value) => {
    expect(() => validateValue({...first,type},value)).toThrow();
    for (const v of ["0","","Unknown","Not applicable","No symptom"]) expect(() => validateValue({...first,type},v)).not.toThrow();
  });

it("keeps original episode updates and definitions through edits and resolution", async () => {
  const config = eventConfig(item,[{...first,scope:"event"}]);
  const update = {observedAt:"2021-01-02T01:00:00Z",severity:0,note:"Earlier"};
  const e = await saveSymptomEvent(null,{...config,ongoing:true,startedAt:"2021-01-01T00:00:00Z",
    symptomName:item.name,updates:[update]});
  await expect(saveSymptomEvent(e,{updates:[]})).rejects.toThrow(/earlier/);
  await expect(saveSymptomEvent(e,{ongoing:false,endedAt:"2021-01-01T02:00:00Z"})).rejects.toThrow(/times/);
  await db.drafts.add({id:"pending",type:e.type,original:e});
  await expect(resolveSymptom(e)).rejects.toThrow(/unfinished/);
  await db.drafts.clear();
  await saveConfiguration(prefs,configure(configured,{...item,state:"archived"}),[later]);
  const edited = await saveSymptomEvent(e,{comments:"Changed"});
  await expect(resolveSymptom(e)).rejects.toThrow(/changed/);
  const done = await resolveSymptom(edited);
  expect(done.updates).toEqual([update]);
  expect(done.eventQuestions[0].unit).toBe("km");
});

it("restores configured definitions and rejects collisions, missing units and invalid snapshots", async () => {
  await seedDailyQuestionsIfNeeded();
  await saveConfiguration(prefs,configured,[first]);
  const q = await db.dailyQuestions.get(first.id);
  await db.dailyLogs.add({id:"a",date:"2021-01-01",type:"daily",...dailyChanges(null,[q],{length:"0"})});
  const file = parseBackup(JSON.stringify(await createBackup()));
  expect(recordsCsv(file.data.dailyLogs)).toContain("0 km");
  const fresh = createDatabase("library-roundtrip");
  try {
    await restore(file,await restore(file,null,fresh),fresh);
    expect((await createBackup(fresh)).data).toEqual(file.data);
    for (const change of [
      f => f.preferences[0].library.push(item),
      f => f.dailyQuestions.find(q => q.id === "length").unit = "",
      f => f.dailyLogs[0].snapshots.length.unit = "m",
      f => f.dailyLogs[0].answers.length = "abc",
      f => f.preferences[0].library[0].id = "pain",
    ]) {
      const copy = structuredClone(file);
      change(copy.data);
      expect(() => parseBackup(JSON.stringify(copy))).toThrow();
    }
  } finally { await fresh.delete(); }
});
