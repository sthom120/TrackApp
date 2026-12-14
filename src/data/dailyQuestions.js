export const dailyQuestions = [
  {
    id: "pain-severity",
    label: "How was your pain today?",
    type: "scale",
    scaleId: "pain",
    importance: "essential",
    isActive: true,
  },
  {
    id: "energy-level",
    label: "How severe was your fatigue today?",
    type: "scale",
    scaleId: "fatigue",
    importance: "essential",
    isActive: true,
  },
  {
    id: "morning-stiffness",
    label: "Morning stiffness duration",
    type: "choice",
    options: ["None", "Less than 15 minutes", "15–30 minutes", "30–60 minutes",
      "1–2 hours", "More than 2 hours", "Ongoing", "Unsure"],
    importance: "essential",
    isActive: true,
  },
  {
    id: "sleep-quality",
    label: "How was your sleep last night?",
    type: "scale",
    scaleId: "sleep",
    importance: "useful",
    isActive: true,
  },
  {
    id: "movement",
    label: "Did movement, stretching, or exercise affect your symptoms?",
    type: "choice",
    options: ["Helped", "Made worse", "No clear effect", "Did not try"],
    importance: "useful",
    isActive: true,
  },
  {
    id: "daily-impact",
    label: "Did symptoms affect your normal activities today?",
    type: "choice",
    options: ["No", "A little", "Moderately", "A lot"],
    importance: "essential",
    isActive: true,
  },
  {
    id: "comments",
    label: "Any comments about today?",
    type: "text",
    importance: "useful",
    isActive: true,
  },
];

export const observationLabels = ["On waking", "Morning", "Afternoon", "Evening", "Other"];

// Overlay defaults at read time. Only explicit configuration changes need storage.
export const additions = [
  ...["pain", "fatigue", "stiffness"].map(symptomId => ({
    id: "now-" + symptomId, symptomId, scaleId: symptomId, type: "scale",
    label: "How severe is your " + symptomId + " right now?", importance: "essential",
  })),
  { id: "now-sleep", type: "scale", scaleId: "sleep", label: "How did you sleep before this check-in?" },
  { id: "now-other", type: "text", label: "Any other symptoms right now?" },
  { id: "now-notes", type: "text", label: "Notes" },
].map(q => ({ scope: "current", importance: "useful", isActive: true, ...q })).concat([
  { id: "day-stiffness", symptomId: "stiffness", scaleId: "stiffness", type: "scale",
    label: "How severe was your stiffness overall today?", importance: "essential", isActive: false },
  { id: "day-wellbeing", type: "choice", label: "How was your general wellbeing today?",
    options: ["Very poor", "Poor", "Fair", "Good", "Very good"], importance: "useful", isActive: false },
]);
