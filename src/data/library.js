import { symptoms } from "./options";
import { additions, dailyQuestions } from "./dailyQuestions";
import { newId, snapshot, symptomKey } from "./records";

export const scopes = { current:"Current check-in", daily:"Daily reflection", event:"Symptom event" };
export const types = {
  scale:"Severity (0–10)", rating:"Numerical rating", duration:"Duration (minutes)", count:"Frequency / count",
  yesno:"Yes or no", choice:"Single choice", multiple:"Multiple choice", quantity:"Number with unit",
  body:"Body location and side", context:"Context and possible triggers", relief:"Relief or response", text:"Notes",
};

// These canonical keys match Phase 1 episode IDs. Display names may change
// through preferences without changing these keys or profile membership.
const categories = {
  "General wellbeing":["sleep quality","sleep duration","energy","mood","general wellbeing","daily functioning"],
  "Pain and mobility":["pain","stiffness","joint swelling","muscle weakness","mobility difficulties"],
  "Neurological and cognitive":["headache","dizziness","brain fog","concentration difficulties","numbness or tingling"],
  Digestive:["nausea","bloating","abdominal discomfort","reflux","constipation","diarrhoea","digestive symptoms"],
  "Mental wellbeing":["anxiety","stress","irritability","feeling overwhelmed"],
  Other:["fatigue","breathlessness","medication side effects","other symptoms"],
};

export const profiles = {
  "General wellbeing":["sleep quality","sleep duration","energy","mood","general wellbeing","daily functioning"],
  "Chronic pain":["pain","fatigue","sleep quality","daily functioning"],
  "Joint and mobility symptoms":["stiffness","pain","joint swelling","mobility difficulties"],
  Fatigue:["fatigue","energy","brain fog","sleep duration"],
  "Digestive symptoms":["nausea","bloating","abdominal discomfort","reflux","constipation","diarrhoea"],
  "Headaches and migraine":["headache","nausea","dizziness"],
  "Mental wellbeing":["mood","anxiety","stress","irritability","feeling overwhelmed"],
  "Medication and side effects":["medication side effects","nausea","dizziness"],
  "Build my own":[],
};

const owners = {
  "pain-severity":"pain", "energy-level":"fatigue", "morning-stiffness":"stiffness",
  "now-sleep":"sleep quality", "sleep-quality":"sleep quality", "day-wellbeing":"general wellbeing",
  "daily-impact":"daily functioning",
};

export const defaults = Object.entries(categories).flatMap(([category,ids]) =>
  ids.map(id => {
    const order = symptoms.findIndex(name => symptomKey(name) === id);
    return {
      id, name:id[0].toUpperCase() + id.slice(1), category,
      state:order >= 0 || Object.values(owners).includes(id) ? "enabled" : "paused",
      quick:order >= 0, order:order >= 0 ? order : 100,
    };
  }));

export function suggested(item) {
  const {id} = item;
  const name = defaults.find(s => s.id === id)?.name ?? item.name;
  const wellbeing = defaults.find(s => s.id === id)?.category === "General wellbeing";
  const type = id === "sleep duration" ? "duration" : wellbeing ? "rating" : "scale";
  const scope = wellbeing ? "daily" : "current";
  const standard = [...dailyQuestions,...additions].filter(q => (q.symptomId ?? owners[q.id]) === id);
  if (standard.length) return standard;
  return [{ id:"suggested-" + id, symptomId:id, type, scope, isActive:false, importance:"useful",
    label:name + (wellbeing ? " today" : " right now"),
    ...(type === "duration" ? {unit:"min"} : {}),
  }];
}

export function libraryFor(prefs, stored) {
  const items = new Map(defaults.map(s => [s.id,s]));
  for (const name of prefs.favourites) {
    const id = symptomKey(name);
    if (prefs.library?.some(s => symptomKey(s.name) === id)) continue;
    if (!items.has(id)) items.set(id,{ id,name,category:"Custom",custom:true,state:"enabled",quick:true,order:100 });
    else items.set(id,{...items.get(id),quick:true,state:"enabled"});
  }
  for (const item of prefs.library ?? []) items.set(item.id,item);
  const library = [...items.values()].sort((a,b) => a.order - b.order);
  const questions = new Map(stored.map(q => [q.id,q]));
  for (const q of additions) if (!questions.has(q.id)) questions.set(q.id,q);
  for (const item of library) {
    if (item.custom) continue;
    for (const q of suggested(item)) {
      if (!questions.has(q.id) && q.id.startsWith("suggested-")) questions.set(q.id,q);
    }
  }
  const measurements = [...questions.values()].map(q => {
    const symptomId = q.symptomId ?? (Object.hasOwn(owners,q.id) ? owners[q.id] : undefined);
    const item = items.get(symptomId);
    return item ? {...q,symptomId,symptomName:item.name} : q;
  }).sort((a,b) => (a.order ?? 100) - (b.order ?? 100));
  const active = measurements.filter(q => !q.archived && (!q.symptomId || items.get(q.symptomId)?.state === "enabled"));
  return { library, measurements, questions:active };
}

export function configure(prefs, item, favourite) {
  const library = (prefs.library ?? []).filter(s => s.id !== item.id);
  const catalog = libraryFor(prefs,[]).library;
  const old = catalog.find(s => s.id === item.id);
  const name = item.name.trim();
  if (!name || catalog.some(s => s.id !== item.id && symptomKey(s.name) === symptomKey(name))) {
    throw new Error("Choose a unique name or use the existing symptom.");
  }
  const favourites = prefs.favourites.map(n => n === old?.name ? name : n);
  if (favourite && !favourites.includes(name)) favourites.push(name);
  if (favourite === false && favourites.includes(name)) favourites.splice(favourites.indexOf(name),1);
  return {...prefs, favourites, library:[...library,{...item,name}]};
}

// Profiles only add the explicitly checked suggestions. Forgetting a shortcut
// never disables the user's independently configured measurements.
export function applySuggestions(prefs, stored, profile, selection) {
  const {library,measurements} = libraryFor(prefs,stored);
  const names = profiles[profile];
  const updates = [];
  let next = {...prefs, profiles:[...new Set([...(prefs.profiles ?? []),profile])]};
  for (const s of library.filter(s => names.includes(s.id))) {
    const choices = measurements.filter(q => q.symptomId === s.id && selection.includes(q.id) && !q.archived);
    if (!choices.length) continue;
    if (s.state !== "enabled") next = configure(next,{...s,state:"enabled"});
    for (const q of choices) if (!q.isActive) updates.push({...q,isActive:true});
  }
  return {prefs:next, updates};
}

export function semanticKey(q) {
  const guide = snapshot(q).guide;
  return JSON.stringify([q.meaningLabel ?? q.label,q.scope ?? "daily",q.symptomId,q.type,q.unit,q.options,q.scaleId,
    guide && [guide.minLabel,guide.maxLabel,guide.descriptors.map(d => [d.value,d.label])]]);
}

export function revise(previous,next,cosmetic=false) {
  if (previous) {
    const original = previous.meaningLabel ?? previous.label;
    const candidate = {...next,meaningLabel:original};
    if ((cosmetic || previous.label === next.label) && semanticKey(previous) === semanticKey(candidate)) {
      return [candidate];
    }
    next = {...next,meaningLabel:next.label};
  }
  if (!previous || semanticKey(previous) === semanticKey(next)) return [next];
  return [{...previous,archived:true,isActive:false},
    {...next,id:newId(),replaces:previous.id,archived:false}];
}

export function eventConfig(item, questions) {
  if (!item) return {};
  return { symptomId:item.id, eventQuestions:questions.filter(q => q.scope === "event" &&
    q.symptomId === item.id && q.isActive).map(snapshot), hideSeverity:item.severity === false,
    eventGuide:item.guide };
}

export const numeric = ["rating","count","duration","quantity"];
export const special = ["Unknown","Not applicable","No symptom"];
export function validateValue(q,value) {
  if (!numeric.includes(q.type) || value == null || value === "" || special.includes(value) ||
      (q.type === "duration" && value === "Ongoing")) return;
  const n = Number(value);
  if (!/^-?(?:\d+\.?\d*|\.\d+)$/.test(String(value)) || !Number.isFinite(n) ||
    (q.type === "count" && (!Number.isSafeInteger(n) || n < 0)) ||
    (q.type === "duration" && n < 0) || (q.type === "rating" && (n < 0 || n > 10))) {
    throw new Error("Check the number for “" + q.label + "”.");
  }
  if (q.type === "quantity" && !q.unit?.trim()) throw new Error("A unit is required.");
}

export function measurementFields(data,name,q) {
  const type = data.get("type");
  const fields = {type};
  if (type === "quantity") {
    fields.unit = data.get("unit").trim();
    if (!fields.unit || fields.unit.length > 32) throw new Error("Enter a unit up to 32 characters.");
  }
  if (type === "duration") fields.unit = "min";
  if (["choice","multiple"].includes(type)) {
    fields.options = [...new Set(data.get("options").split("\n").map(v => v.trim()).filter(Boolean))];
    if (fields.options.length < 2 || fields.options.some(v => special.includes(v))) {
      throw new Error("Provide at least two distinct options. Other answers are included separately.");
    }
  }
  if (type === "scale") {
    const minLabel = data.get("min").trim(), maxLabel = data.get("max").trim();
    if (!minLabel || !maxLabel) throw new Error("Enter both scale endpoints.");
    const descriptors = data.get("anchors").split("\n").filter(s => s.trim()).map(line => {
      const match = line.trim().match(/^(10|[0-9])\s+(.+)$/);
      if (!match) throw new Error("Start each description with a score from 0 to 10 followed by a space.");
      return {value:Number(match[1]),label:match[2]};
    });
    if (new Set(descriptors.map(d => d.value)).size !== descriptors.length) throw new Error("Use each score once.");
    fields.guide = { name:q && snapshot(q).guide?.name || name, minLabel,maxLabel,descriptors };
    if (q?.scaleId) fields.scaleId = q.scaleId;
  }
  return fields;
}
