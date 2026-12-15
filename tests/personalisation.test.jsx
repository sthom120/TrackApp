// @vitest-environment jsdom
import { afterEach, it, expect } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { db, seedDailyQuestionsIfNeeded, saveConfiguration, saveSymptomEvent, resolveSymptom } from "../src/data/traceDb";
import { configure, eventConfig, libraryFor } from "../src/data/library";
import { createBackup, parseBackup } from "../src/data/backup";
import { localDate, snapshot } from "../src/data/records";
import App from "../src/App";
import Measurement from "../src/components/Measurement";
import TodayPage from "../src/pages/TodayPage";

const prefs = {id:"settings",brief:true,favourites:[]};
const symptom = {id:"walk",custom:true,name:"Distance",category:"Activity",state:"enabled",quick:true,order:1};
const q = {id:"walk-now",label:"Distance so far",scope:"current",type:"quantity",unit:"km",
  symptomId:"walk",isActive:true,importance:"essential",order:1};
const click = async name => fireEvent.click(await screen.findByRole("button",{name}));
afterEach(async () => {
  cleanup();
  await Promise.all(db.tables.map(t => t.clear()));
});

it("recovers a paused, archived draft with its old unit and genuine zero", async () => {
  await seedDailyQuestionsIfNeeded();
  await saveConfiguration(prefs,configure(prefs,{...symptom,state:"archived"}),[{...q,archived:true,isActive:false}]);
  await db.drafts.add({id:"unfinished",type:"current",date:localDate(new Date("2020-03-01")),time:"12:00",
    label:"Morning",changes:{[q.id]:"0"},definitions:{[q.id]:snapshot(q)}});
  render(<App/>);
  await click("Resume");
  expect(screen.getByRole("textbox",{name:"Distance so far km"}).value).toBe("0");
  await click("Save check-in");
  await screen.findByText("Changes saved.");
  expect((await db.observations.toArray())[0]).toMatchObject({answers:{"walk-now":"0"},snapshots:{"walk-now":{unit:"km"}}});
  expect(await db.drafts.count()).toBe(0);
});

it("keeps episode data and appends a custom rating after the library changes", async () => {
  await seedDailyQuestionsIfNeeded();
  const eventQuestion = {...q,id:"walk-event",scope:"event",label:"Distance now"};
  const config = eventConfig(symptom,[eventQuestion]);
  const saved = await saveSymptomEvent(null,{...config,ongoing:true,symptomName:"Distance",startedAt:"2021-01-01T01:15:00Z",
    answers:{"walk-event":"2"},snapshots:{"walk-event":snapshot(eventQuestion)}});
  await saveConfiguration(prefs,configure(prefs,{...symptom,name:"Other",state:"paused"}),[eventQuestion]);
  render(<App/>);
  await click("Update severity or add observation");
  const input = screen.getByRole("textbox",{name:"Distance now km"});
  expect(input.value).toBe("");
  fireEvent.change(input,{target:{value:"0"}});
  await click("Update symptom event");
  await screen.findByText("Changes saved.");
  const changed = await db.symptomEvents.get(saved.id);
  expect(changed.answers).toEqual({"walk-event":"2"});
  expect(changed.updates[0].answers).toEqual({"walk-event":"0"});
  const resolved = await resolveSymptom(changed);
  expect(resolved.updates).toEqual(changed.updates);
  const file = parseBackup(JSON.stringify(await createBackup()));
  expect(file.data.symptomEvents[0].updates[0].snapshots["walk-event"].unit).toBe("km");
});

it("supports no active check-ins without hiding ongoing events or treatment logging", () => {
  const {library} = libraryFor(prefs,[]);
  render(<TodayPage now={new Date()} preferences={prefs} library={library.map(s => ({...s,state:"paused"}))}
    questions={[]} entries={[{type:"symptom-event",id:"a",ongoing:true,symptomName:"Example",startedAt:"2020-02-02T00:00:00Z"}]}
    drafts={[]}/>);
  expect(screen.queryByText("Record now")).toBeNull();
  expect(screen.getByText(/Check-ins paused/)).toBeTruthy();
  expect(screen.getByText("Mark resolved")).toBeTruthy();
  expect(screen.getByText("Log treatment")).toBeTruthy();
});

it("supports a single detailed measurement with no essential questions", async () => {
  await seedDailyQuestionsIfNeeded();
  const {measurements} = libraryFor(prefs,await db.dailyQuestions.toArray());
  await saveConfiguration(prefs,configure(prefs,symptom),[
    ...measurements.map(m => ({...m,isActive:false})),{...q,importance:"useful"},
  ]);
  render(<App/>);
  await click("Record now");
  expect(screen.getAllByRole("textbox")).toHaveLength(1);
  const input = screen.getByRole("textbox",{name:"Distance so far km"});
  fireEvent.change(input,{target:{value:"abc"}});
  await click("Save check-in");
  await screen.findByRole("alert");
  expect(input.value).toBe("abc");
  await waitFor(async () => expect(await db.drafts.count()).toBe(1));
  expect(await db.observations.count()).toBe(0);
});

it.each([
  ["yesno","Yes"],["choice","Option A"],["multiple","Option B"],["context","Walking"],["relief","Helped"],
])("renders accessible %s choices without a default", (type,option) => {
  const changes = [];
  render(<Measurement question={{...q,type,options:["Option A","Option B"]}} onChange={(_,v) => changes.push(v)}/>);
  const target = screen.getByRole("button",{name:option});
  expect(target.getAttribute("aria-pressed")).toBe("false");
  fireEvent.click(target);
  expect(changes[0]).toEqual(["multiple","context"].includes(type) ? [option] : option);
});
