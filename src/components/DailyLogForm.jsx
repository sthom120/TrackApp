import { useEffect, useState } from "react";

import ChoiceQuestion from "./ChoiceQuestion";
import ScaleQuestion from "./ScaleQuestion";
import TextQuestion from "./TextQuestion";

import { getDailyQuestions } from "../data/traceDb";
import { scaleGuides } from "../data/ScaleGuides";

function createInitialAnswers(questions) {
  const answers = {};

  questions.forEach((question) => {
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
  const [questions, setQuestions] = useState([]);
  const [answers, setAnswers] = useState({});
  const [loggingMode, setLoggingMode] = useState("standard");
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    async function loadQuestions() {
      const savedQuestions = await getDailyQuestions();

      setQuestions(savedQuestions);
      setAnswers(createInitialAnswers(savedQuestions));
      setIsLoading(false);
    }

    loadQuestions();
  }, []);

  const visibleQuestions = questions.filter((question) => {
    if (!question.isActive) {
      return false;
    }

    if (loggingMode === "low-energy") {
      return question.importance === "essential";
    }

    return true;
  });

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
    setAnswers(createInitialAnswers(questions));
  }

  if (isLoading) {
    return (
      <div className="daily-log-form">
        <p>Loading daily check-in questions...</p>
      </div>
    );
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

      <div className="mode-toggle" aria-label="Choose logging mode">
        <button
          type="button"
          className={
            loggingMode === "standard"
              ? "mode-button active"
              : "mode-button"
          }
          onClick={() => setLoggingMode("standard")}
        >
          Standard
        </button>

        <button
          type="button"
          className={
            loggingMode === "low-energy"
              ? "mode-button active"
              : "mode-button"
          }
          onClick={() => setLoggingMode("low-energy")}
        >
          Low energy
        </button>
      </div>

      <p className="mode-helper">
        {loggingMode === "low-energy"
          ? `Low energy mode is showing ${visibleQuestions.length} essential questions only.`
          : `Standard mode is showing ${visibleQuestions.length} active questions.`}
      </p>

      {visibleQuestions.length === 0 ? (
        <p>No active daily questions. You can reactivate questions in Setup.</p>
      ) : (
        visibleQuestions.map((question) => {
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
        })
      )}

      <button className="primary-button" type="submit">
        Save daily log
      </button>
    </form>
  );
}

export default DailyLogForm;
