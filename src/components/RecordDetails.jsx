import { formatMinutes,duration, answered } from "../data/records";

export default function RecordDetails({ record }) {
  if (record.type === "daily" || record.type === "current" || record.type === "measurements") {
    return <>

      {record.observedAt && <p>Observed {new Date(record.observedAt).toLocaleString()}</p>}
      {record.legacy && <p>Older entry. The date may be UTC, labels are reconstructed and 5/10 may have been prefilled.</p>}
      {Object.entries(record.answers ?? {}).filter(([, value]) => answered(value)).map(([id, value]) => {
        const q = record.snapshots?.[id];
        const guide = q?.guide;
        const meaning = guide?.descriptors.find(d => d.value === Number(value));
        return <p key={id}>
          <strong>{q?.label ?? id}</strong>{" "}{q?.type === "duration" && Number.isFinite(Number(value)) ? formatMinutes(Number(value)) : Array.isArray(value) ? value.filter(Boolean).join(", ") : String(value)}{q?.type === "scale" && typeof value === "number" && "/10"}
          {q?.unit && q.type !== "duration" && Number.isFinite(Number(value)) && " " + q.unit}{q?.type === "rating" && " · rating out of 10"}
          {guide && typeof value === "number" && <><br />{guide.name} · {meaning?.label} (0 = {guide.minLabel}, 10 = {guide.maxLabel})</>}
        </p>;
      })}
    </>;
  }
  if (record.type === "treatment") return <>
    <p>{record.markerDate ?? new Date(record.startedAt).toLocaleString()}</p>
    <p>{record.comments || "No observations"}</p>
  </>;
  const { kind, minutes } = duration(record);
  return <>
    {record.answers && <RecordDetails record={{...record,type:"measurements"}}/>}
    <p>Duration · {kind} {minutes != null && formatMinutes(minutes)}</p>
    {record.updates?.map((u,i) => <div key={i}><p>Update · {new Date(u.observedAt).toLocaleString()} {u.severity != null && u.severity + "/10"} {u.note}</p>
      {u.answers && <RecordDetails record={{type:"measurements",answers:u.answers,snapshots:u.snapshots}}/>}
    </div>)}
    {record.endedAt && <p>Ended {new Date(record.endedAt).toLocaleString()}</p>}
    {Object.entries(record.sites ?? {}).map(([name, side]) => <p key={name}>{name} · {side}</p>)}
    {!!record.descriptors?.length && <p>{record.descriptors.join(", ")}</p>}
    {Object.entries(record.relief ?? {}).map(([item, effect]) => <p key={item}>{item} · {effect}</p>)}
    {record.approxStart && "Approximate start · "}{record.startedAt ? <time dateTime={record.startedAt}>{new Date(record.startedAt).toLocaleString()}</time> : "Start time unknown"}
    {record.startedAt && !/(Z|[+-]\d\d:\d\d)$/.test(record.startedAt) && <p>Older entry. Time zone unknown, shown as local time. A 5/10 severity may have been prefilled.</p>}
    {!record.hideSeverity && <p>Initial severity {record.severity == null ? "unanswered" : record.severity + "/10"}</p>}
    {record.severityGuide && record.severity != null &&
      <p>{record.severityGuide.name} · {record.severityGuide.descriptors.find(d => d.value === record.severity)?.label}</p>}
    {record.location && <p>Location · {record.location}</p>}
    {!!record.context?.length && <p>Context · {record.context.join(", ")}</p>}
    {record.comments && <p>{record.comments}</p>}
  </>;
}
