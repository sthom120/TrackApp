// @vitest-environment jsdom
import { it, expect, afterEach } from "vitest";
import { cleanup, render, fireEvent, within } from "@testing-library/react";
import { insights, windowStart } from "../src/data/insights";
import ReportPage from "../src/pages/ReportPage";

afterEach(cleanup);

const daily = (date, answers, legacy = false) => ({ type: "daily", date, answers, legacy });
const stats = insights([
  daily("2026-01-01", { "pain-severity": 0 }),
  daily("2026-01-02", { "pain-severity": 4, "energy-level": 0, "morning-stiffness": "None", "daily-impact": "No" }),
  daily("2026-01-03", { "pain-severity": 5 }, true),
  daily("2026-01-04", { "pain-severity": 7 }),
  daily("2026-01-04", { "pain-severity": 8 }),
  daily("2026-01-08", { "pain-severity": 9 }),
  { type: "symptom-event", id: "event", symptomName: "Pain", startedAt: "2025-12-31T14:01:00Z",
    ongoing: true, sites: { Hands: "Left" }, comments: "Optional note" },
], "2026-01-01", "2026-01-07");

it("uses inclusive local ranges, preserves zeros and excludes legacy and duplicate days", () => {
  expect(windowStart("2026-01-03", 7)).toBe("2025-12-28");
  expect(stats.days).toBe(7);
  expect(stats.excluded).toBe(3);
  expect(stats.pain.average).toBe(2);
  expect(stats.fatigue.points).toHaveLength(1);
  expect(stats.fatigue.average).toBe(0);
  expect(stats.complete).toBe(1);
  expect(stats.locations).toEqual([["Hands",1]]);
  expect(stats.ongoing).toHaveLength(1);
  expect(insights([], stats.from, stats.to).pain.average).toBeNull();
});

it("previews only selected sections, questions and symptom notes", () => {
  const view = render(<ReportPage stats={stats}/>);
  const report = within(view.getByRole("article"));
  expect(report.getByText(/Patient-recorded/)).toBeTruthy();
  expect(report.queryByText(/Optional note/)).toBeNull();
  fireEvent.click(view.getByLabelText(/Optional note/));
  fireEvent.change(view.getByLabelText("Questions or concerns"), { target: { value: "My question" } });
  expect(report.getByText(/Optional note/)).toBeTruthy();
  expect(report.queryByText("My question")).toBeNull();
  fireEvent.click(view.getByLabelText("Print these questions"));
  expect(report.getByText("My question")).toBeTruthy();
  fireEvent.click(view.getByLabelText("Check-ins and scores"));
  expect(report.queryByText(/Average pain/)).toBeNull();
  fireEvent.click(view.getByLabelText("Symptoms and locations"));
  expect(report.queryByText(/Optional note/)).toBeNull();
  fireEvent.click(view.getByLabelText("Detailed records"));
  expect(report.getByRole("heading",{name:/stiffness/i})).toBeTruthy();
  expect(report.queryByText("pain-severity")).toBeNull();
});

it("reports current scores separately and includes episodes carried in from earlier days", () => {
  const result = insights([
    daily("2021-01-01",{"pain-severity":9}),
    {type:"current",observedAt:"2021-01-01T00:00:00Z",answers:{"now-pain":0}},
    {type:"symptom-event",id:"1",symptomName:"A",startedAt:"2020-12-30T01:00:00Z",ongoing:true},
    {type:"symptom-event",id:"2",symptomName:"B",startedAt:"2020-12-30T01:00:00Z",endedAt:"2021-01-01T01:00:00Z"},
  ],"2021-01-01","2021-01-01");
  const view = render(<ReportPage stats={result}/>);
  const output = view.container.querySelector("article").textContent;
  expect(output).toContain("Mean0.0/10");
  expect(output).toContain("Mean9.0/10");
  expect(output).toContain("Overlapping from earlier dates (2)");
  expect(output).toContain("Still ongoing today among these episodes (1)");
});

it("requires renewed consent and supports individual appointment questions", () => {
  const view = render(<ReportPage stats={stats} appointment={{text:"One\nTwo"}}/>);
  const report = within(view.getByRole("article"));
  expect(report.queryByText(/One/)).toBeNull();
  fireEvent.click(view.getByLabelText("Print these questions"));
  fireEvent.click(view.getByLabelText("Two"));
  expect(report.getByText("One")).toBeTruthy();
  expect(report.queryByText("Two")).toBeNull();
  fireEvent.change(view.getByLabelText("Questions or concerns"),{target:{value:"Private change"}});
  expect(report.queryByText("Private change")).toBeNull();
});
