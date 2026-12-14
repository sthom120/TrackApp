export const scaleGuides = {
  stiffness: {
    id: "stiffness", name: "Stiffness", minLabel: "No stiffness", maxLabel: "Extremely hard to move",
    descriptors: Array.from({ length: 11 }, (_, value) => ({
      value, label: !value ? "No stiffness" : value <= 3 ? "Mild · slight resistance to movement" :
        value <= 6 ? "Moderate · moving takes effort" : value <= 8 ? "Severe · movement is difficult" :
          "Extreme · very little freedom of movement",
    })),
  },
  pain: {
    id: "pain",
    name: "Pain",
    minLabel: "No pain",
    maxLabel: "Unable to function",
    descriptors: [
      { value: 0, label: "No pain" },
      { value: 1, label: "Very mild, easy to ignore" },
      { value: 2, label: "Mild, noticeable but manageable" },
      { value: 3, label: "Uncomfortable, but not limiting" },
      { value: 4, label: "Distracting, but can continue normal activities" },
      { value: 5, label: "Hard to ignore, slows normal activities" },
      { value: 6, label: "Moderate to strong, affects what I can do" },
      { value: 7, label: "Severe, difficult to function normally" },
      { value: 8, label: "Very severe, most activities are difficult" },
      { value: 9, label: "Extremely severe, can barely function" },
      { value: 10, label: "Unable to function" },
    ],
  },

  fatigue: {
    id: "fatigue",
    name: "Fatigue",
    minLabel: "Full energy",
    maxLabel: "Unable to function",
    descriptors: [
      { value: 0, label: "No fatigue / full energy" },
      { value: 1, label: "Slightly tired" },
      { value: 2, label: "A little low on energy" },
      { value: 3, label: "Tired but managing normally" },
      { value: 4, label: "Noticeably tired, needs more effort" },
      { value: 5, label: "Low energy, slower than usual" },
      { value: 6, label: "Struggling to keep up" },
      { value: 7, label: "Need significant rest" },
      { value: 8, label: "Very limited energy" },
      { value: 9, label: "Barely able to do basic tasks" },
      { value: 10, label: "Unable to function from fatigue" },
    ],
  },

  sleep: {
    id: "sleep",
    name: "Sleep quality",
    minLabel: "Very poor",
    maxLabel: "Excellent",
    descriptors: [
      { value: 0, label: "No sleep or extremely poor sleep" },
      { value: 1, label: "Very poor sleep" },
      { value: 2, label: "Poor sleep" },
      { value: 3, label: "Restless or broken sleep" },
      { value: 4, label: "Below average sleep" },
      { value: 5, label: "Okay sleep" },
      { value: 6, label: "Fairly good sleep" },
      { value: 7, label: "Good sleep" },
      { value: 8, label: "Very good sleep" },
      { value: 9, label: "Great sleep" },
      { value: 10, label: "Excellent sleep" },
    ],
  },
};
