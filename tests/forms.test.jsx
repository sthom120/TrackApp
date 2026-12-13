// @vitest-environment jsdom
import { afterEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import App from "../src/App";
import DailyLogForm from "../src/components/DailyLogForm";
import QuickSymptomLogForm from "../src/components/QuickSymptomLogForm";
import RecordDetails from "../src/components/RecordDetails";
import { dailyQuestions } from "../src/data/dailyQuestions";
import * as storage from "../src/data/traceDb";

const now = new Date("2026-12-12T22:35Z");
const change = (field, value) => fireEvent.change(field, { target: { value } });
const click = name => fireEvent.click(screen.getByRole("button", { name }));

afterEach(async () => {
  cleanup();
  vi.restoreAllMocks();
  await storage.db.dailyLogs.clear();
  await storage.db.symptomEvents.clear();
  await storage.db.dailyQuestions.clear();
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
  const pain = screen.getByLabelText(/How was your pain/);
  expect(pain.value).toBe("");
  change(pain, "0");
  change(screen.getByLabelText(/How was your sleep/), "4");
  click("Low energy");
  click("Save daily log");
  await screen.findByRole("alert");
  expect(pain.value).toBe("0");
  expect(save.mock.calls[0][1]).toMatchObject({ date: "2026-12-13" });
  expect(save.mock.calls[0][1].answers).toEqual({ "pain-severity": 0 });
  click("Standard");
  expect(screen.getByLabelText(/How was your sleep/).value).toBe("4");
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
  const day = await screen.findByLabelText("Check-in date");
  change(day, "2020-01-01");
  const pain = screen.getByLabelText(/How was your pain/);
  change(pain, "0");
  const symptom = screen.getByLabelText(/What happened/);
  change(symptom, "Migraine");
  click("Timeline");
  click("Today");
  expect(screen.getByLabelText(/What happened/).value).toBe("Migraine");
  expect(screen.getByLabelText(/How was your pain/).value).toBe("0");
  click("Save daily log");
  await screen.findByRole("button", { name: "Update daily log" });
  change(pain, "6");
  click("Update daily log");
  await waitFor(async () => {
    expect(await storage.db.dailyLogs.toArray()).toMatchObject([
      { date: "2020-01-01", answers: { "pain-severity": 6 }, revision: 2 },
    ]);
  });
  click("Timeline");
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
  await screen.findByLabelText("Check-in date");
  click("Timeline");
  click("Edit");
  const editor = within(screen.getByText("Edit symptom event").closest("form"));
  change(editor.getByLabelText(/What happened/), "Cough");
  change(editor.getByLabelText(/How intense/), "");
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
  const date = screen.getByLabelText("Check-in date");
  expect(date.value).toBe("2026-12-12");
  rerender(form(after));
  expect(date.value).toBe("2026-12-13");
  change(screen.getByLabelText(/How was your pain/), "2");
  rerender(form(new Date("2026-12-13T14:00:00Z")));
  expect(date.value).toBe("2026-12-13");
});

it("keeps ambiguous older entries separate and lets the user edit just one", async () => {
  vi.spyOn(window, "scrollTo").mockImplementation(() => {});
  await storage.db.dailyLogs.bulkAdd(["a", "b"].map(id => ({
    id, date: "2020-01-01", answers: { comments: id }, legacy: true,
  })));
  render(<App />);
  change(await screen.findByLabelText("Check-in date"), "2020-01-01");
  expect(screen.getByText(/Multiple older entries/)).toBeTruthy();
  click("Timeline");
  fireEvent.click(screen.getAllByRole("button", { name: "Edit" })[0]);
  change(screen.getByLabelText(/Any comments about today/), "Revised");
  click("Update daily log");
  await screen.findByText("Changes saved.");
  const logs = await storage.db.dailyLogs.toArray();
  expect(logs.map(log => log.answers.comments)).toEqual(["Revised", "b"]);
});
