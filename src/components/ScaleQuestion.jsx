function ScaleQuestion({ question, value, onChange, scaleGuide }) {
  const selectedDescriptor = scaleGuide?.descriptors.find(
    (descriptor) => descriptor.value === value
  );

  return (
    <div className="form-question">
      <label htmlFor={question.id}>
        <span className="question-label">{question.label}</span>
        {scaleGuide && (
          <span className="question-helper">
            {scaleGuide.name} · 0 = {scaleGuide.minLabel}, 10 = {scaleGuide.maxLabel}
          </span>
        )}
      </label>

      <select id={question.id} value={value ?? ""}
        onChange={event => onChange(question.id, event.target.value === "" ? null : Number(event.target.value))}>
        <option value="">Unanswered</option>
        {Array.from({ length: 11 }, (_, i) => <option key={i} value={i}>{i}/10</option>)}
      </select>

      {selectedDescriptor && (
        <p className="scale-descriptor">{selectedDescriptor.label}</p>
      )}

      {scaleGuide && (
        <details className="inline-scale-guide">
          <summary>View full scale guide</summary>

          <ol>
            {scaleGuide.descriptors.map((descriptor) => (
              <li key={descriptor.value}>
                <strong>{descriptor.value}</strong> — {descriptor.label}
              </li>
            ))}
          </ol>
        </details>
      )}
    </div>
  );
}

export default ScaleQuestion;
