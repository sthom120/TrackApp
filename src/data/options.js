export const symptoms = ["Pain", "Fatigue", "Stiffness", "Joint swelling", "Digestive symptoms", "Dizziness", "Brain fog", "Other symptoms"];
export const locations = ["Neck", "Upper back", "Mid-back / thoracic spine", "Ribs / chest", "Lower back", "SI joints", "Hips", "Shoulders", "Elbows", "Wrists", "Hands", "Knees", "Ankles", "Heels", "Feet", "Other"];
export const descriptors = ["Aching", "Sharp", "Burning", "Stiff", "Tender", "Pressure", "Throbbing"];
export const contexts = ["Walking", "Standing", "Lifting", "Working", "Exercising", "Sitting", "Sleeping", "Driving", "Resting", "After eating", "After medication"];
export const measures = ["Ice", "Heat", "Rest", "Movement", "Stretching", "Elevation", "Medication", "Other"];
export const toggle = (list, item) => list.includes(item) ? list.filter(i => i !== item) : [...list, item];
export const title = record => record.type === "current" ? "Current check-in" + (record.label ? " · " + record.label : "") :
  record.type === "daily" ? (record.reflection || record.changes ? "Daily reflection" : "Earlier daily log") :
  record.type === "treatment" ? record.name || "Treatment" : record.symptomName || "Symptom";
export const formatDay = day => new Date(day + "T12:00").toLocaleDateString("en-AU", {
  weekday: "long", day: "numeric", month: "long", year: "numeric",
});
