export default function ChoiceQuestion({ question, value, onChange }) {
  return <fieldset>
    <legend>{question.label}</legend>
    <div className="chips">
      {question.options.map(option => <button key={option} type="button"
        aria-pressed={value === option} onClick={() => onChange(question.id, option)}>{option}</button>)}
    </div>
  </fieldset>;
}
