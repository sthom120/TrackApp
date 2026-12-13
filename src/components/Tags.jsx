import { toggle } from "../data/options";

export default function Tags({ label, options, selected = [], change }) {
  return <fieldset>
    <legend>{label}</legend>
    <div className="chips">{options.map(item =>
      <button key={item} type="button" aria-pressed={selected.includes(item)}
        onClick={() => change(toggle(selected, item))}>{item}</button>
    )}</div>
  </fieldset>;
}
