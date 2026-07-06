import { useEffect, useState } from "react";

import { getDailyQuestions, updateDailyQuestion } from "../data/traceDb";

import ScaleGuidePreview from "../components/ScaleGuidePreview";
import { scaleGuides } from "../data/scaleGuides";

function SetupPage() {
  const [questions, setQuestions] = useState([]);
  const [editingQuestionId, setEditingQuestionId] = useState(null);
  const [editedLabel, setEditedLabel] = useState("");
  const [newQuestionLabel, setNewQuestionLabel] = useState("");
  const [newQuestionImportance, setNewQuestionImportance] = useState("useful");

  useEffect(() => {
    async function loadQuestions() {
      const savedQuestions = await getDailyQuestions();
      setQuestions(savedQuestions);
    }

    loadQuestions();
  }, []);

  function startEditing(question) {
    setEditingQuestionId(question.id);
    setEditedLabel(question.label);
  }

  function cancelEditing() {
    setEditingQuestionId(null);
    setEditedLabel("");
  }

  async function saveEditedLabel(question) {
    const trimmedLabel = editedLabel.trim();

    if (!trimmedLabel) {
      return;
    }

    const updatedQuestion = {
      ...question,
      label: trimmedLabel,
    };

    await updateDailyQuestion(updatedQuestion);

    setQuestions((currentQuestions) =>
      currentQuestions.map((currentQuestion) =>
        currentQuestion.id === question.id ? updatedQuestion : currentQuestion
      )
    );

    cancelEditing();
  }

  async function toggleQuestionActive(question) {
    const updatedQuestion = {
      ...question,
      isActive: !question.isActive,
    };

    await updateDailyQuestion(updatedQuestion);

    setQuestions((currentQuestions) =>
      currentQuestions.map((currentQuestion) =>
        currentQuestion.id === question.id ? updatedQuestion : currentQuestion
      )
    );
  }

  async function addNewQuestion(event) {
    event.preventDefault();

    const trimmedLabel = newQuestionLabel.trim();

    if (!trimmedLabel) {
      return;
    }

    const newQuestion = {
      id: `custom-${Date.now()}`,
      label: trimmedLabel,
      type: "text",
      importance: newQuestionImportance,
      isActive: true,
    };

    await updateDailyQuestion(newQuestion);

    setQuestions((currentQuestions) => [...currentQuestions, newQuestion]);
    setNewQuestionLabel("");
    setNewQuestionImportance("useful");
  }

  return (
    <section className="page">
      <p className="page-eyebrow">Setup</p>
      <h1>Customise Trace</h1>

      <p>
        Choose what Trace asks in your daily check-in. These questions can be
        customised so Trace can adapt to what you actually need to track.
      </p>

      <div className="settings-section">
        <div className="settings-section-heading">
          <h2>Add a daily question</h2>
          <p>
            Start with a simple text question. Scale and choice question setup
            can be added later.
          </p>
        </div>

        <form className="add-question-form" onSubmit={addNewQuestion}>
          <div className="form-question">
            <label htmlFor="new-question-label">
              <span className="question-label">Question label</span>
              <span className="question-helper">
                Example: Did anything unusual happen today?
              </span>
            </label>

            <input
              id="new-question-label"
              type="text"
              value={newQuestionLabel}
              placeholder="Write your new question"
              onChange={(event) => setNewQuestionLabel(event.target.value)}
            />
          </div>

          <div className="form-question">
            <label htmlFor="new-question-importance">
              <span className="question-label">Importance</span>
              <span className="question-helper">
                Essential questions appear in low-energy mode.
              </span>
            </label>

            <select
              id="new-question-importance"
              value={newQuestionImportance}
              onChange={(event) => setNewQuestionImportance(event.target.value)}
            >
              <option value="essential">Essential</option>
              <option value="useful">Useful</option>
              <option value="detailed">Detailed</option>
            </select>
          </div>

          <button className="primary-button" type="submit">
            Add question
          </button>
        </form>
      </div>

      <div className="settings-section">
        <div className="settings-section-heading">
          <h2>Daily log questions</h2>
          <p>
            These questions control what appears in the daily check-in and
            low-energy mode.
          </p>
        </div>

        <div className="question-settings-list">
          {questions.map((question) => {
            const isEditing = editingQuestionId === question.id;

            return (
              <article className="question-settings-card" key={question.id}>
                <div>
                  {isEditing ? (
                    <div className="edit-question-form">
                      <label htmlFor={`edit-${question.id}`}>
                        <span className="question-label">Question label</span>
                      </label>

                      <input
                        id={`edit-${question.id}`}
                        type="text"
                        value={editedLabel}
                        onChange={(event) => setEditedLabel(event.target.value)}
                      />

                      <div className="settings-actions">
                        <button
                          className="small-button"
                          type="button"
                          onClick={() => saveEditedLabel(question)}
                        >
                          Save
                        </button>

                        <button
                          className="small-button secondary"
                          type="button"
                          onClick={cancelEditing}
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <h3>{question.label}</h3>

                      <p>
                        Type: <strong>{question.type}</strong>
                        <br />
                        Importance: <strong>{question.importance}</strong>
                        <br />
                        Status:{" "}
                        <strong>
                          {question.isActive ? "Active" : "Paused"}
                        </strong>
                      </p>

                      <div className="settings-actions">
                        <button
                          className="small-button"
                          type="button"
                          onClick={() => startEditing(question)}
                        >
                          Edit label
                        </button>

                        <button
                          className="small-button secondary"
                          type="button"
                          onClick={() => toggleQuestionActive(question)}
                        >
                          {question.isActive ? "Pause question" : "Reactivate"}
                        </button>
                      </div>
                    </>
                  )}
                </div>

                {question.scaleId && (
                  <p className="question-pill">Scale: {question.scaleId}</p>
                )}

                {question.options && (
                  <div className="question-options-preview">
                    <p>Options:</p>
                    <ul>
                      {question.options.map((option) => (
                        <li key={option}>{option}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}

export default SetupPage;