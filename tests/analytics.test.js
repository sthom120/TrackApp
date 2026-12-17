import { it,expect } from "vitest";
import { position, around, comparison, dayCount, episodeStats, prepare, rangeSummary, reportData,
  shift, statistics, timeGroups, timeline, weighted } from "../src/data/analytics";
import { canonicalMinutes, duration, formatMinutes } from "../src/data/records";
import { revise } from "../src/data/library";

const q = {id:"custom",label:"Clarity",symptomId:"focus",scope:"current",type:"rating",unit:"points"};
const now = (day,value,definition=q,label="") => ({
  id:day+value,type:"current",observedAt:day+"T00:15:00Z",label,
  answers:{[definition.id]:value},snapshots:{[definition.id]:definition},
});
const a = "2024-01-01", b = "2024-01-02", c = "2024-01-03";
const summary = rows => rangeSummary(prepare(rows),a,c);
const episode = (id,fields) => ({id,type:"symptom-event",symptomName:"Example",startedAt:a+"T00:00:00Z",...fields});

it("uses independent expected medians, ranges and finite counts", () => {
  expect(statistics([null,6,2,10,0,NaN])).toEqual({mean:4.5,median:4,min:0,max:10,n:4});
  expect(statistics([8,1,2]).median).toBe(2);
  expect(statistics([])).toEqual({n:0,min:null,max:null,mean:null,median:null});
  expect(weighted([{day:a,number:0}]).days.mean).toBe(0);
});

it("weights ten readings on a single day once, and never fills the missing day", () => {
  const s = summary([...Array.from({length:10},() => now(a,"2")),now(c,"10"),now(c,"Unknown"),now(c,null)]);
  const g = s.groups[0];
  expect(g.observations.n).toBe(11);
  expect(g.observations.mean).toBeCloseTo(30/11);
  expect(g.observations.median).toBe(2);
  expect(g.days).toEqual({mean:6,median:6,min:2,max:10,n:2});
  expect(g.daily.map(d => d.day)).toEqual([a,c]);
  expect(g.excluded).toEqual([["Unknown",1]]);
  expect(s.recorded).toBe(2);
  expect(s.days).toBe(3);
});

it("separates built-in contexts, scale directions, historical units and archived IDs", () => {
  const up = {...q,type:"scale",guide:{minLabel:"Low",maxLabel:"High",descriptors:[]}};
  const down = {...up,guide:{...up.guide,minLabel:"High",maxLabel:"Low"}};
  const s = summary([now(a,0,up),now(a,8,down),now(a,"5",{...q,archived:true}),now(b,"1",{...q,unit:"other"}),
    now(b,4,{...q,type:"scale",id:"now-pain",symptomId:"pain"}),
    {...now(b,7,up),type:"daily",date:b},now(c,6,{...up,id:"replacement"})]);
  expect(s.groups.map(g => g.observations.mean)).toEqual([0,8,5,1,4,7,6]);
});

it("keeps confirmed typo corrections together while always splitting semantic edits", () => {
  const [corrected] = revise(q,{...q,label:"Clarity?"},true);
  expect(corrected.id).toBe(q.id);
  expect(summary([now(a,"3"),now(b,"7",corrected)]).groups).toHaveLength(1);
  for (const patch of [{scope:"daily"},{unit:"minutes"},{type:"count"}]) {
    expect(revise(q,{...q,...patch},true)[1].id).not.toBe(q.id);
  }
});

it("counts categorical selections and laterality without numeric coercion", () => {
  const multi = {...q,type:"multiple"};
  const groups = summary([now(a,["1","2"],multi),now(b,["1"],multi),now(c,["Hand","Left"],{...q,type:"body"}),
    now(c,"7",{...q,type:"text"})]).groups;
  expect(groups[0].categories).toEqual([["1",2],["2",1]]);
  expect(groups[1].categories).toEqual([["Hand · Left",1]]);
  expect(groups.every(g => !g.observations.n)).toBe(true);
});

it("uses only recorded time labels, including unlabelled waking-hour entries", () => {
  const g = summary([now(a,"4",q,"On waking"),now(a,"1"),now(c,"6",q,"Evening")]).groups[0];
  expect(timeGroups(g.points).map(t => [t.label,t.count,t.days.mean])).toEqual([
    ["On waking",1,4],["Evening",1,6],["Unlabelled",1,1],
  ]);
});

it("keeps stored local dates across zones and computes elapsed time across a DST change", () => {
  const r = {...now(b,"2"),localDay:a,offsetMinutes:300};
  expect(rangeSummary(prepare([r]),a,a).current).toBe(1);
  expect(dayCount("2024-03-09","2024-03-11")).toBe(3);
  expect(shift("2024-03-01",-1)).toBe("2024-02-29");
  expect(duration({startedAt:"2024-03-10T01:30:00-05:00",endedAt:"2024-03-10T03:15:00-04:00"}).minutes).toBe(45);
  expect(canonicalMinutes("1:35")).toBe("95");
  expect(formatMinutes(95)).toBe("1 h 35 min");
  expect(Number(canonicalMinutes("2:60"))).toBeNaN();
});

it("counts each episode once, preserves updates and uses full known durations", () => {
  const index = prepare([
    episode("earlier",{startedAt:"2023-12-31T13:30:00Z",endedAt:a+"T01:00:00Z",severity:2,
      updates:[{observedAt:a+"T00:00:00Z",severity:6},{observedAt:a+"T00:30:00Z",severity:0}]}),
    episode("open",{ongoing:true}),episode("unknown",{}),episode("estimate",{minutes:20,approxDuration:true}),
    episode("known",{minutes:30}),episode("outside",{startedAt:"2023-12-01T01:00:00Z",minutes:15}),
  ]);
  const s = episodeStats(index.episodes,a,c);
  expect([s.all.length,s.starts.length,s.earlier.length,s.ongoing.length,s.unknown,s.estimates]).toEqual([5,4,1,1,1,1]);
  expect(s.exact).toEqual({n:2,min:30,max:690,mean:360,median:360});
  expect(index.groups.find(g => g.context === "update").points.map(p => p.number)).toEqual([6,0]);
});

it("compares equal windows, excluding the marker date, including sparse windows", () => {
  const index = prepare([now(a,"2"),now(b,"9"),now(c,"6"),{type:"treatment",name:"Example",markerDate:b,action:"Marker"}]);
  const g = index.groups[0];
  expect(around(g,b,1).map(w => [w.from,w.to,w.days.mean])).toEqual([[a,a,2],[c,c,6]]);
  expect(comparison(g,a,b)[0].days.n).toBe(0);
  expect(timeline(index.treatments,g).map(p => p.day)).toEqual([a,b,b,c]);
});

it("produces a report restricted to the selected series with explicit note consent", () => {
  const s = summary([now(a,"4"),now(b,"secret",{...q,type:"text"}),episode("private",{comments:"sensitive"}),
    {id:"rx",type:"treatment",name:"unrelated",startedAt:b+"T00:00:00Z"}]);
  const selection = {owners:["focus"],keys:s.groups.map(g => g.key),contexts:["current"],episodes:true,notes:[],treatments:[],scores:true};
  const output = reportData(s,selection);
  expect(output.groups).toHaveLength(1);
  expect(JSON.stringify(output)).not.toMatch(/secret|sensitive|unrelated/);
  expect(reportData(s,{...selection,notes:s.notes.map(n => n.id)}).notes.map(n => n.text)).toEqual(["secret"]);
});

it("redacts private fields from selected treatments and episodes and can exclude ongoing episodes", () => {
  const s = summary([episode("1",{comments:"private",location:"private",minutes:30}),
    episode("2",{ongoing:true}),{id:"rx",type:"treatment",name:"Example",comments:"private",startedAt:b+"T00:00:00Z"}]);
  const out = reportData(s,{owners:["example"],episodes:true,ongoing:false,notes:[],keys:[],contexts:[],treatments:["rx"]});
  expect(out.episodes.all).toHaveLength(1);
  expect(out.treatments).toHaveLength(1);
  expect(JSON.stringify(out)).not.toContain("private");
});

it("positions points by elapsed calendar columns and recorded wall time", () => {
  expect(position({day:a},a,"2024-01-10")).toBeCloseTo(.05);
  expect(position({day:"2024-01-09"},a,"2024-01-10")).toBeCloseTo(.85);
  expect(position({day:b,time:Date.parse(a+"T20:00Z"),offset:-600},a,c)).toBeCloseTo(1.25/3);
  expect(position({day:b,time:Date.parse(b+"T08:00Z"),offset:-600},a,c)).toBeCloseTo(1.75/3);
});

it("counts days across only selected answers and distinguishes same-title definitions", () => {
  const s = summary([now(a,"1"),now(c,"4"),now(b,"3",{...q,id:"different"})]);
  const result = reportData(s,{owners:["focus"],keys:[s.groups[0].key],contexts:["current"],notes:[],treatments:[],scores:true});
  expect(result.observations).toBe(2);
  expect(result.coverage).toBe(2);
  expect(s.groups[0].version).not.toBe(s.groups[1].version);
});
