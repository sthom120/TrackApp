function TextQuestion({ question, value, onChange }) {
  return (
    <div className="form-question">
      <label htmlFor={question.id}>
        <span className="question-label">{question.label}</span>
        <span className="question-helper">Optional</span>
      </label>

      <textarea
        id={question.id}
        value={value}
        rows="4"
        placeholder="Add any details you want to remember..."
        onChange={(event) => onChange(question.id, event.target.value)}
      />
    </div>
  );
}

export default TextQuestion;