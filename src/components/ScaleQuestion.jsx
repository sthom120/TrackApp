export default function ScaleQuestion({ question, value, onChange, scaleGuide }) {
  const selected = scaleGuide?.descriptors.find(d => d.value === value);
  return <fieldset>
    <legend>{question.label}</legend>
    {scaleGuide && <small>{scaleGuide.name} · 0 = {scaleGuide.minLabel}, 10 = {scaleGuide.maxLabel}</small>}
    <div className="numbers">
      {Array.from({ length: 11 }, (_, i) =>
        <button key={i} type="button" aria-pressed={value === i}
          onClick={() => onChange(question.id, i)}>{i}</button>)}
    </div>
    <small aria-live="polite">{value == null ? "Unanswered" : typeof value === "number" ? value + "/10" : value} {selected?.label}</small>
    {scaleGuide && <details><summary>Scale guide</summary>
      {scaleGuide.name === "Stiffness" && <p>Personal ratings only. This scale has no clinical validation for diagnosis.</p>}
      {scaleGuide.descriptors.map(d => <p key={d.value}>{d.value} · {d.label}</p>)}
    </details>}
  </fieldset>;
}
