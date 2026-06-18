import { useState } from "react";

import ChoiceQuestion from "./ChoiceQuestion";
import ScaleQuestion from "./ScaleQuestion";
import TextQuestion from "./TextQuestion";

import { dailyQuestions } from "../data/dailyQuestions";
import { scaleGuides } from "../data/scaleGuides";

function createInitialAnswers() {
  const answers = {};

  dailyQuestions.forEach((question) => {
    if (question.type === "scale") {
      answers[question.id] = 5;
    }

    if (question.type === "choice") {
      answers[question.id] = "";
    }

    if (question.type === "text") {
      answers[question.id] = "";
    }
  });

  return answers;
}

function DailyLogForm({ onSave }) {
  const [answers, setAnswers] = useState(createInitialAnswers);

  function updateAnswer(questionId, value) {
    setAnswers((currentAnswers) => ({
      ...currentAnswers,
      [questionId]: value,
    }));
  }

  function handleSubmit(event) {
    event.preventDefault();

    const dailyLog = {
      id: `daily-${Date.now()}`,
      type: "daily",
      date: new Date().toISOString().slice(0, 10),
      createdAt: new Date().toISOString(),
      answers,
    };

    onSave(dailyLog);
    setAnswers(createInitialAnswers());
  }

  return (
    <form className="daily-log-form" onSubmit={handleSubmit}>
      <div className="form-heading">
        <h2>Daily check-in</h2>
        <p>
          Answer what you can. You can keep this brief or add comments if they
          help.
        </p>
      </div>

      {dailyQuestions
        .filter((question) => question.isActive)
        .map((question) => {
          if (question.type === "scale") {
            return (
              <ScaleQuestion
                key={question.id}
                question={question}
                value={answers[question.id]}
                onChange={updateAnswer}
                scaleGuide={scaleGuides[question.scaleId]}
              />
            );
          }

          if (question.type === "choice") {
            return (
              <ChoiceQuestion
                key={question.id}
                question={question}
                value={answers[question.id]}
                onChange={updateAnswer}
              />
            );
          }

          if (question.type === "text") {
            return (
              <TextQuestion
                key={question.id}
                question={question}
                value={answers[question.id]}
                onChange={updateAnswer}
              />
            );
          }

          return null;
        })}

      <button className="primary-button" type="submit">
        Save daily log
      </button>
    </form>
  );
}

export default DailyLogForm;