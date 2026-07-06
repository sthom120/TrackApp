function ScaleQuestion({ question, value, onChange, scaleGuide }) {
  const selectedDescriptor = scaleGuide?.descriptors.find(
    (descriptor) => descriptor.value === Number(value)
  );

  return (
    <div className="form-question">
      <label htmlFor={question.id}>
        <span className="question-label">{question.label}</span>
        {scaleGuide && (
          <span className="question-helper">
            {scaleGuide.minLabel} → {scaleGuide.maxLabel}
          </span>
        )}
      </label>

      <div className="scale-row">
        <span>0</span>

        <input
          id={question.id}
          type="range"
          min="0"
          max="10"
          value={value}
          onChange={(event) => onChange(question.id, Number(event.target.value))}
        />

        <span>10</span>
      </div>

      <p className="scale-value">
        Selected: <strong>{value}/10</strong>
      </p>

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