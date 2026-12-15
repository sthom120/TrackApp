export default function DurationInput({label,value,onChange}) {
  const raw = String(value ?? "");
  const parts = raw.includes(":") ? raw.split(":") : Number(raw) >= 60
    ? [Math.floor(Number(raw)/60), Number((Number(raw)%60).toFixed(8))] : ["",raw];
  function change(hours,minutes) {
    onChange(hours === "" && minutes === "" ? "" : hours+":"+minutes);
  }
  return <fieldset>
    <legend>{label}</legend>
    <div className="pair">
      <label>Hours<input inputMode="numeric" value={parts[0]} onChange={e => change(e.target.value,parts[1])}/></label>
      <label>Minutes<input inputMode="decimal" value={parts[1]} onChange={e => change(parts[0],e.target.value)}/></label>
    </div>
    <small>Minutes must be less than 60. Leave both blank if unanswered.</small>
  </fieldset>;
}
