export const sampleDailyLogs = [
  {
    id: "daily-2026-06-16",
    type: "daily",
    date: "2026-06-16",
    createdAt: "2026-06-16T20:15:00",
    answers: {
      "pain-severity": 6,
      "energy-level": 7,
      "sleep-quality": 4,
      movement: "Helped",
      "daily-impact": "Moderately",
      comments:
        "Morning stiffness lasted about an hour. Felt better after gentle movement, but fatigue was high in the afternoon.",
    },
  },
  {
    id: "daily-2026-06-17",
    type: "daily",
    date: "2026-06-17",
    createdAt: "2026-06-17T19:45:00",
    answers: {
      "pain-severity": 4,
      "energy-level": 5,
      "sleep-quality": 6,
      movement: "No clear effect",
      "daily-impact": "A little",
      comments:
        "Less pain than yesterday. Still felt foggy and had trouble concentrating in the morning.",
    },
  },
];

export const sampleSymptomEvents = [
  {
    id: "event-headache-001",
    type: "symptom-event",
    symptomName: "Headache",
    startedAt: "2026-06-17T17:00:00",
    severity: 7,
    location: "Left side of head",
    context: ["Screen time", "Busy day"],
    comments:
      "Started around 5pm after working at the computer. Needed to rest in a dark room.",
  },
  {
    id: "event-digestion-001",
    type: "symptom-event",
    symptomName: "Stomach pain",
    startedAt: "2026-06-18T13:30:00",
    severity: 5,
    location: "Lower abdomen",
    context: ["After lunch"],
    comments:
      "Cramping started about 30 minutes after eating. Not sure if related to food.",
  },
];