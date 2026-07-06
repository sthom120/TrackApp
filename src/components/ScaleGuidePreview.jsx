function ScaleGuidePreview({ scaleGuide }) {
  return (
    <article className="scale-guide-card">
      <div className="scale-guide-header">
        <div>
          <h3>{scaleGuide.name}</h3>
          <p>
            {scaleGuide.minLabel} → {scaleGuide.maxLabel}
          </p>
        </div>

        <p className="question-pill">0–10 scale</p>
      </div>

      <details className="scale-guide-details">
        <summary>View scale descriptors</summary>

        <ol className="scale-descriptor-list">
          {scaleGuide.descriptors.map((descriptor) => (
            <li key={descriptor.value}>
              <strong>{descriptor.value}</strong> — {descriptor.label}
            </li>
          ))}
        </ol>
      </details>
    </article>
  );
}

export default ScaleGuidePreview;