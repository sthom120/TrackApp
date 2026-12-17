// @vitest-environment jsdom
import { afterEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import App from "../src/App";
import DailyLogForm from "../src/components/DailyLogForm";
import QuickSymptomLogForm from "../src/components/QuickSymptomLogForm";
import RecordDetails from "../src/components/RecordDetails";
import DataPrivacy from "../src/components/DataPrivacy";
import { additions, dailyQuestions } from "../src/data/dailyQuestions";
import { dailyChanges } from "../src/data/records";
import * as storage from "../src/data/traceDb";

const now = new Date("2026-12-12T22:35Z");
const change = (field, value) => fireEvent.change(field, { target: { value } });
const button = name => screen.getByRole("button", { name });
const score = (name, n) => fireEvent.click(within(screen.getByRole("group", { name })).getByRole("button", { name: String(n) }));
const start = async () => fireEvent.click(await screen.findByRole("button", { name: "Daily reflection" }));
const click = name => fireEvent.click(screen.getByRole("button", { name }));

afterEach(async () => {
  cleanup();
  vi.restoreAllMocks();
  await storage.db.observations.clear();
  await storage.db.drafts.clear();
  await storage.db.treatments.clear();
  await storage.db.preferences.clear();
  await storage.db.dailyLogs.clear();
  await storage.db.symptomEvents.clear();
  await storage.db.dailyQuestions.clear();
});

async function savedCheckIn() {
  return storage.saveDailyLog(null, {
    date: "2020-01-03",
    ...dailyChanges(null, dailyQuestions, { "pain-severity": 0, comments: "Keep this note" }),
  });
}

it("resumes a date-only draft after remount and moves the check-in without changing answers", async () => {
  const original = await savedCheckIn();
  render(<App />);
  click("History");
  fireEvent.click(await screen.findByRole("button", { name: "Edit" }));
  change(screen.getByLabelText("Reflection date"), "2020-01-02");
  await waitFor(async () => expect(await storage.db.drafts.toArray()).toMatchObject([
    { date: "2020-01-02", changes: {}, definitions: {}, original: { id: original.id } },
  ]));
  cleanup();
  render(<App />);
  fireEvent.click(await screen.findByRole("button", { name: "Resume" }));
  expect(screen.getByLabelText("Reflection date").value).toBe("2020-01-02");
  const confirm = vi.spyOn(window, "confirm").mockReturnValue(true);
  click("Update daily log");
  await screen.findByText("Changes saved.");
  expect(confirm).toHaveBeenCalledOnce();
  const [moved] = await storage.db.dailyLogs.toArray();
  expect(await storage.db.dailyLogs.count()).toBe(1);
  expect(moved).toMatchObject({ id: original.id, date: "2020-01-02", createdAt: original.createdAt });
  expect(moved.answers).toEqual(original.answers);
  expect(moved.snapshots).toEqual(original.snapshots);
  expect(await storage.db.drafts.count()).toBe(0);
});

it("resumes an older date-only draft without definitions", async () => {
  const original = await savedCheckIn();
  await storage.db.drafts.add({ id: "old", type: "daily", date: "2020-01-02", original, changes: {} });
  render(<App />);
  fireEvent.click(await screen.findByRole("button", { name: "Resume" }));
  expect(screen.getByLabelText("Reflection date").value).toBe("2020-01-02");
  expect(screen.getByText(/0\/10 No pain/)).toBeTruthy();
});

it("rejects a date-only move to an occupied day and keeps both records and the draft", async () => {
  const original = await savedCheckIn();
  const other = await storage.saveDailyLog(null, { date: "2020-01-01", answers: { comments: "Other" } });
  vi.spyOn(window, "confirm").mockReturnValue(true);
  render(<App />);
  click("History");
  fireEvent.click((await screen.findAllByRole("button", { name: "Edit" }))[0]);
  change(screen.getByLabelText("Reflection date"), other.date);
  click("Update daily log");
  expect((await screen.findByRole("alert")).textContent).toMatch(/already a check-in/);
  expect(await storage.db.dailyLogs.bulkGet([original.id, other.id])).toEqual([original, other]);
  expect(await storage.db.drafts.toArray()).toMatchObject([{ original: { id: original.id }, date: other.date }]);
  expect(screen.getByLabelText("Reflection date").value).toBe(other.date);
});

it("keeps a failed symptom draft, locks repeated submits and clears only after success", async () => {
  const pending = Promise.withResolvers();
  const save = vi.spyOn(storage, "saveSymptomEvent").mockReturnValueOnce(pending.promise);
  render(<QuickSymptomLogForm now={now} />);
  const name = screen.getByLabelText(/What happened/);
  change(name, "Headache");
  click("Save symptom event");
  fireEvent.submit(name.form);
  expect(save).toHaveBeenCalledTimes(1);
  expect(name.value).toBe("Headache");
  expect(screen.getByRole("status").textContent).toContain("Saving");
  pending.reject(new Error("Storage full"));
  await screen.findByRole("alert");
  expect(name.value).toBe("Headache");
  click("Save symptom event");
  await screen.findByText("Symptom event saved.");
  expect(name.value).toBe("");
  expect(await storage.db.symptomEvents.toArray()).toMatchObject([
    { symptomName: "Headache", severity: null, startedAt: now.toISOString() },
  ]);
});

it("retains failed daily input and only writes visible, answered questions", async () => {
  const save = vi.spyOn(storage, "saveDailyLog").mockRejectedValueOnce(new Error("Write failed"));
  render(<DailyLogForm now={now} questions={dailyQuestions} entries={[]} />);
  expect(screen.getAllByText("Unanswered")).toHaveLength(2);
  score(/How was your pain/, 0);
  click("Detailed");
  score(/How was your sleep/, 4);
  click("Low energy");
  click("Save reflection");
  await screen.findByRole("alert");
  expect(screen.getByText(/0\/10 No pain/)).toBeTruthy();
  expect(save.mock.calls[0][1]).toMatchObject({ date: "2026-12-13" });
  expect(save.mock.calls[0][1].answers).toEqual({ "pain-severity": 0 });
  click("Detailed");
  expect(screen.getByText(/4\/10/)).toBeTruthy();
});

it("shows older custom answers, including unknown IDs and genuine zero", () => {
  render(<RecordDetails record={{
    type: "daily", legacy: true, answers: { custom: "Before lunch", other: 0 },
    snapshots: { custom: { label: "When?" } },
  }} />);
  expect(screen.getByText("When?").parentElement.textContent).toContain("Before lunch");
  expect(screen.getByText("other").parentElement.textContent).toContain("0");
});

it("keeps drafts on navigation, updates a backdated log in place and confirms deletion", async () => {
  const confirm = vi.spyOn(window, "confirm").mockReturnValueOnce(false).mockReturnValueOnce(true);
  render(<App />);
  await start();
  change(screen.getByLabelText("Reflection date"), "2020-01-01");
  score(/How was your pain/, 0);
  click("Today");
  click("Other symptoms");
  change(screen.getByLabelText(/What happened/), "Migraine");
  click("History");
  click("Today");
  await screen.findByText(/Migraine ·/);
  const resume = async name => fireEvent.click(within((await screen.findByText(name)).closest("article")).getByText("Resume"));
  await resume(/Migraine ·/);
  expect(screen.getByLabelText(/What happened/).value).toBe("Migraine");
  click("Today");
  await resume(/Daily reflection ·/);
  expect(screen.getByText(/0\/10/)).toBeTruthy();
  click("Save reflection");
  await screen.findByText("Changes saved.");
  click("History");
  fireEvent.click(await screen.findByRole("button", { name: "Edit" }));
  score(/How was your pain/, 6);
  click("Update daily log");
  await waitFor(async () => {
    expect(await storage.db.dailyLogs.toArray()).toMatchObject([
      { date: "2020-01-01", answers: { "pain-severity": 6 }, revision: 2 },
    ]);
  });
  await screen.findByText("Changes saved.");
  click("Delete");
  expect(confirm).toHaveBeenCalledTimes(1);
  expect(await storage.db.dailyLogs.count()).toBe(1);
  click("Delete");
  await screen.findByText("Entry deleted.");
  expect(await storage.db.dailyLogs.count()).toBe(0);
});

it("edits an older event through Timeline, preserving its instant and clearing severity", async () => {
  vi.spyOn(window, "scrollTo").mockImplementation(() => {});
  await storage.saveSymptomEvent(null, {
    symptomName: "Cold", startedAt: "2020-06-01T23:50:32.000Z", severity: 5,
  });
  render(<App />);
  await screen.findByRole("button", { name: "Daily reflection" });
  click("History");
  click("Edit");
  const editor = within(screen.getByText("Edit symptom event").closest("form"));
  change(editor.getByLabelText(/What happened/), "Cough");
  click("Clear severity");
  click("Update symptom event");
  await screen.findByText("Changes saved.");
  expect(await storage.db.symptomEvents.toArray()).toMatchObject([
    { symptomName: "Cough", startedAt: "2020-06-01T23:50:32.000Z", severity: null },
  ]);
});

it("rolls over an idle check-in at local midnight but keeps an unfinished day pinned", () => {
  const before = new Date("2026-12-12T13:59:59Z");
  const after = new Date("2026-12-12T14:00:00Z");
  const form = time => <DailyLogForm questions={dailyQuestions} entries={[]} now={time} />;
  const { rerender } = render(form(before));
  const date = screen.getByLabelText("Reflection date");
  expect(date.value).toBe("2026-12-12");
  rerender(form(after));
  expect(date.value).toBe("2026-12-13");
  score(/How was your pain/, 2);
  rerender(form(new Date("2026-12-13T14:00:00Z")));
  expect(date.value).toBe("2026-12-13");
});

it("keeps ambiguous older entries separate and lets the user edit just one", async () => {
  vi.spyOn(window, "scrollTo").mockImplementation(() => {});
  await storage.db.dailyLogs.bulkAdd(["a", "b"].map(id => ({
    id, date: "2020-01-01", answers: { comments: id }, legacy: true,
  })));
  render(<App />);
  await start();
  change(screen.getByLabelText("Reflection date"), "2020-01-01");
  expect(screen.getByText(/Multiple older entries/)).toBeTruthy();
  click("History");
  fireEvent.click(screen.getAllByRole("button", { name: "Edit" })[0]);
  click("Detailed");
  change(screen.getByRole("textbox", { name: /Any comments about today/ }), "Revised");
  click("Update daily log");
  await screen.findByText("Changes saved.");
  const logs = await storage.db.dailyLogs.toArray();
  expect(logs.map(log => log.answers.comments)).toEqual(["Revised", "b"]);
});

it("quick logs a symptom with no implied severity and resolves it in History", async () => {
  render(<App />);
  fireEvent.click(await screen.findByRole("button", { name: "Pain" }));
  click("Ongoing");
  click("Save symptom event");
  await screen.findByText("Changes saved.");
  const [saved] = await storage.db.symptomEvents.toArray();
  expect(saved).toMatchObject({ symptomName: "Pain", severity: null, ongoing: true });
  expect(await storage.db.drafts.count()).toBe(0);
  click("History");
  fireEvent.click(await screen.findByRole("button", { name: "Mark resolved" }));
  await screen.findByText("Marked resolved.");
  const updated = await storage.db.symptomEvents.get(saved.id);
  expect(updated.ongoing).toBe(false);
  expect(updated.endedAt).toMatch(/Z$/);
});

it("starts low energy, records stiffness and remembers detailed preference", async () => {
  render(<App />);
  await start();
  expect(button("Low energy").getAttribute("aria-pressed")).toBe("true");
  expect(screen.queryByText(/How was your sleep/)).toBeNull();
  click("15–30 minutes");
  click("Detailed");
  click("Save reflection");
  await screen.findByText("Changes saved.");
  expect((await storage.db.dailyLogs.toArray())[0].answers).toEqual({ "morning-stiffness": "15–30 minutes" });
  cleanup();
  render(<App />);
  fireEvent.click(await screen.findByRole("button", { name: "Edit daily reflection" }));
  expect(button("Detailed").getAttribute("aria-pressed")).toBe("true");
  expect(button("15–30 minutes").getAttribute("aria-pressed")).toBe("true");
});

it("recovers location-specific sides and relief observations after remount", async () => {
  render(<App />);
  fireEvent.click(await screen.findByRole("button", { name: "Joint swelling" }));
  fireEvent.click(screen.getByText("Location & sensations"));
  click("Knees");
  click("Hands");
  change(screen.getByLabelText("Knees · side"), "Left");
  change(screen.getByLabelText("Hands · side"), "Right");
  fireEvent.click(screen.getByText("Context & relief"));
  click("Ice");
  change(screen.getByLabelText(/Ice · observed/), "Helped");
  cleanup();
  render(<App />);
  fireEvent.click(await screen.findByRole("button", { name: "Resume" }));
  click("Save symptom event");
  await screen.findByText("Changes saved.");
  expect(await storage.db.symptomEvents.toArray()).toMatchObject([{
    sites: { Knees: "Left", Hands: "Right" }, relief: { Ice: "Helped" },
  }]);
});

it("reuses a treatment name and preserves a missed event without a dose", async () => {
  render(<App />);
  fireEvent.click(await screen.findByRole("button", { name: "Log treatment" }));
  change(screen.getByLabelText("Treatment name"), "Example");
  change(screen.getByLabelText("Status"), "Missed");
  click("Save treatment");
  await screen.findByText("Changes saved.");
  expect(await storage.db.treatments.toArray()).toMatchObject([{ name: "Example", action: "Missed", dose: "" }]);
  click("Log treatment");
  fireEvent.click(await screen.findByRole("button", { name: "Example" }));
  expect(screen.getByLabelText("Treatment name").value).toBe("Example");
});

it("recovers a daily zero after remount and confirms discard", async () => {
  render(<App />);
  await start();
  score(/How was your pain/, 0);
  cleanup();
  render(<App />);
  fireEvent.click(await screen.findByRole("button", { name: "Resume" }));
  expect(screen.getByText(/0\/10 No pain/)).toBeTruthy();
  click("Today");
  vi.spyOn(window, "confirm").mockReturnValueOnce(false).mockReturnValueOnce(true);
  click("Discard");
  expect(await storage.db.drafts.count()).toBe(1);
  click("Discard");
  await waitFor(async () => expect(await storage.db.drafts.count()).toBe(0));
});

it("keeps a saved custom scale's original endpoints after editing the question", async () => {
  render(<App />);
  await screen.findByRole("button", { name: "Daily reflection" });
  click("More");
  click("Add question");
  change(screen.getByLabelText("Question label"), "My scale");
  change(screen.getByLabelText("Type"), "scale");
  change(screen.getByLabelText("0 means"), "None");
  change(screen.getByLabelText("10 means"), "Maximum");
  click("Save question");
  await screen.findByText("My scale");
  click("Today");
  await start();
  click("Detailed");
  score("My scale", 3);
  click("Save reflection");
  await screen.findByText("Changes saved.");
  const q = (await storage.db.dailyQuestions.toArray()).find(q => q.label === "My scale");
  await storage.updateDailyQuestion({ ...q, label: "Changed", guide: { ...q.guide, maxLabel: "Different" } });
  click("History");
  expect(await screen.findByText("My scale")).toBeTruthy();
  expect(screen.getByText(/10 = Maximum/)).toBeTruthy();
});

it("preserves exact resolution time on note edits and renders markup as text", async () => {
  const event = { id: "precise", type: "symptom-event", symptomName: "Example",
    startedAt: "2026-01-01T06:32:15.123Z", endedAt: "2026-01-01T06:32:45.987Z" };
  await storage.db.symptomEvents.add(event);
  render(<QuickSymptomLogForm now={now} editing={event} />);
  const note = "<img src=x onerror=alert(1)>";
  change(screen.getByLabelText(/Notes/), note);
  click("Update symptom event");
  await screen.findByText("Symptom event saved.");
  const saved = await storage.db.symptomEvents.get(event.id);
  expect(saved.endedAt).toBe(event.endedAt);
  const view = render(<RecordDetails record={saved}/>);
  expect(view.container.textContent).toContain(note);
  expect(view.container.querySelector("img")).toBeNull();
});

it("shows yesterday’s ongoing event and appends severity and notes without replacing prior ratings", async () => {
  const earlier = {observedAt:"2021-03-04T10:00:00Z", severity:4, note:"First"};
  const original = await storage.saveSymptomEvent(null, {
    symptomName:"Stiffness", startedAt:"2021-03-03T23:00:00Z", severity:6, ongoing:true, updates:[earlier],
  });
  render(<App/>);
  fireEvent.click(await screen.findByRole("button",{name:"Update severity or add observation"}));
  score("Severity now",0);
  change(screen.getByLabelText("Add observation"),"Second");
  click("Update symptom event");
  await screen.findByText("Changes saved.");
  expect(await storage.db.symptomEvents.get(original.id)).toMatchObject({
    severity:6, ongoing:true, updates:[earlier,{severity:0,note:"Second"}],
  });
});

it("saves split hours and minutes and exports after removing the exact onset", async () => {
  const { createBackup, parseBackup } = await import("../src/data/backup");
  render(<QuickSymptomLogForm now={new Date("2025-01-02T04:00Z")}/>);
  change(screen.getByLabelText(/What happened/),"Example");
  change(screen.getByLabelText("Hours"),"2");
  change(screen.getByLabelText("Minutes"),"05");
  click("Save symptom event");
  await screen.findByText("Symptom event saved.");
  const [event] = await storage.db.symptomEvents.toArray();
  expect(event.minutes).toBe(125);
  expect(event.offsetMinutes).toBeDefined();
  await storage.saveSymptomEvent(event,{startedAt:null,observedDate:"2025-01-02"});
  await storage.db.dailyQuestions.bulkPut(dailyQuestions);
  const file = parseBackup(JSON.stringify(await createBackup()));
  expect(file.data.symptomEvents[0].offsetMinutes).toBeUndefined();
});

it("cannot relabel a Pain shortcut as Fatigue under the Pain identity", async () => {
  render(<App/>);
  fireEvent.click(await screen.findByRole("button",{name:"Pain"}));
  change(screen.getByLabelText(/What happened/),"Fatigue");
  click("Save symptom event");
  expect((await screen.findByRole("alert")).textContent).toMatch(/belongs to Pain/);
  expect(await storage.db.symptomEvents.count()).toBe(0);
  change(screen.getByLabelText(/What happened/)," PAIN ");
  click("Save symptom event");
  await screen.findByText("Changes saved.");
  expect(await storage.db.symptomEvents.toArray()).toMatchObject([
    {symptomName:"PAIN",symptomId:"pain",severityGuide:{name:"Pain"}},
  ]);
});

it("uses the library identity through a display rename without replacing an episode's guide", async () => {
  const guide={name:"Earlier",minLabel:"Easy",maxLabel:"Hard",descriptors:[]};
  const editing=await storage.saveSymptomEvent(null,{symptomName:"Old name",symptomId:"stable-id",severityGuide:guide,
    startedAt:"2021-01-01T00:00Z",severity:4});
  render(<QuickSymptomLogForm now={now} editing={editing} library={[{id:"stable-id",name:"Revised name"}]}/>);
  change(screen.getByLabelText(/What happened/),"Different symptom");
  click("Update symptom event");
  await screen.findByRole("alert");
  expect(await storage.db.symptomEvents.get(editing.id)).toEqual(editing);
  change(screen.getByLabelText(/What happened/),"Revised name");
  click("Update symptom event");
  await screen.findByText("Symptom event saved.");
  expect(await storage.db.symptomEvents.get(editing.id)).toMatchObject({
    symptomId:"stable-id",symptomName:"Revised name",severityGuide:guide,severity:4,
  });
});

it("keeps new free-text symptoms under their own identity", async () => {
  render(<App/>);
  fireEvent.click(await screen.findByRole("button",{name:"Other symptoms"}));
  change(screen.getByLabelText(/What happened/),"Example feeling");
  click("Save symptom event");
  await screen.findByText("Changes saved.");
  const [example]=await storage.db.symptomEvents.toArray();
  expect(example.symptomId).toBe("example feeling");
  expect(example.severityGuide).toBeUndefined();
  expect(example.eventQuestions).toEqual([]);
});

async function linkedCheckIn() {
  await storage.seedDailyQuestionsIfNeeded();
  return storage.saveObservation(null, {
    observedAt:"2021-03-03T07:15:00.000Z", label:"On waking",
    ...dailyChanges(null,additions,{"now-stiffness":4}),
  }, undefined, null, "now-stiffness");
}

it("explains deletion, allows cancellation and keeps the check-in in History", async () => {
  const original = await linkedCheckIn();
  const confirm = vi.spyOn(window,"confirm").mockReturnValueOnce(false).mockReturnValueOnce(true);
  render(<App/>);
  fireEvent.click(await screen.findByRole("button",{name:"History"}));
  const episode = (await screen.findByRole("heading",{name:"Stiffness"})).closest("article");
  const remove = within(episode).getByRole("button",{name:"Delete"});
  fireEvent.click(remove);
  expect(confirm).toHaveBeenCalledWith(expect.stringContaining("Linked check-ins will be kept and unlinked"));
  expect(await storage.db.observations.get(original.id)).toEqual(original);
  fireEvent.click(remove);
  await screen.findByText("Entry deleted.");
  await waitFor(() => expect(screen.queryByText(/Linked episode/)).toBeNull());
  expect(screen.getByRole("heading",{name:/Current check-in/})).toBeTruthy();
  expect((await storage.db.observations.get(original.id)).eventId).toBeNull();
});

it("offers recovery for an older orphan without confirming a restorable backup", async () => {
  const original = await linkedCheckIn();
  await storage.db.symptomEvents.clear();
  const confirm = vi.spyOn(window,"confirm").mockReturnValue(true);
  const download = vi.spyOn(HTMLAnchorElement.prototype,"click").mockImplementation(() => {});
  render(<DataPrivacy entries={[]} preferences={{}}/>);
  fireEvent.click(screen.getByText("Data and privacy"));
  click("Export full JSON backup");
  expect((await screen.findByRole("alert")).textContent).toMatch(/missing episode.*cannot be restored/);
  expect(confirm).toHaveBeenCalledWith(expect.stringContaining("for recovery"));
  expect(download).toHaveBeenCalledOnce();
  expect(screen.queryByText("I saved the JSON file")).toBeNull();
  expect(await storage.db.observations.get(original.id)).toEqual(original);
});
