function ChoiceQuestion({ question, value, onChange }) {
  return (
    <fieldset className="form-question">
      <legend className="question-label">{question.label}</legend>

      <div className="choice-grid">
        {question.options.map((option) => (
          <label
            key={option}
            className={
              value === option ? "choice-option selected" : "choice-option"
            }
          >
            <input
              type="radio"
              name={question.id}
              value={option}
              checked={value === option}
              onChange={() => onChange(question.id, option)}
            />

            <span>{option}</span>
          </label>
        ))}
      </div>
      {value && <button className="small-button secondary" type="button"
        onClick={() => onChange(question.id, "")}>Clear choice</button>}
    </fieldset>
  );
}

export default ChoiceQuestion;
